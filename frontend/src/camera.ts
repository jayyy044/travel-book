import { TRIPS } from './data/trips.ts';
import { calm, ease, narrow } from './dom.ts';
import { clamp, Turn, turn, type LonLat } from './globe/geo.ts';
import { countryOf } from './places.ts';
import { redraw, S } from './state.ts';

type Flight = { start: number; ms: number; zoom: number; step: (k: number) => void; done?: () => void };
let flight: Flight | null = null;
/** When the wheel last moved. */
export let nudged = 0;
/** Called with where a flight into a close-up will end, so the map there can be drawn first. */
let prepare: (at: LonLat, zoom: number) => void = () => {};
export const onPrepare = (f: typeof prepare) => { prepare = f; };

export const flying = () => !!flight;
/** 0 to 1, or 1 when not flying. */
export const progress = () => (flight ? clamp((performance.now() - flight.start) / flight.ms) : 1);
export function stop() { flight = null; S.spinLon = S.spinLat = 0; }

/** Turns first when zooming in, pulls back first when zooming out, and rises over the globe between two close-ups. */
export function glide(at: LonLat, zoom: number, ms: number, done?: () => void) {
  const lon = S.lon, lat = S.lat, dLon = turn(-at[0] - lon), dLat = -at[1] - lat;
  const zoomIn = zoom > S.zoom * 1.05, zoomOut = zoom < S.zoom * 0.95, a = Math.log(S.zoom), b = Math.log(zoom);
  const rise = Math.min(a, b) * clamp(Math.hypot(dLon, dLat) * Math.min(S.zoom, zoom) / 90);
  if (zoom > 1.5) prepare(at, zoom);
  stop();
  flight = {
    start: performance.now(), ms: calm ? 1 : ms, zoom, done,
    step(k) {
      const r = ease(zoomIn ? clamp(k / 0.75) : zoomOut ? clamp((k - 0.15) / 0.85) : k);
      const z = ease(zoomIn ? clamp((k - 0.15) / 0.85) : zoomOut ? clamp(k / 0.8) : k);
      S.lon = lon + dLon * r; S.lat = lat + dLat * r;
      S.zoom = Math.exp(a + (b - a) * z - rise * Math.sin(Math.PI * k));
    },
  };
  redraw();
}

/** Flies to a trip. `closer` leans in a little more, for opening its scrapbook. */
export function flyTo(i: number, ms: number, closer = false, done?: () => void) {
  const c = countryOf(i), [lon, lat] = TRIPS[i].at;
  if (c.zoom > 1) glide(c.at, c.zoom * (closer ? 1.15 : 1), ms * 1.15, done);
  else glide([lon + (narrow() ? 0 : 8), lat * 0.62 - 4], closer ? 1.7 : 1, ms, done);
}

const most = () => S.zoomMax * 1.6;
export const zoomBy = (f: number) => glide([-S.lon, -S.lat], clamp((flight?.zoom ?? S.zoom) * f, 1, most()), 450);

const probe = new Turn();
/** Zooms while keeping the spot under the pointer where it is. */
export function zoomAt(f: number, x: number, y: number) {
  const look = () => probe.set(S.lon, S.lat).from((x - S.cx) / (S.R * S.zoom), (S.cy - y) / (S.R * S.zoom), 0.9);
  const before = look(), lon = probe.lon, lat = probe.lat;
  stop();
  S.zoom = clamp(S.zoom * f, 1, most());
  if (before && look() && S.zoom > 1) { S.lon += turn(probe.lon - lon); tilt(probe.lat - lat); }
  nudged = performance.now();
  redraw();
}

/** Keeps the poles from going over the top. */
export function tilt(d: number) { const m = S.zoom > 1.05 ? 80 : 60; S.lat = clamp(S.lat + d, -m, m); }

/** Moves one frame on. Returns whether there is more to come. */
export function step(now: number, dt: number) {
  if (flight) {
    const f = flight, k = clamp((now - f.start) / f.ms);
    f.step(k);
    if (k >= 1) { flight = null; f.done?.(); }
    return true;
  }
  if (S.dragging || S.inBook) return false;
  if (Math.abs(S.spinLon) + Math.abs(S.spinLat) > 0.02) {
    S.lon += S.spinLon * dt / 16; tilt(S.spinLat * dt / 16);
    const slow = 0.94 ** (dt / 16);
    S.spinLon *= slow; S.spinLat *= slow;
  } else S.spinLon = S.spinLat = 0;
  const idle = S.free && !calm && !S.over && S.zoom < 1.02;
  if (idle && Math.abs(S.spinLon) < 0.25) { S.lon += dt * 0.009; S.lat += (-12 - S.lat) * Math.min(1, dt / 900); }
  return idle || S.spinLon !== 0 || S.spinLat !== 0;
}
