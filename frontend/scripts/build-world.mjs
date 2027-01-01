// Turns Natural Earth country shapes into src/assets/world.bin, a flat file the page can draw from
// without parsing, stitching or clipping anything. Run `npm run world` after changing it.
//
// Layout, little endian:
//   u32 header length, header JSON padded with spaces to 4 bytes
//   u32[pieces + 1]   first point of each piece
//   i16[pieces * 4]   bounds of each piece: west, south, east, north
//   i16[points * 2]   lon, lat, each scaled so that +-180 and +-90 are +-32767,
//                     stored as the step from the point before (wrapping), which compresses better
// A piece is one open line (coast, border) or one closed ring (land, countries).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { feature, merge, mesh } from 'topojson-client';
import { geoArea, geoCentroid, geoEquirectangular, geoPath } from 'd3-geo';

const atlas = JSON.parse(readFileSync(createRequire(import.meta.url).resolve('world-atlas/countries-50m.json'), 'utf8'));
const countries = atlas.objects.countries;

const starts = [0], boxes = [], coords = [];
const LON = 32767 / 180, LAT = 32767 / 90;

/** Adds a shape's pieces, cut at the date line, and returns the range of pieces it occupies. */
function add(shape) {
  const from = starts.length - 1;
  let piece = [];
  const end = () => {
    if (piece.length >= 4) {
      let w = 32767, s = 32767, e = -32767, n = -32767;
      for (let i = 0; i < piece.length; i += 2) {
        w = Math.min(w, piece[i]); e = Math.max(e, piece[i]);
        s = Math.min(s, piece[i + 1]); n = Math.max(n, piece[i + 1]);
      }
      boxes.push(w, s, e, n);
      for (const v of piece) coords.push(v);
      starts.push(coords.length / 2);
    }
    piece = [];
  };
  const point = (x, y) => {
    const a = Math.round(x * LON), b = Math.round(-y * LAT), k = piece.length;
    if (k && piece[k - 2] === a && piece[k - 1] === b) return;
    piece.push(a, b);
  };
  const degrees = geoEquirectangular().scale(180 / Math.PI).translate([0, 0]).precision(0);
  geoPath(degrees, { beginPath() {}, moveTo(x, y) { end(); point(x, y); }, lineTo: point, closePath: end, arc() {} })(shape);
  end();
  return [from, starts.length - 1];
}

/** The recognisable part of a country: far-flung and tiny islands stay uncoloured. */
function mainland(f) {
  const g = f.geometry;
  const parts = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((c) => {
    const p = { type: 'Polygon', coordinates: c };
    return { c, area: geoArea(p), lat: geoCentroid(p)[1] };
  });
  const top = Math.max(...parts.map((p) => p.area));
  const keep = parts.filter((p) => p.area > top * 0.02 && p.lat < 72);
  return { type: 'MultiPolygon', coordinates: (keep.length ? keep : parts).map((p) => p.c) };
}

const header = {
  coast: add(mesh(atlas, countries, (a, b) => a === b)),
  border: add(mesh(atlas, countries, (a, b) => a !== b)),
  land: add(merge(atlas, countries.geometries)),
  countries: {},
};
for (const f of feature(atlas, countries).features) if (f.geometry) header.countries[f.properties.name] = add(mainland(f));

const steps = new Int16Array(coords.length);
for (let i = 0; i < coords.length; i++) steps[i] = coords[i] - (i > 1 ? coords[i - 2] : 0);

header.pieces = starts.length - 1;
header.points = coords.length / 2;
let json = Buffer.from(JSON.stringify(header));
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
const size = Buffer.alloc(4);
size.writeUInt32LE(json.length);
const out = Buffer.concat([size, json, ...[new Uint32Array(starts), new Int16Array(boxes), steps].map((a) => Buffer.from(a.buffer))]);
mkdirSync(new URL('../src/assets/', import.meta.url), { recursive: true });
writeFileSync(new URL('../src/assets/world.bin', import.meta.url), out);
console.log(`world.bin: ${(out.length / 1024).toFixed(0)} KB, ${header.pieces} pieces, ${header.points} points`);
