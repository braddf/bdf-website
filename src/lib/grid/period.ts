import { HALF_HOUR_MS } from './config';

const london = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/London',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/**
 * The last completed settlement period. Periods count from UK midnight, so a
 * day has 46 or 50 of them when the clocks change.
 */
export function lastPeriod(now: Date) {
  const start = new Date(Math.floor(now.getTime() / HALF_HOUR_MS - 1) * HALF_HOUR_MS);
  const date = london.format(start);
  // UK midnight is 00:00 UTC in winter and 23:00 UTC the day before in summer.
  let midnight = Date.parse(`${date}T00:00:00Z`);
  if (clock.format(midnight) !== '00:00') midnight -= 2 * HALF_HOUR_MS;
  const settlementPeriod = Math.round((start.getTime() - midnight) / HALF_HOUR_MS) + 1;
  return { start, date, settlementPeriod };
}

/**
 * Whether a reading is recent enough to call live. The CDN can serve a copy up
 * to a day old after a quiet spell.
 */
export function isLive(asOf: string, now: number): boolean {
  return now - Date.parse(asOf) < 4 * HALF_HOUR_MS;
}

/** Sources take a few minutes to publish a half hour after it ends. */
const PUBLISH_DELAY_MS = 5 * 60 * 1000;

/** Seconds until the next half hour's figures should be out. */
export function secondsToNextReading(now: number): number {
  const next = (Math.floor((now - PUBLISH_DELAY_MS) / HALF_HOUR_MS) + 1) * HALF_HOUR_MS + PUBLISH_DELAY_MS;
  return Math.ceil((next - now) / 1000);
}

/** Whether a later half hour than the one starting at `asOf` should be out. */
export function isDue(asOf: string, now: number): boolean {
  return now >= Date.parse(asOf) + 2 * HALF_HOUR_MS + PUBLISH_DELAY_MS;
}

/** "15:00–15:30" in UK time. */
export function periodLabel(asOf: string): string {
  const start = Date.parse(asOf);
  return `${clock.format(start)}–${clock.format(start + HALF_HOUR_MS)}`;
}
