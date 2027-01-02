import { CITIES } from '../data/cities.ts';
import { PEOPLE, type Photo, type Trip } from '../data/trips.ts';
import { $, esc, narrow } from '../dom.ts';
import { clamp, format, type LonLat } from '../globe/geo.ts';
import { centred, type World } from '../globe/world.ts';
import { shrink } from '../photo.ts';
import { S, view } from '../state.ts';

/** The place being added. Country is '' until a spot is chosen. */
export const draft: { at: LonLat | null; country: string } = { at: null, country: '' };
type Hooks = { lift: () => void; look: (at: LonLat, zoom: number) => void; spot: (at: LonLat, country: string) => void; save: (t: Trip) => void; close: () => void };

const card = $('new'), body = $('nbody'), list = $('list');
const pin = document.createElement('div');
pin.className = 'pin on draft'; pin.innerHTML = '<i></i><span></span>'; $('pins').after(pin);
const label = pin.lastElementChild as HTMLElement;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const COLOURS = ['#1f6fb2', '#a8452e', '#4b7a1f', '#8a5a00', '#b3263c'];
const LOOKS = [['#14463f', '#0c332f', '#d3ece9', '#f5c84b'], ['#2c3f94', '#1f2d73', '#dbe4fb', '#ff8fa3'], ['#a8452e', '#7f301d', '#fde3d3', '#63c1b4'], ['#7a2f8f', '#5a1f6d', '#f3dcf5', '#ffd166']];
/** Touch screens: no pointer to click or drop with. */
const touch = matchMedia('(hover: none)').matches, click = touch ? 'tap' : 'click', Click = touch ? 'Tap' : 'Click';
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

let world: World | null = null, hooks: Hooks, photos: Photo[] = [], who = new Set<string>(), made = 0;
export const ready = (w: World) => { world = w; };
export const setup = (h: Hooks) => { hooks = h; };

/** The country at a place, or just beside it, since a click on a coast often lands in the water. */
function countryAt(at: LonLat) {
  if (!world) return '';
  const x = document.createElement('canvas').getContext('2d')!, px = 400, span = 5, near: [string, Path2D][] = [];
  for (const name of Object.keys(world.header.countries)) {
    const path = new Path2D(); let any = false;
    world.trace({ moveTo: (a, b) => { any = true; path.moveTo(a, b); }, lineTo: (a, b) => path.lineTo(a, b), closePath: () => path.closePath() }, { country: name }, centred(at, span, px), true);
    if (any) near.push([name, path]);
  }
  for (const r of [0, 12, 28, 50, 80]) for (let k = 0; k < (r ? 12 : 1); k++) {
    const X = px / 2 + Math.cos(k * Math.PI / 6) * r, Y = px / 2 + Math.sin(k * Math.PI / 6) * r, hit = near.find(([, p]) => x.isPointInPath(p, X, Y));
    if (hit) return hit[0];
  }
  return '';
}

let was = 0;
/** Takes the list's spot. Phones fix it to the bottom instead; elsewhere it scrolls inside if the page is short. */
export function seatCard() {
  if (card.hidden) return;
  card.style.top = `${list.offsetTop}px`;
  body.style.maxHeight = narrow() ? '' : `${S.H - list.offsetTop - 26 - 38 * S.u}px`;
  const tall = card.offsetHeight; if (tall !== was) { was = tall; hooks.lift(); }
}

/* ---------- step one: where ---------- */

