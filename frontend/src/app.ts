import worldUrl from './assets/world.bin?url';
import { flying, flyTo, glide, nudged, onPrepare, step, stop, tilt, zoomAt, zoomBy } from './camera.ts';
import { TRIPS } from './data/trips.ts';
import { $, calm, density, ease, narrow, small, warn, wide } from './dom.ts';
import { clamp, distance, type LonLat } from './globe/geo.ts';
import { Renderer } from './globe/renderer.ts';
import { drawSky } from './globe/sky.ts';
import { World } from './globe/world.ts';
import { arrange, COUNTRIES, countryOf, PLACES, type Country } from './places.ts';
import { onWake, redraw, S, view } from './state.ts';
import { finish, fold, snap, stepGenie, turnBack, unfold } from './ui/genie.ts';
import { focusRow, listen, markRow, roll, rowHasFocus, unroll } from './ui/list.ts';
import { aim, drawOverview, flatten, overviewAt } from './ui/overview.ts';
import { buildPins, placePins } from './ui/pins.ts';
import { chart } from './ui/spot.ts';
import { fill, refit } from './ui/window.ts';

const home = $('home'), globe = $<HTMLCanvasElement>('globe'), renderer = new Renderer(globe);
const zoomOut = $<HTMLButtonElement>('zout');

/* ---------- choosing ---------- */

const selected = () => (S.free ? '' : TRIPS[S.active].country);

function mark(i: number) {
  S.active = i; S.free = false;
  fill(() => openTrip(i, $('go')));
  renderer.light(TRIPS[i].country);
  unroll(countryOf(i));
  markRow();
  redraw();
}

/** Selects a trip: the globe turns to it and its window pours out. */
function pick(i: number) {
  if (S.busy || S.inBook) return;
  const fresh = S.free || i !== S.active, old = fresh ? snap() : null, back = turnBack(i);
  if (fresh) mark(i);
  if (fresh && !back) unfold(old);
  flyTo(i, 700);
}

/** Closes the trip: the globe goes back to the middle and turns. `stay` keeps the view for whoever moves it next. */
function release(stay = false) {
  if (S.free || S.busy || S.inBook) return;
  fold();
  S.free = true; S.over = false;
  stop(); markRow();
  if (!stay) {
    focusRow(S.active);
    if (S.zoom > 1.02) glide([-S.lon, -S.lat * 0.5], 1, 700);
  }
  redraw();
}

/** Goes close enough to see a country's places. */
function enter(c: Country) {
  if (S.busy || S.inBook) return;
  if (!S.free && countryOf(S.active) !== c) release(true);
  S.over = false;
  unroll(c);
  glide(c.at, c.zoom, 800);
}

async function openTrip(i: number, from: HTMLElement) {
  if (S.busy || S.inBook) return;
  S.busy = true;
  if (S.free || i !== S.active) mark(i);
  // the scrapbook and its fonts load the first time one is opened
  const book = import('./book/book.ts');
  try {
    await Promise.all([book, new Promise<void>((done) => flyTo(i, 550, true, done))]);
    (await book).openBook(i, PLACES[i].x, PLACES[i].y, () => {
      fill(() => openTrip(i, $('go'))); refit(); // photos may have been added
      flyTo(i, 800, false, () => { S.busy = false; });
      (from.isConnected ? from : $('go')).focus({ preventScroll: true });
    });
  } catch (e) {
    console.error(e);
    S.busy = false;
    warn('The scrapbook could not open. Check your connection and reload.');
    flyTo(i, 800);
  }
}

/* ---------- layout and drawing ---------- */

type Seat = [cx: number, cy: number, R: number];
/** When the side panels come or go the globe slides over instead of jumping: how far, and how much of it is done. */
let slip = 0, slid = 1, paneled = false;
let docked: Seat = [0, 0, 1], middle: Seat = [0, 0, 1];
function seat() {
  const k = ease(S.dock), at = (n: 0 | 1 | 2) => middle[n] + (docked[n] - middle[n]) * k;
  S.cx = at(0) + slip * (1 - ease(slid)); S.cy = at(1); S.R = at(2);
}

