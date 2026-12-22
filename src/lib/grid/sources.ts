import { ENDPOINTS, HALF_HOUR_MS } from './config';
import { curtailment, type Segment } from './curtailment';
import windUnits from './wind-units.json';

type Fetch = typeof fetch;
type Period = { start: Date; date: string; settlementPeriod: number };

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
