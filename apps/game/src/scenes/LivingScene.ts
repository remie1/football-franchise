/**
 * A living picture: a photoreal room with depth, light, weather, and a real view out of its window.
 *
 * A room is built from pictures of one place:
 *  - the room itself in several lights, with the tall things taken out of it;
 *  - those things (a chair, a lamp) cut out on their own, so they really stand in front of what is behind them;
 *  - a map of how near every point is, of where the window glass is and of where the desk is;
 *  - still or moving pictures of the view outside, set far behind the glass, so the view slides behind the frame.
 * On top of what every place shares (Scene.ts: the camera, the files, the drawing of frames), this file runs
 * rain down the glass and puts whatever canvas it is handed on the television, the desk calendar and the
 * whiteboard. It knows nothing of the game.
 */
import { compile, type Program } from "./gl.js";
import { Painter, dress, type Dress, type Paint } from "./paint.js";
import { ROOM_FRAGMENT, ROOM_VERTEX } from "./shaders.js";
import { Fader, View, type Plate, type Projector } from "./plates.js";
import { Scene, clamp, homography, smooth, type Box, type Matrix, type Point, type Quad, type SceneOptions } from "./Scene.js";

export type { Box, Point, Quad, SceneOptions, Shot } from "./Scene.js";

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

const SQUARE: Quad = [[0, 0], [1, 0], [1, 1], [0, 1]];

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

export class LivingScene extends Scene implements Projector {
  private readonly program: Program;
  private readonly pages: Record<Surface, WebGLTexture>;
  private readonly painter: Painter;
  /** The team color the paint in the pictures is turned into; none: as the pictures came. */
  private color: string | undefined;
  private readonly sharp: EXT_texture_filter_anisotropic | null;
  private loaded: Loaded | null = null;

  /** Throws when the browser has no WebGL 2. */
  constructor(canvas: HTMLCanvasElement, options: SceneOptions = {}) {
    super(canvas, options);
    const { gl } = this;
    this.program = compile(gl, ROOM_VERTEX, ROOM_FRAGMENT);
    this.sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    this.painter = new Painter(gl, this.corners);
    this.pages = { television: this.dot(0), calendar: this.dot(255), whiteboard: this.dot(255) };
  }

  // ---- pictures and textures ----

  /** Put a picture in a texture, in the team's color if it is to wear it. */
  override fill(texture: WebGLTexture, src: TexImageSource, wear?: Dress): WebGLTexture {
    if (wear === undefined) return super.fill(texture, src);
    // A film's own size is not the size it is shown at.
    const [wide, high] = "videoWidth" in src ? [src.videoWidth, src.videoHeight] : [(src as ImageBitmap).width, (src as ImageBitmap).height];
    this.painter.paint(texture, src, wide, high, wear);
    return this.smooth(texture);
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
    this.framing = { ratio: room.ratio, start: room.start, lean: room.lean, over: 1.055, least: 0, reach: 0.022, rest: 0.3 };
    this.settle();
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
    this.weather(look.night, look.rain, cut);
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
    const read = this.readMaps(maps);
    const { w, h, depth } = read;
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
      near: this.mapTexture(read, gl.R16F, gl.FLOAT, depth, false),
      glass: this.mapTexture(read, gl.R8, gl.UNSIGNED_BYTE, read.upper, true),
      desk: this.mapTexture(read, gl.R8, gl.UNSIGNED_BYTE, read.lower, true),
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
  protected nearOf(p: Point, on?: string): number {
    const { room, depth } = this.loaded!;
    const t = on === undefined ? undefined : room.things.each.find((x) => x.name === on);
    if (t !== undefined) return Math.min(t.near[3], t.near[0] + t.near[1] * p[0] + t.near[2] * p[1]);
    return depth.of[clamp(Math.round(p[1] * depth.h), 0, depth.h - 1) * depth.w + clamp(Math.round(p[0] * depth.w), 0, depth.w - 1)]!;
  }

  protected draw(): void {
    const { gl } = this;
    const { room, lights, views, ...m } = this.loaded!;
    if (lights.now === null || lights.next === null) return;
    // Half as many pixels each way when nothing is in focus anyway.
    const { px, W, H } = this.size(this.hazy ? 0.5 : 1);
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
    const { middle, span, to, walk, rest, haze, sharp } = this.pose;
    const pic = [W / span[0], H / span[1]];
    const smaller = (wide: number): number => Math.max(0, Math.log2(wide / pic[0]!) - 0.25);
    const { outside, things } = room;
    const calm: Box = [0, 0, 1, 0];
    const numbers: Record<string, number> = {
      uRoomMix: smooth(lights.t), uOutMix: smooth(views.t), uMoveA: views.now?.mix ?? 0, uMoveB: views.next?.mix ?? 0,
      uDark: this.dark, uRain: this.rain, uTime: this.time % 3600, uGrain: 0.018,
      uSun: this.still ? 1 : 1 + 0.07 * Math.sin(this.time * 0.11) + 0.05 * Math.sin(this.time * 0.043 + 2),
      uK: walk, uRest: rest, uDof: haze, uDofAt: sharp,
      uAspect: room.ratio, uWinA: m.windowRatio, uOutNear: outside.near,
      uRoomWide: lights.now.wide, uLod: smaller(lights.now.wide), uOutLod: smaller((views.now?.wide ?? 1) / outside.box[2]),
    };
    for (const [name, value] of Object.entries(numbers)) gl.uniform1f(u[name] ?? null, value);
    for (const [name, value] of Object.entries({ uView: this.view, uFocus: to, uC: middle, uS: span, uPic: pic })) gl.uniform2fv(u[name] ?? null, [...value]);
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

    this.drawDust(room.beam, px);
  }

  // ---- what a place says of itself ----

  protected get ready(): boolean {
    return this.loaded !== null;
  }
  protected advance(dt: number): void {
    const { lights, views } = this.loaded!;
    lights.step(dt, this.still ? 0.001 : 2.2);
    views.step(dt, this.still ? 0.001 : 2.2);
  }
  protected override heed(): void {
    this.loaded?.views.now?.heed();
    this.loaded?.views.next?.heed();
  }
  protected release(): void {
    const { gl, loaded } = this;
    if (loaded !== null) {
      loaded.lights.free();
      loaded.views.free();
      for (const t of [loaded.near, loaded.glass, loaded.desk]) gl.deleteTexture(t);
    }
    for (const t of Object.values(this.pages)) gl.deleteTexture(t);
    gl.deleteProgram(this.program.program);
    this.painter.free();
    this.loaded = null;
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
