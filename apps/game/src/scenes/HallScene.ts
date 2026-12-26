/**
 * The great hall of the Building: one wide picture, in several lights, with real rooms behind its glass.
 *
 * Each light of the hall is built from
 *  - the hall itself: steel, brick, floor and footbridges;
 *  - what stands behind its glass and its arch as a picture of its own, so every room slides behind its own frames;
 *  - at night, the same hall with no light on anywhere: each room's light is put on or out on its own;
 *  - by day, a looping film of the people in it.
 * The team's color and signs are painted on each on its way to the graphics card (building.ts). It knows
 * nothing of the game.
 */
import { hallDress, type Hall, type HallLight, type Wear } from "./building.js";
import { DressedScene } from "./dressed.js";
import { compile, type Program } from "./gl.js";
import { Changes, RoomLights, lightsOn } from "./hallLights.js";
import { HALL_FRAGMENT } from "./hallShaders.js";
import { Fader, View, type Projector } from "./plates.js";
import { clamp, smooth, type Point, type SceneOptions } from "./Scene.js";
import type { Dress } from "./paint.js";
import { ROOM_VERTEX } from "./shaders.js";

export interface HallLook {
  light: HallLight;
  /** Whether anybody walks through. */
  people: boolean;
  rain: boolean;
}

/** One light of the hall: its still picture and film, what is behind its glass, and at night the hall with every light out. */
class HallPlate extends View {
  /** How wide its still picture is; `wide` follows the film. */
  readonly stillWide: number;
  far!: WebGLTexture;
  off: WebGLTexture | null = null;
  people = true;
  /** How much of the people is let through, 0 to 1. */
  shown = 1;
  private readonly graphics: WebGL2RenderingContext;

  constructor(scene: Projector, still: ImageBitmap, film: string | undefined, wear: Dress | undefined, filmWear: Dress | undefined) {
    super(scene, still, film, wear, filmWear);
    this.stillWide = this.wide;
    this.graphics = scene.gl;
  }

  /** Let the people in or out; with `cut`, at once. `showing`: this light is one that is being drawn. */
  crowd(people: boolean, showing: boolean, cut: boolean): void {
    this.people = people;
    if (cut) this.shown = people ? 1 : 0;
    if (people && showing) this.play();
  }

  override play(): void {
    if (this.people) super.play();
  }
  override step(dt: number): void {
    this.shown = clamp(this.shown + (this.people ? dt : -dt) / 0.8, 0, 1);
    if (!this.people && this.shown === 0) this.rest();
    else super.step(dt);
  }
  override free(): void {
    super.free();
    this.graphics.deleteTexture(this.far);
    if (this.off !== null) this.graphics.deleteTexture(this.off);
  }
}

interface Loaded {
  hall: Hall;
  lights: Fader<HallLight, HallPlate>;
  changes: Changes<HallLight, HallPlate>;
  near: WebGLTexture;
  bound: WebGLTexture;
  rooms: WebGLTexture;
  mask: WebGLTexture;
  depth: { of: Float32Array; w: number; h: number };
}

export class HallScene extends DressedScene {
  private readonly program: Program;
  private loaded: Loaded | null = null;
  private told: HallLook = { light: "sun", people: true, rain: false };
  private wearing: Wear = { numbers: [] };
  /** Which dress the pictures were made in: a new one each time the team's wear changes. */
  private worn = 0;
  private keep: readonly string[] | undefined;
  private readonly lamps = new RoomLights();

  /** Throws when the browser has no WebGL 2. */
  constructor(canvas: HTMLCanvasElement, options: SceneOptions = {}) {
    super(canvas, options);
    this.program = compile(this.gl, ROOM_VERTEX, HALL_FRAGMENT);
  }

  /** Fetch the hall and show it. `heard` follows the loading, in bytes. */
  async load(hall: Hall, look: HallLook, heard?: (bytes: number) => void): Promise<void> {
    this.told = look;
    const worn = this.worn;
    const lights = new Fader<HallLight, HallPlate>((key) => this.light(hall, key, heard), true);
    const changes = new Changes(lights);
    const [maps, mask] = await Promise.all([this.picture(hall.maps, heard), this.picture(hall.mask, heard), changes.show(look.light, true)])
      .catch((why: unknown) => { lights.free(); throw why; });
    if (this.gone) { lights.free(); maps.close(); mask.close(); return; }
    this.loaded = { hall, lights, changes, mask: this.made(mask), ...this.measure(maps) };
    this.framing = hall.framing;
    this.settle();
    // The color, the hour or the weather may have changed on the way.
    this.set(this.told, true);
    if (worn !== this.worn) await changes.renew(true);
  }

