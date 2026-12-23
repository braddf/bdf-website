import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { curtailment, type Segment } from './curtailment';
import { isDue, isLive, lastPeriod, periodLabel, secondsToNextReading } from './period';
import { gridResponse } from './respond';

const fixture = (name: string) =>
  readFileSync(new URL(`../../../test/fixtures/${name}.json`, import.meta.url), 'utf8');

// The fixtures were recorded just after the 15:30 period ended.
const NOW = new Date('2026-12-22T16:02:00Z');

const ROUTES: [string, string][] = [
  ['FUELINST', 'elexon-fuelinst'],
  ['balancing/physical', 'elexon-pn'],
  ['balancing/acceptances', 'elexon-boalf'],
  ['pvlive', 'pvlive'],
  ['carbonintensity', 'carbon-intensity'],
];
/** The 24-hour requests share a host with the latest ones but not a shape. */
const DAY: [RegExp, string][] = [
  [/FUELINST.*From=2026-12-21/, 'elexon-fuelinst-day'],
  [/pvlive.*start=/, 'pvlive-day'],
  [/intensity\/2026/, 'carbon-intensity-day'],
];

const fakeFetch = (...down: string[]) =>
  (async (input: string | URL | Request) => {
    const url = String(input);
    const [key, name] = ROUTES.find(([k]) => url.includes(k))!;
    const file = DAY.find(([pattern]) => pattern.test(url))?.[1] ?? name;
    return down.includes(key) ? new Response('down', { status: 502 }) : new Response(fixture(file));
  }) as typeof fetch;

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('/api/grid', () => {
  it('reads every recorded source and caches until the next half hour is due', async () => {
    const res = await gridResponse(fakeFetch(), NOW);
    expect(res.status).toBe(200);
    expect(res.headers.get('Vercel-CDN-Cache-Control')).toBe(
      's-maxage=180, stale-while-revalidate=86400, stale-if-error=86400',
    );
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=300');
    expect(await res.json()).toMatchObject({
      asOf: '2026-12-22T15:30:00Z',
      period: { date: '2026-12-22', settlementPeriod: 32 },
      wind: { mw: 7074, capacityMw: 30267, curtailedMw: 1319 },
      solar: { mw: 403, capacityMw: 23541 },
      carbon: { gPerKwh: 193 },
      stale: false,
    });
    const { day } = await (await gridResponse(fakeFetch(), NOW)).json();
    expect(day.wind).toHaveLength(48);
    expect(day.wind.at(-1)).toBe(7074);
    expect(day.solar.filter((v: number | null) => v != null).length).toBeGreaterThan(40);
    expect(day.carbon).toHaveLength(48);
    expect(day.carbon.at(-1)).toBe(195);
    // The recording starts part way through the day, which leaves a gap.
    expect(day.carbon[0]).toBeNull();
  });

  it('nulls only what failed and caches for five minutes at most', async () => {
    const res = await gridResponse(fakeFetch('pvlive'), new Date('2026-12-22T16:10:00Z'));
    expect(res.status).toBe(200);
    expect(res.headers.get('Vercel-CDN-Cache-Control')).toBe(
      's-maxage=300, stale-while-revalidate=86400, stale-if-error=86400',
    );
    expect(await res.json()).toMatchObject({
      wind: { mw: 7074, curtailedMw: 1319 },
      solar: { mw: null, capacityMw: null },
      stale: true,
    });
  });

  it('keeps wind output when only the acceptances fail', async () => {
    const body = await (await gridResponse(fakeFetch('balancing/acceptances'), NOW)).json();
    expect(body.wind).toMatchObject({ mw: 7074, curtailedMw: null });
  });

  it('returns an uncached 503 when everything fails', async () => {
    const res = await gridResponse(fakeFetch(...ROUTES.map(([key]) => key)), NOW);
    expect(res.status).toBe(503);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('Vercel-CDN-Cache-Control')).toBeNull();
  });
});

describe('curtailment', () => {
  const start = new Date('2026-01-01T00:00:00Z');
  const row = (bmUnit: string, level: number, extra: Partial<Segment> = {}): Segment => ({
    bmUnit,
    timeFrom: '2026-01-01T00:00:00Z',
    timeTo: '2026-01-01T00:30:00Z',
    levelFrom: level,
    levelTo: level,
    ...extra,
  });
  const wind = new Set(['A', 'B']);

  it('sums plan minus accepted level across wind units only', () => {
    const result = curtailment(
      [row('A', 100), row('B', 50), row('GAS', 500)],
      [row('A', 40, { acceptanceNumber: 1 }), row('B', 0, { acceptanceNumber: 1 }), row('GAS', 0, { acceptanceNumber: 1 })],
      wind,
      start,
    );
    expect(result).toEqual({ mw: 110, units: { A: 60, B: 50 } });
  });

  it('lets the latest acceptance win, for the time it covers', () => {
    const result = curtailment(
      [row('A', 100)],
      [
        row('A', 0, { acceptanceNumber: 1 }),
        row('A', 100, { acceptanceNumber: 2, timeFrom: '2026-01-01T00:15:00Z' }),
      ],
      wind,
      start,
    );
    expect(result.mw).toBe(50);
  });

  it('never lets one unit above its plan offset another', () => {
    const result = curtailment(
      [row('A', 100), row('B', 10)],
      [row('A', 40, { acceptanceNumber: 1 }), row('B', 200, { acceptanceNumber: 1 })],
      wind,
      start,
    );
    expect(result.mw).toBe(60);
  });
});

describe('settlement periods', () => {
  it.each([
    ['2026-12-22T16:02:00Z', '2026-12-22', 32],
    ['2026-01-01T00:10:00Z', '2025-12-31', 48],
    ['2026-07-01T00:10:00Z', '2026-07-01', 2],
    ['2026-03-29T23:10:00Z', '2026-03-29', 46],
    ['2026-10-26T00:10:00Z', '2026-10-25', 50],
  ])('%s is in %s period %i', (now, date, settlementPeriod) => {
    expect(lastPeriod(new Date(now))).toMatchObject({ date, settlementPeriod });
  });

  it('labels a period in UK time', () => {
    expect(periodLabel('2026-07-01T14:00:00Z')).toBe('15:00–15:30');
  });
});

describe('isLive', () => {
  it('stops calling a reading live after two hours', () => {
    const asOf = '2026-12-22T15:30:00Z';
    expect(isLive(asOf, Date.parse('2026-12-22T17:00:00Z'))).toBe(true);
    expect(isLive(asOf, Date.parse('2026-12-22T17:30:00Z'))).toBe(false);
  });
});

describe('refreshing', () => {
  const at = (time: string) => Date.parse(`2026-12-22T${time}Z`);

  it('expires five minutes after each half hour', () => {
    expect(secondsToNextReading(at('16:02:00'))).toBe(180);
    expect(secondsToNextReading(at('16:05:00'))).toBe(1800);
    expect(secondsToNextReading(at('16:34:00'))).toBe(60);
  });

  it('asks again only once a later half hour should be out', () => {
    expect(isDue('2026-12-22T15:30:00Z', at('16:34:00'))).toBe(false);
    expect(isDue('2026-12-22T15:30:00Z', at('16:35:00'))).toBe(true);
  });
});
