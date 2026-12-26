/**
 * The street down from the stadium: one wide picture, in several lights, that is as deep as it looks.
 *
 * Each light of the street is its still picture with the city's signs on it, what lies far behind it as a
 * picture of its own, so the house fronts slide in front of it, and a looping film of the same street. A film's
 * frame holds the picture and, under it, a small map of where something moves: only there is it shown, so
 * everything that stands still stays as sharp as the picture. What is painted on each, on its way to the
 * graphics card, the stage says (street.ts). It knows nothing of the game.
 */
import { DressedScene } from "./dressed.js";
import { compile, type Program } from "./gl.js";
import { Changes } from "./hallLights.js";
import type { Dress } from "./paint.js";
import { Fader, View, type Projector } from "./plates.js";
import { clamp, smooth, type Point, type SceneOptions } from "./Scene.js";
import { ROOM_VERTEX } from "./shaders.js";
import type { Street, StreetLight, StreetPicture } from "./street.js";
import { STREET_FRAGMENT } from "./streetShaders.js";

/** What is painted on one picture of one light. */
export type Dressing = (picture: StreetPicture, light: StreetLight) => Dress | undefined;

class StreetPlate extends View {
  /** How wide its still picture is; `wide` follows the film. */
  readonly stillWide: number;
  far!: WebGLTexture;
  /** The bare walls, small, to hold the film against. */
  wall: WebGLTexture | null = null;
  private readonly graphics: WebGL2RenderingContext;

  constructor(scene: Projector, still: ImageBitmap, film: string | undefined, wear: Dress | undefined, filmWear: Dress | undefined, readonly crowd: boolean) {
    super(scene, still, film, wear, filmWear);
    this.stillWide = this.wide;
    this.graphics = scene.gl;
  }

  override free(): void {
    super.free();
    this.graphics.deleteTexture(this.far);
    this.graphics.deleteTexture(this.wall);
  }
}

interface Loaded {
  street: Street;
  lights: Fader<StreetLight, StreetPlate>;
  changes: Changes<StreetLight, StreetPlate>;
  near: WebGLTexture;
  glass: WebGLTexture;
  mask: WebGLTexture;
  faces: WebGLTexture;
  bound: WebGLTexture;
  depth: { of: Float32Array; w: number; h: number };
}

/** The size of the small pictures that say where a film may show on a sign. */
const WALL = [1536, 658] as const;

export class StreetScene extends DressedScene {
  private readonly program: Program;
  private loaded: Loaded | null = null;
  private told: StreetLight = "day";
  /** Which dress the pictures were made in: a new one each time the team's wear changes. */
  private worn = 0;

  /** Throws when the browser has no WebGL 2. */
  constructor(canvas: HTMLCanvasElement, options: SceneOptions, private readonly dressing: Dressing) {
    super(canvas, options);
    this.program = compile(this.gl, ROOM_VERTEX, STREET_FRAGMENT);
  }

  /** Fetch the street and show it. `heard` follows the loading, in bytes. */
  async load(street: Street, light: StreetLight, heard?: (bytes: number) => void): Promise<void> {
    this.told = light;
    const worn = this.worn;
    const lights = new Fader<StreetLight, StreetPlate>((key) => this.light(street, key, heard), this.touch);
    const changes = new Changes(lights);
    const [maps] = await Promise.all([this.picture(street.maps, heard), changes.show(light, true)])
      .catch((why: unknown) => { lights.free(); throw why; });
    if (this.gone) { lights.free(); maps.close(); return; }
    this.loaded = { street, lights, changes, ...this.measure(maps), faces: this.faces(street) };
    this.framing = street.framing;
    this.settle();
    // The hour, the weather or the team may have changed on the way.
    this.set(this.told, true);
    if (worn !== this.worn) await changes.renew(true);
  }

  private async light(street: Street, key: StreetLight, heard?: (bytes: number) => void): Promise<StreetPlate> {
    const files = street.lights[key];
    // What lies far behind holds a part of the width, so that it comes out as fine as the street on a phone.
    const [still, far] = await Promise.all([this.plate(files.street, heard), this.plate(files.far, heard, street.far[2])]);
    const small = this.still ? null : await createImageBitmap(still, { resizeWidth: WALL[0], resizeHeight: WALL[1], resizeQuality: "high" });
    const plate = new StreetPlate(this, still, this.still ? undefined : files.film, this.dressing("still", key), this.dressing("film", key), files.crowd);
    plate.far = this.made(far, this.dressing("far", key));
    if (small !== null) plate.wall = this.made(small, this.dressing("wall", key));
    return plate;
  }

  /** Change the light; the pictures fade across. */
  set(light: StreetLight, cut = false): void {
    this.told = light;
    const night = light === "night";
    const rain = light === "rain" || light === "sunday-rain";
    this.weather(night, rain, cut);
    void this.loaded?.changes.show(light, cut || this.still).catch((why: unknown) => console.warn("The street keeps its old light.", why));
  }

  /** The team or its city has changed: the pictures are made again and fade across. `arts` are the signs still in use. */
  async redress(cut: boolean, arts: readonly HTMLCanvasElement[]): Promise<void> {
    this.worn++;
    await this.loaded?.changes.renew(cut || this.still).catch((why: unknown) => console.warn("The street keeps its old colors.", why));
    this.painter.keep(arts);
  }

