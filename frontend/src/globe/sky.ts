import { STARS } from '../data/stars.ts';
import { $, density, smooth } from '../dom.ts';
import { S } from '../state.ts';

const canvas = $<HTMLCanvasElement>('sky'), x = canvas.getContext('2d', { alpha: false })!;
const RAD = Math.PI / 180, TAU = 2 * Math.PI;
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const rgb = (hex: string) => { const n = parseInt(hex, 16); return (0xff000000 | (n & 255) << 16 | (n & 0xff00) | n >> 16) >>> 0; };
const TONE = ['0e1850', '142064', '1c2c80', '263a9c'].map(rgb);
const DIM = ['3d55bd', '6c84e6', 'b4c2f6', 'f5f7f4'].map(rgb), WARM = rgb('ffdf8a'), GOLD = rgb('ffd21f');

// The sky is laid flat around the globe, north in the middle. Distances are in globe radii.
const ACROSS = 4096, DOWN = 320, FAR = 4.5;
const decAt = (q: number) => 50 - (q - 1.09) * 62, out = (dec: number) => 1.09 + (50 - dec) / 62;
const GRAIN = Float32Array.from({ length: 65536 }, rnd);
const noise = (X: number, Y: number) => {
  const i = Math.floor(X), j = Math.floor(Y), f = smooth(X - i), g = smooth(Y - j), at = (a: number, b: number) => GRAIN[(a & 255) + (b & 255) * 256];
  return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
};
const cloud = (X: number, Y: number) => noise(X, Y) * 0.5 + noise(X * 2.1 + 9, Y * 2.1) * 0.28 + noise(X * 4.3, Y * 4.3 + 5) * 0.22;
/** How bright the Milky Way is at an angle and distance, 0-1. */
const milk = (a: number, q: number) => {
  const dec = decAt(q) * RAD, ra = a - 192.86 * RAD, g = 27.13 * RAD;
  const b = Math.asin(Math.sin(dec) * Math.sin(g) + Math.cos(dec) * Math.cos(g) * Math.cos(ra)) / RAD;
  const X = Math.cos(a) * q + 40, Y = Math.sin(a) * q + 40, n = cloud(X * 3.2, Y * 3.2), m = cloud(X * 5 + 70, Y * 5);
  const band = Math.exp(-((b + (n - 0.5) * 14) ** 2) / 130), rift = Math.exp(-((b - 1 + (m - 0.5) * 16) ** 2) / 9);
  return Math.max(0, band * (0.25 + n * 1.15) - rift * 0.5 * band + Math.max(0, n - 0.56) * 0.5);
};
const MAP = new Uint8Array(ACROSS * DOWN);
for (let j = 0; j < DOWN; j++) { // worked out at every fourth step, blended between
  const at = (i: number) => Math.min(255, milk(i % ACROSS / ACROSS * TAU, 1 + j / DOWN * (FAR - 1)) * 200);
  for (let i = 0, a = at(0); i < ACROSS; i += 4) {
    const b = at(i + 4);
    for (let k = 0; k < 4; k++) MAP[j * ACROSS + i + k] = a + (b - a) * k / 4;
    a = b;
  }
}
/** Small stars, crowding where the Milky Way is bright: angle, distance, tint. Most are faint. */
const FIELD: [number, number, number][] = [];
while (FIELD.length < 6000) {
  const a = rnd() * TAU, q = Math.sqrt(1 + rnd() * (FAR * FAR - 1)), s = rnd();
  if (rnd() < 0.07 + milk(a, q) ** 1.5) FIELD.push([a, q, s > 0.985 ? WARM : DIM[s < 0.55 ? 0 : s < 0.85 ? 1 : s < 0.96 ? 2 : 3]]);
}
const BAYER = Uint8Array.from({ length: 64 }, (_, n) => { let v = 0, X = n & 7, Y = n >> 3; for (let b = 0; b < 3; b++) v = v << 2 | ((X ^ Y) >> b & 1) << 1 | (Y >> b & 1); return v; });

let key = '', image: ImageData, px: Uint32Array, cell: Uint32Array, laid = '';
/** Draws the sky in big square pixels. It turns as the globe does, and is left alone while nothing moves. */
export function drawSky() {
  const shift = Math.round(S.lon * 0.3 / 360 * ACROSS), turn = shift / ACROSS * TAU;
  const k = [S.W, S.H, S.cx.toFixed(1), S.cy.toFixed(1), S.R.toFixed(1), shift].join();
  if (k === key) return;
  key = k;
  const d = density(), p = Math.max(1, Math.round(1.6 * S.u * d)) / d, w = Math.ceil(S.W / p), h = Math.ceil(S.H / p);
  if (canvas.width !== w || canvas.height !== h || !image) {
    canvas.width = w; canvas.height = h; canvas.style.width = `${w * p}px`; canvas.style.height = `${h * p}px`;
    image = x.createImageData(w, h); px = new Uint32Array(image.data.buffer); cell = new Uint32Array(w * h); laid = '';
  }
  const cx = S.cx / p, cy = S.cy / p, R = S.R / p, place = [w, h, cx, cy, R].join();
  if (place !== laid) { // where each pixel looks on the map; 0 is behind the globe
    laid = place;
    for (let Y = 0, n = 0; Y < h; Y++) for (let X = 0; X < w; X++, n++) {
      const q = Math.hypot(X - cx, Y - cy) / R;
      cell[n] = q < 0.99 ? 0 : 1 + Math.min(DOWN - 1, Math.max(0, (q - 1) / (FAR - 1) * DOWN | 0)) * ACROSS + ((Math.atan2(Y - cy, X - cx) / TAU + 1) * ACROSS & ACROSS - 1);
    }
  }
  for (let Y = 0, n = 0; Y < h; Y++) for (let X = 0; X < w; X++, n++) {
    const c = cell[n]; if (!c) continue;
    const at = c - 1, v = MAP[(at & ~(ACROSS - 1)) | (at - shift & ACROSS - 1)];
    px[n] = TONE[Math.min(3, v / 85 + BAYER[(Y & 7) << 3 | X & 7] / 64 | 0)];
  }
  const dot = (X: number, Y: number, c: number) => { if (X >= 0 && Y >= 0 && X < w && Y < h) px[Y * w + X] = c; };
  for (const [a, q, c] of FIELD) dot(Math.round(cx + Math.cos(a + turn) * q * R), Math.round(cy + Math.sin(a + turn) * q * R), c);
  for (const [ra, dec, mag] of STARS) {
    // the real bright stars: a point whose arms fade out, longer for brighter ones, and a glint as the sky turns
    const a = ra * 15 * RAD + turn, q = out(dec) * R, X = Math.round(cx + Math.cos(a) * q), Y = Math.round(cy + Math.sin(a) * q);
    const big = mag < 1.3, arm = (big ? 3 : mag < 2.3 ? 2 : mag < 3.2 ? 1 : 0) + (big && Math.sin(turn * 60 + ra * 9) > 0.55 ? 1 : 0), core = mag < 0.6 ? GOLD : DIM[3];
    for (let i = arm; i > 0; i--) { const c = i === arm ? DIM[1] : i === arm - 1 && arm > 2 ? DIM[2] : core; dot(X + i, Y, c); dot(X - i, Y, c); dot(X, Y + i, c); dot(X, Y - i, c); }
    if (big) for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) dot(X + i, Y + j, DIM[1]);
    dot(X, Y, core);
  }
  x.putImageData(image, 0, 0);
}
