import { crew, PEOPLE, title } from '../data/trips.ts';
import { $, esc, narrow, small } from '../dom.ts';
import { clamp, format } from '../globe/geo.ts';
import { groupOf, many, STOPS } from '../places.ts';
import { redraw, S } from '../state.ts';
import { drawSpot } from './spot.ts';

export const win = $('win');
const bar = $('bar'), line = document.querySelector<SVGLineElement>('#lead line')!, home = $('home');
/** How far the window has been dragged from its place. */
let dx = 0, dy = 0;

export const shut = () => win.classList.contains('gone');
export const setShut = (v: boolean) => { win.classList.toggle('gone', v); redraw(); };
export const box = (): [x: number, y: number, w: number, h: number] => [win.offsetLeft + dx, win.offsetTop + dy, win.offsetWidth, win.offsetHeight];

const CREW = 6;
export function fill(open: () => void, go: (stop: number) => void, more: () => void) {
  const g = groupOf(S.active), t = g.trip, here = STOPS[S.active], whole = many(g), name = whole ? title(t) : here.name;
  const names = crew(t);
  const n = t.photos.length + t.added.length;
  win.ariaLabel = name;
  $('info').innerHTML = `<h1${name.length > 11 ? ' class="long"' : ''}>${esc(name)}</h1>
    <div id="facts"><div class="x"><canvas id="spot" width="72" height="48" role="img" aria-label="Map of ${esc(here.country)} with ${esc(here.name)} marked"></canvas><p>${format(...here.at)}</p></div>
      <div><h2>${esc(whole ? here.name : here.country)}</h2><p>${esc(t.when)}</p><button class="more">Add a stop</button></div></div>
    <div id="stops" role="group" aria-label="Stops">${many(g) ? g.stops.map((i) => `<button data-stop="${i}" aria-pressed="${i === S.active}">${esc(STOPS[i].name)}</button>`).join('') : ''}<button class="more">Add a stop</button></div>
    <ul id="crew" class="x" aria-label="Who went">${names.slice(0, CREW).map((who) => `<li><i style="background:${PEOPLE[who] ?? '#15246e'}" aria-hidden="true">${esc(who[0] ?? '')}</i><span>${esc(who)}</span></li>`).join('')}${names.length > CREW ? `<li>+${names.length - CREW}</li>` : ''}</ul>
    <button id="go"><span>Open scrapbook</span><small>${n ? `${n} photo${n > 1 ? 's' : ''}` : 'empty'}</small></button>`;
  $('info').onclick = (e) => { const b = (e.target as Element).closest('button'); if (b && b.id !== 'go' && !shut()) { const n = b.dataset.stop; if (n) { go(Number(n)); document.querySelector<HTMLElement>(`#stops [data-stop="${n}"]`)?.focus({ preventScroll: true }); } else more(); } };
  $('go').onclick = () => { if (!shut()) open(); }; // not while the window is away
  drawSpot();
}

/** Sits the window under the trip list, keeping it where it was dragged to, and on the page. The list gets what room is left. */
export function refit(change?: () => void) {
  const top = win.offsetTop, list = $('list');
  change?.();
  $('trips').style.maxHeight = `${Math.max(132, S.H - (small() ? 110 : win.offsetHeight + list.offsetTop + $('lbar').offsetHeight + 46))}px`;
  win.style.top = `${Math.max(14, Math.min(list.offsetTop + list.offsetHeight + 16, S.H - win.offsetHeight - 26))}px`;
  if (narrow()) dx = dy = 0;
  else if (dx || dy) dy += top - win.offsetTop;
  place();
}
function place() {
  const L = win.offsetLeft, T = win.offsetTop;
  if (!narrow()) { dx = clamp(dx, 14 - L, S.W - win.offsetWidth - 20 - L); dy = clamp(dy, 14 - T, Math.max(14 - T, S.H - win.offsetHeight - 20 - T)); }
  win.style.transform = `translate(${dx}px,${dy}px)`;
  redraw();
}

/** Draws the line from the selected pin to the window. */
export function tether(x: number, y: number, seen: boolean) {
  const on = seen && !S.inBook && !S.free && S.dock === 1 && !shut();
  home.classList.toggle('show', on);
  if (!on) return;
  const [l, t, w] = box(), r = l + w, slim = narrow();
  line.setAttribute('x1', String(x)); line.setAttribute('y1', String(y));
  line.setAttribute('x2', String(slim ? clamp(x, l + 20, r - 20) : clamp(x, l, r)));
  line.setAttribute('y2', String(slim ? t : t + 17 * S.u));
}

let grab: [number, number] | null = null;
bar.onpointerdown = (e) => {
  if (narrow() || (e.target as Element).id === 'fold') return;
  grab = [e.clientX - dx, e.clientY - dy];
  bar.setPointerCapture(e.pointerId);
};
bar.onpointermove = (e) => { if (grab) { dx = e.clientX - grab[0]; dy = e.clientY - grab[1]; place(); } };
bar.onpointerup = bar.onpointercancel = () => { grab = null; };