export function begin() {
  S.adding = true; draft.at = null; draft.country = ''; photos = []; who = new Set(Object.keys(PEOPLE));
  $('home').classList.add('adding');
  card.hidden = false;
  body.innerHTML = `<h1>Where did you go?</h1>
    <input id="nfind" type="search" placeholder="Search a city or country" autocomplete="off" spellcheck="false" aria-label="Search a city or country" aria-controls="nhits">
    <ul id="nhits"></ul><p id="nsay" role="status">Or ${click} the spot on the globe.</p>`;
  const find = $<HTMLInputElement>('nfind'), hits = $('nhits');
  let found: { name: string; side: string; go: () => void }[] = [], at = 0;
  const mark = () => [...hits.children].forEach((e, i) => e.firstElementChild!.classList.toggle('on', i === at));
  find.oninput = () => {
    const q = plain(find.value.trim()), fits = (s: string) => plain(s).split(/[\s-]/).some((_, i, a) => a.slice(i).join(' ').startsWith(q));
    found = !q ? [] : [
      ...CITIES.filter(([n]) => fits(n)).map(([n, c, lon, lat]) => ({ name: n, side: c, go: () => choose([lon, lat], c, n) })),
      ...Object.keys(world?.header.countries ?? {}).filter(fits).map((c) => ({ name: c, side: 'Country', go: () => {
        const m = world!.middle(c);
        hooks.look(m.at, clamp(70 / m.size, 1.4, 5));
        find.value = c; hits.replaceChildren(); found = [];
        $('nsay').textContent = `Now ${click} the spot in ${c}.`; seatCard();
      } })),
    ].slice(0, 5);
    at = 0;
    hits.innerHTML = found.map((f) => `<li><button type="button"><b>${esc(f.name)}</b><span>${esc(f.side)}</span></button></li>`).join('');
    $('nsay').textContent = q && !found.length ? `Not in the list. ${Click} the spot on the globe instead.` : `Or ${click} the spot on the globe.`;
    mark(); seatCard();
  };
  find.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { at = clamp(at + (e.key === 'ArrowDown' ? 1 : -1), 0, Math.max(0, found.length - 1)); mark(); e.preventDefault(); }
    if (e.key === 'Enter') { e.preventDefault(); found[at]?.go(); }
  };
  hits.onpointermove = (e) => { const i = [...hits.children].indexOf((e.target as Element).closest('li')!); if (i >= 0 && i !== at) { at = i; mark(); } };
  hits.onclick = (e) => { const b = (e.target as Element).closest('li'); if (b) found[[...hits.children].indexOf(b)]?.go(); };
  seatCard();
  if (!touch) find.focus({ preventScroll: true }); // on a phone this would throw up the keyboard
}

/** The globe was clicked while adding. */
export function tapped(x: number, y: number) {
  if (!view.from((x - S.cx) / S.R, (S.cy - y) / S.R)) return;
  const at: LonLat = [view.lon, view.lat], country = countryAt(at);
  if (country) choose(at, country);
  else { const say = $('nsay'); say.textContent = `That is open sea. ${Click} on land.`; say.classList.remove('nudge'); void say.offsetWidth; say.classList.add('nudge'); }
}

function choose(at: LonLat, country: string, name?: string) {
  const first = !draft.at;
  draft.at = at; draft.country = country;
  if (first) details();
  const field = $<HTMLInputElement>('nname');
  if (name) field.value = name;
  $('nland').textContent = country; $('ncoord').textContent = format(...at);
  $('nsay').textContent = `Not quite? ${Click} the globe again to move the pin.`;
  pin.classList.remove('drop'); void pin.offsetWidth; pin.classList.add('drop');
  check(); hooks.spot(at, country);
}

/* ---------- step two: the rest ---------- */

function details() {
  const now = new Date(), y = now.getFullYear();
  body.innerHTML = `<input id="nname" placeholder="Name it" maxlength="24" autocomplete="off" spellcheck="false" aria-label="Name of the place">
    <p id="nplace"><b id="nland"></b><span id="ncoord"></span></p><p id="nsay" role="status"></p>
    <fieldset><legend>When</legend><div class="pair"><select id="nmonth" aria-label="Month">${MONTHS.map((m, i) => `<option${i === now.getMonth() ? ' selected' : ''}>${m}</option>`).join('')}</select>
      <select id="nyear" aria-label="Year">${Array.from({ length: 50 }, (_, i) => `<option>${y - i}</option>`).join('')}</select></div></fieldset>
    <fieldset><legend>Who went</legend><div id="nwho"></div></fieldset>
    <fieldset><legend>Photos</legend><label id="ndrop"><input type="file" accept="image/*" multiple><span id="nthumbs"></span><em>${touch ? 'Choose some' : 'Drop some here, or browse'}</em></label></fieldset>
    <button id="nsave" type="submit">Add to the map</button><p id="ntemp">Kept until you reload the page.</p>`;
  const field = $<HTMLInputElement>('nname'), drop = $('ndrop'), file = drop.querySelector('input')!;
  field.oninput = check;
  people();
  file.onchange = () => { void take(file.files!); };
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); void take(e.dataTransfer!.files); };
  seatCard();
  if (!touch) field.focus({ preventScroll: true });
}

