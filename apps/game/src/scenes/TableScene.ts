/**
 * A living picture of something that lies flat: the League's table, a model of the country lit from inside,
 * with an enamel disc for every team.
 *
 * It is built from
 *  - two photographs of the table, under its lamp and by day. The table lies flat, so they slide the right
 *    way when the camera moves (flat.ts);
 *  - a map of where the black water is and where the cities' lights are, and a picture of clouds;
 *  - what stands on it, drawn piece by piece so that it can move: discs with a brass rim, brass pins to the
 *    cities where discs would lie on top of each other, and threads of light between discs;
 *  - a small storm of mist over the East when it rains.
 * It knows nothing of games: it is told what to show in plain numbers, and eases to it.
 */
import { createRng } from "@ff/contracts";
import { compile, type Program } from "./gl.js";
import { nearAt, type Plane } from "./flat.js";
import { Fader, type Plate } from "./plates.js";
import { Scene, lerp, smooth, type Box, type Framing, type Point, type SceneOptions } from "./Scene.js";
import { ROOM_VERTEX } from "./shaders.js";
import { threadPath } from "./tableNotes.js";
import { BENDS, RIBBON_FRAGMENT, RIBBON_VERTEX, TABLE_FRAGMENT, THING_FRAGMENT, THING_VERTEX } from "./tableShaders.js";

export type Rgb = readonly [number, number, number];

/** A thread of light between two discs. */
export interface Thread {
  key: string;
  from: string;
  to: string;
  /** Half as wide as it is, in 1600ths of the picture. */
  half: number;
  bright: number;
  /** How strongly light runs along it: 1 a game to play, 0 one that is over. */
  run: number;
  /** Its color at either end. */
  a: Rgb;
  b: Rgb;
}
export interface TableLook {
  threads: readonly Thread[];
  /** How each disc looks: 0 as it is, up to 1 when its team won, down to -1 when it lost, -1.6 when it is out of the playoffs. */
  moods: ReadonlyMap<string, number>;
}

/** A disc on the table. */
export interface Disc {
  team: string;
  at: Point;
  /** Where its city is, if the disc stands away from it. */
  city?: Point;
  you: boolean;
}

/** How a table is put together. */
export interface Table {
  framing: Framing;
  plane: Plane;
  lights: Record<Hour, string>;
  maps: string;
  clouds: string;
  /** Where dust drifts in the light. */
  beam: Box;
  /** What lights up when it is pointed at, by name: its middle and how far it reaches. */
  glows: Readonly<Record<string, Box>>;
}

type Hour = "day" | "night";

interface Light extends Plate {
  picture: WebGLTexture;
  wide: number;
}
interface Loaded {
  table: Table;
  lights: Fader<Hour, Light>;
  sea: WebGLTexture;
  cities: WebGLTexture;
  clouds: WebGLTexture;
}
/** A thread as it is drawn: its numbers now and where they are going, both as `numbers` lays them out. */
interface Strand {
  from: string;
  to: string;
  phase: number;
  now: number[];
  goal: number[];
  /** Seconds before it starts to change. */
  hold: number;
}
interface Mood {
  now: number;
  goal: number;
  hold: number;
}

/** Half width, brightness, run, the two colors, and how much of it shows. */
const numbers = (t: Thread): number[] => [t.half, t.bright, t.run, ...t.a, ...t.b, 1];

const RIBBON = [4, 2, 3, 3, 3, 3];
const THING = [4, 4];
const WIRE: Rgb = [0.72, 0.52, 0.28];
/** A disc's half width in 1600ths of the picture, where the ground is as near as `DISC_NEAR`; your own is larger. */
const DISC = 29;
const DISC_NEAR = 0.372;
const YOURS = 1.17;
/** Where lightning can strike when it rains: over the East and the sea off it. */
const STORM: readonly Point[] = [[0.86, 0.3], [0.8, 0.42], [0.84, 0.55], [0.76, 0.62], [0.9, 0.44], [0.72, 0.5], [0.79, 0.27]];

