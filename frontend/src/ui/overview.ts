import { countries } from '../data/trips.ts';
import { $, wide } from '../dom.ts';
import { clamp, format } from '../globe/geo.ts';
import type { World } from '../globe/world.ts';
import { groupOf, STOPS, visited } from '../places.ts';
import { S, view } from '../state.ts';

const W = 200, H = 80, NORTH = 84, STEP = 360 / W; // the empty ends of the world are left off
const mini = $<HTMLCanvasElement>('mini'), x = mini.getContext('2d')!;
const centre = $('pc'), pointer = $('pp');
/** Pointer position over the globe, or null. */
export const aim = { x: 0, y: 0, on: false };

/** What each pixel is: 0 sea, 1 land, and from 2 up a visited country. */
const kind = new Uint8Array(W * H), image = x.createImageData(W, H), ink = new Uint32Array(image.data.buffer);
const ink32 = (r: number, g: number, b: number) => (0xff000000 | b << 16 | g << 8 | r) >>> 0;
// sea, land, visited, chosen: first as the globe shows them, then dimmed for the far side
const INKS = [[61, 138, 161], [245, 247, 244], [238, 162, 175], [201, 160, 220]];
const NEAR = INKS.map(([r, g, b]) => ink32(r, g, b)), BACK = INKS.map(([r, g, b]) => ink32(r * 0.5 + 8, g * 0.5 + 14, b * 0.5 + 44));
let ready = false, drawn = '';

/** Works out the little map once. */
export function flatten(world: World) {
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d', { willReadFrequently: true })!, win = { west: -180, north: NORTH, scale: 1 / STEP, w: W, h: H };
  ['land' as const, ...visited().map((country) => ({ country }))].forEach((what, n) => {
    c.clearRect(0, 0, W, H); c.beginPath(); world.trace(c, what, win, true); c.fill();
    const d = c.getImageData(0, 0, W, H).data;
    for (let k = 0; k < kind.length; k++) if (d[k * 4 + 3] > 110) kind[k] = n + 1;
  });
  ready = true; drawn = '';
}

const px = (lon: number) => Math.round((lon + 180) / STEP), py = (lat: number) => Math.round((NORTH - lat) / STEP);
const say = (el: HTMLElement, s: string) => { if (el.textContent !== s) el.textContent = s; };

export function drawOverview() {
  if (!wide()) return;
  const now = [S.lon.toFixed(1), S.lat.toFixed(1), S.zoom.toFixed(2), S.free, S.active].join();
  if (ready && now !== drawn) {
    drawn = now;
    // the part of the world the globe is showing is lit, the rest is in the dark
    const RAD = Math.PI / 180, sin = Math.sin(-S.lat * RAD), cos = Math.cos(S.lat * RAD), reach = Math.cos(Math.PI / 2 / Math.min(S.zoom, 5)); // never too small to see
    const chosen = S.free ? [] : countries(groupOf(S.active).trip).map((c) => visited().indexOf(c) + 2);
    for (let Y = 0, k = 0; Y < H; Y++) {
      const lat = (NORTH - (Y + 0.5) * STEP) * RAD, a = Math.sin(lat) * sin, b = Math.cos(lat) * cos;
      for (let X = 0; X < W; X++, k++) {
        const is = kind[k];
        ink[k] = (a + b * Math.cos(((X + 0.5) * STEP - 180 + S.lon) * RAD) > reach ? NEAR : BACK)[chosen.includes(is) ? 3 : Math.min(is, 2)];
      }
    }
    x.putImageData(image, 0, 0);
    // rims first, so places close together share one
    const dots = (size: number, colour: (on: boolean) => string) => STOPS.forEach((t, i) => {
      const on = !S.free && i === S.active, n = size + (on ? 2 : 0);
      x.fillStyle = colour(on); x.fillRect(px(t.at[0]) - (n >> 1), py(t.at[1]) - (n >> 1), n, n);
    });
    dots(5, () => '#15246e'); dots(3, () => '#f5450d');
  }
  say(centre, format(-((S.lon % 360 + 540) % 360 - 180), -S.lat));
  const r = S.R, hit = aim.on && Math.hypot(aim.x - S.cx, aim.y - S.cy) < S.R && view.from((aim.x - S.cx) / r, (S.cy - aim.y) / r);
  say(pointer, hit ? format(view.lon, view.lat) : 'off map');
}

/** The place under a click on the overview. */
export function overviewAt(e: MouseEvent): [number, number] {
  const r = mini.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * 360 - 180, NORTH - (e.clientY - r.top) / r.height * H * STEP].map((v, k) => (k ? clamp(v, -60, 60) : v)) as [number, number];
}
