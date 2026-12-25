/**
 * What every living picture shares: the canvas, the files and textures, a camera that sways and walks up to
 * things, dust in the light, and drawing a frame at a time. A room (LivingScene.ts) and a table
 * (TableScene.ts) each say how they are put together and what they draw.
 *
 * Places in a picture are fractions of it: x from the left, y from the top. Nearness is 1 / distance.
 */
import { compile, type Program } from "./gl.js";
import { DUST_FRAGMENT, DUST_VERTEX } from "./shaders.js";
import { fetchFile, openFilm } from "./plates.js";

/** A place in a picture: fractions of it, x from the left, y from the top. */
export type Point = readonly [number, number];
export type Box = readonly [number, number, number, number];
/** Four corners, clockwise from the top left. */
export type Quad = readonly [Point, Point, Point, Point];
export type Matrix = readonly (readonly number[])[];

/** How the camera stands in a place. */
export interface Framing {
  /** Width over height of the pictures. */
  ratio: number;
  /** Where the view rests when the screen shows only part of the place (-1 to 1), and how far down it rests. */
  start: Point;
  lean: number;
  /** How much larger than the screen the picture is, so the camera has room to sway; and how wide it is at least, in CSS pixels (0: as wide as the screen). */
  over: number;
  least: number;
  /** How far things move against each other when the camera sways; the nearness that stands still. */
  reach: number;
  rest: number;
}

/** Where the camera goes: to a point of the picture, or to a thing. */
export interface Shot {
  at: Point;
  /** The thing the point is on, if it is on one. */
  on?: string;
  zoom?: number;
  /** How far right (+) or left (-) of the middle of the screen the point ends up, in parts of its width. */
  side?: number;
  /** The part of the screen's height (top, bottom) that the header and a sheet of paper leave free, on a narrow screen. */
  clear?: Point | null;
  /** How much of a walk it is (1), and how far out of focus the rest gets (1). */
  walk?: number;
  soft?: number;
  /** Nothing is in focus: the room is only a backdrop. */
  haze?: boolean;
  /** Be there at once. */
  cut?: boolean;
}

/** How the camera stands in one frame. */
interface Pose {
  /** The part of the picture that the screen shows. */
  middle: Point;
  span: Point;
  /** How far it has walked up to the point `to`, so that near things move against far ones; the nearness that stands still. */
  to: Point;
  walk: number;
  rest: number;
  /** How far things get out of focus, and the nearness that stays sharp (-1: none). */
  haze: number;
  sharp: number;
}

export interface SceneOptions {
  /** Nothing moves by itself, and changes are cuts. */
  still?: boolean;
  /** The smaller films. */
  small?: boolean;
  /** A phone or a tablet: smaller pictures, and only those that are showing are kept. */
  touch?: boolean;
}

const DUST = 90;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
export const smooth = (t: number): number => t * t * (3 - 2 * t);
export const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const mix = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const between = (a: Pose, b: Pose, t: number): Pose => ({
  middle: mix(a.middle, b.middle, t), span: mix(a.span, b.span, t), to: mix(a.to, b.to, t),
  walk: lerp(a.walk, b.walk, t), rest: lerp(a.rest, b.rest, t), haze: lerp(a.haze, b.haze, t), sharp: lerp(a.sharp, b.sharp, t),
});

const NOWHERE: Matrix = [[0, 0, -9], [0, 0, -9], [0, 0, 1]];

/** The 3x3 matrix (rows) that takes the four corners `from` to `to`. */
export function homography(from: Quad, to: Quad): Matrix {
  const A: number[][] = [];
  const b: number[] = [];
  from.forEach(([x, y], i) => {
    const [u, v] = to[i]!;
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(u, v);
  });
  for (let c = 0; c < 8; c++) {
    let pivot = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[pivot]![c]!)) pivot = r;
    [A[c], A[pivot]] = [A[pivot]!, A[c]!];
    [b[c], b[pivot]] = [b[pivot]!, b[c]!];
    if (Math.abs(A[c]![c]!) < 1e-12) return NOWHERE;
    for (let r = 0; r < 8; r++) {
      const k = r === c ? 0 : A[r]![c]! / A[c]![c]!;
      if (k === 0) continue;
      for (let j = c; j < 8; j++) A[r]![j]! -= k * A[c]![j]!;
      b[r]! -= k * b[c]!;
    }
  }
  const h = b.map((x, i) => x / A[i]![i]!);
  return [[h[0]!, h[1]!, h[2]!], [h[3]!, h[4]!, h[5]!], [h[6]!, h[7]!, 1]];
}

