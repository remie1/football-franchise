/** Draws a moment of a game on the photo of the Stadium: the field's paint, the men under the photo's own sun, the ball, the people. */
import type { BallNow } from "../staged.js";
import type { Stance } from "../body.js";
import type { Movement } from "../pose.js";
import { clamp } from "../math.js";
import { BODIES, YARD, skeletonsOf, type BodyName, type Rig, type Skeletons, type Vec } from "../skeleton.js";
import { Camera, inverse, square, times, type Aim, type Shown } from "./camera.js";
import { compile, type Program } from "../../scenes/gl.js";
import { SUN_MAP, irisOf, type SunMap } from "./iris.js";
import type { Kit } from "./kit.js";
import { digits } from "./paint.js";
import { PLAYER, PLAYER_AT, measures } from "./player.js";
import { AT, BLURRED, FINISH, FRONT, GROUND, NOTHING, PATCH, PATCH_AT, WHOLE } from "./shaders.js";
import { BOARD, LIGHT, NEAR_POSTS, PEOPLE, PEOPLE_PICTURE, POSTS_AT, PYLONS, SEAT } from "./stadium.js";
import { BALL, BALL_AT, BALL_CORNERS, PYLON, PYLON_AT, PYLON_CORNERS } from "./things.js";
import { HEIGHT, layTurf } from "./turf.js";

/** A body as its file in the picture pack has it. */
export interface Body extends Rig {
  points: number;
  triangles: number;
  /** Base64: a row for each thing a point has (`POINT`), and then the corners of the triangles. */
  data: string;
}
/** A body and the three pictures of its skin. */
export interface Skin {
  body: Body;
  shape: ImageBitmap;
  look: ImageBitmap;
  wear: ImageBitmap;
}
export interface Pictures {
  photo: ImageBitmap;
  /** Where the sun reaches the field, who sits where in the stands, and the near goal posts cut out. */
  sun: ImageBitmap;
  crowd: ImageBitmap;
  front: ImageBitmap;
  /** A patch of turf as it stands before the seat in the top row: the light on its blades next to the mean, and how high they stand. */
  turf: ImageBitmap;
  turfHeight: ImageBitmap;
  /** The ground from above, without what grows, is painted or stands on it; under it where the white border is, and who stands in the way. */
  above: ImageBitmap;
  /** How the men move; the worker that moves them needs it. */
  movement: Movement;
  bodies: Readonly<Record<BodyName, Skin>>;
}
/** What a man wears that is his own. */
export interface Wears {
  kit: Kit;
  /** Below 0 for an official, who wears stripes and a cap. */
  number: number;
  girth: number;
  /** 0 the lightest, 1 the darkest. */
  skin: number;
  /** 0 bare arms, up to 0.75 white sleeves, over it black ones. */
  sleeves: number;
  darkGloves: boolean;
  darkShoes: boolean;
  /** Where his name is on the sheet of names; nothing for an official. */
  name?: number;
}
export interface Standing extends Stance {
  body: BodyName;
  size: number;
  wears: Wears;
}
export interface Scene {
  men: readonly Standing[];
  ball: BallNow | undefined;
  /** 0 quiet, 1 everybody on their feet. */
  roar: number;
  /** How far out of focus the stands are, 0 to 1. */
  blurs: number;
  /** The lines TV paints on the grass, as places on the field, and how much of them shows. */
  lines: { scrimmage: number; first: number; shows: number };
  /** The call on the grass: how far it is drawn, and how much of it shows. */
  call: { drawn: number; shows: number };
}
/** The call drawn on the grass, seen from above: the part of the field from `from`, `long` yards of it; `first` is the color of what matters most. */
export interface CallSheet {
  sheet: HTMLCanvasElement;
  from: number;
  long: number;
  first: Vec;
}

const NEAR = 20;
const FAR = 320;
const SHADOWS = 2048;
/** How large the ball is drawn: a little over life, or nobody sees it from up here. */
const BALL_SIZE = 1.12;
/** What every program is told of the light. */
const LIT = { uSunTo: LIGHT.sun, uSunColor: LIGHT.sunColor, uSky: LIGHT.sky, uGrass: LIGHT.grass, uTexel: 1 / SHADOWS, uNearFar: [NEAR, FAR] } as const;