  /** Read the maps. The upper one holds how near the street is (red and green) and where the far picture shows (blue); the lower one where it shows on game day. */
  private measure(maps: ImageBitmap): Pick<Loaded, "near" | "glass" | "mask" | "bound" | "depth"> {
    const { gl } = this;
    const read = this.readMaps(maps);
    const { w, h, depth } = read;
    // For every small block of points: the least and the most near that anything is that the camera's sway can bring there.
    const [bw, bh] = [Math.round(w / 16), Math.round(h / 16)];
    const bound = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, bound);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, bw, bh, 0, gl.RG, gl.FLOAT, ranges(depth, w, h, bw, bh));
    this.shape(gl.NEAREST, gl.NEAREST);
    return {
      near: this.mapTexture(read, gl.R16F, gl.FLOAT, depth, false),
      glass: this.mapTexture(read, gl.R8, gl.UNSIGNED_BYTE, read.upper, true),
      mask: this.mapTexture(read, gl.R8, gl.UNSIGNED_BYTE, read.lower, true),
      bound,
      depth: { of: depth, w, h },
    };
  }

  /** White where a sign is, a little past its edges. */
  private faces({ signs }: Street): WebGLTexture {
    const { gl } = this;
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = WALL;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#000";
    c.fillRect(0, 0, ...WALL);
    c.fillStyle = c.strokeStyle = "#fff";
    c.lineWidth = 6;
    for (const face of signs) {
      c.beginPath();
      for (const [x, y] of face) c.lineTo(x * WALL[0], y * WALL[1]);
      c.closePath();
      c.fill();
      c.stroke();
    }
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    this.shape(gl.LINEAR, gl.LINEAR);
    return texture;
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
  protected override heed(): void {
    this.loaded?.lights.now?.heed();
    this.loaded?.lights.next?.heed();
  }

  protected draw(): void {
    const { gl } = this;
    const { street, lights, ...m } = this.loaded!;
    const now = lights.now;
    const next = lights.next;
    if (now === null || next === null) return;
    const { W, H } = this.size();
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.useProgram(this.program.program);
    gl.bindVertexArray(this.corners);

    const u = this.program.at;
    const textures: Record<string, WebGLTexture | null> = {
      uNear: m.near, uGlass: m.glass, uMask: m.mask, uBound: m.bound, uFaces: m.faces, uWallA: now.wall, uWallB: next.wall,
      uA: now.still, uFarA: now.far, uFilmA: now.moving, uB: next.still, uFarB: next.far, uFilmB: next.moving,
    };
    Object.entries(textures).forEach(([name, texture], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture ?? this.blank);
      gl.uniform1i(u[name] ?? null, unit);
    });
    const { middle, span, to, walk, rest, haze, sharp } = this.pose;
    const pic = [W / span[0], H / span[1]];
    const still = this.still;
    const numbers: Record<string, number> = {
      uMix: smooth(lights.t), uMoveA: now.mix, uMoveB: next.mix, uGameA: now.crowd ? 1 : 0, uGameB: next.crowd ? 1 : 0,
      uDark: this.dark, uRain: this.rain, uTime: this.time % 3600, uGrain: 0.018,
      uSun: still ? 1 : 1 + 0.07 * Math.sin(this.time * 0.11) + 0.05 * Math.sin(this.time * 0.043 + 2),
      uK: walk, uRest: rest, uDof: haze, uDofAt: sharp, uAspect: street.framing.ratio,
      uWide: now.stillWide, uLod: Math.max(0, Math.log2(now.stillWide / pic[0]!) - 0.25),
      uFilmLod: Math.log2(now.stillWide / (now.moving === null ? now.stillWide : now.wide)),
    };
    for (const [name, value] of Object.entries(numbers)) gl.uniform1f(u[name] ?? null, value);
    for (const [name, value] of Object.entries({ uView: this.view, uFocus: to, uC: middle, uS: span, uPic: pic, uVan: street.vanish, uCut: street.cut })) {
      gl.uniform2fv(u[name] ?? null, [...value]);
    }
    gl.uniform4fv(u.uBox ?? null, [...street.far]);
    gl.uniform4fv(u.uLamp ?? null, still ? [0, 0, 1, 0] : [...street.lamp]);
    gl.uniform3fv(u.uBeacon ?? null, still ? [0, 0, 0] : [...street.beacon]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  protected release(): void {
    const { gl, loaded } = this;
    if (loaded !== null) {
      loaded.lights.free();
      for (const t of [loaded.near, loaded.glass, loaded.mask, loaded.bound, loaded.faces]) gl.deleteTexture(t);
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
      low[k] = Math.min(low[k]!, map[y * w + x]!);
      high[k] = Math.max(high[k]!, map[y * w + x]!);
    }
  }
  const both = new Float32Array(bw * bh * 2);
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      let [a, b] = [9, 0];
      for (let v = Math.max(0, y - 3); v <= Math.min(bh - 1, y + 3); v++) {
        for (let u = Math.max(0, x - 3); u <= Math.min(bw - 1, x + 3); u++) {
          a = Math.min(a, low[v * bw + u]!);
          b = Math.max(b, high[v * bw + u]!);
        }
      }
      both.set([a, b], (y * bw + x) * 2);
    }
  }
  return both;
}
