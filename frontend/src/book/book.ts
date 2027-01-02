import '@fontsource/bagel-fat-one/400.css';
import '@fontsource/familjen-grotesk/400.css';
import '@fontsource/familjen-grotesk/600.css';
import '@fontsource/familjen-grotesk/700.css';
import '@fontsource/reenie-beanie/400.css';
import './book.css';
import { PEOPLE, title, TRIPS, type Photo, type Trip } from '../data/trips.ts';
import { shrink } from '../photo.ts';
import { $, calm, esc, narrow } from '../dom.ts';
import { S } from '../state.ts';
import { scene } from './scenes.ts';

const icon = (d: string) => `<svg viewBox="0 0 20 20"><path d="${d}"/></svg>`, LEFT = icon('M12 4 6 10l6 6'), RIGHT = icon('m8 4 6 6-6 6');
document.body.insertAdjacentHTML('beforeend', `
<section id="book" aria-label="Scrapbook" hidden>
  <div class="bar">
    <button class="btn" id="close">${LEFT}Globe</button>
    <div id="who" role="group" aria-label="Show photos by"></div>
    <button class="btn" id="add">${icon('M10 4v12M4 10h12')}Add photos</button>
    <input type="file" id="files" accept="image/*" multiple hidden>
  </div>
  <div id="stage"><div id="spread"></div></div>
  <div class="bar" id="foot">
    <button class="turn" id="prev" aria-label="Previous page">${LEFT}</button>
    <span id="count" aria-live="polite"></span>
    <button class="turn" id="next" aria-label="Next page">${RIGHT}</button>
  </div>
</section>
<dialog id="light" aria-label="Photo">
  <div id="big"></div>
  <button class="btn" id="lx">Close</button>
  <button class="turn" id="lp" aria-label="Previous photo">${LEFT}</button>
  <button class="turn" id="ln" aria-label="Next photo">${RIGHT}</button>
</dialog>`);

const book = $('book'), stage = $('stage'), spread = $('spread'), who = $('who'), light = $<HTMLDialogElement>('light'), files = $<HTMLInputElement>('files');
let trip: Trip, photos: Photo[] = [], leaves: HTMLElement[] = [], page = 0, only: string | null = null, timer = 0, closed = () => {};

/* ---------- pages ---------- */

const dot = (name: string) => `<i class="dot" style="--c:${PEOPLE[name] ?? '#1c1a3d'};font-style:normal">${esc(name[0] ?? '')}</i>`;
const picture = (n: number, x: number, y: number, w: number, aspect: number, tilt: number) => {
  const p = photos[n];
  return p ? `<button class="ph" data-n="${n}" data-who="${esc(p.who)}" aria-label="Enlarge: ${esc(p.caption)}, added by ${esc(p.who)}" style="--x:${x};--y:${y};--w:${w};--a:${aspect};--r:${tilt}"><img alt="" draggable="false" decoding="async" src="${p.src}"><em>${esc(p.caption)}</em>${dot(p.who)}</button>` : '';
};
const plain = (n: number) => { const p = photos[n] ?? photos[0]; return p ? `<img alt="" decoding="async" src="${p.src}">` : ''; };
/** Photos on the fixed pages; the rest go three to a page after them. */
const FIXED = 8;
const pageOf = (n: number) => (n < 1 ? 1 : n < 4 ? 2 : n < 6 ? 3 : n < FIXED ? 4 : 5 + Math.floor((n - FIXED) / 3));
const hand = (s: string, x: number, y: number, w: number, tilt: number) => `<p class="hand" style="left:${x}cqw;top:${y}cqw;width:${w}cqw;rotate:${tilt}deg">${esc(s)}</p>`;
const postmark = (s: string) => `<svg class="mark" viewBox="0 0 120 80" fill="none" stroke="#1c1a3d" stroke-width="2.4" aria-hidden="true"><circle cx="40" cy="40" r="34"/><circle cx="40" cy="40" r="23"/><path d="M76 26q8-6 16 0t16 0 12 0M78 38q8-6 16 0t16 0 10 0M76 50q8-6 16 0t16 0 12 0"/><text x="40" y="44" text-anchor="middle" font-size="9.5" font-weight="700" fill="#1c1a3d" stroke="none" font-family="Familjen Grotesk,sans-serif">${esc(s)}</text></svg>`;

