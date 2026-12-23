/**
 * The ASCII landscape on the home page: a pure function from grid data to three
 * text layers. Coordinates are designed on a 180-column (mobile: 64) sheet and
 * scaled to the width available.
 */
import type { GridData } from './grid/types';

export interface SceneOptions {
  /** Missing or null figures leave that part of the drawing still or unlit. */
  wind?: GridData['wind'];
  solar?: GridData['solar'];
  mobile: boolean;
  /** Light ink on a dark ground, so the panel shading runs the other way. */
  dark?: boolean;
  /** False leaves out the framed figures, for a still picture. */
  labels?: boolean;
}

export interface Scene {
  /** Far turbines, drawn faint. */
  back: string;
  art: string;
  /** Lit panel faces. */
  pan: string;
  idle: number;
  turbines: number;
  lit: number;
  panels: number;
}

const RAMP = ' .:-=+*#%@';
/** Panel faces from darkest to lightest on a light ground. */
const PANEL_SHADES = ['#', '+', '-', ' '];
/** Solar's share of capacity that fully lights the field: GB rarely does better. */
const SOLAR_FULL = 0.7;
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
/** Turbines stop in this order, so nothing jumps around as the numbers change. */
const STOP_ORDER = [5, 1, 8, 3, 7, 0, 9, 2, 6, 4];

/** Turbines standing still: curtailed as a share of what wind could have produced. */
export function idleTurbines(wind: GridData['wind'] | undefined): number | null {
  if (wind?.mw == null || wind.curtailedMw == null) return null;
  if (wind.curtailedMw <= 0) return 0;
  const share = wind.curtailedMw / (wind.mw + wind.curtailedMw);
  return Math.max(1, Math.round(share * STOP_ORDER.length));
}

/** The idle share to the nearest tenth, matching the turbines drawn. */
function idleLabel(wind: GridData['wind'] | undefined, idle: number): string {
  // One turbine is stopped for any curtailment at all, so do not call a sliver 10%.
  const sliver = idle === 1 && wind!.curtailedMw! / (wind!.mw! + wind!.curtailedMw!) < 0.05;
  return sliver ? '<10% idle' : `${idle * 10}% idle`;
}

export const gigawatts = (mw: number | null | undefined) =>
  mw == null ? '—' : `${(mw / 1000).toFixed(1)} GW`;

/** Output as a percentage of installed capacity, or null if either is unknown. */
export function ofCapacity(mw: number | null | undefined, capacityMw: number | null | undefined): string | null {
  if (mw == null || !capacityMw) return null;
  const percent = (mw / capacityMw) * 100;
  return percent > 0 && percent < 0.5 ? '<1%' : `${Math.round(percent)}%`;
}

