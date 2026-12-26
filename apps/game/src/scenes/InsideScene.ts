/**
 * A room that you walk into, in the Building or on the street. One scene serves all of a place's rooms, one
 * at a time: the next is made ready while the one before still shows, and then takes its place.
 *
 * A room is its picture by day and at night, a map of how near every point of it is, and whatever it has
 * of: a thing on its wall, steam, a lamp, rain on its glass, water. What is painted on the pictures on their
 * way to the graphics card (the team's color and signs) is for the place to say. It knows nothing of the game.
 */
import { DressedScene } from "./dressed.js";
import { compile, type Program } from "./gl.js";
import { INSIDE_FRAGMENT } from "./insideShaders.js";
import type { Dress } from "./paint.js";
import { Fader, type Plate } from "./plates.js";
import { clamp, homography, smooth, type Box, type Framing, type Matrix, type Point, type Quad, type SceneOptions, type Shot } from "./Scene.js";
import { ROOM_VERTEX } from "./shaders.js";

export type Hour = "day" | "night";

export interface RoomSpec<Out extends string = string> {
  day: string;
  /** Absent: the day's picture serves at night too. */
  night?: string;
  maps: string;
  /** A finer map than the one in `maps`: the water in green, the glass the rain runs on in blue. */
  mask?: string;
  /** Where to stand, so that a sheet of paper on the right covers the room's quiet side. */
  view: { at: Point; zoom: number };
  /** Where the way out leads. */
  out: Out;
  /** How far things move against each other when the camera sways. */
  reach: number;
  /**
   * What is on its wall. A board is white where it is bare, so what is put on it multiplies the picture.
   * Something pinned up is clear where there is nothing, and lit by the room, `light` times as much as the wall under it.
   * A screen shines by itself, as strongly as its `light`, and what is on it lights the room around it. Its
   * `glass` is the outline of its tube in the picture, which clips what is put on it.
   */
  wall: { as: "board"; corners: Quad } | { as: "pinned"; corners: Quad; light: number } | { as: "screen"; corners: Quad; light: number; glass?: readonly Point[] };
  /** Where steam rises (the middle of its foot, how wide, how high), and how much of it. */
  steam?: readonly { at: Box; much: number }[];
  /** A lamp that flickers a little: its middle, how far it reaches, how strongly. */
  lamp?: Box;
  /** Glass with the rain running on it. */
  window?: Quad;
  /** How lively the water is. */
  water?: number;
  beam?: Box;
}

/** The outline of a screen's glass, as parts of what is put on the screen: (0, 0) is its top left corner. */
export function onGlass(corners: Quad, glass: readonly Point[]): Point[] {
  const m = homography(corners, SQUARE);
  return glass.map(([x, y]) => {
    const [u, v, w] = m.map((r) => r[0]! * x + r[1]! * y + r[2]!) as [number, number, number];
    return [u / w, v / w];
  });
}

export interface RoomLook {
  night: boolean;
  rain: boolean;
}

const SQUARE: Quad = [[0, 0], [1, 0], [1, 1], [0, 1]];
const NOWHERE: Quad = [[-9, -9], [-8, -9], [-8, -8], [-9, -8]];
const FRAMING: Framing = { ratio: 16 / 9, start: [0, 0], lean: 0, over: 1.055, least: 0, reach: 0.02, rest: 0.3 };

interface RoomPlate extends Plate {
  room: WebGLTexture;
  wide: number;
}
/** Everything that belongs to one room. */
interface Loaded<Id> {
  id: Id;
  spec: RoomSpec;
  lights: Fader<Hour, RoomPlate>;
  near: WebGLTexture;
  glass: WebGLTexture | null;
  depth: { of: Float32Array; w: number; h: number };
  /** Which dress its pictures were made in. */
  worn: number;
}
/** The room that is being made ready. */
interface Coming<Id> {
  id: Id;
  made: Promise<void>;
  got: Loaded<Id> | null;
  dropped: boolean;
}

