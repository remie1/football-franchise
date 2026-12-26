/**
 * Your dressing room as a living picture: the room with depth, the field through its open door with the rain
 * in it, and you in front of the mirrors, breathing and blinking. A change of clothes, of face or of team
 * color fades from the room as it was into the room as it is. It knows nothing of the game.
 */
import { DressedScene } from "./dressed.js";
import { compile, type Program } from "./gl.js";
import { Changes } from "./hallLights.js";
import { Fader, View, type Plate } from "./plates.js";
import { smooth, type Box, type Point, type SceneOptions } from "./Scene.js";
import { ROOM_VERTEX } from "./shaders.js";
import {
  FIGURE, FRONT_SIZE, MIRRORS, OUT_PAINTS, ROOM_PAINTS, ROOM_SIZE, coachFile, coachPaints, clearTrims, faceOf, mirrorPieces, wearOf,
  type Colors, type Look, type YouLight, type YouRoom, type YouView,
} from "./you.js";
import { PIECE_FRAGMENT, PIECE_VERTEX, YOU_FRAGMENT } from "./youShaders.js";

/** The hour, the field through the door, and the weather. */
export interface YouSight {
  light: YouLight;
  view: YouView;
  night: boolean;
  rain: boolean;
}

interface RoomPlate extends Plate {
  room: WebGLTexture;
  wide: number;
}
/** You in one outfit: from the front, and what the mirrors show. */
interface SelfPlate extends Plate {
  body: WebGLTexture;
  mirrors: WebGLTexture;
  look: Look;
}
/** Everything that belongs to the room that is loaded. */
interface Loaded {
  room: YouRoom;
  lights: Fader<string, RoomPlate>;
  views: Fader<string, View>;
  selves: Fader<string, SelfPlate>;
  near: WebGLTexture;
  mask: WebGLTexture;
  depth: { of: Float32Array; w: number; h: number };
}

const share = ([x, y, w, h]: Box, wide: number, high: number): Box => [x / wide, y / high, (x + w) / wide, (y + h) / high];
/** The mirrors' place in the room's picture. */
const MIRROR_BOX = share([...MIRRORS.from, ...MIRRORS.size], ...ROOM_SIZE);
const lookKey = (look: Look): string => `${look.face}/${look.outfit}`;
function lookAt(key: string): Look {
  const [face, outfit] = key.split("/") as [Look["face"], Look["outfit"]];
  return { face, outfit };
}

export class YouScene extends DressedScene {
  private readonly program: Program;
  private readonly pieces: Program;
  private readonly frame: WebGLFramebuffer;
  private loaded: Loaded | null = null;
  private changes: Changes<string, SelfPlate> | null = null;
  private colors: Colors | undefined;
  private who: Look = { face: "gray", outfit: "jacket" };
  /** Who waits to stand there as dressed. */
  private stood: (() => void)[] = [];

  /** Throws when the browser has no WebGL 2. */
  constructor(canvas: HTMLCanvasElement, options: SceneOptions = {}) {
    super(canvas, options);
    const { gl } = this;
    this.program = compile(gl, ROOM_VERTEX, YOU_FRAGMENT);
    this.pieces = compile(gl, PIECE_VERTEX, PIECE_FRAGMENT);
    this.frame = gl.createFramebuffer()!;
  }

  /** Who is standing there now, once the pictures are in. */
  get standing(): Look | null {
    return this.loaded?.selves.next?.look ?? null;
  }

  // ---- loading ----

