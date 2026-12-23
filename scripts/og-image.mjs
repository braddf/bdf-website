// Draws public/og.png, the image shown when the site is shared. Needs Chrome.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scene } from '../src/lib/scene.ts';

const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const font = (family, name) =>
  new URL(`../node_modules/@fontsource/${family}/files/${family}-${name}-normal.woff2`, import.meta.url).href;

// Illustrative figures: a breezy, bright half hour with a little curtailment.
const drawing = scene(167, 34, 0, {
  mobile: false,
  labels: false,
  wind: { mw: 14_000, capacityMw: 30_000, curtailedMw: 2000 },
  solar: { mw: 8000, capacityMw: 23_500 },
});
// Keep the sky's stray dots out of the headline.
drawing.art = drawing.art
  .split('\n')
  .map((row, y) => (y < 16 ? row.slice(0, 104).replaceAll('.', ' ') + row.slice(104) : row))
  .join('\n');
const layer = (name, colour) => `<pre style="color:${colour}">${drawing[name]}</pre>`;

// Colours are the light theme from src/styles/tokens.css.
const html = `<!doctype html><meta charset="utf-8"><style>
  @font-face { font-family: Sans; font-weight: 300; src: url(${font('hanken-grotesk', 'latin-300')}); }
  @font-face { font-family: Mono; src: url(${font('ibm-plex-mono', 'latin-400')}); }
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; position: relative; background: #f3f1eb; color: #1b1b1a; }
  header { position: absolute; inset: 56px 64px auto; }
  .name { display: flex; justify-content: space-between; padding-bottom: 16px; border-bottom: 1px solid #bdb9af; font: 300 28px Sans; }
  h1 { max-width: 700px; margin: 36px 0 0; font: 300 54px/1.1 Sans; letter-spacing: -0.01em; }
  .scene { position: absolute; left: 0; bottom: 0; display: grid; }
  pre { grid-area: 1 / 1; margin: 0; font: 12px/13px Mono; font-variant-ligatures: none; }
</style>
<header>
  <div class="name"><span>Brad Fulford</span><span>bradfulford.co.uk</span></div>
  <h1>Product-focused full-stack engineer, building the platforms behind the energy transition.</h1>
</header>
<div class="scene">${layer('back', '#bdb9af')}${layer('art', '#55534e')}${layer('pan', '#1b1b1a')}</div>`;

const dir = mkdtempSync(join(tmpdir(), 'og-'));
const page = join(dir, 'og.html');
writeFileSync(page, html);
execFileSync(chrome, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
  '--virtual-time-budget=3000', '--window-size=1200,630',
  `--screenshot=${fileURLToPath(new URL('../public/og.png', import.meta.url))}`, `file://${page}`,
], { stdio: 'ignore' });
rmSync(dir, { recursive: true });
