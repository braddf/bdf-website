import { describe, expect, it } from 'vitest';
import { dayCharts } from './day';

const flat = (mw: number) => new Array<number>(48).fill(mw);
const hourly = { halfHoursPerBar: 2, width: 1 };
const draw = (...args: Parameters<typeof dayCharts>) => dayCharts(...args).join('\n');

describe('dayCharts', () => {
  it('draws wind and solar on the same scale', () => {
    expect(dayCharts({ wind: flat(14_000), solar: flat(6000), carbon: [...flat(100).slice(24), ...flat(200).slice(24)] }, hourly)).toEqual([
      `WIND    ${'█'.repeat(24)}  avg 14.0 · peak 14.0 GW`,
      `SOLAR   ${'▄'.repeat(24)}  avg  6.0 · peak  6.0 GW`,
      `CARBON  ${'▅'.repeat(12)}${'█'.repeat(12)}  low 100 · high 200 gCO₂`,
    ]);
  });

  it('resizes the bars, leaves gaps, and dashes a missing chart', () => {
    const wind = [null, null, ...flat(1000).slice(2)];
    const day = { wind, solar: null, carbon: null };
    expect(draw(day, { halfHoursPerBar: 4, width: 1 })).toContain(`WIND    ${'█'.repeat(12)}  avg`);
    expect(draw(day, hourly)).toContain(`WIND     ${'█'.repeat(23)}  avg`);
    expect(draw(day, { halfHoursPerBar: 2, width: 2 })).toContain('█'.repeat(46));
    expect(draw(day, hourly)).toContain('SOLAR   —');
  });
});
