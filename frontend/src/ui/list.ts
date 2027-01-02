import { countries, TRIPS } from '../data/trips.ts';
import { $, esc, narrow } from '../dom.ts';
import { GROUPS, many, STOPS, type Group } from '../places.ts';
import { S } from '../state.ts';
import { refit } from './window.ts';

const list = $('list'), trips = $('trips');
const row = (i: number, name: string, side: string) =>
  `<li><button data-trip="${i}"><b>${esc(name)}</b><span>${esc(side)}</span></button></li>`;
let rows: HTMLButtonElement[] = [], groups: HTMLElement[] = [];
/** Writes the list out. Again after a trip is added. */
export function write() {
  const twice = (c: Group) => GROUPS.some((o) => o !== c && o.name === c.name); // told apart by their dates
  trips.innerHTML = !TRIPS.length ? '<li class="none">No trips yet</li>' : GROUPS.map((c, k) => (many(c)
    ? `<li class="many" data-group="${k}"><button class="head" aria-expanded="false"><b>${esc(c.name)}</b><span>${twice(c) ? esc(c.trip.when) : `${c.stops.length} stops`}</span></button>
       <ul>${c.stops.map((i) => row(i, STOPS[i].name, countries(c.trip).length > 1 ? STOPS[i].country : '')).join('')}</ul></li>`
    : row(c.stops[0], c.name, twice(c) ? c.trip.when : STOPS[c.stops[0]].name))).join('');
  rows = STOPS.map((_, i) => trips.querySelector<HTMLButtonElement>(`[data-trip="${i}"]`)!);
  groups = [...trips.querySelectorAll<HTMLElement>('.many')];
}
write();

export const focusRow = (i: number) => rows[i].focus({ preventScroll: true });
export const rowHasFocus = () => rows.includes(document.activeElement as HTMLButtonElement);

/** Rolls the list up to its title bar; the trip window moves up under it. */
export const roll = (up: boolean) => refit(() => { list.classList.toggle('shut', up); $('lfold').ariaExpanded = String(!up); });

/** One trip open at a time, so the trip window always fits underneath. */
export const unroll = (c: Group | null) => refit(() => {
  for (const g of groups) {
    const on = GROUPS[Number(g.dataset.group)] === c;
    g.classList.toggle('open', on);
    (g.firstElementChild as HTMLElement).ariaExpanded = String(on);
  }
});

/** Highlights the selected trip, or nothing. */
export function markRow() {
  rows.forEach((r, i) => { const on = !S.free && i === S.active; r.classList.toggle('on', on); r.ariaCurrent = String(on); });
  for (const g of groups) g.classList.toggle('in', !S.free && GROUPS[Number(g.dataset.group)].stops.includes(S.active));
  if (S.free) return;
  const u = trips.getBoundingClientRect(), b = rows[S.active].getBoundingClientRect();
  trips.scrollTop += Math.min(0, b.top - u.top) + Math.max(0, b.bottom - u.bottom);
}

export function listen(onTrip: (i: number) => void, onGroup: (c: Group) => void) {
  trips.onclick = (e) => {
    const b = (e.target as Element).closest('button');
    if (!b) return;
    if (b.dataset.trip) return onTrip(Number(b.dataset.trip));
    const g = b.parentElement!;
    if (g.classList.contains('open') && g.classList.contains('in')) unroll(null); else onGroup(GROUPS[Number(g.dataset.group)]);
  };
  // the box folds the list; on a phone the whole bar does, being easier to hit
  $('lbar').onclick = (e) => {
    const on = (e.target as Element).id;
    if (on === 'lfold' || (narrow() && on !== 'plus')) roll(!list.classList.contains('shut'));
  };
}
