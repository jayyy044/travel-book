import { CITIES } from '../data/cities.ts';
import { crew, PEOPLE, type Photo, type Stop, type Trip } from '../data/trips.ts';
import { $, esc, narrow } from '../dom.ts';
import { clamp, type LonLat } from '../globe/geo.ts';
import { centred, type World } from '../globe/world.ts';
import { shrink } from '../photo.ts';
import { S, view } from '../state.ts';

/** The trip being put together: where its last stop is, and its countries joined with |. Empty until a stop is chosen. */
export const draft: { at: LonLat | null; country: string } = { at: null, country: '' };
type Hooks = { lift: () => void; look: (at: LonLat, zoom: number) => void; spot: (stops: Stop[], moved: boolean) => void; save: (t: Trip, old: Trip | null) => void; close: () => void };

const card = $('new'), body = $('nbody'), list = $('list');
/** The stops so far, each with its pin. A stop clicked on the globe has no name until one is typed. */
let stops: (Stop & { pin: HTMLElement })[] = [];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const COLOURS = ['#1f6fb2', '#a8452e', '#4b7a1f', '#8a5a00', '#b3263c'];
const LOOKS = [['#14463f', '#0c332f', '#d3ece9', '#f5c84b'], ['#2c3f94', '#1f2d73', '#dbe4fb', '#ff8fa3'], ['#a8452e', '#7f301d', '#fde3d3', '#63c1b4'], ['#7a2f8f', '#5a1f6d', '#f3dcf5', '#ffd166']];
/** Touch screens: no pointer to click or drop with. */
const touch = matchMedia('(hover: none)').matches, click = touch ? 'tap' : 'click', Click = touch ? 'Tap' : 'Click';
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

let world: World | null = null, hooks: Hooks, /** Only those added in this card. */ photos: Photo[] = [], loading = 0, join = () => false, who = new Set<string>(), made = 0;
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

/* ---------- where ---------- */

/** Opens the card: empty for a new trip, filled in to change one. */
export function begin(old: Trip | null = null) {
  S.adding = true; S.editing = old;
  photos = []; who = new Set(old ? crew(old) : Object.keys(PEOPLE));
  $('pins').inert = true; // tabbing onto a pin would open its trip and drop this one
  $('home').classList.add('adding');
  card.hidden = false; card.ariaLabel = $('ntitle').textContent = old ? 'Edit trip' : 'New trip';
  const now = new Date(), y = now.getFullYear(), [month, year] = old ? old.when.split(' ') : [MONTHS[now.getMonth()], String(y)];
  const pick = (all: (string | number)[], on: string) => all.map((v) => `<option${String(v) === on ? ' selected' : ''}>${v}</option>`).join('');
  body.innerHTML = `<h1>Where did you go?</h1>
    <ol id="nstops" aria-label="Stops"></ol>
    <div id="nseek"><input id="nfind" type="search" autocomplete="off" spellcheck="false" aria-controls="nhits"><ul id="nhits"></ul></div>
    <p id="nsay" role="status"></p>
    <div class="rest"><fieldset><legend>When</legend><div class="pair"><select id="nmonth" aria-label="Month">${pick(MONTHS, month)}</select>
      <select id="nyear" aria-label="Year">${pick(Array.from({ length: 50 }, (_, i) => y - i), year)}</select></div></fieldset>
    <fieldset><legend>Who went</legend><div id="nwho"></div></fieldset>
    <fieldset><legend>Photos</legend><label id="ndrop"><input type="file" accept="image/*" multiple><span id="nthumbs"></span><em></em></label></fieldset></div>
    <button id="nsave" class="rest" type="submit">${old ? 'Save' : 'Add to the map'}</button>`;
  const find = $<HTMLInputElement>('nfind'), hits = $('nhits'), drop = $('ndrop'), file = drop.querySelector('input')!;

  let found: { name: string; side: string; go: () => void }[] = [], at = 0;
  const mark = () => [...hits.children].forEach((e, i) => e.firstElementChild!.classList.toggle('on', i === at));
  find.oninput = () => {
    const q = plain(find.value.trim()), fits = (s: string) => plain(s).split(/[\s-]/).some((_, i, a) => a.slice(i).join(' ').startsWith(q)), been = draft.country.split('|');
    found = !q ? [] : [
      // places in the countries already on this trip come first
      ...CITIES.filter(([n]) => fits(n)).sort((a, b) => Number(been.includes(b[1])) - Number(been.includes(a[1]))).map(([n, c, lon, lat]) => ({ name: n, side: c, go: () => choose([lon, lat], c, n) })),
      ...Object.keys(world?.header.countries ?? {}).filter(fits).map((c) => ({ name: c, side: 'Country', go: () => {
        const m = world!.middle(c);
        hooks.look(m.at, clamp(70 / m.size, 1.4, 5));
        find.value = c; hits.replaceChildren(); found = [];
        $('nsay').textContent = `Now ${click} the spot in ${c}.`; seatCard();
      } })),
    ].slice(0, 5);
    at = 0;
    hits.innerHTML = found.map((f) => `<li><button type="button"><b>${esc(f.name)}</b><span>${esc(f.side)}</span></button></li>`).join('');
    if (q && !found.length) $('nsay').textContent = `Not in the list. ${Click} the spot on the globe instead.`; else hint();
    mark(); seatCard();
  };
  find.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { at = clamp(at + (e.key === 'ArrowDown' ? 1 : -1), 0, Math.max(0, found.length - 1)); mark(); e.preventDefault(); }
    if (e.key === 'Enter') { e.preventDefault(); found[at]?.go(); }
  };
  hits.onpointermove = (e) => { const i = [...hits.children].indexOf((e.target as Element).closest('li')!); if (i >= 0 && i !== at) { at = i; mark(); } };
  hits.onclick = (e) => { const b = (e.target as Element).closest('li'); if (b) found[[...hits.children].indexOf(b)]?.go(); };

  const rows = $('nstops'), nth = (e: Event) => [...rows.children].indexOf((e.target as Element).closest('li')!);
  rows.oninput = (e) => { const s = stops[nth(e)]; s.name = (e.target as HTMLInputElement).value.trim(); check(); hint(); };
  rows.onkeydown = (e) => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement) { e.preventDefault(); if (e.target.value.trim()) find.focus(); } };
  rows.onclick = (e) => {
    if (!(e.target as Element).closest('button')) return;
    stops.splice(nth(e), 1)[0].pin.remove();
    write(); if (stops.length) hooks.spot(stops, true); if (!touch) find.focus({ preventScroll: true });
  };

  people();
  file.onchange = () => { void take(file.files!); };
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); void take(e.dataTransfer!.files); };
  thumbs();
  for (const s of old?.stops ?? []) put(s);
  write(); if (old) hooks.spot(stops, false);
  if (!touch) find.focus({ preventScroll: true }); // on a phone this would throw up the keyboard
}

