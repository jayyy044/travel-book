import { title, TRIPS, type Stop, type Trip } from './data/trips.ts';
import { clamp, distance, middle, type LonLat } from './globe/geo.ts';
import { S } from './state.ts';

export type Place = {
  name: string; at: LonLat; el: HTMLButtonElement;
  /** Index into STOPS, or -1 for a trip that stands in for its stops. */
  stop: number; group: Group;
  /** Where the pin's tip is on screen, kept inside the globe's circle; `up` when it can be seen. */
  x: number; y: number; up: boolean;
  /** How far it was moved to make room in a stack. */
  dy: number;
};

export type Group = {
  name: string; trip: Trip; stops: number[];
  /** The middle of its stops and the zoom that tells them apart. */
  at: LonLat; zoom: number;
};

/** One per trip, in the same order. */
export const GROUPS: Group[] = [];
export const many = (c: Group) => c.stops.length > 1;
export const groupOf = (stop: number) => GROUPS.find((c) => c.stops.includes(stop))!;
/** Every stop of every trip, in order. The selected place is one of these. */
export const STOPS: Stop[] = [];
/** Countries to colour in. */
export const visited = () => [...new Set(STOPS.map((s) => s.country))];

/** The view that takes in a few places. Zoom 1 when they are too far apart for one close-up. */
export function fit(ats: LonLat[]) {
  const at = middle(ats), spread = Math.max(0.001, ...ats.map((a) => distance(at, a)));
  return { at, zoom: spread > 0.28 ? 1 : clamp(0.55 / Math.sin(spread), 2, S.zoomMax) };
}

const place = (name: string, at: LonLat, stop: number, group: Group): Place =>
  ({ name, at, stop, group, el: document.createElement('button'), x: 0, y: 0, up: false, dy: 0 });
/** One per stop, in the same order, then one per trip with several. */
export const PLACES: Place[] = [];

/** Sorts the trips into stops and pins. Again after a trip is added or changed. */
export function sort() {
  STOPS.splice(0, Infinity, ...TRIPS.flatMap((t) => t.stops));
  let n = 0;
  GROUPS.splice(0, Infinity, ...TRIPS.map((trip) => ({ name: title(trip), trip, stops: trip.stops.map(() => n++), ...fit(trip.stops.map((s) => s.at)) })));
  PLACES.splice(0, Infinity, ...STOPS.map((s, i) => place(s.name, s.at, i, groupOf(i))), ...GROUPS.filter(many).map((g) => place(g.name, g.at, -1, g)));
}
sort();

/** Pins too close to tell apart, north to south. `far` ones are seen on the whole globe, the rest close up. */
export const STACKS: { far: boolean; places: Place[] }[] = [];

/** Works out zoom levels and stacks for the current globe size. */
export function arrange() {
  S.zoomMax = clamp(2200 / S.R, 6, 9);
  STACKS.length = 0;
  const group = (places: Place[], far: boolean, zoom: (p: Place) => number) => {
    const left = new Set(places);
    for (const first of left) {
      left.delete(first);
      const g = [first];
      for (const a of g) for (const b of left) if (distance(a.at, b.at) * S.R * Math.min(zoom(a), zoom(b)) < 90 * S.u) { g.push(b); left.delete(b); }
      if (g.length > 1) STACKS.push({ far, places: g.sort((a, b) => b.at[1] - a.at[1]) });
    }
  };
  // stops too far apart for one close-up (zoom 1) keep their own pins on the whole globe
  for (const c of GROUPS) c.zoom = many(c) ? fit(c.stops.map((i) => STOPS[i].at)).zoom : 1;
  group(PLACES.filter((p) => p.stop < 0 || p.group.zoom === 1), true, () => 1);
  // close up, stops of different trips can share a spot too
  group(PLACES.filter((p) => p.stop >= 0), false, (p) => (p.group.zoom > 1 ? p.group.zoom : S.zoomMax));
}

/** 0 while a trip shows as one pin, 1 once its stops do. Always 1 for a trip without a close-up (zoom 1). */
export const split = (c: Group) => clamp((S.zoom / c.zoom - 0.45) / 0.2);