/** One ribbon from `a` to `b` through `mid`, as the ribbon program reads it. */
const ribbon = (a: Point, mid: Point, b: Point, how: readonly number[], from: readonly number[], to: readonly number[], run: readonly number[] = [0, 0, 0]): number[] =>
  [...a, ...b, ...mid, ...how, ...from, ...to, ...run];

/** A vertex array whose attributes, one set for each thing drawn, are read from a buffer of its own. */
interface Stream {
  array: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
  /** How many things the buffer holds. */
  count: number;
}

export class TableScene extends Scene {
  private readonly program: Program;
  private readonly ribbon: Program;
  private readonly thing: Program;
  private readonly threads: Stream;
  private readonly wires: Stream;
  private readonly things: Stream;
  private loaded: Loaded | null = null;
  private plane: Plane = [0.3, 0.2, 9];
  private discs: readonly Disc[] = [];
  private coins: WebGLTexture | null = null;
  private readonly strands = new Map<string, Strand>();
  private readonly moods = new Map<string, Mood>();
  private night = false;
  private laid = false;
  private stale = true;
  private hot: string | null = null;
  /** How far up each thing that is or was pointed at has risen, 0 to 1. */
  private readonly up = new Map<string, number>();
  private readonly rng = createRng("table-lightning");
  private strike: { at: Point; left: number; next: number; power: number } = { at: [0.8, 0.4], left: 0, next: 1, power: 0 };

  /** Throws when the browser has no WebGL 2. */
  constructor(canvas: HTMLCanvasElement, options: SceneOptions = {}) {
    super(canvas, options);
    const { gl } = this;
    this.program = compile(gl, ROOM_VERTEX, TABLE_FRAGMENT);
    this.ribbon = compile(gl, RIBBON_VERTEX, RIBBON_FRAGMENT);
    this.thing = compile(gl, THING_VERTEX, THING_FRAGMENT);
    this.threads = this.stream(RIBBON);
    this.wires = this.stream(RIBBON);
    this.things = this.stream(THING);
  }