function put(s: Stop) {
  const pin = document.createElement('div');
  pin.className = 'pin on draft drop'; pin.innerHTML = '<i></i><span></span>';
  $('pins').after(pin); stops.push({ ...s, pin });
}

/** The globe was clicked while adding. */
export function tapped(x: number, y: number) {
  if (!view.from((x - S.cx) / S.R, (S.cy - y) / S.R)) return;
  const at: LonLat = [view.lon, view.lat], country = countryAt(at);
  if (country) choose(at, country);
  else { const say = $('nsay'); say.textContent = `That is open sea. ${Click} on land.`; say.classList.remove('nudge'); void say.offsetWidth; say.classList.add('nudge'); }
}

function choose(at: LonLat, country: string, name = '') {
  const last = stops.at(-1), moved = !!last && !last.name; // a pin nobody has named yet is still being placed
  if (moved) { Object.assign(last, { at, country, name }); last.pin.classList.remove('drop'); void last.pin.offsetWidth; last.pin.classList.add('drop'); }
  else put({ at, country, name });
  const find = $<HTMLInputElement>('nfind');
  find.value = ''; find.dispatchEvent(new Event('input'));
  write(); hooks.spot(stops, moved);
  if (!touch) (name ? find : $('nstops').lastElementChild!.querySelector('input')!).focus({ preventScroll: true });
  $('nstops').lastElementChild!.scrollIntoView({ block: 'nearest' });
}

const hint = () => {
  $('nsay').textContent = !stops.length || stops.at(-1)!.name ? 'Add every place from this trip.' : `Name this stop, or ${click} again to move it.`;
};

/** Writes the stops out, and shows the rest of the card once there is one. */
function write() {
  draft.at = stops.at(-1)?.at ?? null;
  draft.country = [...new Set(stops.map((s) => s.country))].join('|');
  body.classList.toggle('some', !!stops.length);
  $('nstops').innerHTML = stops.map((s) => `<li><input value="${esc(s.name)}" placeholder="Name this stop" maxlength="24" autocomplete="off" spellcheck="false" aria-label="Name of the stop">${draft.country.includes('|') ? `<span>${esc(s.country)}</span>` : ''}<button type="button" class="fold" aria-label="Remove ${esc(s.name || 'this stop')}"></button></li>`).join('');
  const find = $<HTMLInputElement>('nfind'); find.placeholder = find.ariaLabel = stops.length ? 'Add your next stop' : 'Add your first stop';
  hint(); check(); seatCard();
}

function check() {
  for (const s of stops) s.pin.lastElementChild!.textContent = s.name || 'New stop';
  $<HTMLButtonElement>('nsave').disabled = loading > 0 || !stops.length || stops.some((s) => !s.name);
}

/* ---------- the rest ---------- */

