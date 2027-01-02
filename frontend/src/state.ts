import type { Trip } from './data/trips.ts';
import { Turn } from './globe/geo.ts';

/** Everything that changes while the page runs. */
export const S = {
  /** Page size, and where the globe sits in it. */
  W: 0, H: 0, cx: 0, cy: 0, R: 1,
  /** Interface scale: 1 up to a laptop screen, more on a monitor. And where labels must stop on the right. */
  u: 1, edge: 0,
  /** The view is centred on (-lon, -lat). zoom 1 shows the whole globe. */
  lon: 20, lat: -12, zoom: 1, zoomMax: 9,
  /** Left-over spin after a drag, degrees per frame. */
  spinLon: 0, spinLat: 0,
  /** The selected trip, and whether nothing is open: then the globe sits in the middle and turns. */
  active: -1, free: true,
  /** 1 when the globe has made room for the trip window, 0 when centred. */
  dock: 0,
  dragging: false, over: false,
  /** A scrapbook is opening or closing; a scrapbook is open. */
  busy: false, inBook: false,
  /** A new place is being added. */
  adding: false,
  /** The trip being changed, if it is not a new one. */
  editing: null as Trip | null,
};

export const view = new Turn();

let wake = () => {};
export const onWake = (f: () => void) => { wake = f; };
/** Asks for a new frame. Nothing is drawn while nothing moves. */
export const redraw = () => wake();
