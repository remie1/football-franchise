/**
 * A living picture: a photoreal room with depth, light, weather, and a real view out of its window.
 *
 * A room is built from pictures of one place:
 *  - the room itself in several lights, with the tall things taken out of it;
 *  - those things (a chair, a lamp) cut out on their own, so they really stand in front of what is behind them;
 *  - a map of how near every point is, of where the window glass is and of where the desk is;
 *  - still or moving pictures of the view outside, set far behind the glass, so the view slides behind the frame.
 * This file moves the camera, pushes in on a thing with the rest out of focus, runs rain down the glass,
 * puts whatever canvas it is handed on the television, the desk calendar and the whiteboard, and tells the
 * page where any point of the picture is on the screen. It knows nothing of the game.
 */
import { compile, type Program } from "./gl.js";
import { Painter, dress, type Dress, type Paint } from "./paint.js";
import { DUST_FRAGMENT, DUST_VERTEX, ROOM_FRAGMENT, ROOM_VERTEX } from "./shaders.js";
import { Fader, View, fetchFile, openFilm, type Plate, type Projector } from "./plates.js";

/** A place in a picture: fractions of it, x from the left, y from the top. */
export type Point = readonly [number, number];
export type Box = readonly [number, number, number, number];
/** Four corners, clockwise from the top left. */
export type Quad = readonly [Point, Point, Point, Point];
type Matrix = readonly (readonly number[])[];

/** A thing cut out of the room: its box, and how near each point of it is (x + y*px + z*py, at most w). */
export interface Thing {
  name: string;
  box: Box;
  near: Box;
  /** The corners of its top, for a desk: the floor goes on under it. */
  table?: Quad;
  /** A lamp, which shows in the dark window glass at night. */
  glows?: boolean;
}

export type Surface = "television" | "calendar" | "whiteboard";

export interface Room<Light extends string = string, Sight extends string = string> {
  /** Width over height of its pictures. */
  ratio: number;
  /** Where the view rests when the screen shows only part of the room (-1 to 1), and how far down it rests. */
  start: Point;
  lean: number;
  maps: string;
  lights: Record<Light, { room: string; things: string; paints?: readonly Paint[] }>;
  things: { box: Box; each: readonly Thing[] };
  outside: { near: number; box: Box; views: Record<Sight, { still: string; film?: string; paints?: readonly Paint[] }> };
  window: Quad;
  surfaces: Record<Surface, Quad>;
  /** Where dust drifts in the light; what the lamp and the television light up (middle, reach, strength). */
  beam: Box;
  lamp: Box;
  tvLight: Box;
}

/** What the room looks like now: which of its lights, which view outside, and the night and the rain on top. */
export interface Look<Light extends string = string, Sight extends string = string> {
  light: Light;
  view: Sight;
  night: boolean;
  rain: boolean;
}

/** Where the camera goes: to a point of the picture, or to a thing. */
export interface Shot {
  at: Point;
  /** The thing the point is on, if it is on one. */
  on?: string;
  zoom?: number;
  /** How far right (+) or left (-) of the middle of the screen the point ends up, in parts of its width. */
  side?: number;
  /** The part of the screen's height (top, bottom) that a sheet of paper leaves free, on a narrow screen. */
  clear?: Point | null;
  /** How much of a walk it is (1), and how far out of focus the rest gets (1). */
  walk?: number;
  soft?: number;
  /** Nothing is in focus: the room is only a backdrop. */
  haze?: boolean;
  /** Be there at once. */
  cut?: boolean;
}

export interface SceneOptions {
  /** Nothing moves by itself, and changes are cuts. */
  still?: boolean;
  /** The smaller films. */
  small?: boolean;
  /** A phone or a tablet: smaller pictures, and only those that are showing are kept. */
  touch?: boolean;
}

const SQUARE: Quad = [[0, 0], [1, 0], [1, 1], [0, 1]];
const NOWHERE: Matrix = [[0, 0, -9], [0, 0, -9], [0, 0, 1]];
const DUST = 90;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
const smooth = (t: number): number => t * t * (3 - 2 * t);
const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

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

interface RoomPlate extends Plate {
  room: WebGLTexture;
  things: WebGLTexture;
  wide: number;
}
/** Everything that belongs to the room that is loaded. */
interface Loaded {
  room: Room;
  lights: Fader<string, RoomPlate>;
  views: Fader<string, View>;
  near: WebGLTexture;
  glass: WebGLTexture;
  desk: WebGLTexture;
  depth: { of: Float32Array; w: number; h: number };
  windowM: Matrix;
  windowRatio: number;
  surfaceM: Record<Surface, Matrix>;
  tvBackM: Matrix;
  lampBack: readonly [number, number, number];
}

