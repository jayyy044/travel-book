/** Longitude, latitude in degrees. */
export type LonLat = [number, number];

const RAD = Math.PI / 180;
/** The globe leans a little, like one on a desk. */
export const TILT = -10;

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Shortest way round, in degrees, -180 to 180. */
export const turn = (deg: number) => ((deg % 360) + 540) % 360 - 180;

/**
 * How the globe is turned. `m` maps a point on the unit sphere to the screen: right, up, towards you.
 * Zoomed in, the part in view is wrapped around the whole ball, so it always curves away at the edge.
 * Screen positions count from the middle, with the ball's edge at 1.
 * Results land in x, y, z or lon, lat, so a frame creates no garbage.
 */
export class Turn {
  readonly m = new Float32Array(9);
  x = 0; y = 0; z = 0; lon = 0; lat = 0; zoom = 1;

  /** lon/lat are added to every point, so the centre of the view is (-lon, -lat). */
  set(lon: number, lat: number, zoom = 1) {
    this.zoom = zoom;
    const cl = Math.cos(lon * RAD), sl = Math.sin(lon * RAD), cp = Math.cos(lat * RAD), sp = Math.sin(lat * RAD);
    const cg = Math.cos(TILT * RAD), sg = Math.sin(TILT * RAD), m = this.m;
    // columns: where lon 0, lon 90 and the north pole end up
    m[0] = sl * cg - cl * sp * sg; m[1] = cl * sp * cg + sl * sg; m[2] = cl * cp;
    m[3] = cl * cg + sl * sp * sg; m[4] = -sl * sp * cg + cl * sg; m[5] = -sl * cp;
    m[6] = -cp * sg; m[7] = cp * cg; m[8] = -sp;
    return this;
  }

  /** Place to screen direction. */
  to(p: LonLat) {
    const m = this.m, c = Math.cos(p[1] * RAD), a = c * Math.cos(p[0] * RAD), b = c * Math.sin(p[0] * RAD), n = Math.sin(p[1] * RAD);
    this.x = m[0] * a + m[3] * b + m[6] * n;
    this.y = m[1] * a + m[4] * b + m[7] * n;
    this.z = m[2] * a + m[5] * b + m[8] * n;
    if (this.zoom > 1) {
      // whatever is past the edge waits on the rim
      const h = Math.hypot(this.x, this.y), far = Math.min(Math.PI, Math.atan2(h, this.z) * this.zoom);
      const k = h > 1e-9 ? (far < Math.PI / 2 ? Math.sin(far) : 1) / h : this.zoom;
      this.x *= k; this.y *= k; this.z = Math.cos(far);
    }
    return this;
  }

  /** Point on the unit disc (y up) back to a place. False when it misses the globe. */
  from(x: number, y: number, rim = 1) {
    const h = x * x + y * y;
    if (h > rim) return false;
    const m = this.m;
    let z = Math.sqrt(1 - h);
    if (this.zoom > 1) {
      const d = Math.sqrt(h), a = Math.asin(Math.min(1, d)) / this.zoom, k = d > 1e-9 ? Math.sin(a) / d : 1;
      x *= k; y *= k; z = Math.cos(a);
    }
    this.lon = Math.atan2(m[3] * x + m[4] * y + m[5] * z, m[0] * x + m[1] * y + m[2] * z) / RAD;
    this.lat = Math.asin(clamp(m[6] * x + m[7] * y + m[8] * z, -1, 1)) / RAD;
    return true;
  }
}

/** Angle between two places, in radians. */
export function distance(a: LonLat, b: LonLat) {
  const u = Math.sin((b[1] - a[1]) * RAD / 2), v = Math.sin((b[0] - a[0]) * RAD / 2);
  return 2 * Math.asin(Math.min(1, Math.sqrt(u * u + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * v * v)));
}

/** Middle of a few places. */
export function middle(ps: LonLat[]): LonLat {
  let x = 0, y = 0, z = 0;
  for (const [lon, lat] of ps) {
    const c = Math.cos(lat * RAD);
    x += c * Math.cos(lon * RAD); y += c * Math.sin(lon * RAD); z += Math.sin(lat * RAD);
  }
  return [Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD];
}

export const format = (lon: number, lat: number) =>
  `${Math.abs(lat).toFixed(1)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon).toFixed(1)}° ${lon < 0 ? 'W' : 'E'}`;