export class InsideScene<Id extends string = string> extends DressedScene {
  private readonly program: Program;
  private readonly board: WebGLTexture;
  private readonly pinned: WebGLTexture;
  private readonly sharp: EXT_texture_filter_anisotropic | null;
  private loaded: Loaded<Id> | null = null;
  private coming: Coming<Id> | null = null;
  /** What a screen's picture is cut to its glass on. */
  private glazed: HTMLCanvasElement | null = null;
  private worn = 0;
  private told: RoomLook = { night: false, rain: false };

  /** `dressing` says what is painted on a room's picture. Throws when the browser has no WebGL 2. */
  constructor(canvas: HTMLCanvasElement, options: SceneOptions, private readonly dressing: (id: Id) => Dress | undefined) {
    super(canvas, options);
    const { gl } = this;
    this.program = compile(gl, ROOM_VERTEX, INSIDE_FRAGMENT);
    this.sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    this.board = this.dot(255);
    this.pinned = this.dot(0);
    this.bare();
  }

  /** The room that is showing. */
  get room(): Id | null {
    return this.loaded?.id ?? null;
  }

  // ---- loading ----

  /** Make a room ready, in the light it is to have. Nothing changes on the screen until `take`. */
  prepare(id: Id, spec: RoomSpec, heard?: (bytes: number) => void): Promise<void> {
    if (this.loaded?.id === id) {
      this.forget();
      return this.loaded.lights.show(this.hour(spec), true);
    }
    if (this.coming?.id === id) return this.coming.made;
    this.forget();
    const coming: Coming<Id> = { id, made: Promise.resolve(), got: null, dropped: false };
    coming.made = this.fetch(id, spec, heard).then(
      (got) => {
        if (coming.dropped || this.gone) this.drop(got);
        else coming.got = got;
      },
      (why: unknown) => {
        if (this.coming === coming) this.coming = null;
        throw why;
      },
    );
    this.coming = coming;
    return coming.made;
  }

  /** Let go of the room that was made ready but never taken. */
  forget(): void {
    const coming = this.coming;
    this.coming = null;
    if (coming === null) return;
    coming.dropped = true;
    if (coming.got !== null) this.drop(coming.got);
  }

  /** Show the room that is ready, with a bare wall, standing back from it. False when there is none. */
  take(): boolean {
    const got = this.coming?.got;
    if (got === undefined || got === null) return this.coming === null && this.loaded !== null;
    this.coming = null;
    if (this.loaded !== null) this.drop(this.loaded);
    this.loaded = got;
    this.bare();
    this.framing = { ...FRAMING, reach: got.spec.reach };
    this.settle();
    this.push(null, true);
    // The hour or the team may have changed on the way.
    void got.lights.show(this.hour(got.spec), true).catch((why: unknown) => console.warn("The room keeps its old light.", why));
    if (got.worn !== this.worn) void this.renew(true);
    return true;
  }

  /** `prepare` and `take` in one. */
  async load(id: Id, spec: RoomSpec, heard?: (bytes: number) => void): Promise<void> {
    await this.prepare(id, spec, heard);
    if (!this.gone) this.take();
  }

  private async fetch(id: Id, spec: RoomSpec, heard?: (bytes: number) => void): Promise<Loaded<Id>> {
    const { gl } = this;
    const worn = this.worn;
    const lights = new Fader<Hour, RoomPlate>(async (key) => {
      const picture = await this.plate(spec[key] ?? spec.day, heard);
      const wide = picture.width;
      const room = this.made(picture, this.dressing(id));
      return { room, wide, free: () => gl.deleteTexture(room) };
    }, this.touch);
    const [maps, mask] = await Promise.all([this.picture(spec.maps, heard), spec.mask === undefined ? undefined : this.picture(spec.mask, heard), lights.show(this.hour(spec), true)])
      .catch((why: unknown) => { lights.free(); throw why; });
    const read = this.readMaps(maps);
    return {
      id, spec, lights, worn,
      near: this.mapTexture(read, gl.R16F, gl.FLOAT, read.depth, false),
      glass: mask === undefined ? null : this.made(mask),
      depth: { of: read.depth, w: read.w, h: read.h },
    };
  }
  private drop(room: Loaded<Id>): void {
    room.lights.free();
    this.gl.deleteTexture(room.near);
    if (room.glass !== null) this.gl.deleteTexture(room.glass);
  }