function check() {
  const name = $<HTMLInputElement>('nname').value.trim();
  label.textContent = name || 'New place';
  $<HTMLButtonElement>('nsave').disabled = !name;
}

function people() {
  const box = $('nwho');
  box.innerHTML = Object.entries(PEOPLE).map(([n, c]) => `<button type="button" aria-pressed="${who.has(n)}" data-who="${esc(n)}"><i style="--c:${c}">${esc(n[0])}</i>${esc(n)}</button>`).join('')
    + '<input placeholder="+ Someone" maxlength="14" autocomplete="off" aria-label="Add a person">';
  box.onclick = (e) => {
    const b = (e.target as Element).closest('button'); if (!b) return;
    const n = b.dataset.who!; if (!who.delete(n)) who.add(n);
    b.ariaPressed = String(who.has(n));
  };
  const more = box.querySelector('input')!, join = () => {
    const n = more.value.trim(); if (!n) return false;
    PEOPLE[n] ??= COLOURS[made++ % COLOURS.length]; who.add(n); people(); seatCard(); return true;
  };
  more.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); if (join()) $('nwho').querySelector('input')!.focus(); } };
  more.onblur = () => { if (more.isConnected && more.value.trim()) setTimeout(join); };
}

async function take(files: Iterable<File>) {
  const mine = photos, all = [...files];
  let bad = 0;
  for (const f of all) {
    const blob = f.type.startsWith('image/') ? await shrink(f) : null;
    if (!blob) { bad++; continue; }
    mine.push({ src: URL.createObjectURL(blob), caption: f.name.replace(/\.[^.]+$/, '').slice(0, 18), who: 'You' });
    if (mine !== photos || !$('nthumbs')) return; // cancelled meanwhile
    $('nthumbs').innerHTML = photos.slice(-4).map((p) => `<img alt="" src="${p.src}">`).join('');
    $('ndrop').lastElementChild!.textContent = `${photos.length} photo${photos.length > 1 ? 's' : ''}. Add more`;
    seatCard();
  }
  if (bad && mine === photos && $('ndrop')) $('ndrop').lastElementChild!.textContent = bad === all.length ? 'That is not a picture we can open' : `${photos.length} added, ${bad} could not be opened`;
}

$<HTMLFormElement>('nform').onsubmit = (e) => {
  e.preventDefault();
  const name = $<HTMLInputElement>('nname')?.value.trim();
  if (!draft.at || !name) return;
  const month = $<HTMLSelectElement>('nmonth').value, year = $<HTMLSelectElement>('nyear').value, [bg, cover, paper, tape] = LOOKS[made++ % LOOKS.length];
  const names = [...who], trip: Trip = {
    name, country: draft.country, at: draft.at, when: `${month} ${year}`, stamp: `${month.slice(0, 3).toUpperCase()} ${year}`,
    note: '', side: '', ticket: [name.slice(0, 12), `${month} ${year}`, names.length ? `${names.length} of us` : ''],
    bg, cover, paper, tape, photos: [], added: photos, people: names,
  };
  photos = []; end(); hooks.save(trip);
};

function end() {
  S.adding = false; draft.at = null; draft.country = '';
  for (const p of photos) URL.revokeObjectURL(p.src);
  photos = [];
  card.hidden = true; was = 0; hooks.lift(); pin.style.visibility = 'hidden';
  $('home').classList.remove('adding');
}
export function cancel() { if (!S.adding) return; end(); hooks.close(); }
$('nfold').onclick = cancel;

/** Keeps the new pin on its place. */
export function placeDraft() {
  if (!draft.at) return;
  const { x, y, z } = view.to(draft.at);
  pin.style.visibility = z > 0.05 ? 'visible' : 'hidden';
  pin.style.transform = `translate(${S.cx + x * S.R}px,${S.cy - y * S.R}px)`;
}
