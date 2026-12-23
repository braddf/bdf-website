import { ENDPOINTS, HALF_HOUR_MS } from './config';
import { curtailment, type Segment } from './curtailment';
import windUnits from './wind-units.json';

type Fetch = typeof fetch;
type Period = { start: Date; date: string; settlementPeriod: number };

const DAY_HALF_HOURS = 48;
const WIND_UNITS: ReadonlySet<string> = new Set(windUnits);
/** Solar and carbon figures older than this count as a failed source. */
const MAX_AGE_MS = 3 * 60 * 60 * 1000;

async function getJson(fetcher: Fetch, url: string): Promise<any> {
  const res = await fetcher(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}

function finite(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`No ${what}`);
  return value;
}

function recent(time: string, now: Date) {
  if (!(now.getTime() - Date.parse(time) < MAX_AGE_MS)) throw new Error(`Out of date: ${time}`);
}

/** Mean of the five-minute wind readings in the period. */
export async function windOutput(fetcher: Fetch, { start, date, settlementPeriod }: Period) {
  const from = start.toISOString();
  const to = new Date(start.getTime() + HALF_HOUR_MS + 10 * 60_000).toISOString();
  const { data } = await getJson(
    fetcher,
    `${ENDPOINTS.fuelinst}?publishDateTimeFrom=${from}&publishDateTimeTo=${to}&fuelType=WIND`,
  );
  const readings: number[] = data
    .filter((r: any) => r.fuelType === 'WIND' && r.settlementDate === date && r.settlementPeriod === settlementPeriod)
    .map((r: any) => finite(r.generation, 'wind generation'));
  if (!readings.length) throw new Error('No wind readings for the period');
  return readings.reduce((a, b) => a + b, 0) / readings.length;
}

export async function windCurtailment(fetcher: Fetch, { start, date, settlementPeriod }: Period) {
  const query = `settlementDate=${date}&settlementPeriod=${settlementPeriod}`;
  const [plans, acceptances] = await Promise.all([
    getJson(fetcher, `${ENDPOINTS.physical}?dataset=PN&${query}`),
    getJson(fetcher, `${ENDPOINTS.acceptances}?${query}`),
  ]);
  return curtailment(plans.data as Segment[], acceptances.data as Segment[], WIND_UNITS, start);
}

export async function solarOutput(fetcher: Fetch, now: Date) {
  const { meta, data } = await getJson(fetcher, ENDPOINTS.pvLive);
  const field = (name: string) => data[0]?.[meta.indexOf(name)];
  recent(field('datetime_gmt'), now);
  return {
    mw: finite(field('generation_mw'), 'solar generation'),
    capacityMw: finite(field('capacity_mwp'), 'solar capacity'),
  };
}

export async function carbonIntensity(fetcher: Fetch, now: Date) {
  const { data } = await getJson(fetcher, ENDPOINTS.carbon);
  recent(data[0]?.to, now);
  return finite(data[0].intensity.actual ?? data[0].intensity.forecast, 'carbon intensity');
}

/** The 24 hours that end when the period does. */
function dayOf({ start }: Period) {
  const to = start.getTime() + HALF_HOUR_MS;
  return { from: to - DAY_HALF_HOURS * HALF_HOUR_MS, to };
}

const iso = (time: number) => new Date(time).toISOString().replace(/:\d\d\.\d+Z$/, 'Z');

/** Mean of the readings in each half hour of the day, null where there are none. */
function halfHours(readings: [start: number, value: number][], from: number) {
  const slots = Array.from({ length: DAY_HALF_HOURS }, (): number[] => []);
  for (const [start, value] of readings) slots[Math.floor((start - from) / HALF_HOUR_MS)]?.push(value);
  if (slots.every((s) => !s.length)) throw new Error('No readings for the day');
  return slots.map((s) => (s.length ? Math.round(s.reduce((a, b) => a + b, 0) / s.length) : null));
}

export async function windDay(fetcher: Fetch, period: Period) {
  const { from, to } = dayOf(period);
  const { data } = await getJson(
    fetcher,
    `${ENDPOINTS.fuelinst}?publishDateTimeFrom=${iso(from)}&publishDateTimeTo=${iso(to + 10 * 60_000)}&fuelType=WIND`,
  );
  return halfHours(
    data.filter((r: any) => r.fuelType === 'WIND').map((r: any) => [Date.parse(r.startTime), finite(r.generation, 'wind generation')]),
    from,
  );
}

export async function solarDay(fetcher: Fetch, period: Period) {
  const { from, to } = dayOf(period);
  // PV_Live stamps each half hour with the time it ends.
  const { meta, data } = await getJson(fetcher, `${ENDPOINTS.pvLive}&start=${iso(from + HALF_HOUR_MS)}&end=${iso(to)}`);
  const time = meta.indexOf('datetime_gmt');
  const mw = meta.indexOf('generation_mw');
  return halfHours(
    data.filter((r: any[]) => r[mw] != null).map((r: any[]) => [Date.parse(r[time]) - HALF_HOUR_MS, finite(r[mw], 'solar generation')]),
    from,
  );
}

export async function carbonDay(fetcher: Fetch, period: Period) {
  const { from, to } = dayOf(period);
  const { data } = await getJson(fetcher, `${ENDPOINTS.carbon}/${iso(from + 60_000)}/${iso(to)}`);
  return halfHours(
    data.map((r: any) => [Date.parse(r.from), finite(r.intensity.actual ?? r.intensity.forecast, 'carbon intensity')]),
    from,
  );
}