  private async light(hall: Hall, key: HallLight, heard?: (bytes: number) => void): Promise<HallPlate> {
    const files = hall.lights[key];
    // What is behind the glass and the hall with its lights out are smaller, so that all come out as fine on a phone.
    const [still, far, off] = await Promise.all([
      this.plate(files.room, heard), this.plate(files.far, heard, 0.672), key === "night" ? this.plate(hall.off, heard, 0.5) : undefined,
    ]);
    const wear = this.wearing;
    const plate = new HallPlate(this, still, this.still ? undefined : files.film, hallDress("still", key, wear), hallDress("film", key, wear));
    plate.far = this.made(far, hallDress("far", key, wear));
    if (off !== undefined) plate.off = this.made(off, hallDress("off", key, wear));
    plate.crowd(this.told.people, false, true);
    return plate;
  }

  /** Change the hour, the weather or who is about; the pictures fade across. */
  set(look: HallLook, cut = false): void {
    this.told = look;
    this.weather(look.light === "night", look.rain, cut);
    this.lamps.to(lightsOn(look.light === "night" ? this.keep : undefined), cut || this.still);
    const loaded = this.loaded;
    if (loaded === null) return;
    for (const p of [loaded.lights.now, loaded.lights.next]) p?.crowd(look.people, true, cut || this.still);
    void loaded.changes.show(look.light, cut || this.still).catch((why: unknown) => console.warn("The hall keeps its old light.", why));
  }

  /** The rooms that keep their light after dark; the others go out, one after the other. */
  lit(rooms: readonly string[], cut = false): void {
    this.keep = rooms;
    this.lamps.to(lightsOn(this.told.light === "night" ? rooms : undefined), cut || this.still);
  }

  /** Put the team's color and signs on the hall; the pictures are made again and fade across. */
  async wear(wear: Wear, cut = false): Promise<void> {
    this.wearing = wear;
    this.worn++;
    await this.loaded?.changes.renew(cut || this.still).catch((why: unknown) => console.warn("The hall keeps its old color.", why));
    this.painter.keep([wear.name, wear.logo].filter((a) => a !== undefined));
  }