  /** Fetch the room and show it. `heard` follows the loading, in bytes. */
  async load(room: YouRoom, sight: YouSight, look: Look, colors: Colors | undefined, heard?: (bytes: number) => void): Promise<void> {
    const { gl } = this;
    this.who = look;
    this.colors = colors;
    const lights = new Fader<string, RoomPlate>(async (key) => {
      const picture = await this.plate(room.lights[key as YouLight], heard);
      const wide = picture.width;
      const made = this.made(picture, wearOf(ROOM_PAINTS, this.colors));
      return { room: made, wide, free: () => gl.deleteTexture(made) };
    }, this.touch);
    const views = new Fader<string, View>(async (key) => {
      const still = await this.picture(room.views[key as YouView], heard);
      return new View(this, still, undefined, wearOf(OUT_PAINTS, this.colors));
    }, this.touch);
    const base = room.maps.slice(0, room.maps.lastIndexOf("/") + 1);
    const selves = new Fader<string, SelfPlate>((key) => this.dressed(base, lookAt(key), heard), this.touch);
    const drop = (): void => { lights.free(); views.free(); selves.free(); };
    const asked = { colors: this.colors, look: lookKey(this.who) };
    const got = await Promise.all([
      this.picture(room.maps, heard), this.picture(room.mask, heard),
      lights.show(sight.light, true), views.show(sight.view, true), selves.show(asked.look, true),
    ]).catch((why: unknown) => { drop(); throw why; });
    const [maps, mask] = got;
    if (this.gone) { drop(); maps.close(); mask.close(); return; }
    const read = this.readMaps(maps);
    this.loaded = {
      room, lights, views, selves,
      near: this.mapTexture(read, gl.R16F, gl.FLOAT, read.depth, false),
      mask: this.made(mask),
      depth: { of: read.depth, w: read.w, h: read.h },
    };
    this.changes = new Changes(selves);
    this.framing = room.framing;
    this.settle();
    this.weather(sight.night, sight.rain, true);
    // What was asked for while the pictures were on their way.
    if (this.colors !== asked.colors) await this.renew(true);
    else if (lookKey(this.who) !== asked.look) await this.changes.show(lookKey(this.who), true);
  }

  // ---- you ----

  /** You in one outfit, painted, and the mirrors with you in them. */
  private async dressed(base: string, look: Look, heard?: (bytes: number) => void): Promise<SelfPlate> {
    const { gl } = this;
    const colors = this.colors;
    const pieces = mirrorPieces(look);
    const [sheet, ...rest] = await Promise.all([
      this.picture(`${base}${coachFile(look)}`, heard),
      ...pieces.slice(0, -1).map((p) => this.picture(`${base}${p.file}`, heard, "premultiply")),
    ]);
    // Where you are and where you are not: the picture with the specks cleared.
    const raw = this.fill(gl.createTexture()!, trimmed(sheet!, look));
    const painted = this.made(sheet!, wearOf(coachPaints(look), colors));
    const flats = rest.map((picture) => ({ texture: this.made(picture), wide: 2013, high: 1783 }));

    const body = this.sheetOf(FRONT_SIZE[0], FRONT_SIZE[1], () => {
      this.piece(painted, raw, [0, 0, 1, 1], [0, 0, FRONT_SIZE[0] / 1344, 1], true);
    });
    // As fine as the room behind the mirrors.
    const fine = Math.min(1, this.most / ROOM_SIZE[0]);
    const wide = Math.round(MIRRORS.size[0] * fine);
    const high = Math.round(MIRRORS.size[1] * fine);
    const mirrors = this.sheetOf(wide, high, () => {
      pieces.forEach((p, i) => {
        const [mx, my] = MIRRORS.size;
        const to = share([p.to[0], p.to[1], p.from[2], p.from[3]], mx, my);
        const flat = flats[i];
        if (flat !== undefined) this.piece(flat.texture, flat.texture, to, share(p.from, flat.wide, flat.high), false);
        else this.piece(painted, raw, to, share(p.from, 1344, 1536), true);
      });
    });
    for (const t of [raw, painted, ...flats.map((f) => f.texture)]) gl.deleteTexture(t);
    return { body, mirrors, look, free: () => { gl.deleteTexture(body); gl.deleteTexture(mirrors); } };
  }

