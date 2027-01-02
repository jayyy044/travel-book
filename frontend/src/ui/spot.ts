import { TRIPS } from '../data/trips.ts';
import { clamp } from '../globe/geo.ts';
import type { World } from '../globe/world.ts';
import { S } from '../state.ts';

const W = 72, H = 48;
const SEA = [61, 138, 161], FOAM = [106, 176, 191], LAND = [245, 247, 244], HERE = [245, 69, 13], CHOSEN = [201, 160, 220], INK = [21, 36, 110];
let world: World | null = null;
export const chart = (w: World) => { world = w; drawSpot(); };

/** The selected trip's country as a chunky little map, with cross hairs on the place. */
export function drawSpot() {
  const canvas = document.querySelector<HTMLCanvasElement>('#spot');
  if (!canvas || !world) return;
  const { at, country } = TRIPS[S.active], x = canvas.getContext('2d', { willReadFrequently: true })!;
  // the whole country if it fits in 50 degrees, else the area around the place
  const box = world.box(country, at), fits = box && box[2] - box[0] < 50 && box[3] - box[1] < 50;
  const [l, b, r, t] = fits ? box : [at[0] - 12, at[1] - 8, at[0] + 12, at[1] + 8];
  const mid = [(l + r) / 2, (b + t) / 2], squash = Math.max(0.2, Math.cos(mid[1] * Math.PI / 180));
  const scale = Math.min(W / squash / Math.max(4, r - l), H / Math.max(3, t - b)) / 1.25, w = W / squash;
  const view = { west: mid[0] - w / scale / 2, north: mid[1] + H / scale / 2, scale, w, h: H };
  x.setTransform(squash, 0, 0, 1, 0, 0);
  x.fillStyle = '#000'; x.fillRect(0, 0, w, H);
  for (const [what, colour] of [['land', '#f00'], [{ country }, '#0f0']] as const) {
    x.beginPath(); world.trace(x, what, view, true); x.fillStyle = colour; x.fill();
  }
  const px = x.getImageData(0, 0, W, H), d = px.data, kind = new Uint8Array(W * H);
  for (let k = 0; k < kind.length; k++) kind[k] = d[k * 4 + 1] > 110 ? 2 : d[k * 4] > 110 ? 1 : 0;
  const X = clamp(Math.round((at[0] - view.west) * scale * squash), 3, W - 4), Y = clamp(Math.round((view.north - at[1]) * scale), 3, H - 4);
  for (let k = 0; k < kind.length; k++) {
    const cx = k % W, cy = k / W | 0, me = kind[k], near = Math.max(Math.abs(cx - X), Math.abs(cy - Y));
    const edge = me && ((cx && kind[k - 1] < me) || (cx < W - 1 && kind[k + 1] < me) || (cy && kind[k - W] < me) || (cy < H - 1 && kind[k + W] < me));
    const hair = (cx === X || cy === Y) && near > 4 && near % 3;
    const c = near < 2 ? HERE : near === 2 ? LAND : near === 3 || hair || edge ? INK
      : me === 2 ? CHOSEN : me ? LAND : cx % 2 && cy % 2 ? FOAM : SEA;
    d.set([...c, 255], k * 4);
  }
  x.putImageData(px, 0, 0);
}