/**
 * A maps picture, read. The upper half holds how near every point is (red and green) and one mask (blue);
 * the lower half holds one mask (red).
 */
export interface Maps {
  w: number;
  h: number;
  depth: Float32Array;
  upper: Uint8Array;
  lower: Uint8Array;
}

export abstract class Scene {
  readonly gl: WebGL2RenderingContext;
  /** What moves with the picture (the names on the things) follows each frame: `dt` is in seconds. */
  readonly frames = new Set<(dt: number) => void>();
  /** The size of the canvas, in CSS pixels. */
  w = 1;
  h = 1;
  /** Something covers the place: it is not drawn and its films do not run. */
  covered = false;
  protected readonly still: boolean;
  protected readonly small: boolean;
  protected readonly touch: boolean;
  protected readonly most: number;
  protected readonly dust: Program;
  /** A vertex array with nothing in it, for what is drawn from the vertex's number alone. */
  protected readonly corners: WebGLVertexArrayObject;
  protected readonly blank: WebGLTexture;
  private readonly got = new Map<string, Promise<Blob>>();
  private raf = 0;
  protected gone = false;
  protected framing: Framing = { ratio: 16 / 9, start: [0, 0], lean: 0, over: 1.055, least: 0, reach: 0.022, rest: 0.3 };

  // The camera: `sway` follows the mouse, `pan` crosses a place that is wider than the screen, `walked` goes 0 to 1 into a shot.
  protected want: [number, number] = [0, 0];
  private quick = 3.2;
  private sway: [number, number] = [0, 0];
  private pan: [number, number] = [0, 0];
  private spare: Point = [0, 0];
  /** How much of the picture the screen shows, across and down, before any walk. */
  private resting: Point = [1, 1];
  private shot: Shot | null = null;
  private walked = 0;
  private walkTo = 0;
  private focusNear = 0.3;
  /** Sent on from one thing to another, the camera glides over from where it stood: `t` goes 0 to 1. */
  private glide: { from: Pose; t: number } | null = null;
  protected time = 0;
  protected dark = 0;
  protected rain = 0;
  private darkTo = 0;
  private rainTo = 0;
  // What `project` and `draw` need of the frame that was worked out last.
  protected pose: Pose = { middle: [0.5, 0.5], span: [1, 1], to: [0.5, 0.5], walk: 0, rest: 0.3, haze: 0, sharp: 0.3 };
  protected view: Point = [0, 0];
  // Fewer pixels on a machine that cannot keep up.
  private detail = 1;
  private beats: number[] = [];
  private before: { beat: number; detail: number } | null = null;
  private settled = false;