export class LivingScene implements Projector {
  readonly gl: WebGL2RenderingContext;
  /** What moves with the picture (the names on the things) follows each frame: `dt` is in seconds. */
  readonly frames = new Set<(dt: number) => void>();
  /** The size of the canvas, in CSS pixels. */
  w = 1;
  h = 1;
  /** Something covers the room: it is not drawn and its films do not run. */
  covered = false;
  private readonly still: boolean;
  private readonly small: boolean;
  private readonly touch: boolean;
  private readonly most: number;
  private readonly program: Program;
  private readonly dust: Program;
  private readonly corners: WebGLVertexArrayObject;
  private readonly blank: WebGLTexture;
  private readonly pages: Record<Surface, WebGLTexture>;
  private readonly painter: Painter;
  /** The team color the paint in the pictures is turned into; none: as the pictures came. */
  private color: string | undefined;
  private readonly sharp: EXT_texture_filter_anisotropic | null;
  private readonly got = new Map<string, Promise<Blob>>();
  private loaded: Loaded | null = null;
  private raf = 0;
  private gone = false;

  // The camera: `sway` follows the mouse, `pan` crosses a room that is wider than the screen, `walked` goes 0 to 1 into a shot.
  private want: [number, number] = [0, 0];
  private quick = 3.2;
  private sway: [number, number] = [0, 0];
  private pan: [number, number] = [0, 0];
  private spare: readonly number[] = [0, 0];
  private resting: readonly number[] = [1, 1];
  private shot: Shot | null = null;
  private walked = 0;
  private walkTo = 0;
  private focusNear = 0.3;
  private time = 0;
  private dark = 0;
  private rain = 0;
  private darkTo = 0;
  private rainTo = 0;
  // What `project` and `draw` need of the frame that was worked out last.
  private middle: readonly number[] = [0.5, 0.5];
  private span: readonly number[] = [1, 1];
  private view: readonly number[] = [0, 0];
  private walk = 0;
  private rest = 0.3;
  private haze = 0;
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
    this.program = compile(gl, ROOM_VERTEX, ROOM_FRAGMENT);
    this.dust = compile(gl, DUST_VERTEX, DUST_FRAGMENT);
    this.corners = gl.createVertexArray()!;
    this.sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    this.painter = new Painter(gl, this.corners);
    this.blank = this.dot(0);
    this.pages = { television: this.dot(0), calendar: this.dot(255), whiteboard: this.dot(255) };
  }

  // ---- files, pictures and textures ----

  /** Each file is fetched once, and kept as it came. */
  private file(src: string, heard?: (bytes: number) => void): Promise<Blob> {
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
  private async plate(src: string, heard?: (bytes: number) => void): Promise<ImageBitmap> {
    const a = await this.picture(src, heard);
    if (a.width <= this.most) return a;
    const b = await createImageBitmap(a, { resizeWidth: this.most, resizeHeight: Math.round((this.most * a.height) / a.width), resizeQuality: "high" });
    a.close();
    return b;
  }

  private shape(min: number, mag: number): void {
    const { gl } = this;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  /** Put a picture in a texture, in the team's color if it is to wear it. */
  fill(texture: WebGLTexture, src: TexImageSource, wear?: Dress): WebGLTexture {
    const { gl } = this;
    if (wear === undefined) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    } else {
      // A film's own size is not the size it is shown at.
      const [wide, high] = "videoWidth" in src ? [src.videoWidth, src.videoHeight] : [(src as ImageBitmap).width, (src as ImageBitmap).height];
      this.painter.paint(texture, src, wide, high, wear);
    }
    return this.smooth(texture);
  }
  private smooth(texture: WebGLTexture): WebGLTexture {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.shape(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
    return texture;
  }
  /** A texture of one gray. */
  private dot(gray: number): WebGLTexture {
    const { gl } = this;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([gray, gray, gray, 255]));
    this.shape(gl.LINEAR, gl.LINEAR);
    return texture;
  }
  /**
   * Show a canvas on something flat in the room. On the calendar and the whiteboard, white is what is bare.
   * With `under`, that picture goes beneath the canvas and shows where the canvas is clear.
   */
  put(surface: Surface, canvas: HTMLCanvasElement, under?: { picture: TexImageSource; wear?: Dress | undefined }): void {
    if (this.gone) return;
    if (under === undefined) this.fill(this.pages[surface], canvas);
    else {
      this.painter.paint(this.pages[surface], under.picture, canvas.width, canvas.height, under.wear, canvas);
      this.smooth(this.pages[surface]);
    }
    if (this.sharp !== null) this.gl.texParameteri(this.gl.TEXTURE_2D, this.sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }

  // ---- the room ----

  /** Fetch a room and show it. `heard` follows the loading, in bytes. */
  async load(room: Room, look: Look, heard?: (bytes: number) => void): Promise<void> {
    const { gl } = this;
    const used = new Set<string | undefined>();   // the colors that pictures were made in while this waited
    const worn = (paints: readonly Paint[] | undefined): Dress | undefined => {
      used.add(this.color);
      return dress(paints, this.color);
    };
    const lights = new Fader<string, RoomPlate>(async (key) => {
      const l = room.lights[key]!;
      const [wall, things] = await Promise.all([this.plate(l.room, heard), this.picture(l.things, heard, "premultiply")]);
      const made = { room: this.fill(gl.createTexture()!, wall, worn(l.paints)), things: this.fill(gl.createTexture()!, things), wide: wall.width };
      wall.close();
      things.close();
      return { ...made, free: () => { gl.deleteTexture(made.room); gl.deleteTexture(made.things); } };
    }, this.touch);
    const views = new Fader<string, View>(async (key) => {
      const v = room.outside.views[key]!;
      const still = await this.picture(v.still, heard);
      return new View(this, still, this.still ? undefined : v.film, worn(v.paints));
    }, this.touch);
    const drop = (): void => { lights.free(); views.free(); };
    const [maps] = await Promise.all([this.picture(room.maps, heard), lights.show(look.light, true), views.show(look.view, true)])
      .catch((why: unknown) => { drop(); throw why; });   // what did come is let go, films and all
    if (this.gone) { drop(); maps.close(); return; }
    this.loaded = this.measure(room, lights, views, maps);
    this.pan = this.touch ? [room.start[0], room.start[1]] : [this.want[0], this.want[1]];
    if (this.touch) this.want = [this.pan[0], this.pan[1]];
    // The color changed on the way: the room opens in the new one.
    if ([...used].some((c) => c !== this.color)) await this.renew(true);
    void this.set(look, true);
  }

  /** Turn the team's paint to another color; the pictures are made again and fade across. */
  async wear(color: string | undefined, cut = false): Promise<void> {
    if (color === this.color) return;
    this.color = color;
    await this.renew(cut || this.still);
  }
  private async renew(cut: boolean): Promise<void> {
    if (this.loaded === null) return;
    // A picture that can't be made again leaves the old one up.
    await Promise.all([this.loaded.lights.renew(cut), this.loaded.views.renew(cut)]).catch((why: unknown) => console.warn("The room keeps its old color.", why));
  }

  /** Change the hour, the weather or what is outside; the pictures fade across. */
  async set(look: Look, cut = false): Promise<void> {
    this.darkTo = look.night ? 1 : 0;
    this.rainTo = look.rain ? 1 : 0;
    if (cut || this.still) { this.dark = this.darkTo; this.rain = this.rainTo; }
    if (this.loaded === null) return;
    await Promise.all([this.loaded.lights.show(look.light, cut), this.loaded.views.show(look.view, cut)]);
  }

  /** Fetch what the room may show next, so that the change is quick when it comes. */
  async warm(looks: readonly Look[]): Promise<void> {
    const room = this.loaded?.room;
    if (room === undefined) return;
    for (const { light, view } of looks) {
      const l = room.lights[light]!;
      for (const src of [l.room, l.things, room.outside.views[view]!.still]) if (!this.gone) await this.file(src).catch(() => {});
    }
  }

  /** Read the maps, and work out where the flat things lie. The upper map holds nearness (red and green) and the glass (blue); the lower one the desk. */
  private measure(room: Room, lights: Loaded["lights"], views: Loaded["views"], maps: ImageBitmap): Loaded {
    const { gl } = this;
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
    const glass = new Uint8Array(n);
    const desk = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      depth[i] = (px[i * 4]! * 256 + px[i * 4 + 1]!) / 65535;
      glass[i] = px[i * 4 + 2]!;
      desk[i] = px[(i + n) * 4]!;
    }
    const map = (inner: number, type: number, data: ArrayBufferView, mips: boolean): WebGLTexture => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, gl.RED, type, data);
      if (mips) gl.generateMipmap(gl.TEXTURE_2D);
      this.shape(mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, gl.LINEAR);
      return t;
    };
    const depthAt = ([x, y]: Point): number => depth[clamp(Math.round(y * h), 0, h - 1) * w + clamp(Math.round(x * w), 0, w - 1)]!;
    // The lamp and the television show up in the dark glass as far behind it as they stand in front of it.
    const [tl, tr, , bl] = room.window;
    const pane = depthAt([(tl[0] + tr[0]) / 2, bl[1] + 0.02]);
    const behind = (near: number): number => 1 / (2 / pane - 1 / near);
    const lamp = room.things.each.find((t) => t.glows === true);
    const lampNear = lamp?.near[0] ?? 0.6;
    const thrown = room.surfaces.television.map((p): Point => {
      const d = depthAt(p);
      const k = behind(d) / d;
      return [0.5 + (p[0] - 0.5) * k, 0.5 + (p[1] - 0.5) * k];
    }) as unknown as Quad;
    return {
      room, lights, views,
      near: map(gl.R16F, gl.FLOAT, depth, false),
      glass: map(gl.R8, gl.UNSIGNED_BYTE, glass, true),
      desk: map(gl.R8, gl.UNSIGNED_BYTE, desk, true),
      depth: { of: depth, w, h },
      windowM: homography(room.window, SQUARE),
      windowRatio: ((tr[0] - tl[0]) * room.ratio) / (bl[1] - tl[1]),
      surfaceM: {
        television: homography(room.surfaces.television, SQUARE),
        calendar: homography(room.surfaces.calendar, SQUARE),
        whiteboard: homography(room.surfaces.whiteboard, SQUARE),
      },
      tvBackM: homography(thrown, SQUARE),
      lampBack: lamp === undefined ? [0.2, 1, 9] : [behind(lampNear), lampNear / behind(lampNear), lamp.box[0]],
    };
  }

  /** How near a point of the picture is, counting the thing named `on` if the point is on one. */
  private nearOf(p: Point, on?: string): number {
    const { room, depth } = this.loaded!;
    const t = on === undefined ? undefined : room.things.each.find((x) => x.name === on);
    if (t !== undefined) return Math.min(t.near[3], t.near[0] + t.near[1] * p[0] + t.near[2] * p[1]);
    return depth.of[clamp(Math.round(p[1] * depth.h), 0, depth.h - 1) * depth.w + clamp(Math.round(p[0] * depth.w), 0, depth.w - 1)]!;
  }

  // ---- the camera ----

  /** Look to one side or the other, up or down (-1 to 1). Where the screen shows only part of the room, the view goes across it. */
  look(x: number, y: number, quick = 3.2): void {
    this.want = [clamp(x, -1, 1), clamp(y, -1, 1)];
    this.quick = quick;
  }
  /** Drag the room under a finger, by so many CSS pixels. */
  drag(dx: number, dy: number, quick = 16): void {
    const by = (d: number, i: 0 | 1): number => (d / (i === 1 ? this.h : this.w)) * (this.spare[i]! > 0.02 ? this.resting[i]! / this.spare[i]! : 2);
    this.look(this.want[0] - by(dx, 0), this.want[1] - by(dy, 1), quick);
  }
  /** Bring a point of the picture into view. */
  face([x, y]: Point): void {
    const to = (v: number, i: 0 | 1): number => (this.spare[i]! > 0.02 ? (v - 0.5) / this.spare[i]! : 0);
    this.look(to(x, 0), to(y, 1));
  }
  /** Move in on something, or (with null) step back to where the whole room shows. */
  push(shot: Shot | null, cut = false): void {
    if (shot !== null) {
      this.shot = shot;
      this.focusNear = this.loaded === null ? 0.3 : this.nearOf(shot.at, shot.on);
      this.walkTo = 1;
    } else this.walkTo = 0;
    if (cut || shot?.cut === true || this.still) this.walked = this.walkTo;
  }

  /** Where a point of the picture is on the screen now, in CSS pixels. */
  project(p: Point, on?: string): Point {
    const k = this.nearOf(p, on) - this.rest;
    const f = this.shot?.at ?? [0.5, 0.5];
    const q = ([0, 1] as const).map((i) => p[i] + (this.view[i]! + (p[i] - f[i]) * this.walk) * k);
    return [((q[0]! - this.middle[0]!) / this.span[0]! + 0.5) * this.w, ((q[1]! - this.middle[1]!) / this.span[1]! + 0.5) * this.h];
  }

  private step(dt: number): void {
    const { room, lights, views } = this.loaded!;
    this.time += dt;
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
    lights.step(dt, this.still ? 0.001 : 2.2);
    views.step(dt, this.still ? 0.001 : 2.2);

    const e = ease(this.walked);
    const shot = this.shot;
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    // A little of the picture lies past the edges, so the camera has room to sway.
    const over = 1.055;
    const screen = this.w / Math.max(1, this.h);
    const seen = (zoom: number): readonly number[] => (screen > room.ratio ? [1 / zoom, room.ratio / screen / zoom] : [screen / room.ratio / zoom, 1 / zoom]);
    this.resting = seen(over);
    const zoom = shot?.zoom ?? 1.55;
    this.span = seen(over * lerp(1, shot?.clear ? lerp(1, zoom, 0.5) : zoom, e));
    // Where the screen shows only part of the room, the view can go across the rest of it; it rests toward the desk, not the ceiling.
    this.spare = this.resting.map((s) => Math.max(0, 0.5 - s / 2 - 0.03));
    const from = this.spare.map((s, i) => 0.5 + clamp(this.pan[i]! + (i === 1 ? room.lean : 0), -1, 1) * s);
    const at = shot?.at ?? [0.5, 0.5];
    const [top, low] = shot?.clear ?? [0, 1];
    const aim = [at[0] - (shot?.clear ? 0 : shot?.side ?? 0) * this.span[0]!, at[1] - ((top + low) / 2 - 0.5) * this.span[1]!];
    this.middle = ([0, 1] as const).map((i) => {
      const s = this.span[i]!;
      const least = s * 0.5 + 0.004;
      const greatest = i === 1 ? 1 - (lerp(1, low, e) - 0.5) * s - 0.004 : 1 - least;
      return clamp(lerp(from[i]!, aim[i]!, e), s > 1 ? least : Math.min(least, 0.5), Math.max(greatest, s > 1 ? least : 0.5));
    });
    const reach = 0.022;
    this.view = [-this.sway[0] * reach, -this.sway[1] * reach * 0.6 * room.ratio];
    this.walk = 0.42 * e * (shot?.walk ?? 1);
    this.rest = lerp(0.3, this.focusNear, e);
    this.haze = 0.011 * e * (shot?.soft ?? 1);
    this.draw();
    for (const f of this.frames) f(dt);
  }

  private draw(): void {
    const { gl } = this;
    const { room, lights, views, ...m } = this.loaded!;
    if (lights.now === null || lights.next === null) return;
    // At most 8.4 million pixels, two for each CSS pixel, and half as many each way when nothing is in focus anyway.
    const blurred = this.shot?.haze === true && this.walked > 0.6 ? 0.5 : 1;
    const px = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(8.4e6 / Math.max(1, this.w * this.h))) * this.detail * blurred;
    const W = Math.max(1, Math.round(this.w * px));
    const H = Math.max(1, Math.round(this.h * px));
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.useProgram(this.program.program);
    gl.bindVertexArray(this.corners);

    const u = this.program.at;
    const textures: Record<string, WebGLTexture | null | undefined> = {
      uNear: m.near, uGlass: m.glass, uDesk: m.desk,
      uRoomA: lights.now.room, uRoomB: lights.next.room, uThingA: lights.now.things, uThingB: lights.next.things,
      uOutA: views.now?.still, uOutA2: views.now?.moving, uOutB: views.next?.still, uOutB2: views.next?.moving,
      uTv: this.pages.television, uInk: this.pages.calendar, uBoard: this.pages.whiteboard,
    };
    Object.entries(textures).forEach(([name, texture], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture ?? this.blank);
      gl.uniform1i(u[name] ?? null, unit);
    });
    const pic = [W / this.span[0]!, H / this.span[1]!];
    const smaller = (wide: number): number => Math.max(0, Math.log2(wide / pic[0]!) - 0.25);
    const { outside, things } = room;
    const calm: Box = [0, 0, 1, 0];
    const numbers: Record<string, number> = {
      uRoomMix: smooth(lights.t), uOutMix: smooth(views.t), uMoveA: views.now?.mix ?? 0, uMoveB: views.next?.mix ?? 0,
      uDark: this.dark, uRain: this.rain, uTime: this.time % 3600, uGrain: 0.018,
      uSun: this.still ? 1 : 1 + 0.07 * Math.sin(this.time * 0.11) + 0.05 * Math.sin(this.time * 0.043 + 2),
      uK: this.walk, uRest: this.rest, uDof: this.haze, uDofAt: this.shot?.haze === true ? -1 : this.focusNear,
      uAspect: room.ratio, uWinA: m.windowRatio, uOutNear: outside.near,
      uRoomWide: lights.now.wide, uLod: smaller(lights.now.wide), uOutLod: smaller((views.now?.wide ?? 1) / outside.box[2]),
    };
    for (const [name, value] of Object.entries(numbers)) gl.uniform1f(u[name] ?? null, value);
    for (const [name, value] of Object.entries({ uView: this.view, uFocus: this.shot?.at ?? [0.5, 0.5], uC: this.middle, uS: this.span, uPic: pic })) gl.uniform2fv(u[name] ?? null, [...value]);
    const boxes: Record<string, Box> = {
      uBox: outside.box, uAtlas: [things.box[0], things.box[1], things.box[2] - things.box[0], things.box[3] - things.box[1]],
      uLamp: this.still ? calm : room.lamp, uTvLight: this.still ? calm : room.tvLight,
    };
    for (const [name, value] of Object.entries(boxes)) gl.uniform4fv(u[name] ?? null, [...value]);
    gl.uniform3fv(u.uLampBack ?? null, [...m.lampBack]);
    const matrices = { uWinM: m.windowM, uTvM: m.surfaceM.television, uInkM: m.surfaceM.calendar, uBoardM: m.surfaceM.whiteboard, uTvBack: m.tvBackM };
    for (const [name, rows] of Object.entries(matrices)) gl.uniformMatrix3fv(u[name] ?? null, false, [0, 1, 2].flatMap((c) => rows.map((r) => r[c]!)));
    gl.uniform1i(u.uCount ?? null, things.each.length);
    gl.uniform4fv(u.uAt ?? null, things.each.flatMap((t) => t.box));
    gl.uniform4fv(u.uTilt ?? null, things.each.flatMap((t) => t.near));
    const desk = things.each.findIndex((t) => t.table !== undefined);
    gl.uniform1i(u.uTable ?? null, desk);
    if (desk >= 0) gl.uniform3fv(u.uSides ?? null, sides(things.each[desk]!.table!, room.ratio));
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (this.still || this.dark > 0.95) return;
    const d = this.dust;
    gl.useProgram(d.program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1f(d.at.uTime ?? null, this.time);
    gl.uniform1f(d.at.uAmount ?? null, 0.34 * (1 - this.dark) * (1 - this.rain * 0.9));
    gl.uniform1f(d.at.uPx ?? null, px);
    gl.uniform2fv(d.at.uC ?? null, [...this.middle]);
    gl.uniform2fv(d.at.uS ?? null, [...this.span]);
    gl.uniform2fv(d.at.uView ?? null, [...this.view]);
    gl.uniform4fv(d.at.uBeam ?? null, [...room.beam]);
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
      if (this.loaded !== null && !document.hidden) { this.pace(past); this.step(Math.min(0.05, past)); }
      this.raf = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(tick);
  }
  /** Stop drawing, and the films, while something else covers the room. */
  pause(): void {
    cancelAnimationFrame(this.raf);
    this.cover(true);
  }
  private cover(on: boolean): void {
    this.covered = on;
    this.loaded?.views.now?.heed();
    this.loaded?.views.next?.heed();
  }
  free(): void {
    this.gone = true;
    cancelAnimationFrame(this.raf);
    const { gl, loaded } = this;
    this.frames.clear();
    if (loaded !== null) {
      loaded.lights.free();
      loaded.views.free();
      for (const t of [loaded.near, loaded.glass, loaded.desk]) gl.deleteTexture(t);
    }
    for (const t of [this.blank, ...Object.values(this.pages)]) gl.deleteTexture(t);
    for (const p of [this.program, this.dust]) gl.deleteProgram(p.program);
    this.painter.free();
    this.loaded = null;
    // The canvas is thrown away with the scene, and a browser allows only so many contexts at once.
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

/** The far, right and left sides of a table as lines a*x + b*y + c, above zero inside it. */
function sides(table: Quad, ratio: number): number[] {
  const p = table.map(([x, y]) => [x, y / ratio] as const);
  return ([[0, 1], [1, 2], [3, 0]] as const).flatMap(([i, j]) => {
    const [x, y] = p[i]!;
    const dx = p[j]![0] - x;
    const dy = p[j]![1] - y;
    const long = Math.hypot(dx, dy);
    return [-dy / long, dx / long, (dy * x - dx * y) / long];
  });
}
