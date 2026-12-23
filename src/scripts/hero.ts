import { dayCharts } from '../lib/day';
import { isDue, isLive, periodLabel } from '../lib/grid/period';
import type { GridData } from '../lib/grid/types';
import { gigawatts, ofCapacity, scene } from '../lib/scene';

const FRAME_MS = 90;
const CHECK_MS = 5 * 60 * 1000;
/** The CDN may answer with an old copy while it fetches a new one. */
const RETRY_MS = 15 * 1000;

const hero = document.querySelector<HTMLElement>('[data-hero]')!;
const layers = (['back', 'art', 'pan'] as const).map((name) => ({
  name,
  el: hero.querySelector<HTMLElement>(`[data-live] [data-layer="${name}"]`)!,
}));
const status = hero.querySelector<HTMLElement>('[data-status]')!;
const mobile = matchMedia('(max-width: 47.99rem)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const darkScheme = matchMedia('(prefers-color-scheme: dark)');
const roomy = matchMedia('(min-width: 75rem)');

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

/** Hourly bars, doubled where there is room, or two-hourly on narrow screens. */
function drawDay() {
  if (!data?.day) return;
  const end = new Date(Date.parse(data.asOf) + 30 * 60_000);
  const heading = isLive(data.asOf, Date.now())
    ? 'LAST 24 HOURS'
    : `24 HOURS TO ${dayLabel(end.toISOString()).toUpperCase()}`;
  const size = { halfHoursPerBar: mobile.matches ? 4 : 2, width: roomy.matches ? 2 : 1 };
  hero.querySelector('[data-day]')!.replaceChildren(
    ...[heading, ...dayCharts(data.day, size)].map((text) =>
      Object.assign(document.createElement('span'), { textContent: text }),
    ),
  );
}

/** The charts, in words, for screen readers. */
function describeDay(day: GridData['day'] | undefined) {
  const parts = (['wind', 'solar'] as const).flatMap((name) => {
    const values = day?.[name]?.filter((v): v is number => v != null);
    if (!values?.length) return [];
    const average = values.reduce((a, b) => a + b, 0) / values.length;
    return [`${name} averaged ${gigawatts(average)} and peaked at ${gigawatts(Math.max(...values))}`];
  });
  const carbon = day?.carbon?.filter((v): v is number => v != null);
  if (carbon?.length) parts.push(`carbon intensity ranged from ${Math.min(...carbon)} to ${Math.max(...carbon)} gCO₂/kWh`);
  return parts.length ? ` Over 24 hours, ${parts.join('; ')}.` : '';
}

function describe({ asOf, wind, solar, carbon }: GridData) {
  const period = periodLabel(asOf);
  const say = (mw: number | null, capacityMw?: number | null) => {
    if (mw == null) return 'unavailable';
    const percent = ofCapacity(mw, capacityMw);
    return percent === null ? gigawatts(mw) : `${gigawatts(mw)} (${percent} of capacity)`;
  };
  hero.querySelector('[data-summary]')!.textContent =
    `GB grid, ${period.replace('–', ' to ')}: wind ${say(wind.mw, wind.capacityMw)}, curtailed ${say(wind.curtailedMw)}; ` +
    `solar ${say(solar.mw, solar.capacityMw)}. Solar figures can lag by half an hour.` + describeDay(data!.day);
  const live = isLive(asOf, Date.now());
  status.toggleAttribute('data-fresh', live);
  status.textContent = [
    'Fig. 01',
    // An older copy gets its date instead, so it cannot pass for current.
    ...(live ? ['Live GB grid', period] : ['GB grid', dayLabel(asOf), period]),
    carbon.gPerKwh == null ? '' : `${carbon.gPerKwh}\u00a0gCO₂/kWh`,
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
for (const query of [mobile, roomy]) query.addEventListener('change', drawDay);
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) frame = 0;
  update();
  draw();
});

function show() {
  if (!data) return;
  describe(data);
  drawDay();
  draw();
  update();
}

const outOfDate = () => !data || data.stale || isDue(data.asOf, Date.now());

async function load() {
  try {
    // Revalidate, or the browser would hand back the copy it already has.
    const res = await fetch('/api/grid', { cache: 'no-cache' });
    if (res.ok) data = (await res.json()) as GridData;
  } catch {
    // Keep what is drawn: the empty drawing is the error state.
  }
  show();
}

let checking: number | undefined;
let retry: number | undefined;

/** Fetches only when a newer reading should exist, with one quick retry. */
async function refresh() {
  clearTimeout(retry);
  // Redraw first, so an old reading stops calling itself live.
  show();
  if (!outOfDate()) return;
  await load();
  if (data && isDue(data.asOf, Date.now())) retry = window.setTimeout(load, RETRY_MS);
}

/** Checks while the tab can be seen, and as soon as it comes back. */
function watch() {
  clearInterval(checking);
  clearTimeout(retry);
  if (document.hidden) return;
  checking = window.setInterval(refresh, CHECK_MS);
  refresh();
}

document.addEventListener('visibilitychange', watch);
watch();
