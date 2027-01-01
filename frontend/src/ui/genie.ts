import { flying, progress } from '../camera.ts';
import { $, calm, density, smooth } from '../dom.ts';
import { clamp } from '../globe/geo.ts';
import { PLACES } from '../places.ts';
import { redraw, S } from '../state.ts';
import { box, setShut, shut, win } from './window.ts';

// The window is painted to a picture, then bent slice by slice through a funnel whose mouth sits on the place.
// The full-screen canvas this needs exists only while something is moving.
type Picture = { canvas: HTMLCanvasElement; d: number; w: number; h: number };
type Pour = { trip: number; picture: Picture; open: boolean; ms: number; /** 0 open window, 1 swallowed */ p: number; sideways: boolean; then?: () => void };

const canvas = $<HTMLCanvasElement>('genie'), g = canvas.getContext('2d')!;
let pour: Pour | null = null;
/** A window that should pour out once its place has come round. */
let waiting: { trip: number; now: boolean } | null = null;

const NAVY = '#15246e', PAPER = '#f5f7f4';

/** Draws the window as it looks now. */
function picture(): Picture {
  const d = density(), o = win.getBoundingClientRect(), w = o.width, h = o.height;
  const c = document.createElement('canvas'), x = c.getContext('2d')!;
  c.width = (w + 6) * d; c.height = (h + 6) * d; x.scale(d, d);
  type Box = [number, number, number, number];
  const at = (e: Element): Box => { const r = e.getBoundingClientRect(); return [r.left - o.left, r.top - o.top, r.width, r.height]; };
  const frame = (r: Box, colour: string) => { x.fillStyle = NAVY; x.fillRect(...r); x.fillStyle = colour; x.fillRect(r[0] + 2, r[1] + 2, r[2] - 4, r[3] - 4); };
  x.fillStyle = NAVY; x.fillRect(5, 5, w, h);
  frame([0, 0, w, h], PAPER);
  const bar = at($('bar')), fold = at($('fold')), title = at($('bar').querySelector('b')!), go = at($('go'));
  x.fillStyle = NAVY; x.fillRect(0, bar[1] + bar[3] - 2, w, 2);
  for (let i = 0; i < 4; i++) {
    const y = bar[1] + bar[3] / 2 - 8 + i * 4, l = fold[0] + fold[2] + 8, r = title[0] + title[2] + 8;
    x.fillRect(l, y, title[0] - 8 - l, 2); x.fillRect(r, y, w - 10 - r, 2);
  }
  frame(fold, PAPER); x.fillStyle = NAVY; x.fillRect(fold[0] + 4, fold[1] + fold[3] / 2 - 1, fold[2] - 8, 2);
  x.fillRect(go[0] + 3, go[1] + 3, go[2], go[3]);
  for (const e of $('info').querySelectorAll<HTMLElement>('*')) { // whatever has a box: colour, border, little map
    const r = at(e), k = getComputedStyle(e), fill = k.backgroundColor, clear = fill === 'rgba(0, 0, 0, 0)', line = parseFloat(k.borderTopWidth);
    if (!r[2]) continue;
    if (line) frame(r, clear ? PAPER : fill); else if (!clear) { x.fillStyle = fill; x.fillRect(...r); }
    if (e instanceof HTMLCanvasElement) { x.imageSmoothingEnabled = false; x.drawImage(e, r[0] + line, r[1] + line, r[2] - line * 2, r[3] - line * 2); }
  }
  const texts = document.createTreeWalker(win, NodeFilter.SHOW_TEXT), range = document.createRange();
  for (let n: Node | null; (n = texts.nextNode());) {
    const text = (n as Text).data;
    if (!text.trim()) continue;
    const k = getComputedStyle(n.parentElement!), end = n.parentElement!.getBoundingClientRect().bottom;
    x.font = `${k.fontWeight} ${k.fontSize} ${k.fontFamily}`; x.fillStyle = k.color;
    for (const word of text.matchAll(/\S+/g)) { // one at a time, since long text wraps
      range.setStart(n, word.index); range.setEnd(n, word.index + word[0].length);
      const r = range.getBoundingClientRect();
      if (r.width && r.top + r.height / 2 < end) x.fillText(word[0], r.left - o.left, r.top - o.top + x.measureText('x').fontBoundingBoxAscent);
    }
  }
  return { canvas: c, d, w: w + 6, h: h + 6 };
}
const drop = (p?: Picture) => { if (p) p.canvas.width = p.canvas.height = 0; };

