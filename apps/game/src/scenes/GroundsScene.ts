/**
 * A living picture of the grounds of a team's practice facility, seen from above (ADR-109), as from a drone
 * that never quite stands still: the practice fields, the harbor, and the city behind it.
 *
 * It is built from
 *  - one photograph in four lights (a sunny day of practice, the same day with nobody on the fields, rain,
 *    night), and how near each point of it is, so that near buildings slide in front of far fields when the
 *    camera moves;
 *  - a mask of what can move in it: the harbor's water, the far lights, and the street where cars can be seen;
 *  - a looping film of practice, laid into a part of the sunny day. Under each of its frames is a small map of
 *    where something moves: only there is the film shown;
 *  - what is drawn on top: cars that come down the street, traffic on the highway, and gulls.
 * It knows nothing of games: it is told whether the team practices, whether it is night and whether it rains.
 *
 * It may share its canvas with other places that are not drawn at the same time, so every frame sets what it
 * relies on, and attributes are switched on only in vertex arrays of its own.
 */
import { createRng } from "@ff/contracts";
import { compile, type Program } from "./gl.js";
import { GROUNDS_FRAGMENT, PIECE_FRAGMENT, PIECE_VERTEX } from "./groundsShaders.js";
import {
  bounds, carPieces, drive, emptyStreet, flock, fly, gullPiece, hourOf, traffic,
  type Grounds, type Hour, type Piece,
} from "./grounds.js";
import { Fader, View } from "./plates.js";
import { Scene, clamp, lerp, smooth, type Point, type SceneOptions, type Shot } from "./Scene.js";
import { ROOM_VERTEX } from "./shaders.js";

/** What the grounds look like now. */
export interface GroundsLook {
  /** The team is on the practice fields. Not in the rain, and not at night. */
  practice: boolean;
  night: boolean;
  rain: boolean;
}

/** One light of the grounds, with its film if it has one. */
class Light extends View {
  /** How wide its still picture is (`wide` turns into the film's width once that runs). */
  readonly full = this.wide;
}

interface Loaded {
  grounds: Grounds;
  lights: Fader<Hour, Light>;
  near: WebGLTexture;
  bound: WebGLTexture;
  mask: WebGLTexture;
  cars: WebGLTexture;
  depth: { of: Float32Array; w: number; h: number };
}

/** The numbers of one piece in its buffer: where and how large (4), its kind and what that needs (3), its color (4). */
const PIECE = [4, 3, 4];
const PIECE_FLOATS = PIECE.reduce((a, b) => a + b, 0);

export class GroundsScene extends Scene {
  private readonly program: Program;
  private readonly piece: Program;
  private readonly array: WebGLVertexArrayObject;
  private readonly buffer: WebGLBuffer;
  private loaded: Loaded | null = null;
  private wanted: GroundsLook = { practice: false, night: false, rain: false };
  /** The light that was last asked of the pictures, and the changes that wait for each other. */
  private shown: Hour | null = null;
  private changing: Promise<void> = Promise.resolve();
  private hot: string | null = null;
  /** How much each place that is or was pointed at is lit up, 0 to 1. */
  private readonly lit = new Map<string, number>();
  private readonly traffic = createRng("grounds-cars");
  private readonly street = emptyStreet();
  private readonly gulls = flock(createRng("grounds-gulls"));