/** What each point of a body has, in the file's order: how many numbers, what they are, and whether they are read as 0 to 1. */
type Part = readonly [count: number, type: "FLOAT" | "UNSIGNED_SHORT" | "UNSIGNED_BYTE", as?: "PART" | "WHOLE"];
/** Its place, which way it faces, what it turns about, its spot in the pictures, four bones and their shares, and what it is made of. */
const POINT: readonly Part[] = [
  [3, "FLOAT"], [3, "FLOAT"], [3, "FLOAT"], [2, "UNSIGNED_SHORT", "PART"], [4, "UNSIGNED_BYTE", "WHOLE"], [4, "UNSIGNED_BYTE", "PART"], [1, "UNSIGNED_BYTE", "WHOLE"],
];
const BYTES = { FLOAT: 4, UNSIGNED_SHORT: 2, UNSIGNED_BYTE: 1 } as const;

/** One of the bodies on the card, with the pictures of its skin. */
interface Kind {
  name: BodyName;
  array: WebGLVertexArrayObject;
  buffers: readonly WebGLBuffer[];
  corners: number;
  skin: Readonly<Record<string, WebGLTexture>>;
  measures: ReturnType<typeof measures>;
}

interface TextureAsk {
  small?: boolean;
  slant?: boolean;
  premultiplied?: boolean;
  repeats?: boolean;
}

/** The picture of where the sun falls, made small enough to read by the patch. */
function sunMap(picture: ImageBitmap): SunMap {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, SUN_MAP);
  const pen = canvas.getContext("2d")!;
  pen.imageSmoothingQuality = "high";
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return pen.getImageData(0, 0, canvas.width, canvas.height);
}

export class Look {
  readonly camera = new Camera(SEAT);
  readonly skeletons: Skeletons;
  private readonly gl: WebGL2RenderingContext;
  private readonly slant: { ext: EXT_texture_filter_anisotropic; most: number } | null;
  private readonly programs: Record<"ground" | "man" | "manInSun" | "patch" | "ball" | "ballInSun" | "pylon" | "pylonInSun" | "front" | "finish", Program>;
  private readonly textures: Record<"photo" | "blurred" | "sun" | "crowd" | "front" | "turf" | "above" | "digits" | "nothing" | "men" | "shadow", WebGLTexture>;
  /** The bodies, in the order they are drawn. */
  private readonly kinds: readonly Kind[];
  /** How fine the map of shadows is now. */
  private fine = 1;
  /** Where the sun reaches the field, patch by patch. */
  private readonly sunny: SunMap;
  /** How far the iris is open: now, and as the picture held still was taken. */
  private iris: [now: number, before: number] = [1, 1];
  private paint: WebGLTexture | null = null;
  private marks: WebGLTexture | null = null;
  private names: { sheet: WebGLTexture; count: number } | null = null;
  private board: WebGLTexture | null = null;
  private people: WebGLTexture | null = null;
  private call: { sheet: WebGLTexture; from: number; long: number; first: Vec } | null = null;
  private readonly patches: { array: WebGLVertexArrayObject; buffer: WebGLBuffer };
  private readonly none: WebGLVertexArrayObject;
  private readonly shadows: WebGLFramebuffer;
  private canvases: { w: number; h: number; soft: WebGLFramebuffer; color: WebGLRenderbuffer; depth: WebGLRenderbuffer; picture: WebGLTexture; flat: WebGLFramebuffer; before: WebGLTexture | null } | null = null;
  private men = new Float32Array(0);
  private readonly toBoard = inverse(square(BOARD));

