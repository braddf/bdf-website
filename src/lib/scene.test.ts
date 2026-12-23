import { describe, expect, it } from 'vitest';
import { idleTurbines, scene } from './scene';

const solar = (share: number) => ({ mw: share * 20_000, capacityMw: 20_000 });
const wind = (mw: number | null, curtailedMw: number | null) => ({ mw, curtailedMw, capacityMw: 30_000 });
const desktop = (options: Partial<Parameters<typeof scene>[3]> = {}, frame = 0) =>
  scene(180, 34, frame, { mobile: false, ...options });

describe.each([
  ['desktop', 180, 34, false],
  ['mobile', 64, 46, true],
])('%s scene', (_, cols, rows, mobile) => {
  const draw = (share: number) => scene(cols, rows, 0, { solar: solar(share), mobile });

  it('lights none, half and all of the panels, all at 70% of capacity', () => {
    const { panels } = draw(0);
    expect(panels).toBeGreaterThan(5);
    expect(draw(0).lit).toBe(0);
    expect(draw(0.35).lit).toBeCloseTo(panels / 2, 0);
    expect(draw(0.7).lit).toBe(panels);
    expect(draw(1).lit).toBe(panels);
  });

  it('clears the panels as solar rises, and fills them on a dark ground', () => {
    const faces = (share: number, dark = false) =>
      scene(cols, rows, 0, { solar: solar(share), mobile, dark }).pan.replace(/\s/g, '');
    expect(faces(0)).toMatch(/^#+$/);
    expect(faces(0.7)).toBe('');
    expect(faces(0, true)).toBe('');
    expect(faces(0.7, true)).toMatch(/^#+$/);
  });

  it('has the requested size and ends in two rows of ground', () => {
    const lines = draw(0).art.split('\n');
    expect(lines).toHaveLength(rows);
    expect(lines.every((line) => line.length === cols)).toBe(true);
    expect(lines.slice(-2)).toEqual(['#'.repeat(cols), '#'.repeat(cols)]);
  });
});

describe('turbines', () => {
  it('idles by curtailed share of possible output, and at least one', () => {
    expect(idleTurbines(wind(7074, 1319))).toBe(2);
    expect(idleTurbines(wind(20_000, 1))).toBe(1);
    expect(idleTurbines(wind(20_000, 0))).toBe(0);
    expect(idleTurbines(wind(null, 500))).toBeNull();
    expect(desktop({ wind: wind(7074, 1319) }).art).toContain('20% idle');
    expect(desktop({ wind: wind(20_000, 1) }).art).toContain('<10% idle');
    expect(desktop({ wind: wind(9000, 1000) }).art).toContain('10% idle');
  });

  it('stays still without wind data and turns with it', () => {
    expect(desktop({}, 7).art).toBe(desktop().art);
    const data = { wind: wind(15_000, 0) };
    expect(desktop(data, 7).art).not.toBe(desktop(data).art);
  });
});

describe('missing data', () => {
  it('labels only the missing figure with a dash', () => {
    const { art, lit } = desktop({ wind: wind(7000, null), solar: solar(0.5) });
    expect(art).toContain('CURTAILED  —');
    expect(art).toContain('SOLAR  10.0 GW · 50% of capacity');
    expect(art).toContain('WIND       7.0 GW · 23% of capacity');
    expect(lit).toBeGreaterThan(0);
  });

  it('does not round a trickle of output down to nothing', () => {
    expect(desktop({ solar: solar(0.001) }).art).toContain('<1% of capacity');
  });

  it('draws the same thing for the same input', () => {
    const data = { wind: wind(9000, 800), solar: solar(0.3) };
    expect(desktop(data, 12)).toEqual(desktop(data, 12));
  });
});