  /** Throws when the browser has no WebGL 2. */
  constructor(canvas: HTMLCanvasElement, options: SceneOptions = {}) {
    super(canvas, options);
    const { gl } = this;
    this.program = compile(gl, ROOM_VERTEX, GROUNDS_FRAGMENT);
    this.piece = compile(gl, PIECE_VERTEX, PIECE_FRAGMENT);
    this.array = gl.createVertexArray()!;
    this.buffer = gl.createBuffer()!;
    gl.bindVertexArray(this.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    let off = 0;
    PIECE.forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, PIECE_FLOATS * 4, off);
      gl.vertexAttribDivisor(i, 1);
      off += n * 4;
    });
    gl.bindVertexArray(null);
  }

  // ---- the grounds ----

  /** Fetch the grounds' pictures. `heard` follows the loading, in bytes. */
  async load(grounds: Grounds, look: GroundsLook, heard?: (bytes: number) => void): Promise<void> {
    const { gl } = this;
    this.wanted = look;
    this.weather(look.night, look.rain, true);
    // The pictures are large, so only those that are showing are kept on the graphics card, on a computer too.
    const lights = new Fader<Hour, Light>(async (key) => {
      const still = await this.plate(grounds.lights[key], heard);
      this.unpack();
      return new Light(this, still, key === "sun" && !this.still ? grounds.film : undefined);
    }, true);
    const first = hourOf(look);
    const [maps, mask, cars] = await Promise.all([
      this.picture(grounds.maps, heard), this.picture(grounds.mask, heard), this.picture(grounds.cars, heard, "premultiply"), lights.show(first, true),
    ]).catch((why: unknown) => { lights.free(); throw why; });
    if (this.gone) { lights.free(); maps.close(); mask.close(); cars.close(); return; }
    const read = this.readMaps(maps);
    const block = bounds(read.depth, read.w, read.h);
    this.unpack();
    const near = this.mapTexture(read, gl.R16F, gl.FLOAT, read.depth, false);
    const bound = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, bound);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, block.w, block.h, 0, gl.RG, gl.FLOAT, block.both);
    this.shape(gl.NEAREST, gl.NEAREST);
    this.loaded = {
      grounds, lights, near, bound,
      mask: this.fill(gl.createTexture()!, mask),
      cars: this.fill(gl.createTexture()!, cars),
      depth: { of: read.depth, w: read.w, h: read.h },
    };
    mask.close();
    cars.close();
    this.framing = grounds.framing;
    this.shown = first;
    this.settle();
    // The look may have changed on the way.
    await this.change(true);
  }

  /** The team on the fields, the hour and the weather; the grounds ease to them, or with `cut` are there at once. */
  set(look: GroundsLook, cut = false): Promise<void> {
    this.wanted = look;
    this.weather(look.night, look.rain, cut);
    return this.change(cut || this.still);
  }

  private change(cut: boolean): Promise<void> {
    const done = this.changing.then(() => this.turn(cut));
    this.changing = done.catch(() => {});
    return done;
  }
  /** Fade to the picture the look asks for. One change at a time, so that no more than two pictures are ever kept. */
  private async turn(cut: boolean): Promise<void> {
    const lights = this.loaded?.lights;
    const hour = hourOf(this.wanted);
    if (lights === undefined || hour === this.shown) return;
    // A fade that is still under way ends here, and lets its old picture go before the next one is made.
    if (lights.next !== lights.now) {
      lights.t = 1;
      lights.step(0, 1);
      await Promise.resolve();
    }
    this.shown = hour;
    await lights.show(hour, cut).catch((why: unknown) => { this.shown = null; throw why; });
  }

  /** What is pointed at lights up a little. */
  point(id: string | null): void {
    this.hot = id;
  }

  override push(shot: Shot | null, cut = false): void {
    super.push(shot === null ? null : { soft: this.loaded?.grounds.soft ?? 1, ...shot }, cut);
  }

  // ---- what a place says of itself ----

  protected get ready(): boolean {
    return this.loaded !== null;
  }
  protected nearOf([x, y]: Point): number {
    if (this.loaded === null) return this.framing.rest;
    const { of, w, h } = this.loaded.depth;
    return of[clamp(Math.round(y * h), 0, h - 1) * w + clamp(Math.round(x * w), 0, w - 1)]!;
  }
  protected override heed(): void {
    this.loaded?.lights.now?.heed();
    this.loaded?.lights.next?.heed();
  }

  protected advance(dt: number): void {
    this.unpack();
    this.loaded!.lights.step(dt, this.still ? 0.001 : 2.2);
    this.glow(dt);
    if (this.still) return;
    drive(this.street, dt, this.traffic);
    fly(this.gulls, dt);
  }

  private glow(dt: number): void {
    const f = this.still ? 1 : 1 - Math.exp(-dt * 9);
    if (this.hot !== null && !this.lit.has(this.hot)) this.lit.set(this.hot, 0);
    for (const [id, was] of this.lit) {
      const now = lerp(was, id === this.hot ? 1 : 0, f);
      if (now < 0.004) this.lit.delete(id);
      else this.lit.set(id, now);
    }
  }

  // ---- drawing ----

  /** Pictures go into textures as they are, whoever used the context before. */
  private unpack(): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }

  private bind({ at }: Program, textures: Record<string, WebGLTexture>): void {
    const { gl } = this;
    Object.entries(textures).forEach(([name, texture], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindSampler(unit, null);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(at[name] ?? null, unit);
    });
  }

  /** What both programs need to know of the camera and the sky. */
  private camera({ at }: Program, W: number, H: number): void {
    const { gl, pose } = this;
    gl.uniform2fv(at.uView ?? null, [...this.view]);
    gl.uniform2fv(at.uFocus ?? null, [...pose.to]);
    gl.uniform2fv(at.uC ?? null, [...pose.middle]);
    gl.uniform2fv(at.uS ?? null, [...pose.span]);
    gl.uniform2f(at.uPic ?? null, W / pose.span[0], H / pose.span[1]);
    gl.uniform1f(at.uK ?? null, pose.walk);
    gl.uniform1f(at.uRest ?? null, pose.rest);
    gl.uniform1f(at.uAspect ?? null, this.framing.ratio);
    gl.uniform1f(at.uTime ?? null, this.time % 3600);
    gl.uniform1f(at.uDark ?? null, this.dark);
    gl.uniform1f(at.uRain ?? null, this.rain);
  }

  protected draw(): void {
    const { gl } = this;
    const { grounds, lights, near, bound, mask } = this.loaded!;
    const { now, next } = lights;
    if (now === null || next === null) return;
    const { W, H } = this.size();
    const blended = gl.isEnabled(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    for (const off of [gl.BLEND, gl.DEPTH_TEST, gl.STENCIL_TEST, gl.SCISSOR_TEST, gl.CULL_FACE]) gl.disable(off);
    gl.colorMask(true, true, true, true);

    const program = this.program;
    const u = program.at;
    gl.useProgram(program.program);
    gl.bindVertexArray(this.corners);
    this.bind(program, {
      uNear: near, uBound: bound, uMask: mask,
      uA: now.still, uFilmA: now.moving ?? this.blank, uB: next.still, uFilmB: next.moving ?? this.blank,
    });
    this.camera(program, W, H);
    const filmed = next.moving === null ? now : next;
    const hot = Object.entries(grounds.glows).find(([id]) => this.lit.has(id));
    const values: Record<string, number> = {
      uMix: smooth(lights.t), uMoveA: now.mix, uMoveB: next.mix, uGrain: 0.018, uDof: this.pose.haze, uDofAt: this.pose.sharp,
      uSun: this.still ? 1 : 1 + 0.07 * Math.sin(this.time * 0.11) + 0.05 * Math.sin(this.time * 0.043 + 2),
      uWide: now.full, uLod: Math.max(0, Math.log2(now.full / (W / this.pose.span[0])) - 0.25),
      uFilmLod: filmed.moving === null ? 0 : Math.log2((filmed.full * grounds.filmBox[2]) / filmed.wide),
      uCalm: this.still ? 0 : 1, uHotBy: hot === undefined ? 0 : this.lit.get(hot[0])!,
    };
    for (const [name, value] of Object.entries(values)) gl.uniform1f(u[name] ?? null, value);
    gl.uniform2fv(u.uCut ?? null, [...grounds.filmCut]);
    gl.uniform4fv(u.uBox ?? null, [...grounds.filmBox]);
    gl.uniform4fv(u.uHot ?? null, [...(hot?.[1] ?? [0, 0, 1, 1])]);
    gl.uniform3fv(u.uBeacon ?? null, [0, 1, 2, 3].flatMap((i) => { const b = grounds.beacons[i]; return b === undefined ? [0, 0, 0] : [...b, 1]; }));
    gl.uniform4fv(u.uPuff ?? null, [0, 1, 2].flatMap((i) => [...(grounds.puffs[i] ?? [0, 0, 0, 0])]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (!this.still) this.onTop(W, H);
    gl.bindVertexArray(null);
    if (blended) gl.enable(gl.BLEND);
    else gl.disable(gl.BLEND);
  }

  /** The traffic far off, the cars on the street and the gulls. */
  private onTop(W: number, H: number): void {
    const { gl } = this;
    const { mask, cars } = this.loaded!;
    const pieces: Piece[] = traffic(this.time, this.dark > 0.5);
    for (const car of this.street.cars) pieces.push(...carPieces(car, this.dark, this.rain));
    // The gulls stay home at night, and are faint in the rain.
    const birds = (1 - this.dark) * (1 - this.rain * 0.55);
    if (birds > 0.02) for (const g of this.gulls) pieces.push(gullPiece(g, birds));

    const data = new Float32Array(pieces.flatMap((p) => [...p.at, p.near, p.size, p.kind, ...p.how, ...p.color, p.alpha]));
    gl.useProgram(this.piece.program);
    gl.bindVertexArray(this.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
    this.bind(this.piece, { uMask: mask, uCars: cars });
    this.camera(this.piece, W, H);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pieces.length);
  }

  protected release(): void {
    const { gl, loaded } = this;
    if (loaded !== null) {
      loaded.lights.free();
      for (const t of [loaded.near, loaded.bound, loaded.mask, loaded.cars]) gl.deleteTexture(t);
    }
    gl.deleteVertexArray(this.array);
    gl.deleteBuffer(this.buffer);
    for (const p of [this.program, this.piece]) gl.deleteProgram(p.program);
    this.loaded = null;
  }
}