  private stream(sizes: readonly number[]): Stream {
    const { gl } = this;
    const array = gl.createVertexArray()!;
    const buffer = gl.createBuffer()!;
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const each = sizes.reduce((a, b) => a + b, 0) * 4;
    let off = 0;
    sizes.forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, each, off);
      gl.vertexAttribDivisor(i, 1);
      off += n * 4;
    });
    gl.bindVertexArray(null);
    return { array, buffer, count: 0 };
  }
  private put(to: Stream, data: readonly number[], sizes: readonly number[], usage: number): void {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, to.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), usage);
    to.count = data.length / sizes.reduce((a, b) => a + b, 0);
  }

  // ---- the table and what is on it ----

  /** Fetch the table's pictures. `heard` follows the loading, in bytes. */
  async load(table: Table, heard?: (bytes: number) => void): Promise<void> {
    const { gl } = this;
    const lights = new Fader<Hour, Light>(async (key) => {
      const picture = await this.plate(table.lights[key], heard);
      const made = { picture: this.fill(gl.createTexture()!, picture), wide: picture.width };
      picture.close();
      return { ...made, free: () => gl.deleteTexture(made.picture) };
    }, this.touch);
    const [maps, clouds] = await Promise.all([this.picture(table.maps, heard), this.picture(table.clouds, heard), lights.show(this.hour(), true)])
      .catch((why: unknown) => { lights.free(); throw why; });
    if (this.gone) { lights.free(); maps.close(); clouds.close(); return; }
    const read = this.readMaps(maps);
    const sky = this.fill(gl.createTexture()!, clouds);
    clouds.close();
    // The mist drifts on for as long as you stay, past the edge of the picture it is made from.
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.MIRRORED_REPEAT);
    this.loaded = {
      table, lights, clouds: sky,
      sea: this.mapTexture(read, gl.R8, gl.UNSIGNED_BYTE, read.upper, true),
      cities: this.mapTexture(read, gl.R8, gl.UNSIGNED_BYTE, read.lower, true),
    };
    this.framing = table.framing;
    this.plane = table.plane;
    this.settle();
    // The hour may have changed on the way.
    await lights.show(this.hour(), true);
  }
  private hour(): Hour {
    return this.night ? "night" : "day";
  }

  /** Where the screen shows only part of the table, look there from the start. */
  openAt(at: Point): void {
    this.step(0);
    this.face(at, true);
  }

  /** Set the discs out, in the order of their cells in the sheet of logos (8 across and 4 down). */
  seat(discs: readonly Disc[], sheet: TexImageSource): void {
    if (this.gone) return;
    const { gl } = this;
    this.discs = discs;
    if (this.coins !== null) gl.deleteTexture(this.coins);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.coins = this.fill(gl.createTexture()!, sheet);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const wires = discs.flatMap((d) => {
      if (d.city === undefined) return [];
      const low = ([x, y]: Point): Point => [x + 2.5 / 1600, y + 5 / 900];
      const straight = (a: Point, b: Point, how: readonly number[], color: Rgb): number[] => ribbon(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b, how, color, color);
      return [...straight(low(d.city), low(d.at), [3, 0.6, 2], [0, 0, 0]), ...straight(d.city, d.at, [1.25, 1, 1], WIRE)];
    });
    this.put(this.wires, wires, RIBBON, gl.STATIC_DRAW);
    this.stale = true;
  }

  /**
   * Change to this look. What changes eases over; `wait` (seconds, by thread) lets a thread and its two discs
   * change at a moment of their own. Without `wait`, what is still waiting goes on waiting.
   */
  lay(look: TableLook, wait?: ReadonlyMap<string, number>): void {
    const cut = !this.laid || this.still;
    this.laid = true;
    this.stale = true;
    const kept = new Set<string>();
    const late = new Map<string, number>();
    look.threads.forEach((t, i) => {
      kept.add(t.key);
      const goal = numbers(t);
      const hold = wait?.get(t.key);
      if (hold !== undefined) { late.set(t.from, hold); late.set(t.to, hold); }
      let s = this.strands.get(t.key);
      if (s === undefined) this.strands.set(t.key, (s = { from: t.from, to: t.to, phase: (i * 0.381) % 1, now: [...goal.slice(0, -1), 0], goal, hold: 0 }));
      s.from = t.from;
      s.to = t.to;
      s.goal = goal;
      if (wait !== undefined) s.hold = hold ?? 0;
      if (cut) { s.now = [...goal]; s.hold = 0; }
    });
    for (const [key, s] of this.strands) {
      if (kept.has(key)) continue;
      if (cut) this.strands.delete(key);
      else { s.goal = [...s.goal.slice(0, -1), 0]; s.hold = 0; }
    }
    for (const team of new Set([...this.moods.keys(), ...look.moods.keys()])) {
      const goal = look.moods.get(team) ?? 0;
      let m = this.moods.get(team);
      if (m === undefined) this.moods.set(team, (m = { now: 0, goal, hold: 0 }));
      m.goal = goal;
      if (wait !== undefined) m.hold = late.get(team) ?? 0;
      if (cut) { m.now = goal; m.hold = 0; }
    }
  }

  /** What is pointed at: a disc rises, or something that glows lights up. */
  point(at: string | null): void {
    this.hot = at;
  }

  /** The hour and the weather; the table eases to them, or with `cut` is there at once. */
  outside(night: boolean, rain: boolean, cut = false): void {
    this.night = night;
    this.weather(night, rain, cut);
    void this.loaded?.lights.show(this.hour(), cut || this.still).catch((why: unknown) => console.warn("The table keeps its old light.", why));
  }

  // ---- what a place says of itself ----

  protected get ready(): boolean {
    return this.loaded !== null;
  }
  protected nearOf(p: Point): number {
    return nearAt(this.plane, p[1]);
  }

  protected advance(dt: number): void {
    this.loaded!.lights.step(dt, this.still ? 0.001 : 2.2);
    this.ease(dt);
    this.rise(dt);
    if (!this.still) this.lightning(dt);
  }

  private ease(dt: number): void {
    const f = this.still ? 1 : 1 - Math.exp(-dt * 12);
    const toward = (a: number, to: number): number => (Math.abs(to - a) < 0.002 ? to : lerp(a, to, f));
    for (const [key, s] of this.strands) {
      if (s.hold > 0 && (s.hold -= dt) > 0) continue;
      if (s.now.some((v, i) => v !== s.goal[i])) {
        s.now = s.now.map((v, i) => toward(v, s.goal[i]!));
        this.stale = true;
      }
      // One that has faded out is gone.
      if (s.goal[s.goal.length - 1] === 0 && s.now[s.now.length - 1] === 0) { this.strands.delete(key); this.stale = true; }
    }
    for (const m of this.moods.values()) {
      if (m.hold > 0 && (m.hold -= dt) > 0) continue;
      m.now = toward(m.now, m.goal);
    }
  }

  private rise(dt: number): void {
    const f = this.still ? 1 : 1 - Math.exp(-dt * 11);
    if (this.hot !== null && !this.up.has(this.hot)) this.up.set(this.hot, 0);
    for (const [id, was] of this.up) {
      const now = lerp(was, id === this.hot ? 1 : 0, f);
      if (now < 0.002) this.up.delete(id);
      else this.up.set(id, now);
    }
  }

  /** A few flashes close together, then quiet for a while. */
  private lightning(dt: number): void {
    const s = this.strike;
    s.next -= dt;
    s.power *= Math.exp(-dt * 7.5);
    if (s.next >= 0) return;
    if (s.left === 0) {
      s.left = this.rng.int(1, 3);
      const [x, y] = this.rng.pick(STORM);
      s.at = [x + (this.rng.next() - 0.5) * 0.06, y + (this.rng.next() - 0.5) * 0.1];
    }
    s.power = 0.6 + this.rng.next() * 0.8;
    s.left--;
    s.next = s.left > 0 ? 0.06 + this.rng.next() * 0.13 : 0.9 + this.rng.next() * 3.2;
  }

  // ---- drawing ----

  protected draw(): void {
    const { gl } = this;
    const { table, lights, sea, cities, clouds } = this.loaded!;
    if (lights.now === null || lights.next === null) return;
    const { px, W, H } = this.size();
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.useProgram(this.program.program);
    gl.bindVertexArray(this.corners);
    const u = this.program.at;
    Object.entries({ uSea: sea, uCities: cities, uA: lights.now.picture, uB: lights.next.picture, uClouds: clouds }).forEach(([name, texture], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(u[name] ?? null, unit);
    });
    this.camera(this.program, W, H, this.time % 3600);
    const glowing = Object.entries(table.glows).find(([id]) => this.up.has(id));
    const values: Record<string, number> = {
      uMix: smooth(lights.t), uGrain: 0.018, uDof: this.pose.haze, uDofAt: this.pose.sharp,
      uSun: this.still ? 1 : 1 + 0.07 * Math.sin(this.time * 0.11) + 0.05 * Math.sin(this.time * 0.043 + 2),
      uWide: lights.now.wide, uLod: Math.max(0, Math.log2(lights.now.wide / (W / this.pose.span[0])) - 0.25),
      uCalm: this.still ? 0 : 1, uHotBy: glowing === undefined ? 0 : this.up.get(glowing[0])!,
    };
    for (const [name, value] of Object.entries(values)) gl.uniform1f(u[name] ?? null, value);
    gl.uniform4fv(u.uHot ?? null, [...(glowing?.[1] ?? [0, 0, 0, 0])]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.coins !== null) this.stand(W, H);
    this.drawDust(table.beam, px);
  }

  /** What the programs need to know of the camera and the sky. */
  private camera({ at }: Program, W: number, H: number, time: number): void {
    const { gl, pose } = this;
    gl.uniform2fv(at.uView ?? null, [...this.view]);
    gl.uniform2fv(at.uFocus ?? null, [...pose.to]);
    gl.uniform2fv(at.uC ?? null, [...pose.middle]);
    gl.uniform2fv(at.uS ?? null, [...pose.span]);
    gl.uniform2f(at.uPic ?? null, W / pose.span[0], H / pose.span[1]);
    gl.uniform2f(at.uSize ?? null, W, H);
    gl.uniform3fv(at.uPlane ?? null, [...this.plane]);
    gl.uniform4fv(at.uFlash ?? null, this.still ? [0, 0, 0, 0] : [...this.strike.at, 0, this.strike.power]);
    gl.uniform1f(at.uK ?? null, pose.walk);
    gl.uniform1f(at.uRest ?? null, pose.rest);
    gl.uniform1f(at.uAspect ?? null, this.framing.ratio);
    gl.uniform1f(at.uTime ?? null, time);
    gl.uniform1f(at.uDark ?? null, this.dark);
    gl.uniform1f(at.uRain ?? null, this.rain);
  }

  /** What stands on the table: threads of light, then the discs' shadows, the wires, the balls on the cities and the discs. */
  private stand(W: number, H: number): void {
    const { gl } = this;
    const time = this.time % 3600;
    if (this.stale) this.weave();
    const shade: number[] = [];
    const ball: number[] = [];
    const coins: { up: number; y: number; data: number[] }[] = [];
    const size = (y: number): number => (nearAt(this.plane, y) / DISC_NEAR) * (DISC / 1600);
    this.discs.forEach((d, i) => {
      const [x, y] = d.at;
      const r = size(y) * (d.you ? YOURS : 1);
      const up = this.up.get(d.team) ?? 0;
      const you = d.you ? 1 : 0;
      const mood = this.moods.get(d.team)?.now ?? 0;
      shade.push(x, y, r, up, 0, 0, you, mood);
      if (d.city !== undefined) ball.push(...d.city, (size(d.city[1]) * 3.4) / DISC, 0, 1, 0, 0, 0);
      coins.push({ up, y, data: [x, y, r * (1 + 0.09 * up), up, 2, i, you, mood] });
    });
    // The far ones first, and the one that is lifted last.
    coins.sort((a, b) => Number(a.up > 0.05) - Number(b.up > 0.05) || a.y - b.y);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const ribbons = (s: Stream): void => {
      if (s.count === 0) return;
      gl.useProgram(this.ribbon.program);
      this.camera(this.ribbon, W, H, time);
      gl.bindVertexArray(s.array);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (BENDS + 1) * 2, s.count);
    };
    const pieces = (data: readonly number[]): void => {
      if (data.length === 0) return;
      this.put(this.things, data, THING, gl.STREAM_DRAW);
      gl.useProgram(this.thing.program);
      this.camera(this.thing, W, H, time);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.coins);
      gl.uniform1i(this.thing.at.uCoins ?? null, 0);
      gl.bindVertexArray(this.things.array);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.things.count);
    };
    ribbons(this.threads);
    pieces(shade);
    ribbons(this.wires);
    pieces(ball);
    pieces(coins.flatMap((c) => c.data));
    gl.disable(gl.BLEND);
  }

  /** The threads as they stand now, into their buffer. */
  private weave(): void {
    const discs = new Map(this.discs.map((d) => [d.team, d.at]));
    const data: number[] = [];
    for (const s of this.strands.values()) {
      const a = discs.get(s.from);
      const b = discs.get(s.to);
      if (a === undefined || b === undefined) continue;
      const points = ([x, y]: Point): Point => [x * 1600, y * 900];
      const { mid, length } = threadPath(points(a), points(b));
      const [half, bright, run, ...rest] = s.now;
      data.push(...ribbon(a, [mid[0] / 1600, mid[1] / 900], b, [half!, bright! * rest[6]!, 0], rest.slice(0, 3), rest.slice(3, 6),
        [26 / (160 + length), s.phase, this.still ? 0 : run!]));
    }
    this.put(this.threads, data, RIBBON, this.gl.DYNAMIC_DRAW);
    this.stale = false;
  }

  protected release(): void {
    const { gl, loaded } = this;
    if (loaded !== null) {
      loaded.lights.free();
      for (const t of [loaded.sea, loaded.cities, loaded.clouds]) gl.deleteTexture(t);
    }
    if (this.coins !== null) gl.deleteTexture(this.coins);
    for (const s of [this.threads, this.wires, this.things]) { gl.deleteVertexArray(s.array); gl.deleteBuffer(s.buffer); }
    for (const p of [this.program, this.ribbon, this.thing]) gl.deleteProgram(p.program);
    this.loaded = null;
  }
}
