import { clamp, type LonLat } from './geo.ts';
import { FRAGMENT, VERTEX } from './shader.ts';
import { centred, type Window, type World } from './world.ts';

/** Space around the globe for the degree ticks, in CSS pixels. */
const RIM = 17;
const TILE = 1024;

type Sheet = { texture: WebGLTexture; w: number; h: number; mips: boolean };
type Near = { at: LonLat; zoom: number; span: number; country: string };

/**
 * Draws the globe. Memory is kept down by:
 *  - a canvas only as big as the globe, without depth, stencil or multisampling;
 *  - map sheets at 2 bytes a pixel (1 for the selected country), painted through one small tile;
 *  - the close-up sheet existing only while zoomed in.
 */
export class Renderer {
  near: Near | null = null;
  private gl: WebGL2RenderingContext | null;
  private at: Record<string, WebGLUniformLocation | null> = {};
  private world: World | null = null;
  private visited: string[] = [];
  private map: Sheet | null = null;
  private active: Sheet | null = null;
  private close: Sheet | null = null;
  private lit = '';
  private half = 0;
  private dpr = 1;
  private canvas: HTMLCanvasElement;
  /** Size of the printed dots, 1 on a laptop. */
  ink = 1;
  /** Called when the browser hands the graphics back after taking them away. */
  onrestore = () => {};

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    if (this.gl) this.start();
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => {
      // everything made before, or while it was away, is gone
      this.map = this.active = this.close = this.near = null;
      this.start();
      if (this.world) this.load(this.world, this.visited);
      this.onrestore();
    });
  }

  get works() { return !!this.gl; }

  private start() {
    const gl = this.gl!, program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(program, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.deleteShader(s);
    }
    gl.linkProgram(program); gl.useProgram(program);
    for (const k of ['half_', 'zoom', 'lens', 'dpr', 'ink', 'lit_', 'nearOn', 'turn', 'nearAt', 'map', 'chosen', 'near']) this.at[k] = gl.getUniformLocation(program, k);
    gl.uniform1i(this.at.map!, 0); gl.uniform1i(this.at.chosen!, 1); gl.uniform1i(this.at.near!, 2);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  }

  /** `radius` is the largest the globe gets, in CSS pixels. */
  resize(radius: number, dpr: number) {
    const px = Math.ceil((radius + RIM) * dpr) * 2;
    this.dpr = dpr;
    this.half = px / 2;
    if (this.canvas.width !== px) this.canvas.width = this.canvas.height = px;
    this.canvas.style.width = this.canvas.style.height = `${px / dpr}px`;
    // a small globe does not need the big map
    const want = radius * dpr > 420 ? 4096 : 2048;
    if (this.world && this.map?.w !== want) this.load(this.world, this.visited);
  }

  /** Half the canvas, in CSS pixels: what to subtract to centre it. */
  get offset() { return this.half / this.dpr; }

  load(world: World, visited: string[]) {
    this.world = world; this.visited = visited;
    if (!this.gl) return;
    const w = (this.half / this.dpr - RIM) * this.dpr > 420 ? 4096 : 2048;
    this.map = this.sheet(0, this.map, w, w / 2, this.gl.RGB565, true);
    this.paint(this.map, { west: -180, north: 90, scale: w / 360, w, h: w / 2 }, 2.6 * w / 4096, 1.6 * w / 4096, '');
    if (!this.active) { const lit = this.lit; this.lit = ''; this.light(lit); }
  }

  /** Marks countries as selected. Several are joined with |. */
  light(country: string) {
    if (!country || country === this.lit) return;
    this.lit = country;
    if (!this.gl || !this.world) return;
    const w = 2048;
    this.active = this.sheet(1, this.active, w, w / 2, this.gl.R8, true);
    this.paint(this.active, { west: -180, north: 90, scale: w / 360, w, h: w / 2 }, 0, 0, country);
  }

  /** The world sheet is too coarse to zoom into, so draw this neighbourhood finely. */
  focus(at: LonLat, zoom: number, country: string, radius: number) {
    const { gl, world } = this;
    if (!gl || !world) return;
    const px = this.half < 500 ? 2048 : 3072, seen = 180 / zoom;
    const span = Math.min(150, seen * 1.4 / Math.max(0.3, Math.cos(at[1] * Math.PI / 180)));
    const css = px / span / (radius * zoom * Math.PI / 180);
    this.close = this.sheet(2, this.close, px, px, gl.RGB565, true);
    this.paint(this.close, centred(at, span, px), 1.7 * css, 1.3 * css, country);
    this.near = { at, zoom, span, country };
  }

  /** Gives the close-up's memory back. */
  unfocus() {
    if (this.close) this.gl?.deleteTexture(this.close.texture);
    this.close = this.near = null;
  }

  private sheet(unit: number, old: Sheet | null, w: number, h: number, format: number, mips: boolean): Sheet {
    const gl = this.gl!;
    gl.activeTexture(gl.TEXTURE0 + unit);
    if (old && old.w === w && old.h === h) { gl.bindTexture(gl.TEXTURE_2D, old.texture); return old; }
    if (old) gl.deleteTexture(old.texture);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(w)) + 1 : 1, format, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { texture, w, h, mips };
  }

  /** Paints into the sheet bound last, one tile at a time, so no full-size canvas ever exists. */
  private paint(sheet: Sheet, win: Window, coast: number, border: number, country: string) {
    const gl = this.gl!, world = this.world!, only = sheet === this.active;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = TILE;
    const x = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!;
    x.lineJoin = 'round';
    for (let ty = 0; ty < sheet.h; ty += TILE) for (let tx = 0; tx < sheet.w; tx += TILE) {
      const tile = { west: win.west + tx / win.scale, north: win.north - ty / win.scale, scale: win.scale, w: TILE, h: TILE };
      const draw = (what: Parameters<World['trace']>[1], colour: string, line = 0) => {
        x.beginPath(); world.trace(x, what, tile, !line);
        if (line) { x.strokeStyle = colour; x.lineWidth = line; x.stroke(); } else { x.fillStyle = colour; x.fill(); }
      };
      x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, TILE, TILE);
      x.globalCompositeOperation = 'lighter';
      if (only) for (const c of country.split('|')) draw({ country: c }, '#f00');
      else {
        draw('land', '#f00');
        for (const c of new Set(country ? [...this.visited, ...country.split('|')] : this.visited)) draw({ country: c }, sheet === this.map || country.split('|').includes(c) ? '#00f' : '#000080');
        draw('coast', '#0f0', coast); draw('border', '#060', border);
      }
      if (only) gl.texSubImage2D(gl.TEXTURE_2D, 0, tx, ty, gl.RED, gl.UNSIGNED_BYTE, canvas);
      else gl.texSubImage2D(gl.TEXTURE_2D, 0, tx, ty, gl.RGB, gl.UNSIGNED_SHORT_5_6_5, canvas);
    }
    if (sheet.mips) gl.generateMipmap(gl.TEXTURE_2D);
    canvas.width = canvas.height = 0; // hand the pixels back now, not at the next clean-up
  }

  /** `lens` is the radius of the ball on screen. */
  draw(turn: Float32Array, lens: number, zoom: number, selected: boolean) {
    const { gl, at, near } = this;
    if (!gl || gl.isContextLost()) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.uniform1f(at.half_!, this.half); gl.uniform1f(at.dpr!, this.dpr); gl.uniform1f(at.ink!, this.ink);
    gl.uniform1f(at.zoom!, zoom); gl.uniform1f(at.lens!, lens);
    gl.uniform1f(at.lit_!, selected && this.active ? 1 : 0);
    gl.uniformMatrix3fv(at.turn!, false, turn);
    gl.uniform1f(at.nearOn!, near ? clamp((zoom / near.zoom - 0.4) / 0.35) : 0);
    if (near) gl.uniform3f(at.nearAt!, (near.at[0] - near.span / 2) / 360 + 0.5, 0.5 - (near.at[1] + near.span / 2) / 180, near.span);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