  // ---- what it is told ----

  /** The light a room is to have: a room without a night picture keeps its day's. */
  private hour(spec: RoomSpec): Hour {
    return this.told.night && spec.night !== undefined ? "night" : "day";
  }

  /** The hour and the weather; the room eases to them, or with `cut` is there at once. */
  set(look: RoomLook, cut = false): void {
    this.told = look;
    this.weather(look.night, look.rain, cut);
    const spec = this.loaded?.spec;
    if (spec !== undefined) void this.loaded?.lights.show(this.hour(spec), cut || this.still).catch((why: unknown) => console.warn("The room keeps its old light.", why));
  }

  /** The rooms are dressed otherwise now: the pictures are made again and fade across. `arts` are the signs still in use. */
  async redress(cut: boolean, arts: readonly HTMLCanvasElement[] = []): Promise<void> {
    this.worn++;
    await this.renew(cut || this.still);
    this.painter.keep(arts);
  }
  private async renew(cut: boolean): Promise<void> {
    const loaded = this.loaded;
    if (loaded === null) return;
    loaded.worn = this.worn;
    await loaded.lights.renew(cut).catch((why: unknown) => console.warn("The room keeps its old color.", why));
  }

  /** Put a canvas on the wall of the room that shows; null: the wall is bare. */
  put(canvas: HTMLCanvasElement | null): void {
    const wall = this.loaded?.spec.wall;
    if (this.gone || wall === undefined) return;
    if (canvas === null) { this.bare(); return; }
    const { gl } = this;
    const pinned = wall.as !== "board";
    const shown = wall.as === "screen" && wall.glass !== undefined ? this.behindGlass(canvas, onGlass(wall.corners, wall.glass)) : canvas;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pinned);
    this.fill(pinned ? this.pinned : this.board, shown);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (this.sharp !== null) gl.texParameteri(gl.TEXTURE_2D, this.sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }
  /** An old set's glass is round at the corners, and dark toward its edge. */
  private behindGlass(canvas: HTMLCanvasElement, outline: readonly Point[]): HTMLCanvasElement {
    const out = (this.glazed ??= document.createElement("canvas"));
    const { width: wide, height: high } = canvas;
    if (out.width !== wide || out.height !== high) { out.width = wide; out.height = high; }
    const c = out.getContext("2d")!;
    c.clearRect(0, 0, wide, high);
    c.save();
    c.beginPath();
    for (const [u, v] of outline) c.lineTo(u * wide, v * high);
    c.clip();
    c.drawImage(canvas, 0, 0);
    const shade = c.createRadialGradient(wide / 2, high / 2, high * 0.42, wide / 2, high / 2, high * 0.86);
    shade.addColorStop(0, "rgba(6,9,9,0)");
    shade.addColorStop(1, "rgba(6,9,9,.72)");
    c.fillStyle = shade;
    c.fillRect(0, 0, wide, high);
    c.restore();
    return out;
  }
  private bare(): void {
    const { gl } = this;
    for (const [texture, value] of [[this.board, 255], [this.pinned, 0]] as const) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([value, value, value, value]));
      this.shape(gl.LINEAR, gl.LINEAR);
    }
  }

  /** Where the camera stands in the room: so that a sheet of paper covers its quiet side (`side`), or leaves the part `clear` of a narrow screen free. */
  stand({ side = -0.17, clear = null }: { side?: number; clear?: Shot["clear"] } = {}, cut = false): void {
    const view = this.loaded?.spec.view;
    if (view === undefined) return;
    this.push({ at: view.at, zoom: view.zoom, side, clear, fit: !!clear, walk: 0.3, soft: 0, cut: cut || !!clear });
  }

  // ---- what a place says of itself ----

  protected get ready(): boolean {
    return this.loaded !== null;
  }
  protected nearOf(p: Point): number {
    const { of, w, h } = this.loaded!.depth;
    return of[clamp(Math.round(p[1] * h), 0, h - 1) * w + clamp(Math.round(p[0] * w), 0, w - 1)]!;
  }
  protected advance(dt: number): void {
    this.loaded!.lights.step(dt, this.still ? 0.001 : 2.2);
  }

  protected draw(): void {
    const { gl } = this;
    const { spec, lights, ...m } = this.loaded!;
    if (lights.now === null || lights.next === null) return;
    const { px, W, H } = this.size();
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.useProgram(this.program.program);
    gl.bindVertexArray(this.corners);

    const u = this.program.at;
    const textures = { uNear: m.near, uGlass: m.glass ?? this.blank, uRoomA: lights.now.room, uRoomB: lights.next.room, uBoard: this.board, uPinned: this.pinned };
    Object.entries(textures).forEach(([name, texture], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(u[name] ?? null, unit);
    });
    const { middle, span, to, walk, rest } = this.pose;
    const pic = [W / span[0], H / span[1]];
    const { ratio } = this.framing;
    const { wall, window: pane } = spec;
    const still = this.still;
    const numbers: Record<string, number> = {
      uRoomMix: smooth(lights.t), uDark: this.dark, uRain: pane === undefined ? 0 : this.rain, uCloudy: this.rain * (1 - this.dark),
      uTime: this.time % 3600, uGrain: 0.018, uSun: still ? 1 : 1 + 0.07 * Math.sin(this.time * 0.11) + 0.05 * Math.sin(this.time * 0.043 + 2),
      uWater: still ? 0 : spec.water ?? 0, uWet: pane === undefined ? 0 : 1, uPinnedLight: wall.as === "board" ? 0 : wall.as === "screen" ? -wall.light : wall.light,
      uK: walk, uRest: rest, uAspect: ratio,
      uWinA: pane === undefined ? 1 : ((pane[1][0] - pane[0][0]) * ratio) / (pane[3][1] - pane[0][1]),
      uLod: Math.max(0, Math.log2(lights.now.wide / pic[0]!) - 0.25),
    };
    for (const [name, value] of Object.entries(numbers)) gl.uniform1f(u[name] ?? null, value);
    for (const [name, value] of Object.entries({ uView: this.view, uFocus: to, uC: middle, uS: span, uPic: pic })) gl.uniform2fv(u[name] ?? null, [...value]);
    const onto = (quad: Quad): Matrix => homography(quad, SQUARE);
    const matrices = {
      uBoardM: onto(wall.as === "board" ? wall.corners : NOWHERE),
      uPinnedM: onto(wall.as === "board" ? NOWHERE : wall.corners),
      uWinM: onto(pane ?? SQUARE),
    };
    for (const [name, rows] of Object.entries(matrices)) gl.uniformMatrix3fv(u[name] ?? null, false, [0, 1, 2].flatMap((c) => rows.map((r) => r[c]!)));
    gl.uniform4fv(u.uLamp ?? null, still || spec.lamp === undefined ? [0, 0, 1, 0] : [...spec.lamp]);
    const steam = [0, 1].map((i) => (still ? undefined : spec.steam?.[i]));
    gl.uniform4fv(u.uSteam ?? null, steam.flatMap((x) => (x === undefined ? [0, 0, 0, 0] : [...x.at])));
    gl.uniform2fv(u.uSteamD ?? null, steam.map((x) => (x === undefined ? 0 : this.nearOf([x.at[0], x.at[1]]))));
    gl.uniform2fv(u.uSteamA ?? null, steam.map((x) => x?.much ?? 0));
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (spec.beam !== undefined) this.drawDust(spec.beam, px);
  }

  protected release(): void {
    const { gl } = this;
    this.forget();
    if (this.loaded !== null) this.drop(this.loaded);
    for (const t of [this.board, this.pinned]) gl.deleteTexture(t);
    gl.deleteProgram(this.program.program);
    this.painter.free();
    this.loaded = null;
  }
}
