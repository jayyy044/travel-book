import type { LonLat } from './geo.ts';

type Range = [from: number, to: number];
type Header = { coast: Range; border: Range; land: Range; countries: Record<string, Range>; pieces: number; points: number };
type Path = Pick<CanvasRenderingContext2D, 'moveTo' | 'lineTo' | 'closePath'>;

/** A flat window onto the map: `scale` pixels per degree, with (west, north) at the top left. */
export type Window = { west: number; north: number; scale: number; w: number; h: number };

const LON = 180 / 32767, LAT = 90 / 32767;

/** The world's outlines, read straight from world.bin. See scripts/build-world.mjs for the layout. */
export class World {
  readonly header: Header;
  private starts: Uint32Array;
  private boxes: Int16Array;
  private coords: Int16Array;

  constructor(file: ArrayBuffer) {
    const size = new DataView(file).getUint32(0, true);
    this.header = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size))) as Header;
    const { pieces, points } = this.header;
    let at = 4 + size;
    this.starts = new Uint32Array(file, at, pieces + 1); at += (pieces + 1) * 4;
    this.boxes = new Int16Array(file, at, pieces * 4); at += pieces * 8;
    const c = this.coords = new Int16Array(file, at, points * 2);
    for (let i = 2; i < c.length; i++) c[i] += c[i - 2]; // stored as steps
  }

  has(country: string) { return country in this.header.countries; }

  /** Edges of the biggest piece of a country around a place: [west, south, east, north]. */
  box(country: string, [lon, lat]: LonLat) {
    const [from, to] = this.header.countries[country] ?? [0, 0];
    let best: number[] | null = null, most = 0;
    for (let p = from; p < to; p++) {
      const [w, s, e, n] = this.boxes.subarray(p * 4, p * 4 + 4), b = [w * LON, s * LAT, e * LON, n * LAT], size = (b[2] - b[0]) * (b[3] - b[1]);
      if (size > most && lon >= b[0] - 1 && lon <= b[2] + 1 && lat >= b[1] - 1 && lat <= b[3] + 1) { best = b; most = size; }
    }
    return best;
  }

  /** Middle and size, in degrees, of a country's biggest piece. */
  middle(country: string): { at: LonLat; size: number } {
    const [from, to] = this.header.countries[country];
    let at: LonLat = [0, 0], size = 0;
    for (let p = from; p < to; p++) {
      const [w, s, e, n] = this.boxes.subarray(p * 4, p * 4 + 4), a = (e - w) * LON, b = (n - s) * LAT;
      if (Math.max(a, b) > size) { size = Math.max(a, b); at = [(w + e) / 2 * LON, (s + n) / 2 * LAT]; }
    }
    return { at, size };
  }

  /** Adds outlines to a path. Skips whatever cannot show, and points too close together to matter. */
  trace(x: Path, what: 'coast' | 'border' | 'land' | { country: string }, win: Window, close: boolean) {
    const range = typeof what === 'string' ? this.header[what] : this.header.countries[what.country];
    if (!range) return;
    // a window that crosses the date line sees the map a second time
    for (const shift of [-360, 0, 360]) this.copy(x, range, win, shift, close);
  }

  private copy(x: Path, [from, to]: Range, { west, north, scale, w, h }: Window, shift: number, close: boolean) {
    const { starts, boxes, coords } = this, pad = 12, kx = LON * scale, ky = -LAT * scale;
    const ox = (shift - west) * scale, oy = north * scale;
    for (let p = from; p < to; p++) {
      const b = p * 4;
      if (boxes[b] * kx + ox > w + pad || boxes[b + 2] * kx + ox < -pad || boxes[b + 3] * ky + oy > h + pad || boxes[b + 1] * ky + oy < -pad) continue;
      const end = starts[p + 1] - 1;
      let i = starts[p], px = coords[i * 2] * kx + ox, py = coords[i * 2 + 1] * ky + oy, side = where(px, py, w, h, pad);
      x.moveTo(px, py);
      let heldX = 0, heldY = 0, held = false;
      for (i++; i <= end; i++) {
        const nx = coords[i * 2] * kx + ox, ny = coords[i * 2 + 1] * ky + oy, s = where(nx, ny, w, h, pad);
        // a run that stays beyond one edge collapses to its last point: fills keep their shape, lines stay hidden
        if (i < end && ((s & side) || (!s && Math.abs(nx - px) + Math.abs(ny - py) < 0.4))) {
          if (s & side) { side &= s; heldX = nx; heldY = ny; held = true; }
          continue;
        }
        if (held) { x.lineTo(heldX, heldY); held = false; }
        x.lineTo(nx, ny);
        px = nx; py = ny; side = s;
      }
      if (close) x.closePath();
    }
  }
}

const where = (x: number, y: number, w: number, h: number, pad: number) =>
  (x < -pad ? 1 : 0) | (x > w + pad ? 2 : 0) | (y < -pad ? 4 : 0) | (y > h + pad ? 8 : 0);

export const centred = (at: LonLat, span: number, px: number): Window =>
  ({ west: at[0] - span / 2, north: at[1] + span / 2, scale: px / span, w: px, h: px });
