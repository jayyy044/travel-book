import { TRIPS } from '../data/trips.ts';
import { $, wide } from '../dom.ts';
import { clamp, format } from '../globe/geo.ts';
import type { World } from '../globe/world.ts';
import { S, view } from '../state.ts';

const W = 100, H = 50, mini = $<HTMLCanvasElement>('mini'), x = mini.getContext('2d')!;
const centre = $('pc'), pointer = $('pp');
let land: HTMLCanvasElement | null = null;
/** Pointer position over the globe, or null. */
export const aim = { x: 0, y: 0, on: false };

/** Chunky one-ink land, kept as a tiny picture. */
export function flatten(world: World) {
  land = document.createElement('canvas'); land.width = W; land.height = H;
  const c = land.getContext('2d', { willReadFrequently: true })!;
  c.beginPath(); world.trace(c, 'land', { west: -180, north: 90, scale: W / 360, w: W, h: H }, true); c.fill();
  const px = c.getImageData(0, 0, W, H), d = px.data;
  for (let k = 0; k < W * H; k++) {
    const on = d[k * 4 + 3] > 110, odd = (k % W + (k / W | 0)) % 2;
    d.set(!on ? [0, 0, 0, 0] : odd ? [41, 71, 209, 255] : [150, 165, 232, 255], k * 4);
  }
  c.putImageData(px, 0, 0);
}

const px = (lon: number) => Math.round((lon + 180) / 3.6), py = (lat: number) => Math.round((90 - lat) / 3.6);
const say = (el: HTMLElement, s: string) => { if (el.textContent !== s) el.textContent = s; };

export function drawOverview() {
  if (!wide()) return;
  x.fillStyle = '#f5f7f4'; x.fillRect(0, 0, W, H);
  if (land) x.drawImage(land, 0, 0);
  // the edge of what the globe is showing
  const rim = Math.min(0.9976, 1 / Math.max(1, S.zoom));
  x.fillStyle = '#2947d1';
  for (let k = 0; k < 120; k++) {
    const a = k * Math.PI / 60;
    if (view.from(Math.cos(a) * rim, Math.sin(a) * rim)) x.fillRect(px(view.lon), py(view.lat), 1, 1);
  }
  TRIPS.forEach((t, i) => {
    x.fillStyle = !S.free && i === S.active ? '#f5450d' : '#ffd21f';
    x.fillRect(Math.round((t.at[0] + 180) / 3.6 - 1.5), Math.round((90 - t.at[1]) / 3.6 - 1.5), 3, 3);
  });
  view.from(0, 0);
  const X = px(view.lon), Y = py(view.lat);
  x.fillStyle = '#15246e';
  x.fillRect(X - 4, Y, 3, 1); x.fillRect(X + 2, Y, 3, 1); x.fillRect(X, Y - 4, 1, 3); x.fillRect(X, Y + 2, 1, 3);
  say(centre, format(view.lon, view.lat));
  const r = S.R * S.zoom, hit = aim.on && Math.hypot(aim.x - S.cx, aim.y - S.cy) < S.R && view.from((aim.x - S.cx) / r, (S.cy - aim.y) / r);
  say(pointer, hit ? format(view.lon, view.lat) : 'off map');
}

/** The place under a click on the overview. */
export function overviewAt(e: MouseEvent): [number, number] {
  const r = mini.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * 360 - 180, (90 - (e.clientY - r.top) / r.height * 180) * 0.9].map((v, k) => (k ? clamp(v, -60, 60) : v)) as [number, number];
}