function build() {
  const t = trip, one = t.stops.length === 1, name = one ? t.stops[0].name : title(t), head = one ? `${name}, ${t.stops[0].country}` : name;
  const all = t.stops.map((s) => s.name); let fit = all.length;
  while (fit > 1 && all.slice(0, fit).join(', ').length > 44) fit--; // as many as the page has room for
  const route = one ? '' : all.slice(0, fit).join(', ') + (fit < all.length ? `, ${all.length - fit} more` : '');
  const pages = [
    `<div class="plate">${plain(3)}</div><h2>${esc(name)}</h2>`,
    `<h2${(!one && head.length > 12) || head.split(' ').some((w) => w.length > 10) ? ' class="long"' : ''}>${esc(head)}</h2>${hand(t.when, 8, route ? 33 : 42, 42, -2)}${hand(route, 8, 40, 42, -2)}${photos.length ? `<div class="stamp">${plain(6)}</div>` : ''}${postmark(t.stamp)}${picture(0, 12, 56, 72, 1.28, -2.5)}`,
    picture(1, 5, 7, 54, 1.3, -3) + picture(2, 48, 61, 46, 1, 3) + picture(3, 5, 76, 44, 1.25, -2) + hand(t.side, 65, 13, 30, 4),
    picture(4, 7, 7, 60, 1, 2) + hand(t.note, 71, 20, 25, -3) + picture(5, 34, 80, 58, 1.5, -3),
    `${picture(6, 28, 7, 64, 1.4, 2.5)}${picture(7, 7, 65, 54, 1.02, -3)}<div class="ticket"><b>${esc(t.ticket[0])}</b>${esc(t.ticket[1])}<br>${esc(t.ticket[2])}</div>`,
  ];
  if (!photos.length) pages.length = 2; // nothing to lay out yet: go straight to the page that asks for some
  for (let n = FIXED; n < photos.length; n += 3) {
    pages.push(n + 1 === photos.length ? picture(n, 11, 24, 76, 1, -2)
      : picture(n, 5, 7, 54, 1.3, -3) + picture(n + 1, 48, 61, 46, 1, 3) + picture(n + 2, 5, 76, 44, 1.25, -2));
  }
  pages.push('<button class="room"><b>Room for more</b><span>Drop photos here or tap to add</span></button>');
  if (pages.length % 2 === 0) pages.push('');
  pages.push('');
  const kind = (n: number) => (n === 0 || n === pages.length - 1 ? 'cover' : n === 1 ? 'first' : '');
  leaves = [];
  spread.replaceChildren();
  for (let i = 0; i < pages.length; i += 2) {
    const l = document.createElement('div');
    l.className = 'leaf'; l.hidden = true;
    l.innerHTML = `<div class="page ${kind(i)}">${pages[i]}</div><div class="page back ${kind(i + 1)}">${pages[i + 1]}</div>`;
    spread.append(l); leaves.push(l);
  }
  const names = [...new Set(photos.map((p) => p.who))];
  who.innerHTML = names.map((n) => `<button aria-pressed="${n === only}" data-who="${esc(n)}" aria-label="Only show photos by ${esc(n)}">${dot(n)}${esc(n)}</button>`).join('');
  dim();
}

/** How many leaves lie turned over at a page. */
const turned = (p: number) => (narrow() ? Math.floor((p + 1) / 2) : p / 2);

/** Only the leaves in sight are kept in the page; the rest would each hold a full-size picture of themselves. */
function turnTo(p: number, instant = false) {
  const slim = narrow(), L = leaves.length, last = slim ? L * 2 - 2 : (L - 1) * 2, before = Math.min(L, turned(page));
  page = Math.max(0, Math.min(p, last));
  if (!slim) page = Math.round(page / 2) * 2;
  const f = turned(page), lo = Math.min(f, instant ? f : Math.floor(before)) - 1, hi = Math.max(f, instant ? f : Math.ceil(before));
  leaves.forEach((l, i) => { if (i >= lo && i <= hi) l.hidden = false; });
  void spread.offsetWidth; // so leaves that just appeared still turn
  leaves.forEach((l, i) => {
    const on = i < f, was = l.classList.contains('flip'), z = on ? i + 1 : L - i;
    if (instant) l.style.transition = 'none';
    l.classList.toggle('flip', on);
    l.style.zIndex = String(on !== was && !instant ? 50 + z : z);
    if (instant) { void l.offsetWidth; l.style.transition = ''; }
    const [front, back] = l.children as unknown as [HTMLElement, HTMLElement];
    front.inert = !(i === f && (!slim || page % 2 === 0));
    back.inert = !(i === f - 1 && (!slim || page % 2 === 1));
  });
  const rest = () => leaves.forEach((l, i) => { l.style.zIndex = String(i < f ? i + 1 : L - i); l.hidden = i < f - 1 || i > f; });
  clearTimeout(timer);
  if (instant) rest(); else timer = window.setTimeout(rest, 820);
  spread.style.setProperty('--shift', String(slim ? (page % 2 ? 0.5 : -0.5) : f === 0 ? -0.5 : 0));
  const n = slim ? page : f, N = slim ? L * 2 - 2 : L - 1; // never rest on the back cover
  $('count').textContent = n === 0 ? 'Cover' : `${slim ? 'Page' : 'Spread'} ${n} of ${N}`;
  $<HTMLButtonElement>('prev').disabled = n === 0;
  $<HTMLButtonElement>('next').disabled = n >= N;
}
const go = (d: number) => turnTo(page + d * (narrow() ? 1 : 2));

function dim() {
  for (const e of spread.querySelectorAll<HTMLElement>('.ph')) e.classList.toggle('dim', !!only && e.dataset.who !== only);
  for (const b of who.querySelectorAll<HTMLElement>('button')) b.ariaPressed = String(b.dataset.who === only);
}

/* ---------- opening and closing ---------- */

const wait = (ms: number) => new Promise((r) => setTimeout(r, calm ? 0 : ms));

