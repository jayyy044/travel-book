import worldUrl from './assets/world.bin?url';
import { flying, flyTo, glide, nudged, onPrepare, step, stop, tilt, zoomAt, zoomBy } from './camera.ts';
import { countries, TRIPS, type Trip } from './data/trips.ts';
import { $, calm, density, ease, narrow, small, warn, wide } from './dom.ts';
import { clamp, distance, type LonLat } from './globe/geo.ts';
import { Renderer } from './globe/renderer.ts';
import { drawSky } from './globe/sky.ts';
import { World } from './globe/world.ts';
import { arrange, fit, groupOf, PLACES, sort, STOPS, visited, type Group } from './places.ts';
import { onWake, redraw, S, view } from './state.ts';
import { begin, cancel, draft, placeDraft, ready, seatCard, setup, tapped } from './ui/add.ts';
import { finish, fold, snap, stepGenie, turnBack, unfold } from './ui/genie.ts';
import { focusRow, listen, markRow, roll, rowHasFocus, unroll, write } from './ui/list.ts';
import { aim, drawOverview, flatten, overviewAt } from './ui/overview.ts';
import { buildPins, placePins } from './ui/pins.ts';
import { chart } from './ui/spot.ts';
import { fill, refit, shut } from './ui/window.ts';

const home = $('home'), globe = $<HTMLCanvasElement>('globe'), renderer = new Renderer(globe);
const zoomOut = $<HTMLButtonElement>('zout');

/* ---------- choosing ---------- */

const selected = () => draft.country || (S.free ? '' : countries(groupOf(S.active).trip).join('|'));
const show = () => fill(() => openTrip(S.active, $('go')), pick, () => edit(groupOf(S.active).trip));

function mark(i: number) {
  S.active = i; S.free = false;
  show();
  renderer.light(selected());
  unroll(groupOf(i));
  markRow();
  redraw();
}