function bend({ picture: { canvas: img, d, w, h }, p, trip, sideways }: Pour) {
  const b = box(), { x, y } = PLACES[trip], to = sideways ? x : y, across = sideways ? y : x;
  const start = sideways ? b[0] : b[1], side = sideways ? b[1] : b[0], length = sideways ? w : h, width = sideways ? h : w;
  const first = to < start + length / 2, near = first ? start : start + length, far = first ? start + length : start;
  const pinch = smooth(clamp(p / 0.42)), lead = near + (to - near) * smooth(clamp(p / 0.5)), tail = far + (to - far) * smooth(clamp((p - 0.26) / 0.74));
  const span = to - far || 1, n = Math.ceil(length), s = canvas.width / S.W;
  g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, S.W, S.H);
  for (let k = 0; k < n; k++) {
    const a = lead + (tail - lead) * k / n, z = lead + (tail - lead) * (k + 1) / n;
    const u = smooth(clamp((((a + z) / 2 - far) / span - 0.06) / 0.68)) * pinch;
    const lo = side + (across - 5 - side) * u, hi = side + width + (across + 5 - side - width) * u;
    const src = (first ? k : n - 1 - k) * d, at = Math.min(a, z), thick = Math.abs(z - a) + 0.7;
    if (sideways) g.drawImage(img, src, 0, d, img.height, at, lo, thick, hi - lo);
    else g.drawImage(img, 0, src, img.width, d, lo, at, hi - lo, thick);
  }
}

function begin(trip: number, pic: Picture, open: boolean, ms: number, then?: () => void) {
  drop(pour?.picture);
  const b = box(), t = PLACES[trip];
  if (!canvas.width) { const d = density(); canvas.width = S.W * d; canvas.height = S.H * d; }
  pour = {
    trip, picture: pic, open, ms, then, p: pour?.trip === trip ? pour.p : open ? 1 : 0,
    sideways: Math.max(b[0] - t.x, t.x - b[0] - b[2]) >= Math.max(b[1] - t.y, t.y - b[1] - b[3]),
  };
  redraw();
}
function rest() { drop(pour?.picture); pour = null; canvas.width = canvas.height = 0; }

/** A picture of the open window, to send off before its contents change. */
export const snap = () => (shut() || calm ? null : { trip: S.active, picture: picture() });
export type Snap = ReturnType<typeof snap>;

/** Pours the window out of the selected place, first sending the old one home. `now`: the place is already in view. */
export function unfold(now: boolean, old: Snap) {
  if (calm) return setShut(false);
  setShut(true);
  waiting = { trip: S.active, now };
  if (old) begin(old.trip, old.picture, false, 300);
  else if (pour?.open) { pour.open = false; pour.then = undefined; } // picked again before the last one was out
  redraw();
}

/** Sends the window back into its place. */
export function fold() {
  const old = snap();
  waiting = null;
  setShut(true);
  if (pour) { pour.open = false; pour.ms = 660; pour.then = undefined; } else if (old) begin(old.trip, old.picture, false, 660);
}

/** Turns a closing window round if it belongs to this trip. */
export function turnBack(trip: number) {
  if (!S.free || pour?.trip !== trip) return false;
  pour.open = true; pour.then = () => setShut(false);
  return true;
}

/** Jumps to the end, for when the page changes size under it. */
export function finish() {
  if (waiting || pour?.open) setShut(false);
  waiting = null; rest();
}

/** Moves one frame on. Returns whether there is more to come. */
export function stepGenie(dt: number) {
  if (waiting && !pour && PLACES[waiting.trip].up && (!flying() || (waiting.now && S.zoom < 1.05) || progress() > (S.zoom > 1.05 ? 0.8 : 0.5))) {
    const { trip } = waiting; waiting = null;
    begin(trip, picture(), true, 780, () => setShut(false));
  }
  // the turn was cut short, so its place may never come round: show the window without the show
  if (waiting && !pour && !flying()) { waiting = null; setShut(false); }
  if (pour) {
    pour.p = clamp(pour.p + (pour.open ? -1 : 1) * dt / pour.ms);
    if (pour.p === (pour.open ? 0 : 1)) { const { then } = pour; rest(); then?.(); } else bend(pour);
  }
  return !!(pour || waiting);
}