/** Opens a trip's scrapbook out of a point on screen. `done` runs once it has closed again. */
export async function openBook(t: Trip, x: number, y: number, done: () => void) {
  trip = t; only = null; closed = done;
  const samples = TRIPS.filter((t) => t.photos.length); // counted alone, so adding a place does not redraw their pictures
  // sample pictures are drawn now and dropped on closing
  photos = [...trip.photos.map(([kind, lit, caption, by, people], j) => ({ src: scene(kind, lit, people, (samples.length - 1 - samples.indexOf(trip)) * 10 + j + 1), caption, who: by })), ...trip.added];
  page = 0; build();
  for (const k of ['bg', 'cover', 'paper', 'tape'] as const) book.style.setProperty(`--${k}`, trip[k]);
  book.style.setProperty('--ox', `${x}px`); book.style.setProperty('--oy', `${y}px`);
  book.ariaLabel = `${title(trip)} scrapbook`;
  book.hidden = false;
  turnTo(0, true);
  void book.offsetWidth; book.classList.add('open');
  S.inBook = true; $('home').inert = true;
  $('close').focus({ preventScroll: true });
  await wait(750);
  S.busy = false;
  if (S.inBook && page === 0) turnTo(narrow() ? 1 : 2);
}

async function close() {
  if (!S.inBook || S.busy) return;
  S.busy = true;
  book.classList.remove('open');
  await wait(650);
  clearTimeout(timer);
  book.hidden = true; spread.replaceChildren(); leaves = []; photos = [];
  S.inBook = false; $('home').inert = false;
  closed();
}

/* ---------- adding photos ---------- */

async function add(list: Iterable<File>) {
  const t = trip, all = [...list];
  let bad = 0;
  const at = pageOf(t.photos.length + t.added.length);
  for (const f of all) { // one at a time, so only one full-size photo is open at once
    const blob = f.type.startsWith('image/') ? await shrink(f) : null;
    if (!blob) { bad++; continue; }
    const p = { src: URL.createObjectURL(blob), caption: f.name.replace(/\.[^.]+$/, '').slice(0, 18), who: 'You' };
    t.added.push(p);
    if (S.inBook && trip === t) photos.push(p);
  }
  if (!S.inBook || S.busy || trip !== t) return;
  const said = !bad ? '' : bad === 1 ? 'One file is not a picture we can open' : `${bad} files are not pictures we can open`;
  if (said) $('count').textContent = said;
  if (bad === all.length) return;
  only = null; build(); turnTo(page, true);
  requestAnimationFrame(() => { turnTo(narrow() ? at : at + at % 2); if (said) $('count').textContent = said; });
}

/* ---------- one photo, large ---------- */

let shown = 0;
function show(n: number) {
  if (S.busy || !photos.length) return;
  shown = (n + photos.length) % photos.length;
  const p = photos[shown];
  $('big').innerHTML = `<img alt="${esc(p.caption)}" src="${p.src}"><p>${esc(p.caption)}</p><div>${dot(p.who)}Added by ${esc(p.who)}</div>`;
  if (!light.open) light.showModal();
}
light.onclose = () => $('big').replaceChildren();
$('lx').onclick = () => light.close();
$('lp').onclick = () => show(shown - 1);
$('ln').onclick = () => show(shown + 1);
$('big').onclick = (e) => { if (e.target === $('big')) light.close(); };

/* ---------- input ---------- */

$('close').onclick = close;
$('prev').onclick = () => go(-1);
$('next').onclick = () => go(1);
who.onclick = (e) => {
  const n = (e.target as Element).closest('button')?.dataset.who;
  if (n) { only = only === n ? null : n; dim(); }
};
$('add').onclick = () => files.click();
files.onchange = () => { const picked = [...files.files ?? []]; files.value = ''; add(picked); };
book.addEventListener('dragover', (e) => { e.preventDefault(); stage.classList.add('drop'); });
book.addEventListener('dragleave', (e) => { if (!book.contains(e.relatedTarget as Node | null)) stage.classList.remove('drop'); });
book.addEventListener('drop', (e) => { e.preventDefault(); stage.classList.remove('drop'); add(e.dataTransfer?.files ?? []); });

let swipe: [number, number] | null = null, swiped = false;
stage.addEventListener('pointerdown', (e) => { swipe = [e.clientX, e.clientY]; swiped = false; });
addEventListener('pointerup', (e) => {
  if (!swipe) return;
  const dx = e.clientX - swipe[0], dy = e.clientY - swipe[1];
  swipe = null;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped = true; go(dx < 0 ? 1 : -1); }
});
spread.addEventListener('click', (e) => {
  if (swiped) return;
  const p = (e.target as Element).closest<HTMLElement>('.ph');
  if (p) show(Number(p.dataset.n)); else if ((e.target as Element).closest('.room')) files.click();
});
addEventListener('keydown', (e) => {
  if (!S.inBook) return;
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (light.open) { if (d) show(shown + d); return; }
  if (d) go(d); else if (e.key === 'Escape') close();
});
addEventListener('resize', () => { if (S.inBook) turnTo(page, true); });
