import { $, esc } from '../dom.ts';
import { clamp, type LonLat } from '../globe/geo.ts';
import { flying } from '../camera.ts';
import { many, PLACES, split, STACKS } from '../places.ts';
import { redraw, S, view } from '../state.ts';
import { tether } from './window.ts';

const SEAS: [string, LonLat][] = [
  ['Atlantic<br>Ocean', [-38, 28]], ['South<br>Atlantic', [-14, -22]], ['Pacific<br>Ocean', [163, 14]],
  ['Pacific<br>Ocean', [-128, 8]], ['Indian<br>Ocean', [78, -16]], ['Southern Ocean', [-120, -58]],
];
const seas = SEAS.map(([name, at]) => {
  const el = document.createElement('div');
  el.className = 'sea'; el.innerHTML = name;
  $('seas').append(el);
  return { el, at };
});
const ties = document.querySelector<SVGPathElement>('#ties')!;
const lead = $('lead');
let tied = '';

export function buildPins(click: (p: (typeof PLACES)[number]) => void, focus: (p: (typeof PLACES)[number]) => void) {
  $('pins').replaceChildren();
  for (const p of PLACES) {
    p.el.className = 'pin';
    p.el.innerHTML = `<i></i><span>${esc(p.name)}</span>`;
    p.el.ariaLabel = p.stop < 0 ? `${p.name}, ${p.group.stops.length} stops` : p.name;
    p.el.onclick = () => click(p);
    p.el.onfocus = () => { if (p.el.matches(':focus-visible')) focus(p); };
    p.el.onpointerenter = () => { S.over = true; };
    p.el.onpointerleave = () => { S.over = false; redraw(); };
    $('pins').append(p.el);
  }
}

function show(el: HTMLElement, opacity: number, transform: string) {
  const hidden = opacity <= 0;
  if (hidden) { if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden'; return; }
  el.style.visibility = 'visible'; el.style.opacity = opacity.toFixed(2); el.style.transform = transform;
}

export function placePins() {
  const { cx, cy, R, zoom } = S;
  for (const { el, at } of seas) {
    const { x, y, z } = view.to(at);
    const o = clamp((z - 0.45) * 4) * clamp(2 - zoom);
    show(el, o, `translate(${cx + x * R}px,${cy - y * R}px) translate(-50%,-50%)`);
  }

  // places in a stack are pushed down until they clear each other, then the stack is centred again
  // a pin can be in one stack from afar and another close up, so they fade into each other
  for (const p of PLACES) p.dy = 0;
  for (const { far, places } of STACKS) {
    const part = far ? clamp(2 - zoom) : clamp(zoom - 1); if (!part) continue;
    let last = -Infinity, moved = 0;
    const push: number[] = [];
    for (const p of places) {
      const y = cy - view.to(p.at).y * R, to = Math.max(y, last + 32 * S.u);
      push.push(to - y); moved += to - y; last = to;
    }
    places.forEach((p, i) => { p.dy += (push[i] - moved / places.length) * part; });
  }

  let d = '';
  for (const p of PLACES) {
    const { x, y, z } = view.to(p.at), X = cx + x * R, Y = cy - y * R + p.dy, out = Math.hypot(X - cx, Y - cy);
    const part = p.stop < 0 ? 1 - split(p.group) : many(p.group) ? split(p.group) : 1;
    const o = clamp((z - 0.08) * 6) * (p.group.trip === S.editing ? 0 : part);
    const on = !S.free && (p.stop < 0 ? p.group.stops.includes(S.active) : p.stop === S.active);
    show(p.el, o, `translate(${X}px,${Y}px)`);
    p.el.classList.toggle('on', on);
    p.el.classList.toggle('left', X + (36 + Math.min(p.name.length * 10, 210)) * S.u > S.edge);
    p.el.style.zIndex = String(on ? 60 : Math.round(z * 50) + 1);
    // the genie aims here, so keep it on the globe even when the place is not
    const pull = Math.min(1, R / (out || 1));
    p.x = cx + (X - cx) * pull; p.y = cy + (Y - cy) * pull; p.up = z > 0.23 && out < R;
    if (Math.abs(p.dy) > 3 && o > 0.5) d += `M${X} ${Y}V${Y - p.dy}m-3-3h6v6h-6z`;
    if (p.stop === S.active && p.stop >= 0) tether(X, Y, z > 0.12 && !flying());
  }
  if (d !== tied) ties.setAttribute('d', tied = d);
  lead.classList.toggle('used', !!d || $('home').classList.contains('show'));
}