  /** Throws when the browser has no WebGL 2. */
  constructor(readonly canvas: HTMLCanvasElement, { still = false, small = false, touch = false }: SceneOptions = {}) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (gl === null) throw new Error("this browser has no WebGL 2");
    this.gl = gl;
    this.still = still;
    this.small = small;
    this.touch = touch;
    this.most = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, touch ? 3072 : 8192);
    this.dust = compile(gl, DUST_VERTEX, DUST_FRAGMENT);
    this.corners = gl.createVertexArray()!;
    this.blank = this.dot(0);
  }

  // ---- what a place says of itself ----

  /** The pictures are here, so there is something to draw. */
  protected abstract get ready(): boolean;
  /** How near a point of the picture is, counting the thing named `on` if the point is on one. */
  protected abstract nearOf(p: Point, on?: string): number;
  /** Move on what is the place's own: its fades, and whatever stands in it. */
  protected abstract advance(dt: number): void;
  protected abstract draw(): void;
  /** Let go of what is the place's own. */
  protected abstract release(): void;
  /** Run or hold the films, after `covered` changed. */
  protected heed(): void {}

  // ---- files, pictures and textures ----

  /** Each file is fetched once, and kept as it came. */
  protected file(src: string, heard?: (bytes: number) => void): Promise<Blob> {
    let f = this.got.get(src);
    if (f === undefined) {
      f = fetchFile(src, heard);
      f.catch(() => this.got.delete(src));
      this.got.set(src, f);
    }
    return f;
  }
  /** A looping film that comes in two sizes: AV1 for computers, and a smaller H.264 one for phones and for browsers without AV1. */
  film(src: string): Promise<HTMLVideoElement> {
    return openFilm(this.file(`${src}${this.small ? "-small" : ""}.mp4`));
  }
  /** A short looping film that comes in one size. */
  clip(src: string): Promise<HTMLVideoElement> {
    return openFilm(this.file(`${src}.mp4`));
  }
  async picture(src: string, heard?: (bytes: number) => void, flat: PremultiplyAlpha = "none"): Promise<ImageBitmap> {
    return createImageBitmap(await this.file(src, heard), { premultiplyAlpha: flat, colorSpaceConversion: "none" });
  }
  /** A picture no wider than this graphics card (or phone) should hold. */
  protected async plate(src: string, heard?: (bytes: number) => void): Promise<ImageBitmap> {
    const a = await this.picture(src, heard);
    if (a.width <= this.most) return a;
    const b = await createImageBitmap(a, { resizeWidth: this.most, resizeHeight: Math.round((this.most * a.height) / a.width), resizeQuality: "high" });
    a.close();
    return b;
  }

  protected shape(min: number, mag: number): void {
    const { gl } = this;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  /** Put a picture in a texture. */
  fill(texture: WebGLTexture, src: TexImageSource): WebGLTexture {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    return this.smooth(texture);
  }
  protected smooth(texture: WebGLTexture): WebGLTexture {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.shape(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
    return texture;
  }
  /** A texture of one gray. */
  protected dot(gray: number): WebGLTexture {
    const { gl } = this;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([gray, gray, gray, 255]));
    this.shape(gl.LINEAR, gl.LINEAR);
    return texture;
  }

  /** Read a maps picture, and close it. */
  protected readMaps(maps: ImageBitmap): Maps {
    const w = maps.width;
    const h = maps.height / 2;
    const n = w * h;
    const sheet = document.createElement("canvas");
    sheet.width = w;
    sheet.height = h * 2;
    const c = sheet.getContext("2d", { willReadFrequently: true })!;
    c.drawImage(maps, 0, 0);
    maps.close();
    const px = c.getImageData(0, 0, w, h * 2).data;
    const depth = new Float32Array(n);
    const upper = new Uint8Array(n);
    const lower = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      depth[i] = (px[i * 4]! * 256 + px[i * 4 + 1]!) / 65535;
      upper[i] = px[i * 4 + 2]!;
      lower[i] = px[(i + n) * 4]!;
    }
    return { w, h, depth, upper, lower };
  }
  /** A texture of one number at each point of a map. */
  protected mapTexture({ w, h }: Maps, inner: number, type: number, data: ArrayBufferView, mips: boolean): WebGLTexture {
    const { gl } = this;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, gl.RED, type, data);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    this.shape(mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, gl.LINEAR);
    return t;
  }

  // ---- the camera ----

  /** Look to one side or the other, up or down (-1 to 1). Where the screen shows only part of the place, the view goes across it. */
  look(x: number, y: number, quick = 3.2): void {
    this.want = [clamp(x, -1, 1), clamp(y, -1, 1)];
    this.quick = quick;
  }
  /** Drag the place under a finger, by so many CSS pixels. */
  drag(dx: number, dy: number, quick = 16): void {
    const by = (d: number, i: 0 | 1): number => (d / (i === 1 ? this.h : this.w)) * (this.spare[i] > 0.02 ? this.resting[i] / this.spare[i] : 2);
    this.look(this.want[0] - by(dx, 0), this.want[1] - by(dy, 1), quick);
  }
  /** Bring a point of the picture into view; with `cut`, be there at once. */
  face([x, y]: Point, cut = false): void {
    const to = (v: number, i: 0 | 1): number => (this.spare[i] > 0.02 ? (v - 0.5) / this.spare[i] : 0);
    this.look(to(x, 0), to(y, 1));
    if (cut) this.pan = [this.want[0], this.want[1]];
  }
  /** How wide the whole picture is on the screen at rest, in CSS pixels. */
  get wide(): number {
    return this.w / this.resting[0];
  }
  /** Where the view starts in a place that has just come: a finger finds it at its resting spot, a mouse where it points. */
  protected settle(): void {
    const { start } = this.framing;
    this.pan = this.touch ? [start[0], start[1]] : [this.want[0], this.want[1]];
    if (this.touch) this.want = [this.pan[0], this.pan[1]];
  }
  /** Move in on something, or (with null) step back to where the whole place shows. */
  push(shot: Shot | null, cut = false): void {
    if (shot !== null) {
      if (this.walked > 0) this.glide = { from: this.pose, t: 0 };
      this.shot = shot;
      this.focusNear = this.ready ? this.nearOf(shot.at, shot.on) : 0.3;
      this.walkTo = 1;
    } else this.walkTo = 0;
    if (cut || shot?.cut === true || this.still) { this.walked = this.walkTo; this.glide = null; }
  }
  /** Nothing is in focus, or hardly anything any more. */
  protected get hazy(): boolean {
    return this.shot?.haze === true && this.walked > 0.6 && (this.glide === null || this.glide.t > 0.6);
  }

  /** Where a point of the picture is on the screen now, in CSS pixels. */
  project(p: Point, on?: string): Point {
    const { middle, span, to, walk, rest } = this.pose;
    const k = this.nearOf(p, on) - rest;
    const screen = (i: 0 | 1): number => (p[i] + (this.view[i] + (p[i] - to[i]) * walk) * k - middle[i]) / span[i] + 0.5;
    return [screen(0) * this.w, screen(1) * this.h];
  }

  /** How much of the night and the rain there is to be; the place eases to it, or with `cut` is there at once. */
  protected weather(night: boolean, rain: boolean, cut: boolean): void {
    this.darkTo = night ? 1 : 0;
    this.rainTo = rain ? 1 : 0;
    if (cut || this.still) { this.dark = this.darkTo; this.rain = this.rainTo; }
  }

  protected step(dt: number): void {
    const { ratio, lean, over, least, reach, rest } = this.framing;
    if (!this.still) this.time += dt;
    const near = 1 - Math.exp(-dt * 3.2);
    const fade = this.still ? 1 : 1 - Math.exp(-dt * 1.4);
    const toward = (a: number, to: number): number => (Math.abs(to - a) < 0.002 ? to : lerp(a, to, fade));
    this.dark = toward(this.dark, this.darkTo);
    this.rain = toward(this.rain, this.rainTo);
    const drift = [Math.sin(this.time * 0.13) * 0.32 + Math.sin(this.time * 0.071) * 0.2, Math.sin(this.time * 0.097 + 1) * 0.26];
    for (const i of [0, 1] as const) {
      this.sway[i] = this.still ? 0 : lerp(this.sway[i], this.want[i] * 0.9 + drift[i]!, near);
      this.pan[i] = lerp(this.pan[i], this.want[i], this.still ? 1 : 1 - Math.exp(-dt * this.quick));
    }
    const go = this.still ? 1 : dt / 0.95;
    this.walked += clamp(this.walkTo - this.walked, -go, go);
    this.advance(dt);

    const e = ease(this.walked);
    const shot = this.shot;
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    // A little of the picture lies past the edges, so the camera has room to sway.
    const larger = least > 0 ? Math.max(over, least / Math.max(1, this.w, this.h * ratio)) : over;
    const screen = this.w / Math.max(1, this.h);
    const seen = (zoom: number): Point => (screen > ratio ? [1 / zoom, ratio / screen / zoom] : [screen / ratio / zoom, 1 / zoom]);
    this.resting = seen(larger);
    const zoom = shot?.zoom ?? 1.55;
    const span = seen(larger * lerp(1, shot?.clear ? lerp(1, zoom, 0.5) : zoom, e));
    // Where the screen shows only part of the place, the view can go across the rest of it (a room rests toward the desk, not the ceiling).
    const spare = (s: number): number => Math.max(0, 0.5 - s / 2 - 0.03);
    this.spare = [spare(this.resting[0]), spare(this.resting[1])];
    const to = shot?.at ?? [0.5, 0.5];
    const [top, low] = shot?.clear ?? [0, 1];
    const aim: Point = [to[0] - (shot?.clear ? 0 : shot?.side ?? 0) * span[0], to[1] - ((top + low) / 2 - 0.5) * span[1]];
    const middle = (i: 0 | 1): number => {
      const s = span[i];
      const from = 0.5 + clamp(this.pan[i] + (i === 1 ? lean : 0), -1, 1) * this.spare[i];
      const edge = s * 0.5 + 0.004;
      // Up and down the picture may end where something lies over it: under the header, and under the sheet of paper.
      const least = i === 1 ? edge - lerp(0, top, e) * s : edge;
      const greatest = i === 1 ? 1 - edge + (1 - lerp(1, low, e)) * s : 1 - edge;
      return clamp(lerp(from, aim[i], e), s > 1 ? least : Math.min(least, 0.5), Math.max(greatest, s > 1 ? least : 0.5));
    };
    this.view = [-this.sway[0] * reach, -this.sway[1] * reach * 0.6 * ratio];
    this.pose = {
      middle: [middle(0), middle(1)], span, to,
      walk: 0.42 * e * (shot?.walk ?? 1),
      rest: lerp(rest, this.focusNear, e),
      haze: 0.011 * e * (shot?.soft ?? 1),
      sharp: shot?.haze === true ? -1 : this.focusNear,
    };
    if (this.glide !== null) {
      this.glide.t = Math.min(1, this.glide.t + go);
      this.pose = between(this.glide.from, this.pose, ease(this.glide.t));
      if (this.glide.t === 1) this.glide = null;
    }
    this.draw();
    for (const f of this.frames) f(dt);
  }

  // ---- drawing ----

  /**
   * Give the canvas as many pixels as it should have, and say how many that is for each CSS pixel: at most
   * 8.4 million, two for each CSS pixel, and a part (`blurred`) of that when nothing is in focus anyway.
   */
  protected size(blurred = 1): { px: number; W: number; H: number } {
    const px = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(8.4e6 / Math.max(1, this.w * this.h))) * this.detail * blurred;
    const W = Math.max(1, Math.round(this.w * px));
    const H = Math.max(1, Math.round(this.h * px));
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    return { px, W, H };
  }

  /** Dust in the light that falls through `beam`: by day, when something moves at all. */
  protected drawDust(beam: Box, px: number): void {
    const { gl } = this;
    if (this.still || this.dark > 0.95) return;
    const d = this.dust;
    gl.useProgram(d.program);
    gl.bindVertexArray(this.corners);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1f(d.at.uTime ?? null, this.time);
    gl.uniform1f(d.at.uAmount ?? null, 0.34 * (1 - this.dark) * (1 - this.rain * 0.9));
    gl.uniform1f(d.at.uPx ?? null, px);
    gl.uniform2fv(d.at.uC ?? null, [...this.pose.middle]);
    gl.uniform2fv(d.at.uS ?? null, [...this.pose.span]);
    gl.uniform2fv(d.at.uView ?? null, [...this.view]);
    gl.uniform4fv(d.at.uBeam ?? null, [...beam]);
    gl.drawArrays(gl.POINTS, 0, DUST);
  }

  // ---- running ----

  /** Draw fewer pixels on a machine that cannot keep up (under 27 pictures a second), but only while that really makes it faster. */
  private pace(dt: number): void {
    if (this.settled || this.beats.push(dt) < 45) return;
    const beat = this.beats.sort((a, b) => a - b)[22]!;   // the middle one, so a hiccup while loading does not count
    this.beats = [];
    if (this.before !== null && beat > this.before.beat * 0.9) { this.detail = this.before.detail; this.settled = true; return; }
    if (beat <= 0.037 || this.detail <= 0.5) return;
    this.before = { beat, detail: this.detail };
    this.detail = Math.max(0.5, this.detail * clamp(Math.sqrt(0.03 / beat), 0.6, 0.92));
  }
  run(): void {
    this.cover(false);
    let last = performance.now();
    const tick = (now: number): void => {
      const past = (now - last) / 1000;
      last = now;
      if (this.ready && !document.hidden) { this.pace(past); this.step(Math.min(0.05, past)); }
      this.raf = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(tick);
  }
  /** Stop drawing, and the films, while something else covers the place. */
  pause(): void {
    cancelAnimationFrame(this.raf);
    this.cover(true);
  }
  private cover(on: boolean): void {
    this.covered = on;
    this.heed();
  }
  free(): void {
    this.gone = true;
    cancelAnimationFrame(this.raf);
    const { gl } = this;
    this.frames.clear();
    this.release();
    gl.deleteTexture(this.blank);
    gl.deleteProgram(this.dust.program);
    // The canvas is thrown away with the scene, and a browser allows only so many contexts at once.
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