  constructor(readonly canvas: HTMLCanvasElement, pictures: Pictures, keep = false) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: keep, powerPreference: "high-performance" });
    if (gl === null) throw new Error("this browser cannot draw the Stadium");
    this.gl = gl;
    const ext = gl.getExtension("EXT_texture_filter_anisotropic");
    this.slant = ext === null ? null : { ext, most: Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number) };
    this.programs = {
      ground: compile(gl, WHOLE, GROUND), man: compile(gl, PLAYER_AT, PLAYER), manInSun: compile(gl, PLAYER_AT, NOTHING), patch: compile(gl, PATCH_AT, PATCH),
      ball: compile(gl, BALL_AT, BALL), ballInSun: compile(gl, BALL_AT, NOTHING), pylon: compile(gl, PYLON_AT, PYLON), pylonInSun: compile(gl, PYLON_AT, NOTHING), front: compile(gl, WHOLE, FRONT), finish: compile(gl, WHOLE, FINISH),
    };
    const men = this.blank(gl.NEAREST, gl.NEAREST);
    const shadow = this.blank(gl.LINEAR, gl.LINEAR);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOWS, SHADOWS);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    const photo = this.texture(pictures.photo, { small: true });
    const front = this.texture(pictures.front);
    this.textures = {
      photo, front, blurred: this.blurred(photo, pictures.photo, front), sun: this.texture(pictures.sun), crowd: this.texture(pictures.crowd),
      turf: this.turf(pictures.turf, pictures.turfHeight), above: this.texture(pictures.above),
      digits: this.texture(digits(), { small: true }), nothing: this.texture(new ImageData(1, 1)), men, shadow,
    };
    this.sunny = sunMap(pictures.sun);
    this.shadows = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadows);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadow, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    const { bodies } = pictures;
    this.skeletons = skeletonsOf({ lean: bodies.lean.body, big: bodies.big.body, official: bodies.official.body });
    this.kinds = BODIES.map((name) => {
      const { body, shape, look, wear } = bodies[name];
      const [uShape, uLook, uWear] = [shape, look, wear].map((picture) => this.texture(picture, { small: true, slant: true })) as [WebGLTexture, WebGLTexture, WebGLTexture];
      return { name, ...this.upload(body), skin: { uShape, uLook, uWear }, measures: measures(body) };
    });
    this.none = gl.createVertexArray()!;
    this.patches = { array: gl.createVertexArray()!, buffer: gl.createBuffer()! };
    gl.bindVertexArray(this.patches.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.patches.buffer);
    for (const [at, count, from] of [[0, 4, 0], [1, 1, 16]] as const) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, count, gl.FLOAT, false, 20, from);
      gl.vertexAttribDivisor(at, 1);
    }
    gl.bindVertexArray(null);
  }

  /** A body's points and triangles, on the card. */
  private upload({ points, triangles, data }: Body): Pick<Kind, "array" | "buffers" | "corners"> {
    const { gl } = this;
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const array = gl.createVertexArray()!;
    const buffers = [gl.createBuffer()!, gl.createBuffer()!];
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]!);
    gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW);
    // each part lies in a row of its own, one row after the other
    let from = 0;
    POINT.forEach(([count, type, as], at) => {
      gl.enableVertexAttribArray(at);
      if (as === "WHOLE") gl.vertexAttribIPointer(at, count, gl[type], 0, from);
      else gl.vertexAttribPointer(at, count, gl[type], as === "PART", 0, from);
      from += points * count * BYTES[type];
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]!);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, bytes.subarray(Math.ceil(from / 4) * 4), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { array, buffers, corners: triangles * 3 };
  }

  // ---- pictures on the card

  private blank(small: number, large: number): WebGLTexture {
    const { gl } = this;
    const texture = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, small], [gl.TEXTURE_MAG_FILTER, large], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, key, value);
    return texture;
  }
  /** `small` when it is also seen smaller than it is, `slant` when it lies flat on the field, `repeats` when it is laid as tiles. */
  private texture(picture: TexImageSource, { small = false, slant = false, premultiplied = false, repeats = false }: TextureAsk = {}): WebGLTexture {
    const { gl } = this;
    const texture = this.blank(small ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiplied);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (small) gl.generateMipmap(gl.TEXTURE_2D);
    if (slant && this.slant !== null) gl.texParameterf(gl.TEXTURE_2D, this.slant.ext.TEXTURE_MAX_ANISOTROPY_EXT, this.slant.most);
    if (repeats) for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.REPEAT);
    return texture;
  }
  /** The blades' light and their height in one. */
  private turf(light: ImageBitmap, height: ImageBitmap): WebGLTexture {
    const { gl } = this;
    const tall = this.texture(height, { repeats: true });
    const turf = this.blank(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
    layTurf(gl, compile(gl, WHOLE, HEIGHT), turf, light, tall);
    return turf;
  }
  /** The photo out of focus, half as large. */
  private blurred(photo: WebGLTexture, { width, height }: ImageBitmap, front: WebGLTexture): WebGLTexture {
    const { gl } = this;
    const [w, h] = [Math.ceil(width / 2), Math.ceil(height / 2)];
    const texture = this.blank(gl.LINEAR, gl.LINEAR);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    const [sheet, { program, at }] = [gl.createFramebuffer()!, compile(gl, WHOLE, BLURRED)];
    gl.bindFramebuffer(gl.FRAMEBUFFER, sheet);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, w, h);
    gl.useProgram(program);
    ([["uPhoto", photo], ["uFront", front]] as const).forEach(([name, picture], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, picture);
      gl.uniform1i(at[name] ?? null, unit);
    });
    gl.uniform2f(at["uPhotoSize"] ?? null, ...SEAT.size);
    gl.uniform4f(at["uFrontBox"] ?? null, ...NEAR_POSTS);
    gl.uniform2f(at["uSize"] ?? null, w, h);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(sheet);
    gl.deleteProgram(program);
    return texture;
  }
  private swap(old: WebGLTexture | null, picture: TexImageSource, ask: TextureAsk): WebGLTexture {
    this.gl.deleteTexture(old);
    return this.texture(picture, ask);
  }
  /** The paint on the grass and the marks on the helmets: once for a game. */
  setTeams(paint: HTMLCanvasElement, marks: HTMLCanvasElement): void {
    this.paint = this.swap(this.paint, paint, { small: true, slant: true, premultiplied: true });
    this.marks = this.swap(this.marks, marks, { small: true, premultiplied: true });
  }
  /** The names on the men's backs, `count` of them: for every play. */
  setNames(sheet: HTMLCanvasElement, count: number): void {
    this.names = { sheet: this.swap(this.names?.sheet ?? null, sheet, { small: true, slant: true }), count: Math.max(1, count) };
  }
  setBoard(board: HTMLCanvasElement): void {
    this.board = this.swap(this.board, board, { small: true, slant: true, premultiplied: true });
  }
  setCall(call: CallSheet | undefined): void {
    if (this.call !== null) this.gl.deleteTexture(this.call.sheet);
    this.call = call === undefined ? null : { sheet: this.texture(call.sheet, { small: true, slant: true }), from: call.from, long: call.long, first: call.first };
  }
  /** A frame of the film of the people in front. */
  setPeople(frame: TexImageSource): void {
    const { gl } = this;
    if (this.people === null) this.people = this.blank(gl.LINEAR, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.people);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, frame);
  }

  /** The picture is drawn with smooth edges beside the screen first, then finished onto it. */
  private beside(w: number, h: number): NonNullable<Look["canvases"]> {
    const { gl } = this;
    if (this.canvases?.w === w && this.canvases.h === h) return this.canvases;
    this.dropCanvases();
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    const box = (format: number): WebGLRenderbuffer => {
      const buffer = gl.createRenderbuffer()!;
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h);
      return buffer;
    };
    const [color, depth] = [box(gl.RGBA8), box(gl.DEPTH_COMPONENT24)];
    const soft = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, soft);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    const picture = this.blank(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
    gl.texStorage2D(gl.TEXTURE_2D, Math.min(6, Math.floor(Math.log2(Math.max(w, h))) + 1), gl.RGBA8, w, h);
    const flat = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, flat);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0);
    return (this.canvases = { w, h, soft, color, depth, picture, flat, before: null });
  }
  /** Keeps the last moment drawn, for the next ones to come out of (`fade`). */
  hold(): void {
    const { gl, canvases } = this;
    if (canvases === null) return;
    const { w, h, flat } = canvases;
    if (canvases.before === null) {
      canvases.before = this.blank(gl.LINEAR, gl.LINEAR);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, flat);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, canvases.before);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    this.iris[1] = this.iris[0];
  }
  private dropCanvases(): void {
    const { gl, canvases } = this;
    if (canvases === null) return;
    gl.deleteRenderbuffer(canvases.color);
    gl.deleteRenderbuffer(canvases.depth);
    gl.deleteFramebuffer(canvases.soft);
    gl.deleteFramebuffer(canvases.flat);
    gl.deleteTexture(canvases.picture);
    gl.deleteTexture(canvases.before);
    this.canvases = null;
  }

  // ---- a moment

  /** Bones and clothes of everybody, for the card; and where the grass is darker under them. */
  private laid(men: readonly Standing[]): Float32Array {
    const { gl, skeletons } = this;
    const size = AT.columns * 4 * Math.max(1, men.length);
    if (this.men.length !== size) this.men = new Float32Array(size);
    const patches = new Float32Array(men.length * 3 * 5);
    men.forEach((man, i) => {
      const skeleton = skeletons[man.body];
      const { kit, number, girth, skin, sleeves, darkGloves, darkShoes } = man.wears;
      const o = i * AT.columns * 4;
      skeleton.bend(man.pose, man.x, man.y, man.turn, man.size, man.lift, this.men, o);
      this.men.set([...kit.helmet, 1, ...kit.jersey, number, ...kit.pants, girth, ...kit.trim, skin, ...kit.digits, kit.turned ? 1 : 0, kit.mark, sleeves, darkGloves ? 1 : 0, darkShoes ? 1 : 0], o + AT.clothes * 4);
      skeleton.turns(this.men, o, o + AT.turns * 4);
      this.men.set([man.size / YARD, man.wears.number, man.wears.name ?? -1, 0], o + AT.rest * 4);
      [skeleton.bone.footL, skeleton.bone.footR].forEach((bone, f) => {
        const [x, y] = skeleton.jointOf(bone);
        const b = o + bone * 12;
        const at = [0, 4, 8].map((r) => this.men[b + r]! * x + this.men[b + r + 1]! * (y + 0.06) + this.men[b + r + 2]! * 0.03 + this.men[b + r + 3]!);
        patches.set([at[0]!, at[1]!, 0.34, 0.34, 0.62 * Math.max(0, 1 - at[2]! * 2.2)], (i * 3 + f) * 5);
      });
      patches.set([man.x, man.y, 1.15, 1.15, 0.22], (i * 3 + 2) * 5);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.textures.men);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, AT.columns, Math.max(1, men.length), 0, gl.RGBA, gl.FLOAT, this.men);
    return patches;
  }
  /** What the sun sees of the men: a square around those in the picture, straight along its light. */
  private fromSun(men: readonly Standing[], shown: Shown): number[] {
    const count = Math.max(1, men.length);
    let [cx, cy] = [men.reduce((sum, m) => sum + m.x, 0) / count, men.reduce((sum, m) => sum + m.y, 0) / count];
    let reach = clamp(6 + men.reduce((far, m) => Math.max(far, Math.hypot(m.x - cx, m.y - cy)), 8), 14, 46);
    // a closer look has a finer map: only what it sees, and who may throw a shadow into it
    const [mx, my] = shown.grass(0.6);
    const near = 3.4 + (0.62 * shown.w) / (shown.lens / shown.spot(mx, my)[2]);
    if (near < reach) [cx, cy, reach] = [mx + LIGHT.sun[0] * 1.6, my + LIGHT.sun[1] * 1.6, near];
    this.fine = clamp(reach / 30, 0.2, 1);
    const f = LIGHT.sun.map((v) => -v) as Vec;
    const flat = Math.hypot(f[0], f[1]);
    const right: Vec = [f[1] / flat, -f[0] / flat, 0];
    const up: Vec = [right[1] * f[2], -right[0] * f[2], right[0] * f[1] - right[1] * f[0]];
    const depth = 60;
    const along = (a: Vec): number => a[0] * cx + a[1] * cy + a[2] * 0.8;
    return [
      right[0] / reach, up[0] / reach, f[0] / depth, 0, right[1] / reach, up[1] / reach, f[1] / depth, 0, right[2] / reach, up[2] / reach, f[2] / depth, 0,
      -along(right) / reach, -along(up) / reach, -along(f) / depth, 1,
    ];
  }

  /**
   * Draws one moment, seen by `aim`; `time` is the page's own clock, for everything that never stops moving. `fade` is how much
   * of the picture held still lies over it.
   */
  draw({ men: all, ball, roar, blurs, lines, call }: Scene, aim: Aim, time: number, fade = 0): Shown {
    // those who wear the same body stand together in the men's table, and are drawn together
    const worn = this.kinds.map((kind) => all.filter((man) => man.body === kind.name));
    const men = worn.flat();
    const { gl, programs, textures } = this;
    const { width: w, height: h } = this.canvas;
    const shown = this.camera.show(aim, w, h);
    const enlarged = shown.lens / SEAT.lens;
    const patches = this.laid(men);
    const toSun = this.fromSun(men, shown);

    /** Turns to a program and tells it what it needs of this moment: single numbers, rows of two to four, and the pictures it reads. */
    const use = ({ program, at }: Program, numbers: Record<string, number | readonly number[]>, pictures: Record<string, WebGLTexture | null> = {}): Program["at"] => {
      gl.useProgram(program);
      gl.uniformMatrix3x4fv(at["uView"] ?? null, false, shown.field as number[]);
      gl.uniformMatrix4fv(at["uToSun"] ?? null, false, toSun);
      gl.uniformMatrix3fv(at["uToPhoto"] ?? null, true, shown.fromPicture as number[]);
      gl.uniformMatrix3fv(at["uToField"] ?? null, true, SEAT.toField as number[]);
      const all = { ...LIT, uSize: [w, h], uZoom: enlarged, uDeep: clamp(enlarged - 0.9, 0, 1), uEye: SEAT.at, uTime: time, uFine: this.fine, ...numbers };
      for (const [name, value] of Object.entries(all)) {
        const place = at[name];
        if (place === undefined) continue;
        const row = typeof value === "number" ? [value] : (value as number[]);
        if (row.length === 1) gl.uniform1fv(place, row);
        else if (row.length === 2) gl.uniform2fv(place, row);
        else if (row.length === 3) gl.uniform3fv(place, row);
        else gl.uniform4fv(place, row);
      }
      Object.entries(pictures).forEach(([name, texture], unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture ?? textures.nothing);
        gl.uniform1i(at[name] ?? null, unit);
      });
      return at;
    };
    const whole = (): void => {
      gl.bindVertexArray(this.none);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);
    };
    const everybody = (fromSun: boolean): void => {
      const numbers = fromSun ? { uFromSun: 1 } : { uFromSun: 0, uHaze: 0.03, uNamed: this.names?.count ?? 0 };
      const pictures = fromSun ? { uMen: textures.men } : { uMen: textures.men, uDigits: textures.digits, uSunMap: textures.sun, uShadow: textures.shadow, uMarks: this.marks, uNames: this.names?.sheet ?? null, uTurf: textures.turf };
      let first = 0;
      this.kinds.forEach((kind, i) => {
        const count = worn[i]!.length;
        if (count === 0) return;
        const at = use(fromSun ? programs.manInSun : programs.man, { ...numbers, ...kind.measures }, fromSun ? pictures : { ...pictures, ...kind.skin });
        gl.uniform1i(at["uFirst"] ?? null, first);
        gl.bindVertexArray(kind.array);
        gl.drawElementsInstanced(gl.TRIANGLES, kind.corners, gl.UNSIGNED_SHORT, 0, count);
        first += count;
      });
    };
    const things = (ofBall: Program, ofPylons: Program, fromSun: boolean): void => {
      const pictures = fromSun ? {} : { uSunMap: textures.sun, uShadow: textures.shadow, uTurf: textures.turf };
      gl.bindVertexArray(this.none);
      use(ofPylons, { uFromSun: fromSun ? 1 : 0 }, pictures);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, PYLON_CORNERS, PYLONS.length);
      if (ball === undefined) return;
      use(ofBall, { uFromSun: fromSun ? 1 : 0, uAt: ball.at, uNose: ball.dir, uSpin: ball.spin, uLarge: BALL_SIZE }, pictures);
      gl.drawArrays(gl.TRIANGLES, 0, BALL_CORNERS);
    };

    // 1. what the sun sees
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadows);
    gl.viewport(0, 0, SHADOWS, SHADOWS);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    everybody(true);
    gl.disable(gl.CULL_FACE);
    things(programs.ballInSun, programs.pylonInSun, true);

    // 2. the ground
    const { soft, picture, flat, before } = this.beside(w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, soft);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const ground = use(programs.ground, {
      uPhotoSize: SEAT.size, uFrontBox: NEAR_POSTS, uBlurs: blurs, uRoar: roar, uPaintInSun: LIGHT.paintInSun, uPaintInShade: LIGHT.paintInShade, uShade: LIGHT.shade,
      // the people in front move by their film while the camera is wide; a close look has the sharper photo
      uPeopleBox: PEOPLE, uPeoplePicture: PEOPLE_PICTURE, uPeopleOn: this.people === null ? 0 : 1 - clamp((enlarged - 0.55) / 0.5, 0, 1),
      uLines: [lines.scrimmage, lines.first, lines.shows],
      uCallBox: [this.call?.from ?? 0, this.call?.long ?? 1], uCallShow: [call.drawn, this.call === null ? 0 : call.shows], uCallFirst: this.call?.first ?? [1, 1, 1],
    }, {
      uPhoto: textures.photo, uBlurred: textures.blurred, uFront: textures.front, uPaint: this.paint, uSunMap: textures.sun, uShadow: textures.shadow, uCrowd: textures.crowd, uBoard: this.board, uPeople: this.people, uCall: this.call?.sheet ?? null, uTurf: textures.turf, uAbove: textures.above,
    });
    gl.uniformMatrix3fv(ground["uToBoard"] ?? null, true, this.toBoard);
    whole();

    // 3. dark patches under the feet
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ZERO, gl.SRC_COLOR, gl.ZERO, gl.ONE);
    use(programs.patch, {});
    gl.bindVertexArray(this.patches.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.patches.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, patches, gl.DYNAMIC_DRAW);
    if (patches.length > 0) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, patches.length / 5);
    gl.disable(gl.BLEND);

    // 4. the men, the ball and the markers
    gl.enable(gl.DEPTH_TEST);
    // both sides of their clothes are drawn: where two pieces of a body do not quite meet, the inside shows and not the grass.
    // Where blades stand in front of a thing, only some of each point's samples are its own, so their edge is smooth.
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    everybody(false);
    things(programs.ball, programs.pylon, false);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);

    // 5. the goal posts in front of them
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    const depths = POSTS_AT.map((x) => {
      const away = shown.spot(x, 26.67, 3)[2];
      return (((FAR + NEAR) * away - 2 * FAR * NEAR) / (FAR - NEAR) / away) * 0.5 + 0.5;
    });
    use(programs.front, { uPhotoSize: SEAT.size, uFrontBox: NEAR_POSTS, uDepths: depths, uBlurs: blurs }, { uPhoto: textures.photo, uFront: textures.front });
    whole();
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);

    // 6. the finish
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, soft);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.iris[0] = irisOf(this.sunny, shown);
    use(programs.finish, { uGrain: 0.03, uFade: before === null ? 0 : fade, uIris: this.iris }, { uPicture: picture, uBefore: before });
    whole();
    return shown;
  }

  /** Lets go of everything on the card. */
  free(): void {
    const { gl } = this;
    this.dropCanvases();
    for (const texture of [...Object.values(this.textures), this.paint, this.marks, this.board, this.people, this.call?.sheet ?? null, this.names?.sheet ?? null]) gl.deleteTexture(texture);
    for (const { program } of Object.values(this.programs)) gl.deleteProgram(program);
    for (const { array, buffers, skin } of this.kinds) {
      gl.deleteVertexArray(array);
      for (const buffer of buffers) gl.deleteBuffer(buffer);
      for (const texture of Object.values(skin)) gl.deleteTexture(texture);
    }
    for (const array of [this.patches.array, this.none]) gl.deleteVertexArray(array);
    gl.deleteBuffer(this.patches.buffer);
    gl.deleteFramebuffer(this.shadows);
    // a browser keeps only so many cards' contexts, and would take the office's for the next game's
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