let cramped = false;
function layout() {
  const W = S.W = home.clientWidth, H = S.H = home.clientHeight;
  S.u = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
  finish();
  if (small() !== cramped) { cramped = !cramped; roll(cramped); }
  if (narrow()) {
    const h = H - 266;
    docked = [W / 2, 72 + h / 2, Math.min(W * 0.42, h / 2)];
    middle = [W / 2, (H + 50) / 2, Math.min(W * 0.42, (H - 130) / 2)];
  } else {
    // the globe fills the gap between the side panels
    const l = wide() ? $('desk').offsetWidth + 42 * S.u : 34, r = $('list').offsetLeft - 10, R = Math.min((H - 92) / 2, (r - l) / 2 - 20);
    docked = [(l + r) / 2, H / 2, R];
    middle = [clamp(W / 2, l + R + 20, Math.max(l + R + 20, r - R - 20)), H / 2, R];
  }
  docked[2] = Math.max(40, docked[2]); middle[2] = Math.max(40, middle[2]);
  S.edge = narrow() ? W : $('list').offsetLeft;
  const was = S.cx;
  slid = 1; seat();
  if (wide() !== paneled) { paneled = !paneled; if (was && !calm) { slip = was - S.cx; slid = 0; seat(); } }
  arrange(); refit(); markRow();
  renderer.ink = S.u;
  // on a large sharp monitor the globe is drawn a little coarser: memory grows with the square of this
  const most = Math.max(docked[2], middle[2]);
  renderer.resize(most, Math.min(density(), Math.max(1, 1200 / most)));
  redraw();
}

const centre = (): LonLat => [-S.lon, -S.lat];
onPrepare((at, zoom) => {
  const n = renderer.near;
  if (!n || n.country !== selected() || distance(n.at, at) > 0.02 || Math.abs(n.zoom / zoom - 1) > 0.2) renderer.focus(at, zoom, selected(), S.R);
});

/** Once the view rests, redraws the close-up if it no longer fits, or lets it go. Returns whether to ask again soon. */
function settle(now: number) {
  if (flying() || S.dragging || S.spinLon || S.spinLat) return false;
  const n = renderer.near;
  if (S.zoom < 1.5) { if (n && S.zoom < 1.02) renderer.unfocus(); return false; }
  if (now - nudged < 180) return true;
  const fits = n && (n.country === selected() || S.free) && S.zoom / n.zoom < 1.35 && S.zoom / n.zoom > 0.75
    && distance(n.at, centre()) < 0.9 / S.zoom;
  if (!fits) renderer.focus(centre(), S.zoom, selected(), S.R);
  return false;
}

let frame = 0, last = 0;
function tick(now: number) {
  frame = 0;
  const dt = last ? Math.min(50, now - last) : 16;
  let more = false;
  const to = S.free ? 0 : 1;
  if (S.dock !== to) {
    S.dock = calm ? to : clamp(S.dock + (to ? dt : -dt) / 450);
    seat(); more = true;
  }
  if (slid < 1) { slid = Math.min(1, slid + dt / 350); seat(); more = true; }
  if (step(now, dt)) more = true;
  if (settle(now)) more = true;

  drawSky();
  view.set(S.lon, S.lat, S.zoom);
  renderer.draw(view.m, S.R, S.zoom, !S.free);
  const o = renderer.offset;
  globe.style.transform = `translate(${S.cx - o}px,${S.cy - o}px)`;
  placePins();
  drawOverview();
  const out = S.zoom < 1.02;
  if (zoomOut.disabled !== out) zoomOut.disabled = out;
  if (stepGenie(dt)) more = true;

  last = more ? now : 0;
  if (more) redraw();
}
onWake(() => { frame ||= requestAnimationFrame(tick); });

/* ---------- input ---------- */

buildPins(
  (p) => { if (p.trip < 0) enter(p.country); else if (S.free || p.trip !== S.active) pick(p.trip); else openTrip(p.trip, p.el); },
  (p) => { if (p.trip >= 0) pick(p.trip); },
);
listen(
  (i) => { if (small()) roll(true); pick(i); },
  (c) => { if (narrow()) unroll(c); else enter(c); },
);

