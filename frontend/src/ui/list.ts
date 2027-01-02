import { TRIPS } from '../data/trips.ts';
import { $, esc, narrow } from '../dom.ts';
import { COUNTRIES, many, type Country } from '../places.ts';
import { S } from '../state.ts';
import { refit } from './window.ts';

const list = $('list'), trips = $('trips');
const row = (i: number, name: string, side: string) =>
  `<li><button data-trip="${i}"><b>${esc(name)}</b><span>${esc(side)}</span></button></li>`;
let rows: HTMLButtonElement[] = [], groups: HTMLElement[] = [];
/** Writes the list out. Again after a trip is added. */
export function write() {
  trips.innerHTML = !TRIPS.length ? '<li class="none">No trips yet</li>' : COUNTRIES.map((c, k) => (many(c)
    ? `<li class="many" data-country="${k}"><button class="head" aria-expanded="false"><b>${esc(c.name)}</b><span>${c.trips.length} places</span></button>
       <ul>${c.trips.map((i) => row(i, TRIPS[i].name, TRIPS[i].when)).join('')}</ul></li>`
    : row(c.trips[0], c.name, TRIPS[c.trips[0]].name))).join('');
  
  rows = TRIPS.map((_, i) => trips.querySelector<HTMLButtonElement>(`[data-trip="${i}"]`)!);
  groups = [...trips.querySelectorAll<HTMLElement>('.many')];
}
write();

export const focusRow = (i: number) => rows[i].focus({ preventScroll: true });
export const rowHasFocus = () => rows.includes(document.activeElement as HTMLButtonElement);

/** Rolls the list up to its title bar; the trip window moves up under it. */
export const roll = (up: boolean) => refit(() => { list.classList.toggle('shut', up); $('lfold').ariaExpanded = String(!up); });

/** One country open at a time, so the trip window always fits underneath. */
export const unroll = (c: Country | null) => refit(() => {
  for (const g of groups) {
    const on = COUNTRIES[Number(g.dataset.country)] === c;
    g.classList.toggle('open', on);
    (g.firstElementChild as HTMLElement).ariaExpanded = String(on);
  }
});

/** Highlights the selected trip, or nothing. */
export function markRow() {
  rows.forEach((r, i) => { const on = !S.free && i === S.active; r.classList.toggle('on', on); r.ariaCurrent = String(on); });
  for (const g of groups) g.classList.toggle('in', !S.free && COUNTRIES[Number(g.dataset.country)].trips.includes(S.active));
  if (S.free) return;
  const u = trips.getBoundingClientRect(), b = rows[S.active].getBoundingClientRect();
  trips.scrollTop += Math.min(0, b.top - u.top) + Math.max(0, b.bottom - u.bottom);
}

export function listen(onTrip: (i: number) => void, onCountry: (c: Country) => void) {
  trips.onclick = (e) => {
    const b = (e.target as Element).closest('button');
    if (!b) return;
    if (b.dataset.trip) return onTrip(Number(b.dataset.trip));
    const g = b.parentElement!;
    if (g.classList.contains('open')) unroll(null); else onCountry(COUNTRIES[Number(g.dataset.country)]);
  };
  // the box folds the list; on a phone the whole bar does, being easier to hit
  $('lbar').onclick = (e) => {
    const on = (e.target as Element).id;
    if (on === 'lfold' || (narrow() && on !== 'plus')) roll(!list.classList.contains('shut'));
  };
}