/** Who went. Taking someone off only changes this trip; typing their name brings them back. */
function people() {
  const box = $('nwho');
  box.innerHTML = [...who].map((n) => `<span><i style="--c:${PEOPLE[n] ?? '#15246e'}">${esc(n[0])}</i><b>${esc(n)}</b><button type="button" data-who="${esc(n)}" aria-label="Remove ${esc(n)}"></button></span>`).join('')
    + `<input placeholder="+ Someone" maxlength="14" autocomplete="off" aria-label="Add a person" list="nknown"><datalist id="nknown">${Object.keys(PEOPLE).filter((n) => !who.has(n)).map((n) => `<option value="${esc(n)}">`).join('')}</datalist>`;
  box.onclick = (e) => {
    const n = (e.target as Element).closest('button')?.dataset.who;
    if (n) { who.delete(n); people(); seatCard(); if (!touch) box.querySelector('input')!.focus({ preventScroll: true }); }
  };
  const more = box.querySelector('input')!;
  join = () => {
    const typed = more.value.trim(); if (!typed) return false;
    const n = Object.keys(PEOPLE).find((k) => plain(k) === plain(typed)) ?? typed;
    PEOPLE[n] ??= COLOURS[made++ % COLOURS.length]; who.add(n); people(); seatCard(); return true;
  };
  more.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); if (join()) $('nwho').querySelector('input')!.focus(); } };
  more.onblur = () => { if (more.isConnected && more.value.trim()) setTimeout(() => { if (more.isConnected) join(); }); };
}

function thumbs() {
  const all = [...S.editing?.added ?? [], ...photos], n = all.length + (S.editing?.photos.length ?? 0);
  $('nthumbs').innerHTML = all.slice(-4).map((p) => `<img alt="" src="${p.src}">`).join('');
  $('ndrop').lastElementChild!.textContent = n ? `${n} photo${n > 1 ? 's' : ''}. Add more` : touch ? 'Choose some' : 'Drop some here, or browse';
}

async function take(files: Iterable<File>) {
  const mine = photos, all = [...files], say = (t: string) => { $('ndrop').lastElementChild!.textContent = t; };
  let bad = 0;
  loading++; check(); // no saving until they are all in
  for (const [i, f] of all.entries()) {
    say(`Adding ${i + 1} of ${all.length}`);
    const blob = f.type.startsWith('image/') ? await shrink(f) : null;
    if (mine !== photos || !S.adding) break; // cancelled meanwhile
    if (!blob) { bad++; continue; }
    mine.push({ src: URL.createObjectURL(blob), caption: f.name.replace(/\.[^.]+$/, '').slice(0, 18), who: 'You' });
    thumbs(); seatCard();
  }
  loading--;
  if (!S.adding) return;
  check();
  if (mine !== photos) return;
  thumbs();
  if (bad) say(bad === all.length ? 'That is not a picture we can open' : `${all.length - bad} added, ${bad} could not be opened`);
}

$<HTMLFormElement>('nform').onsubmit = (e) => {
  e.preventDefault();
  if (loading || !stops.length || stops.some((s) => !s.name)) return;
  join(); // someone typed but not entered
  const month = $<HTMLSelectElement>('nmonth').value, year = $<HTMLSelectElement>('nyear').value, old = S.editing, names = [...who];
  const [bg, cover, paper, tape] = LOOKS[made % LOOKS.length]; if (!old) made++;
  const added = old?.added ?? []; added.push(...photos); // the same list, since its scrapbook may still be adding to it
  const trip: Trip = {
    note: '', side: '', bg, cover, paper, tape, photos: [], ...old,
    ticket: old?.photos.length ? old.ticket : [stops[0].name.slice(0, 12), `${month} ${year}`, names.length ? `${names.length} of us` : ''], // sample trips keep theirs
    stops: stops.map(({ name, country, at }) => ({ name, country, at })),
    when: `${month} ${year}`, stamp: old?.when === `${month} ${year}` ? old.stamp : `${month.slice(0, 3).toUpperCase()} ${year}`, added, people: names,
  };
  photos = []; end(); hooks.save(trip, old);
};

function end() {
  S.adding = false; S.editing = null; draft.at = null; draft.country = '';
  for (const p of photos) URL.revokeObjectURL(p.src);
  $('pins').inert = false;
  photos = []; for (const s of stops) s.pin.remove(); stops = [];
  card.hidden = true; was = 0; hooks.lift();
  $('home').classList.remove('adding');
}
export function cancel() { if (!S.adding) return; end(); hooks.close(); }
$('nfold').onclick = cancel;

/** Keeps the new pins on their places, pushed apart where they would cover each other. */
export function placeDraft() {
  const put: [number, number][] = [];
  for (const { s, p } of stops.map((s) => { const { x, y, z } = view.to(s.at); return { s, p: { x: S.cx + x * S.R, y: S.cy - y * S.R, z } }; }).sort((a, b) => a.p.y - b.p.y)) {
    s.pin.style.visibility = p.z > 0.05 ? 'visible' : 'hidden';
    for (const [x, y] of put) if (Math.abs(x - p.x) < 130 * S.u) p.y = Math.max(p.y, y + 34 * S.u);
    put.push([p.x, p.y]);
    s.pin.style.transform = `translate(${p.x}px,${p.y}px)`;
  }
}
