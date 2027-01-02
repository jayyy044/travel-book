import { TRIPS } from './data/trips.ts';
import { clamp, distance, middle, type LonLat } from './globe/geo.ts';
import { S } from './state.ts';

export type Place = {
  name: string; at: LonLat; el: HTMLButtonElement;
  /** Index into TRIPS, or -1 for a country that stands in for its places. */
  trip: number; country: Country;
  /** Where the pin's tip is on screen, kept inside the globe's circle; `up` when it can be seen. */
  x: number; y: number; up: boolean;
  /** How far it was moved to make room in a stack. */
  dy: number;
};

export type Country = {
  name: string; trips: number[];
  /** Only for countries with several places: their middle, spread and the zoom that tells them apart. */
  at: LonLat; spread: number; zoom: number;
};

/** In order of first visit. */
export const COUNTRIES: Country[] = [];
export const many = (c: Country) => c.trips.length > 1;
export const countryOf = (trip: number) => COUNTRIES.find((c) => c.trips.includes(trip))!;

const place = (name: string, at: LonLat, trip: number, country: Country): Place =>
  ({ name, at, trip, country, el: document.createElement('button'), x: 0, y: 0, up: false, dy: 0 });
/** One per trip, in the same order, then one per country with several places. */
export const PLACES: Place[] = [];

/** Sorts the trips into countries and pins. Again after a trip is added. */
export function sort() {
  COUNTRIES.splice(0, Infinity, ...[...new Set(TRIPS.map((t) => t.country))].map((name) => {
    const trips = TRIPS.flatMap((t, i) => (t.country === name ? [i] : []));
    const at = middle(trips.map((i) => TRIPS[i].at));
    return { name, trips, at, spread: Math.max(0.001, ...trips.map((i) => distance(at, TRIPS[i].at))), zoom: 1 };
  }));
  PLACES.splice(0, Infinity, ...TRIPS.map((t, i) => place(t.name, t.at, i, countryOf(i))), ...COUNTRIES.filter(many).map((c) => place(c.name, c.at, -1, c)));
}
sort();

/** Pins too close to tell apart, north to south. `far` ones are seen on the whole globe, the rest close up. */
export const STACKS: { far: boolean; places: Place[] }[] = [];

/** Works out zoom levels and stacks for the current globe size. */
export function arrange() {
  S.zoomMax = clamp(2200 / S.R, 6, 9);
  STACKS.length = 0;
  const group = (places: Place[], scale: number, far: boolean) => {
    const left = new Set(places);
    for (const first of left) {
      left.delete(first);
      const g = [first];
      for (const a of g) for (const b of left) if (distance(a.at, b.at) * scale < 90 * S.u) { g.push(b); left.delete(b); }
      if (g.length > 1) STACKS.push({ far, places: g.sort((a, b) => b.at[1] - a.at[1]) });
    }
  };
  for (const c of COUNTRIES) if (many(c)) {
    // places too far apart for one close-up keep their own pins on the whole globe
    if (c.spread > 0.28) { c.zoom = 1; continue; }
    c.zoom = clamp(0.55 / Math.sin(c.spread), 2, S.zoomMax);
    group(PLACES.filter((p) => p.trip >= 0 && p.country === c), S.R * c.zoom, false);
  }
  group(PLACES.filter((p) => p.trip < 0 || p.country.zoom === 1), S.R, true);
}

/** 0 while a country shows as one pin, 1 once its places do. Always 1 for a country without a close-up (zoom 1). */
export const split = (c: Country) => clamp((S.zoom / c.zoom - 0.45) / 0.2);