export function scene(cols: number, rows: number, frame: number, { wind, solar, mobile, dark = false, labels = true }: SceneOptions): Scene {
  const k = cols / (mobile ? 64 : 180);
  const column = (x: number) => Math.round(x * k);

  // Far and near hill lines, as row numbers for a horizontal position u in 0..1.
  const far = mobile
    ? (u: number) => rows * 0.31 + Math.sin(u * 4.2 + 0.6) * 1.4 + Math.sin(u * 11) * 0.5
    : (u: number) => rows * 0.52 + Math.sin(u * 6.0) * 2.6 + Math.sin(u * 13 + 1) * 1.2;
  const near = mobile
    ? (u: number) => rows * 0.79 + Math.sin(u * 3.1 + 1) * 1.2
    : (u: number) => rows * 0.74 + Math.sin(u * 3.6 + 2) * 2.8 + Math.sin(u * 17) * 0.8;

  const blank = () => Array.from({ length: rows }, () => new Array<string>(cols).fill(' '));
  const art = blank();
  const back = blank();
  const pan = blank();
  const put = (grid: string[][], y: number, x: number, ch: string) => {
    if (y >= 0 && y < rows && x >= 0 && x < cols) grid[y]![x] = ch;
  };

  // Dithered hills and sky, ending in two solid rows of ground.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (y >= rows - 2) {
        art[y]![x] = '#';
        continue;
      }
      const u = x / cols;
      const r1 = far(u);
      const r2 = near(u);
      let v = 0;
      if (y > r2) v = 0.5 + ((y - r2) / (rows - r2)) * 0.45;
      else if (y > r1) v = (y - r1 < 1.2 ? 0.34 : 0.2) + ((y - r1) / Math.max(1, r2 - r1)) * 0.2;
      else if (((x * 2654435761 + y * 40503) >>> 0) % 97 === 0) v = 0.12;
      const dither = BAYER[y % 4]![x % 4]! / 16 - 0.5;
      const i = Math.floor((v + dither * 0.14) * (RAMP.length - 1));
      art[y]![x] = RAMP[Math.max(0, Math.min(RAMP.length - 1, i))]!;
    }
  }

  // Solar farm: rows of tilted panels, bigger towards the viewer. [row, from, to, width]
  const fields = mobile
    ? [[23, 17, 47, 3], [26, 13, 49, 4], [29, 9, 51, 5]]
    : [[21, 20, 82, 4], [23, 16, 74, 5], [25, 13, 48, 6]];
  const panels: { x: number; y: number; w: number }[] = [];
  for (const [y, from, to, w] of fields as [number, number, number, number][]) {
    for (let x = column(from); x + w + 1 <= column(to); x += w + 2) {
      if (y >= near(x / cols) - 0.5 || y - 1 < far(x / cols)) continue;
      for (let i = 0; i < w; i++) put(art, y - 1, x + 1 + i, '_');
      put(art, y - 1, x + 1 + w, ' ');
      put(art, y, x, '/');
      for (let i = 1; i < w; i++) put(art, y, x + i, '_');
      put(art, y, x + w, '/');
      panels.push({ x, y, w });
    }
  }

  // Each panel is an equal share of full output. They brighten left to right,
  // across all the rows together and a shade at a time, so the field is a meter.
  const output = solar?.mw != null && solar.capacityMw ? solar.mw / solar.capacityMw : 0;
  const top = PANEL_SHADES.length - 1;
  const steps = Math.round(Math.min(1, Math.max(0, output / SOLAR_FULL)) * panels.length * top);
  const lit = steps / top;
  panels
    .toSorted((a, b) => a.x + a.w / 2 - (b.x + b.w / 2))
    .forEach(({ x, y, w }, rank) => {
      const brightness = Math.max(0, Math.min(top, steps - rank * top));
      const shade = PANEL_SHADES[dark ? top - brightness : brightness]!;
      for (let i = 1; i < w; i++) {
        put(art, y, x + i, ' ');
        put(pan, y, x + i, shade);
      }
    });

  // Four near turbines on the ridge and six small ones behind it.
  const positions = mobile
    ? [0.14, 0.38, 0.62, 0.86, 0.083, 0.25, 0.417, 0.583, 0.75, 0.917]
    : [0.66, 0.73, 0.81, 0.9, 0.6, 0.695, 0.77, 0.855, 0.945, 0.98];
  const idle = idleTurbines(wind);
  const stopped = new Set(STOP_ORDER.slice(0, idle ?? 0));
  // Degrees per frame, in proportion to output as a share of capacity.
  const speed = wind?.mw != null ? (wind.mw / wind.capacityMw) * 16 : 0;

  positions.forEach((u, n) => {
    const isNear = n < 4;
    const grid = isNear ? art : back;
    const x = Math.round(u * cols);
    const base = Math.round(far(u)) + (isNear ? 0 : 1);
    const top = base - (isNear ? 8 + (n % 2) : 3);
    const radius = isNear ? 3 : 1.5;
    const hub = top - 1;
    for (let y = top; y < base; y++) put(grid, y, x, '|');
    put(grid, hub, x, isNear ? 'o' : '+');

    const phase = (((stopped.has(n) ? 0 : frame * speed) + n * 37) * Math.PI) / 180;
    for (let blade = 0; blade < 3; blade++) {
      const angle = phase + (blade * 2 * Math.PI) / 3;
      const degrees = ((((angle * 180) / Math.PI) % 180) + 180) % 180;
      const ch = degrees < 22.5 || degrees >= 157.5 ? '-' : degrees < 67.5 ? '/' : degrees < 112.5 ? '|' : '\\';
      for (let r = 0.6; r <= radius; r += 0.3) {
        const yy = hub - Math.round(Math.sin(angle) * r);
        const xx = x + Math.round(Math.cos(angle) * r * 1.7);
        if (yy !== hub || xx !== x) put(grid, yy, xx, ch);
      }
    }
  });

  // Framed labels sitting on the hillside.
  const label = (atX: number, y: number, lines: string[]) => {
    if (!labels) return;
    const w = Math.max(...lines.map((l) => l.length)) + 2;
    const x = Math.max(0, Math.min(column(atX), cols - w - 2));
    const bottom = y + lines.length + 1;
    const edge = '─'.repeat(w);
    const framed = [`┌${edge}┐`, ...lines.map((l) => `│ ${l.padEnd(w - 1)}│`), `└${edge}┘`];
    framed.forEach((text, j) => [...text].forEach((ch, i) => put(art, y + j, x + i, ch)));
    for (let row = y; row <= bottom; row++) for (let i = x; i < x + w + 2; i++) put(pan, row, i, ' ');
  };
  const share = idle === null ? '' : ` · ${idleLabel(wind, idle)}`;
  const yieldOf = (mw?: number | null, capacityMw?: number | null) => {
    const percent = ofCapacity(mw, capacityMw);
    return percent === null ? '' : ` · ${percent} of capacity`;
  };
  label(mobile ? 1 : 124, mobile ? 37 : 27, [
    `WIND       ${gigawatts(wind?.mw)}${yieldOf(wind?.mw, wind?.capacityMw)}`,
    `CURTAILED  ${gigawatts(wind?.curtailedMw)}${share}`,
  ]);
  label(mobile ? 1 : 22, mobile ? 41 : 28, [
    `${mobile ? 'SOLAR      ' : 'SOLAR  '}${gigawatts(solar?.mw)}${yieldOf(solar?.mw, solar?.capacityMw)}`,
  ]);

  // Far turbines sit behind everything on the main layer except sky dots.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (back[y]![x] === ' ') continue;
      if (art[y]![x] !== ' ' && art[y]![x] !== '.') back[y]![x] = ' ';
      else art[y]![x] = ' ';
    }
  }

  const join = (grid: string[][]) => grid.map((row) => row.join('')).join('\n');
  return { art: join(art), back: join(back), pan: join(pan), idle: idle ?? 0, turbines: positions.length, lit, panels: panels.length };
}