  /** Read the maps. The upper one holds how near the hall is (red and green) and how much of a point's light its room has (blue); the lower one how near what is behind the glass is, and which room that is. */
  private measure(maps: ImageBitmap): Pick<Loaded, "near" | "bound" | "rooms" | "depth"> {
    const { gl } = this;
    const read = this.readMaps(maps);
    const { w, h, depth, upper, raw } = read;
    const n = w * h;
    const far = new Float32Array(n);
    const near = new Float32Array(n * 2);
    const rooms = new Uint8Array(n * 2);
    for (let i = 0; i < n; i++) {
      const a = (i + n) * 4;
      far[i] = (raw[a]! * 256 + raw[a + 1]!) / 65535;
      near[i * 2] = depth[i]!;
      near[i * 2 + 1] = far[i]!;
      rooms[i * 2] = raw[a + 2]!;
      rooms[i * 2 + 1] = upper[i]!;
    }
    // For every small block of points: the least and the most near that anything is that the camera's sway can bring there.
    const bw = Math.round(w / 16);
    const bh = Math.round(h / 16);
    const both = new Float32Array(bw * bh * 4);
    [ranges(depth, w, h, bw, bh), ranges(far, w, h, bw, bh)].forEach((r, k) => {
      for (let i = 0; i < bw * bh; i++) both.set([r[i * 2]!, r[i * 2 + 1]!], i * 4 + k * 2);
    });
    const texture = (inner: number, form: number, type: number, wide: number, high: number, data: ArrayBufferView, filter: number): WebGLTexture => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, inner, wide, high, 0, form, type, data);
      this.shape(filter, filter);
      return t;
    };
    return {
      near: texture(gl.RG16F, gl.RG, gl.FLOAT, w, h, near, gl.LINEAR),
      rooms: texture(gl.RG8, gl.RG, gl.UNSIGNED_BYTE, w, h, rooms, gl.LINEAR),
      bound: texture(gl.RGBA16F, gl.RGBA, gl.FLOAT, bw, bh, both, gl.NEAREST),
      depth: { of: depth, w, h },
    };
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
    this.lamps.step(dt);
  }
  protected override heed(): void {
    this.loaded?.lights.now?.heed();
    this.loaded?.lights.next?.heed();
  }

  protected draw(): void {
    const { gl } = this;
    const { hall, lights, ...m } = this.loaded!;
    const now = lights.now;
    const next = lights.next;
    if (now === null || next === null) return;
    const { px, W, H } = this.size();
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.useProgram(this.program.program);
    gl.bindVertexArray(this.corners);

    const u = this.program.at;
    const textures: Record<string, WebGLTexture | null> = {
      uNear: m.near, uBound: m.bound, uMask: m.mask, uRooms: m.rooms,
      uA: now.still, uFarA: now.far, uFilmA: now.moving, uB: next.still, uFarB: next.far, uFilmB: next.moving,
      uOff: now.off ?? next.off,
    };
    Object.entries(textures).forEach(([name, texture], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture ?? this.blank);
      gl.uniform1i(u[name] ?? null, unit);
    });
    const { middle, span, to, walk, rest, haze, sharp } = this.pose;
    const pic = [W / span[0], H / span[1]];
    // The far picture holds the parts of the width that have openings, one after the other.
    const wide = hall.parts.map(([a, b]) => b - a);
    const held = wide.reduce((a, b) => a + b, 0);
    const lit = Float32Array.from(this.lamps.power);
    const glow = 0.8 + 0.2 * (lit.reduce((a, b) => a + b, 0) / lit.length);
    // The screen in the film room flickers.
    if (!this.still) lit[2]! *= 1 + 0.07 * Math.sin(this.time * 5.1) * Math.sin(this.time * 1.7 + 1) + 0.03 * Math.sin(this.time * 23);
    const numbers: Record<string, number> = {
      uMix: smooth(lights.t), uMoveA: now.mix * now.shown, uMoveB: next.mix * next.shown, uNightA: now.off === null ? 0 : 1, uNightB: next.off === null ? 0 : 1,
      uDark: this.dark, uRain: this.rain, uTime: this.time % 3600, uGrain: 0.018,
      uSun: this.still ? 1 : 1 + 0.07 * Math.sin(this.time * 0.11) + 0.05 * Math.sin(this.time * 0.043 + 2),
      uK: walk, uRest: rest, uDof: haze, uDofAt: sharp, uAspect: hall.framing.ratio, uGlow: glow,
      uWide: now.stillWide, uLod: Math.max(0, Math.log2(now.stillWide / pic[0]!) - 0.25),
      uFilmLod: Math.log2(now.stillWide / (now.moving === null ? now.stillWide : now.wide)),
      uMaskLod: Math.max(0, Math.log2((hall.maskWide * span[0]) / W) - 0.25),
    };
    for (const [name, value] of Object.entries(numbers)) gl.uniform1f(u[name] ?? null, value);
    const pairs = { uView: this.view, uFocus: to, uC: middle, uS: span, uPic: pic, uVan: hall.vanish, uCut: [hall.cut, held] };
    for (const [name, value] of Object.entries(pairs)) gl.uniform2fv(u[name] ?? null, [...value]);
    gl.uniform1fv(u.uStart ?? null, hall.parts.map(([a]) => a));
    gl.uniform1fv(u.uFirst ?? null, wide.map((_, i) => wide.slice(0, i).reduce((a, b) => a + b, 0) / held));
    gl.uniform1fv(u.uLit ?? null, lit);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    this.drawDust(hall.beam, px);
  }

  protected release(): void {
    const { gl, loaded } = this;
    if (loaded !== null) {
      loaded.lights.free();
      for (const t of [loaded.near, loaded.bound, loaded.rooms, loaded.mask]) gl.deleteTexture(t);
    }
    gl.deleteProgram(this.program.program);
    this.painter.free();
    this.loaded = null;
  }
}

/** The least and the most of a map in each of `bw` x `bh` blocks, together with the blocks around it. */
function ranges(map: Float32Array, w: number, h: number, bw: number, bh: number): Float32Array {
  const low = new Float32Array(bw * bh).fill(9);
  const high = new Float32Array(bw * bh);
  for (let y = 0; y < h; y++) {
    const row = Math.floor(((y + 0.5) * bh) / h) * bw;
    for (let x = 0; x < w; x++) {
      const k = row + Math.floor(((x + 0.5) * bw) / w);
      const d = map[y * w + x]!;
      if (d < low[k]!) low[k] = d;
      if (d > high[k]!) high[k] = d;
    }
  }
  const both = new Float32Array(bw * bh * 2);
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      let a = 9;
      let b = 0;
      for (let v = Math.max(0, y - 3); v <= Math.min(bh - 1, y + 3); v++) {
        for (let u = Math.max(0, x - 3); u <= Math.min(bw - 1, x + 3); u++) {
          a = Math.min(a, low[v * bw + u]!);
          b = Math.max(b, high[v * bw + u]!);
        }
      }
      both[(y * bw + x) * 2] = a;
      both[(y * bw + x) * 2 + 1] = b;
    }
  }
  return both;
}
