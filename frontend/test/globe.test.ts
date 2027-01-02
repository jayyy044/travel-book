import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { geoCentroid, geoDistance, geoRotation } from 'd3-geo';
import { Turn, distance, middle, turn, TILT, type LonLat } from '../src/globe/geo.ts';
import { World } from '../src/globe/world.ts';
import { CITIES } from '../src/data/cities.ts';
import { title, TRIPS } from '../src/data/trips.ts';

const near = (a: number, b: number, e = 1e-4) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
const places: LonLat[] = [[0, 0], [90, 0], [135.77, 35.01], [-72.89, -49.33], [14.2, 68.2], [179.5, -17]];

test('turning the globe matches d3-geo, both ways', () => {
  for (const [lon, lat] of [[20, -12], [-137, -35], [200, 60], [0, 0]] as LonLat[]) {
    const t = new Turn().set(lon, lat), d3 = geoRotation([lon, lat, TILT]);
    for (const p of places) {
      const [l, f] = d3(p).map((v) => v * Math.PI / 180) as LonLat;
      t.to(p);
      near(t.x, Math.cos(f) * Math.sin(l)); near(t.y, Math.sin(f)); near(t.z, Math.cos(f) * Math.cos(l));
      if (t.z > 0.05) { assert.ok(t.from(t.x, t.y)); near(turn(t.lon - p[0]), 0, 1e-3); near(t.lat, p[1], 1e-3); }
    }
    t.from(0, 0); near(turn(t.lon + lon), 0, 1e-3); near(t.lat, -lat, 1e-3);
  }
  assert.equal(new Turn().set(0, 0).from(0.9, 0.9), false);
});

test('zoomed in, places and screen still match both ways, and the view stays on the ball', () => {
  const t = new Turn();
  for (const zoom of [1.001, 2, 7]) for (const [x, y] of [[0, 0], [0.3, -0.2], [-0.6, 0.7], [0, 0.99]]) {
    t.set(-137, -35, zoom); assert.ok(t.from(x, y));
    t.to([t.lon, t.lat]); near(t.x, x, 1e-3); near(t.y, y, 1e-3); near(t.z, Math.sqrt(1 - x * x - y * y), 1e-2);
  }
  t.set(0, 0, 4).to([60, 0]); assert.ok(t.z < 0 && Math.hypot(t.x, t.y) < 1.0001, 'out of view');
});

test('distance and middle match d3-geo', () => {
  for (const a of places) for (const b of places) near(distance(a, b), geoDistance(a, b));
  const ps = places.slice(2, 3).concat([[139.69, 35.69], [135.5, 34.69]]), c = geoCentroid({ type: 'MultiPoint', coordinates: ps });
  near(middle(ps)[0], c[0]); near(middle(ps)[1], c[1]);
});

const file = readFileSync(new URL('../src/assets/world.bin', import.meta.url));
const world = new World(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));

/** Even-odd test of whether a traced shape covers the centre of a window. */
function covers(what: Parameters<World['trace']>[1], at: LonLat, span: number) {
  const px = 400, c = px / 2 + 0.013;
  let inside = false, x0 = 0, y0 = 0, sx = 0, sy = 0;
  const edge = (x1: number, y1: number) => {
    if ((y0 > c) !== (y1 > c) && c < (x1 - x0) * (c - y0) / (y1 - y0) + x0) inside = !inside;
    x0 = x1; y0 = y1;
  };
  world.trace({ moveTo(x, y) { x0 = sx = x; y0 = sy = y; }, lineTo: edge, closePath() { edge(sx, sy); } }, what, { west: at[0] - span / 2, north: at[1] + span / 2, scale: px / span, w: px, h: px }, true);
  return inside;
}

test('the map file puts land and sea in the right places at every zoom', () => {
  for (const span of [300, 60, 12]) {
    assert.ok(covers('land', [138.2, 36.2], span), 'Japan is land');
    assert.ok(covers('land', [178, 67.5], span), 'Chukotka, at the date line, is land');
    assert.ok(covers('land', [0, -80], span), 'Antarctica is land');
    assert.ok(!covers('land', [-150, 10], span), 'the Pacific is sea');
    assert.ok(covers({ country: 'Japan' }, [138.2, 36.2], span));
    assert.ok(!covers({ country: 'Japan' }, [104, 35], span));
  }
});

test('every trip country exists on the map, and trips run oldest to newest', () => {
  for (const s of TRIPS.flatMap((t) => t.stops)) assert.ok(world.has(s.country), s.country);
  for (const [name, country] of CITIES) assert.ok(world.has(country), `${name}: ${country}`);
  for (const s of TRIPS.flatMap((t) => t.stops)) assert.ok(CITIES.some(([n]) => n === s.name), `${s.name} can be searched for`);
  assert.equal(new Set(CITIES.map(([n, c]) => n + c)).size, CITIES.length, 'no city twice');
  const when = TRIPS.map((t) => Date.parse(`1 ${t.when}`));
  assert.deepEqual(when, [...when].sort((a, b) => a - b));
});

test('a trip goes by its countries, each once', () => {
  const at: LonLat = [0, 0], t = { ...TRIPS[0], stops: [{ name: 'Bangkok', country: 'Thailand', at }, { name: 'Hanoi', country: 'Vietnam', at }, { name: 'Krabi', country: 'Thailand', at }] };
  assert.equal(title(t), 'Thailand, Vietnam');
  for (const t of TRIPS) assert.ok(t.stops.length, 'a trip has at least one stop');
});
