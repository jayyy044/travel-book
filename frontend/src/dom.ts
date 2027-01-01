export const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** The person asked their device for less movement. */
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
/** Phones held upright: the trip window sits along the bottom. style.css and book.css use the same rule. */
export const narrow = () => innerWidth <= 860 && innerHeight >= innerWidth;
/** Too little room to keep the list and the trip window open together. */
export const small = () => narrow() || innerHeight < 560;
/** Tells the person something went wrong, on every screen size. */
export const warn = (s: string) => { const n = $('note'); n.textContent = s; n.classList.add('bad'); n.role = 'alert'; };
export const wide = () => innerWidth >= 1280;
export const density = () => Math.min(devicePixelRatio || 1, 2);
export const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
export const smooth = (k: number) => k * k * (3 - 2 * k);
