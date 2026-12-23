/** The last 24 hours as three text charts. */
import type { GridData } from './grid/types';

const BARS = '▁▂▃▄▅▆▇█';

export interface ChartSize {
  halfHoursPerBar: number;
  /** Characters per bar. */
  width: number;
}

const known = (values: (number | null)[]) => values.filter((v): v is number => v != null);
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const gw = (mw: number) => (mw / 1000).toFixed(1).padStart(4);

/**
 * One row, from zero to `max`. Zero still draws a baseline; a gap in the data is
 * a gap in the row.
 */
function chart(
  name: string,
  values: (number | null)[] | null,
  max: number,
  { halfHoursPerBar, width }: ChartSize,
  stats: (found: number[]) => string,
) {
  const found = known(values ?? []);
  if (!values || !found.length) return `${name.padEnd(8)}—`;
  let bars = '';
  for (let i = 0; i < values.length; i += halfHoursPerBar) {
    const group = known(values.slice(i, i + halfHoursPerBar));
    const bar = group.length ? BARS[max ? Math.round((mean(group) / max) * (BARS.length - 1)) : 0]! : ' ';
    bars += bar.repeat(width);
  }
  return `${name.padEnd(8)}${bars}  ${stats(found)}`;
}

const peakOf = (values: (number | null)[] | null) => Math.max(0, ...known(values ?? []));
const whole = (n: number) => String(n).padStart(3);

export function dayCharts({ wind, solar, carbon }: GridData['day'], size: ChartSize): string[] {
  // Wind and solar share a scale so they can be compared; carbon has its own.
  const mw = Math.max(peakOf(wind), peakOf(solar));
  const power = (found: number[]) => `avg ${gw(mean(found))} · peak ${gw(Math.max(...found))} GW`;
  return [
    chart('WIND', wind, mw, size, power),
    chart('SOLAR', solar, mw, size, power),
    chart('CARBON', carbon, peakOf(carbon), size, (found) => `low ${whole(Math.min(...found))} · high ${whole(Math.max(...found))} gCO₂`),
  ];
}