  /** A new clear texture, with what `draw` puts in it. */
  private sheetOf(wide: number, high: number, draw: () => void): WebGLTexture {
    const { gl } = this;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, wide, high, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, wide, high);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    draw();
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return this.smooth(texture);
  }

  /** Put the part `from` of a picture at the part `to` of the sheet being made. `shape` says where it is clear. */
  private piece(color: WebGLTexture, shape: WebGLTexture, to: Box, from: Box, straight: boolean): void {
    const { gl } = this;
    const { program, at } = this.pieces;
    gl.useProgram(program);
    gl.bindVertexArray(this.corners);
    [color, shape].forEach((texture, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(at.uColor ?? null, 0);
    gl.uniform1i(at.uShape ?? null, 1);
    gl.uniform4fv(at.uTo ?? null, [...to]);
    gl.uniform4fv(at.uFrom ?? null, [...from]);
    gl.uniform1f(at.uStraight ?? null, straight ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** Change your face or your clothes. Settles once you stand there in them; the last call wins. */
  async dress(look: Look): Promise<void> {
    this.who = look;
    if (this.loaded === null || this.changes === null) return;
    const cut = this.covered || this.still;
    await this.changes.show(lookKey(look), cut).catch((why: unknown) => console.warn("You keep what you had on.", why));
    await this.faded();
  }
  private faded(): Promise<void> {
    const selves = this.loaded?.selves;
    if (selves === undefined || this.covered || selves.now === selves.next) return Promise.resolve();
    return new Promise((ok) => this.stood.push(ok));
  }
  private answerAll(): void {
    this.stood.splice(0).forEach((ok) => ok());
  }

  /** Turn what is the team's to another team's colors. */
  async wear(colors: Colors | undefined): Promise<void> {
    if (colors?.first === this.colors?.first && colors?.second === this.colors?.second) return;
    this.colors = colors;
    await this.renew(this.covered || this.still);
  }
  private async renew(cut: boolean): Promise<void> {
    if (this.loaded === null || this.changes === null) return;
    // A picture that can't be made again leaves the old one up.
    await Promise.all([this.loaded.lights.renew(cut), this.loaded.views.renew(cut), this.changes.renew(cut)])
      .catch((why: unknown) => console.warn("The room keeps its old color.", why));
  }

  /** Change the hour, the weather or what is on the field; the pictures fade across. */
  async set({ light, view, night, rain }: YouSight, cut = false): Promise<void> {
    this.weather(night, rain, cut);
    if (this.loaded === null) return;
    await Promise.all([this.loaded.lights.show(light, cut), this.loaded.views.show(view, cut)]);
  }

  // ---- the camera and the drawing ----

  protected nearOf(p: Point, on?: string): number {
    if (on === "you") return FIGURE.near;
    const { depth } = this.loaded!;
    const at = (v: number, n: number): number => Math.min(n - 1, Math.max(0, Math.round(v * n)));
    return depth.of[at(p[1], depth.h) * depth.w + at(p[0], depth.w)]!;
  }
  protected get ready(): boolean {
    return this.loaded !== null;
  }
  protected advance(dt: number): void {
    const { lights, views, selves } = this.loaded!;
    const seconds = (s: number): number => (this.still ? 0.001 : s);
    lights.step(dt, seconds(2.2));
    views.step(dt, seconds(2.2));
    selves.step(dt, seconds(1));
    if (selves.now === selves.next) this.answerAll();
  }
  override pause(): void {
    super.pause();
    this.answerAll();
  }

  protected draw(): void {
    const { gl } = this;
    const { room, lights, views, selves, near, mask } = this.loaded!;
    if (lights.now === null || lights.next === null || selves.now === null || selves.next === null) return;
    // Half as many pixels each way when nothing is in focus anyway.
    const { px, W, H } = this.size(this.hazy ? 0.5 : 1);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.useProgram(this.program.program);
    gl.bindVertexArray(this.corners);
    const u = this.program.at;
    const textures: Record<string, WebGLTexture | null | undefined> = {
      uNear: near, uMask: mask, uRoomA: lights.now.room, uRoomB: lights.next.room, uOutA: views.now?.still, uOutB: views.next?.still,
      uSelfA: selves.now.body, uSelfB: selves.next.body, uMirA: selves.now.mirrors, uMirB: selves.next.mirrors,
    };
    Object.entries(textures).forEach(([name, texture], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture ?? this.blank);
      gl.uniform1i(u[name] ?? null, unit);
    });
    gl.activeTexture(gl.TEXTURE0);
    const { middle, span, to, walk, rest, haze, sharp } = this.pose;
    const pic = [W / span[0], H / span[1]];
    const smaller = (wide: number): number => Math.max(0, Math.log2(wide / pic[0]!) - 0.25);
    const { outside } = room;
    const [left, top, right, bottom] = FIGURE.box;
    const numbers: Record<string, number> = {
      uRoomMix: smooth(lights.t), uOutMix: smooth(views.t), uSelfMix: smooth(selves.t),
      uDark: this.dark, uRain: this.rain, uTime: this.time % 3600, uGrain: 0.018,
      uSun: this.still ? 1 : 1 + 0.07 * Math.sin(this.time * 0.11) + 0.05 * Math.sin(this.time * 0.043 + 2),
      uK: walk, uRest: rest, uDof: haze, uDofAt: sharp, uAspect: room.framing.ratio, uOutNear: outside.near,
      uRoomWide: lights.now.wide, uLod: smaller(lights.now.wide), uOutLod: smaller((views.now?.wide ?? 1) / outside.box[2]),
      uSelfLod: smaller(FRONT_SIZE[0] / ((right - left) / ROOM_SIZE[0])), uSelfSoft: Math.max(0, Math.log2(haze * FRONT_SIZE[0] * 2)),
      uNearSelf: FIGURE.near,
    };
    for (const [name, value] of Object.entries(numbers)) gl.uniform1f(u[name] ?? null, value);
    for (const [name, value] of Object.entries({ uView: this.view, uFocus: to, uC: middle, uS: span, uPic: pic })) gl.uniform2fv(u[name] ?? null, [...value]);
    const boxes: Record<string, Box> = {
      uBox: outside.box, uMirror: MIRROR_BOX, uSelf: share([left, top, right - left, bottom - top], ...ROOM_SIZE),
      uLamp: this.still ? [0, 0, 1, 0] : room.lamp,
      uBody: this.still ? [0, 0, 0, 0] : [...idle(this.time), 0], uEyes: faceOf(selves.next.look).eyes,
    };
    for (const [name, value] of Object.entries(boxes)) gl.uniform4fv(u[name] ?? null, [...value]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.drawDust(room.beam, px);
  }

  protected release(): void {
    const { gl, loaded } = this;
    this.answerAll();
    if (loaded !== null) {
      loaded.lights.free();
      loaded.views.free();
      loaded.selves.free();
      gl.deleteTexture(loaded.near);
      gl.deleteTexture(loaded.mask);
    }
    gl.deleteFramebuffer(this.frame);
    gl.deleteProgram(this.program.program);
    gl.deleteProgram(this.pieces.program);
    this.painter.free();
    this.loaded = null;
  }
}

/** The sheet of you as a canvas, without what was cut out with you by mistake. Only its clear parts are read. */
export function trimmed(sheet: ImageBitmap, look: Look): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [sheet.width, sheet.height];
  const c = canvas.getContext("2d")!;
  c.drawImage(sheet, 0, 0);
  clearTrims(c, look, [0, 0, sheet.width, sheet.height]);
  return canvas;
}

/**
 * How somebody who only stands there moves: how far you have breathed in and how far you lean (as parts of
 * your picture's height and width), and how far your eyes are shut (0 to 1). A blink every few seconds.
 */
export function idle(t: number): [number, number, number] {
  const breath = 0.5 - 0.5 * Math.cos(t * 1.5 + 0.45 * Math.sin(t * 1.5));
  const lean = Math.sin(t * 0.63) * 0.6 + Math.sin(t * 0.37 + 1.3) * 0.4;
  const n = Math.floor(t / 3.6);
  const roll = Math.abs(Math.sin(n * 91.7 + 2) * 4375.5) % 1;
  const d = t - n * 3.6 - 0.8 - roll * 2;
  const shut = d < 0 || d > 0.25 ? 0 : d < 0.07 ? d / 0.07 : d < 0.12 ? 1 : 1 - (d - 0.12) / 0.13;
  return [breath * 0.0029, lean * 0.0085, shut];
}
