import { SOURCES, WIND_CAPACITY_MW } from './config';
import { lastPeriod, secondsToNextReading } from './period';
import { carbonDay, carbonIntensity, solarDay, solarOutput, windCurtailment, windDay, windOutput } from './sources';
import type { GridData } from './types';

const STALE = 'stale-while-revalidate=86400, stale-if-error=86400';

export async function gridResponse(fetcher: typeof fetch = fetch, now = new Date()): Promise<Response> {
  const period = lastPeriod(now);
  const attempt = async <T>(name: string, task: Promise<T>): Promise<T | null> => {
    try {
      return await task;
    } catch (error) {
      console.error(`grid: ${name} failed:`, error);
      return null;
    }
  };

  const [wind, curtailed, solar, carbon, windHistory, solarHistory, carbonHistory] = await Promise.all([
    attempt('wind output', windOutput(fetcher, period)),
    attempt('curtailment', windCurtailment(fetcher, period)),
    attempt('solar', solarOutput(fetcher, now)),
    attempt('carbon', carbonIntensity(fetcher, now)),
    attempt('wind history', windDay(fetcher, period)),
    attempt('solar history', solarDay(fetcher, period)),
    attempt('carbon history', carbonDay(fetcher, period)),
  ]);
  const current = [wind, curtailed, solar, carbon];

  // A 503 is never cached, so the CDN goes on serving its last good copy.
  if (current.every((r) => r === null)) {
    return Response.json({ error: 'No source available' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }

  if (curtailed) {
    // Kept in the logs for checking against published figures.
    console.log('grid: curtailment by unit', JSON.stringify({ date: period.date, settlementPeriod: period.settlementPeriod, units: curtailed.units }));
  }

  const round = (n: number | undefined | null) => (n == null ? null : Math.round(n));
  const body: GridData = {
    asOf: period.start.toISOString().replace('.000', ''),
    period: { date: period.date, settlementPeriod: period.settlementPeriod },
    wind: { mw: round(wind), capacityMw: WIND_CAPACITY_MW, curtailedMw: round(curtailed?.mw) },
    solar: { mw: round(solar?.mw), capacityMw: round(solar?.capacityMw) },
    carbon: { gPerKwh: round(carbon) },
    day: { wind: windHistory, solar: solarHistory, carbon: carbonHistory },
    sources: SOURCES,
    stale: [...current, windHistory, solarHistory, carbonHistory].some((r) => r === null),
  };

  return Response.json(body, {
    headers: {
      // Fresh until the next half hour is due, or sooner to retry a failed source.
      'Vercel-CDN-Cache-Control': `s-maxage=${Math.min(secondsToNextReading(now.getTime()), body.stale ? 300 : 1800)}, ${STALE}`,
      'Cache-Control': 'public, max-age=300',
    },
  });
}