/** Selects a stop: the globe turns to it and its trip's window pours out. */
function pick(i: number) {
  cancel();
  if (S.busy || S.inBook) return;
  if (!S.free && i !== S.active && groupOf(i) === groupOf(S.active) && !shut()) { // another stop of the open trip: same window
    finish(); mark(i); refit(); flyTo(i, 500);
    return;
  }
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

/** Opens a whole trip, from its one pin or its row. */
const enter = (g: Group) => pick(!S.free && g.stops.includes(S.active) ? S.active : g.stops[0]);

async function openTrip(i: number, from: HTMLElement) {
  if (S.busy || S.inBook) return;
  S.busy = true;
  if (S.free || i !== S.active) mark(i);
  // the scrapbook and its fonts load the first time one is opened
  const book = import('./book/book.ts');
  try {
    await Promise.all([book, new Promise<void>((done) => flyTo(i, 550, true, done))]);
    (await book).openBook(groupOf(i).trip, PLACES[i].x, PLACES[i].y, () => {
      show(); refit(); // photos may have been added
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
let slip: Seat = [0, 0, 0], slid = 1, paneled = false;
let docked: Seat = [0, 0, 1], middle: Seat = [0, 0, 1];
function seat() {
  const k = ease(S.dock), left = 1 - ease(slid), at = (n: 0 | 1 | 2) => middle[n] + (docked[n] - middle[n]) * k + slip[n] * left;
  S.cx = at(0); S.cy = at(1); S.R = at(2);
}

/** On a phone: the room over whatever sits along the bottom. */
function above(): Seat {
  const h = Math.max(140, S.H - (S.adding ? $('new').offsetHeight + 96 : 304));
  return [S.W / 2, 72 + h / 2, Math.min(S.W * 0.42, h / 2)];
}
/** Moves the globe out from under the card, or back. */
function lift() {
  if (!narrow()) return;
  const was: Seat = [S.cx, S.cy, S.R];
  docked = above(); slid = 1; seat();
  if (!calm) { slip = [was[0] - S.cx, was[1] - S.cy, was[2] - S.R]; slid = 0; seat(); }
  redraw();
}

let cramped = false;
function layout() {
  const W = S.W = home.clientWidth, H = S.H = home.clientHeight;
  S.u = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
  finish();
  if (small() !== cramped) { cramped = !cramped; roll(cramped); }
  if (narrow()) {
    docked = above();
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
  if (wide() !== paneled) { paneled = !paneled; if (was && !calm) { slip = [was - S.cx, 0, 0]; slid = 0; seat(); } }
  arrange(); refit(); markRow(); seatCard();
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
  const fits = n && (n.country === selected() || !selected()) && S.zoom / n.zoom < 1.35 && S.zoom / n.zoom > 0.75
    && distance(n.at, centre()) < 0.9 / S.zoom;
  if (!fits) renderer.focus(centre(), S.zoom, selected(), S.R);
  return false;
}

let frame = 0, last = 0;
function tick(now: number) {
  frame = 0;
  const dt = last ? Math.min(50, now - last) : 16;
  let more = false;
  const to = S.free && !S.adding ? 0 : 1;
  if (S.dock !== to) {
    S.dock = calm ? to : clamp(S.dock + (to ? dt : -dt) / 450);
    seat(); more = true;
  }
  if (slid < 1) { slid = Math.min(1, slid + dt / 350); seat(); more = true; }
  if (step(now, dt)) more = true;
  if (settle(now)) more = true;

  drawSky();
  view.set(S.lon, S.lat, S.zoom);
  renderer.draw(view.m, S.R, S.zoom, !!selected());
  const o = renderer.offset;
  globe.style.transform = `translate(${S.cx - o}px,${S.cy - o}px)`;
  placePins(); placeDraft();
  drawOverview();
  const out = S.zoom < 1.02;
  if (zoomOut.disabled !== out) zoomOut.disabled = out;
  if (stepGenie(dt)) more = true;

  last = more ? now : 0;
  if (more) redraw();
}
onWake(() => { frame ||= requestAnimationFrame(tick); });

/* ---------- input ---------- */

const pins = () => buildPins(
  (p) => { if (p.stop < 0) enter(p.group); else if (S.free || p.stop !== S.active) pick(p.stop); else openTrip(p.stop, p.el); },
  (p) => { if (p.stop >= 0) pick(p.stop); else enter(p.group); },
);
pins();
listen(
  (i) => { if (small()) roll(true); pick(i); },
  (g) => { if (small()) roll(true); enter(g); },
);

const onMap = (e: Event) => e.target === home || e.target === globe;
const onPin = (e: Event) => !!(e.target as Element).closest('#pins');
/** Where the drag was last. With two fingers down: the point between them, and how far apart they are. */
let from = { x: 0, y: 0, gap: 0, t: 0 };
/** Where a press began, to tell a click from a drag. */
let press = { x: 0, y: 0 };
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
  press = { x: e.clientX, y: e.clientY };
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
  if (S.adding && n === 'pointerup' && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6) { stop(); tapped(e.clientX, e.clientY); }
  redraw();
});
home.addEventListener('wheel', (e) => {
  if (!onMap(e) && !onPin(e)) return;
  e.preventDefault();
  if (!S.busy) zoomAt(Math.exp(-clamp(e.deltaY, -60, 60) * (e.ctrlKey ? 0.012 : 0.004)), e.clientX, e.clientY);
}, { passive: false });
home.addEventListener('dblclick', (e) => { if (onMap(e) && !S.busy && !S.adding) zoomAt(2, e.clientX, e.clientY); });

// with a trip open and in sight, zoom in on it rather than on the middle of the view
$('zin').onclick = () => { if (!S.busy) zoomBy(2, draft.at ?? (!S.free && PLACES[S.active].up ? STOPS[S.active].at : undefined)); };
zoomOut.onclick = () => { if (!S.busy) zoomBy(0.5); };
$('mini').onclick = (e) => { if (!S.busy) glide(overviewAt(e), S.zoom, 900); };
$('fold').onclick = $('bar').ondblclick = () => release();

addEventListener('keydown', (e) => {
  if (S.inBook || S.busy) return;
  if (S.adding) { if (e.key === 'Escape') cancel(); return; }
  if (e.key === 'Escape') { if (S.free && S.zoom > 1.02) glide(centre(), 1, 900); else release(); return; }
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (!d || !STOPS.length) return;
  const held = rowHasFocus(), n = STOPS.length;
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

/* ---------- adding a place ---------- */

let world: World | null = null;
$('plus').onclick = () => {
  if (S.busy || S.inBook || S.adding || !world) return;
  release(true); if (small()) roll(true); begin();
  if (S.zoom > 1.02) glide(centre(), 1, 600);
  redraw();
};
/** Opens a trip's card again, to add stops or change anything else. */
function edit(t: Trip) {
  if (S.busy || S.inBook || S.adding || !world) return;
  release(true); if (small()) roll(true); begin(t);
  redraw();
}
setup({
  lift,
  look: (at, zoom) => glide(at, zoom, 800),
  spot(stops, moved) {
    renderer.light(draft.country);
    const at = stops.at(-1)!.at, p = view.to(at);
    // come closer the first time; after that a pin that only moved leaves the view alone, unless it is near the edge
    if (moved && p.z > 0.75) renderer.unfocus();
    else if (stops.length > 1) { const f = fit(stops.map((s) => s.at)); glide(f.at, Math.min(f.zoom, 7), 700); }
    else glide(at, Math.max(S.zoom, 3), 700);
    redraw();
  },
  save(t, old) {
    finish();
    const when = (x: { when: string }) => Date.parse(`1 ${x.when}`), before = visited().join();
    if (old) TRIPS.splice(TRIPS.indexOf(old), 1);
    TRIPS.splice(TRIPS.filter((x) => when(x) <= when(t)).length, 0, t); // the list runs oldest to newest
    S.active = -1; S.free = true;
    sort(); write(); pins(); arrange();
    if (visited().join() !== before) { renderer.load(world!, visited()); flatten(world!); }
    renderer.unfocus();
    pick(STOPS.indexOf(t.stops[0]));
  },
  close() {
    $('plus').focus({ preventScroll: true });
    glide([-S.lon, -S.lat * 0.5], 1, 700);
  },
});

export async function load() {
  const r = await fetch(worldUrl);
  if (!r.ok) throw new Error(`map: ${r.status}`);
  world = new World(await r.arrayBuffer());
  renderer.load(world, visited());
  flatten(world);
  chart(world); ready(world);
  redraw();
}
