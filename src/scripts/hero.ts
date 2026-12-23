import { isLive, periodLabel } from '../lib/grid/period';
import type { GridData } from '../lib/grid/types';
import { gigawatts, ofCapacity, scene } from '../lib/scene';

const FRAME_MS = 90;

const hero = document.querySelector<HTMLElement>('[data-hero]')!;
const layers = (['back', 'art', 'pan'] as const).map((name) => ({
  name,
  el: hero.querySelector<HTMLElement>(`[data-live] [data-layer="${name}"]`)!,
}));
const status = hero.querySelector<HTMLElement>('[data-status]')!;
const mobile = matchMedia('(max-width: 47.99rem)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const darkScheme = matchMedia('(prefers-color-scheme: dark)');

let data: GridData | undefined;
let frame = 0;
let timer: number | undefined;
let onScreen = false;

function draw() {
  const narrow = mobile.matches;
  const cols = Math.floor(hero.clientWidth / (narrow ? 6 : 7.2));
  const drawing = scene(cols, narrow ? 46 : 34, frame, { wind: data?.wind, solar: data?.solar, mobile: narrow, dark: darkScheme.matches });
  for (const { name, el } of layers) el.textContent = drawing[name];
  // About a second on, a second off. Frame 0, the still picture, is lit.
  status.toggleAttribute('data-dim', frame % 22 >= 11);
}

/** Runs the animation only when there is something to see move. */
function update() {
  const moving = !!data?.wind.mw && onScreen && !document.hidden && !reducedMotion.matches;
  if (moving && timer === undefined) {
    timer = window.setInterval(() => {
      frame++;
      draw();
    }, FRAME_MS);
  } else if (!moving && timer !== undefined) {
    clearInterval(timer);
    timer = undefined;
  }
}

const dayLabel = (asOf: string) =>
  new Date(asOf).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' });

function describe({ asOf, wind, solar, carbon }: GridData) {
  const period = periodLabel(asOf);
  const say = (mw: number | null, capacityMw?: number | null) => {
    if (mw == null) return 'unavailable';
    const percent = ofCapacity(mw, capacityMw);
    return percent === null ? gigawatts(mw) : `${gigawatts(mw)} (${percent} of capacity)`;
  };
  hero.querySelector('[data-summary]')!.textContent =
    `GB grid, ${period.replace('–', ' to ')}: wind ${say(wind.mw, wind.capacityMw)}, curtailed ${say(wind.curtailedMw)}; ` +
    `solar ${say(solar.mw, solar.capacityMw)}. Solar figures can lag by half an hour.`;
  const live = isLive(asOf, Date.now());
  status.toggleAttribute('data-fresh', live);
  status.textContent = [
    // An older copy gets its date instead, so it cannot pass for current.
    ...(live ? ['Live GB grid', period] : ['GB grid', dayLabel(asOf), period]),
    carbon.gPerKwh == null ? '' : `${carbon.gPerKwh} gCO₂/kWh`,
  ]
    .filter(Boolean)
    .join(' · ');
}

hero.classList.add('is-live');
draw();

let resizing: number | undefined;
new ResizeObserver(() => {
  clearTimeout(resizing);
  resizing = window.setTimeout(draw, 150);
}).observe(hero);

new IntersectionObserver(([entry]) => {
  onScreen = entry!.isIntersecting;
  update();
}).observe(hero);

document.addEventListener('visibilitychange', update);
darkScheme.addEventListener('change', draw);
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) frame = 0;
  update();
  draw();
});

fetch('/api/grid')
  .then((res) => (res.ok ? (res.json() as Promise<GridData>) : Promise.reject(res.status)))
  .then((body) => {
    data = body;
    describe(body);
    draw();
    update();
  })
  // The empty drawing is the error state.
  .catch(() => {});