const onMap = (e: Event) => e.target === home || e.target === globe;
const onPin = (e: Event) => !!(e.target as Element).closest('#pins');
/** Where the drag was last. With two fingers down: the point between them, and how far apart they are. */
let from = { x: 0, y: 0, gap: 0, t: 0 };
const fingers = new Map<number, { x: number; y: number }>();
function hold() {
  const [a, b] = fingers.values();
  return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) } : { ...a, gap: 0 };
}
home.addEventListener('pointerdown', (e) => {
  if (e.isPrimary) fingers.clear(); // in case the last touch never told us it ended
  // a pinch may start on a pin; one finger there is a tap
  const pin = e.pointerType === 'touch' && onPin(e);
  if (!(onMap(e) || pin) || S.busy || e.button || fingers.size > 1) return;
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pin && fingers.size < 2) return;
  stop();
  S.dragging = true; from = { ...hold(), t: 0 };
  for (const id of fingers.keys()) home.setPointerCapture(id);
  home.classList.add('drag');
});
home.addEventListener('pointermove', (e) => {
  aim.on = onMap(e) || onPin(e); aim.x = e.clientX; aim.y = e.clientY;
  const finger = fingers.get(e.pointerId);
  if (finger) { finger.x = e.clientX; finger.y = e.clientY; }
  if (S.dragging && finger && !S.busy) {
    const now = hold(), k = 58 / S.R / S.zoom, dx = (now.x - from.x) * k, dy = (now.y - from.y) * k;
    S.lon += dx; tilt(-dy);
    if (now.gap) zoomAt(now.gap / from.gap, now.x, now.y);
    else { S.spinLon = dx; S.spinLat = -dy; }
    from = { ...now, t: performance.now() };
  } else if (!wide()) return; // nothing on screen shows the pointer's position
  redraw();
});
for (const n of ['pointerup', 'pointercancel'] as const) home.addEventListener(n, (e) => {
  if (!fingers.delete(e.pointerId) || !S.dragging) return;
  if (fingers.size) { from = { ...hold(), t: 0 }; return; } // one finger left: carry on dragging with it
  if (calm || performance.now() - from.t > 80) S.spinLon = S.spinLat = 0;
  S.dragging = false; home.classList.remove('drag');
  redraw();
});
home.addEventListener('wheel', (e) => {
  if (!onMap(e) && !onPin(e)) return;
  e.preventDefault();
  if (!S.busy) zoomAt(Math.exp(-clamp(e.deltaY, -60, 60) * (e.ctrlKey ? 0.012 : 0.004)), e.clientX, e.clientY);
}, { passive: false });
home.addEventListener('dblclick', (e) => { if (onMap(e) && !S.busy) zoomAt(2, e.clientX, e.clientY); });

// with a trip open and in sight, zoom in on it rather than on the middle of the view
$('zin').onclick = () => { if (!S.busy) zoomBy(2, !S.free && PLACES[S.active].up ? TRIPS[S.active].at : undefined); };
zoomOut.onclick = () => { if (!S.busy) zoomBy(0.5); };
$('mini').onclick = (e) => { if (!S.busy) glide(overviewAt(e), S.zoom, 900); };
$('fold').onclick = $('bar').ondblclick = () => release();

addEventListener('keydown', (e) => {
  if (S.inBook || S.busy) return;
  if (e.key === 'Escape') { if (S.free && S.zoom > 1.02) glide(centre(), 1, 900); else release(); return; }
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (!d || !TRIPS.length) return;
  const held = rowHasFocus(), n = TRIPS.length;
  pick(S.active < 0 ? (d > 0 ? 0 : n - 1) : (S.active + d + n) % n);
  if (held) focusRow(S.active);
});
addEventListener('resize', layout);
// a photo dropped outside a scrapbook would otherwise replace the page
for (const n of ['dragover', 'drop']) addEventListener(n, (e) => e.preventDefault());

/* ---------- start ---------- */

renderer.onrestore = redraw;
if (!renderer.works) warn('This browser cannot draw the globe. Use the trip list instead.');
layout();

export async function load() {
  const r = await fetch(worldUrl);
  if (!r.ok) throw new Error(`map: ${r.status}`);
  const world = new World(await r.arrayBuffer());
  renderer.load(world, COUNTRIES.map((c) => c.name));
  flatten(world);
  chart(world);
  redraw();
}
