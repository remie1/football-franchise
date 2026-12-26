/** Draws a moment of a game on the photo of the Stadium: the field's paint, the men under the photo's own sun, the ball, the people. */
import type { BallNow } from "../staged.js";
import type { Stance } from "../body.js";
import { clamp } from "../math.js";
import { Skeleton, type Bone, type Vec } from "../skeleton.js";
import { Camera, inverse, square, type Aim, type Shown } from "./camera.js";
import { compile, type Program } from "../../scenes/gl.js";
import type { Kit } from "./kit.js";
import { digits } from "./paint.js";
import { BALL, BALL_AT, BALL_CORNERS, FINISH, FRONT, GROUND, MAN, MAN_AT, NOTHING, PATCH, PATCH_AT, WHOLE } from "./shaders.js";
import { BOARD, LIGHT, NEAR_POSTS, PEOPLE, PEOPLE_PICTURE, POSTS_AT, SEAT } from "./stadium.js";

/** The body every man wears, as `player.json` of the picture pack has it. */
export interface Body {
  points: number;
  triangles: number;
  bones: Bone[];
  /** Base64: places, normals, bones, how hidden from the sky, and the corners of the triangles. */
  data: string;
}
export interface Pictures {
  photo: ImageBitmap;
  /** Where the sun reaches the field, who sits where in the stands, and the near goal posts cut out. */
  sun: ImageBitmap;
  crowd: ImageBitmap;
  front: ImageBitmap;
  body: Body;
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
}
export interface Standing extends Stance {
  size: number;
  wears: Wears;
}
export interface Scene {
  men: readonly Standing[];
  ball: BallNow | undefined;
  /** 0 quiet, 1 everybody on their feet. */
  roar: number;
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

const COLUMNS = 48;
const NEAR = 20;
const FAR = 320;
const SHADOWS = 2048;
/** How large the ball is drawn: a little over life, or nobody sees it from up here. */
const BALL_SIZE = 1.12;
/** What every program is told of the light. */
const LIT = { uSunTo: LIGHT.sun, uSunColor: LIGHT.sunColor, uSky: LIGHT.sky, uGrass: LIGHT.grass, uTexel: 1 / SHADOWS, uNearFar: [NEAR, FAR] } as const;

interface TextureAsk {
  small?: boolean;
  slant?: boolean;
  premultiplied?: boolean;
}

export class Look {
  readonly camera = new Camera(SEAT);
  readonly skeleton: Skeleton;
  private readonly gl: WebGL2RenderingContext;
  private readonly slant: { ext: EXT_texture_filter_anisotropic; most: number } | null;
  private readonly programs: Record<"ground" | "man" | "manInSun" | "patch" | "ball" | "ballInSun" | "front" | "finish", Program>;
  private readonly textures: Record<"photo" | "sun" | "crowd" | "front" | "digits" | "nothing" | "men" | "shadow", WebGLTexture>;
  private paint: WebGLTexture | null = null;
  private marks: WebGLTexture | null = null;
  private board: WebGLTexture | null = null;
  private people: WebGLTexture | null = null;
  private call: { sheet: WebGLTexture; from: number; long: number; first: Vec } | null = null;
  private readonly body: WebGLVertexArrayObject;
  private readonly patches: { array: WebGLVertexArrayObject; buffer: WebGLBuffer };
  private readonly none: WebGLVertexArrayObject;
  private readonly corners: number;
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
      ground: compile(gl, WHOLE, GROUND), man: compile(gl, MAN_AT, MAN), manInSun: compile(gl, MAN_AT, NOTHING), patch: compile(gl, PATCH_AT, PATCH),
      ball: compile(gl, BALL_AT, BALL), ballInSun: compile(gl, BALL_AT, NOTHING), front: compile(gl, WHOLE, FRONT), finish: compile(gl, WHOLE, FINISH),
    };
    const men = this.blank(gl.NEAREST, gl.NEAREST);
    const shadow = this.blank(gl.LINEAR, gl.LINEAR);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOWS, SHADOWS);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.textures = {
      photo: this.texture(pictures.photo, { small: true }), sun: this.texture(pictures.sun), crowd: this.texture(pictures.crowd), front: this.texture(pictures.front),
      digits: this.texture(digits(), { small: true }), nothing: this.texture(new ImageData(1, 1)), men, shadow,
    };
    this.shadows = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadows);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadow, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    this.skeleton = new Skeleton(pictures.body.bones);
    this.body = this.bodyOf(pictures.body);
    this.corners = pictures.body.triangles * 3;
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

  private bodyOf({ points, data }: Body): WebGLVertexArrayObject {
    const { gl } = this;
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const array = gl.createVertexArray()!;
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW);
    for (let at = 0; at < 4; at++) gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, points * 12);
    gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, 0, points * 24);
    gl.vertexAttribPointer(3, 1, gl.UNSIGNED_BYTE, true, 0, points * 28);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, bytes.subarray(Math.ceil((points * 29) / 4) * 4), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return array;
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
  /** `small` when it is also seen smaller than it is, `slant` when it lies flat on the field. */
  private texture(picture: TexImageSource, { small = false, slant = false, premultiplied = false }: TextureAsk = {}): WebGLTexture {
    const { gl } = this;
    const texture = this.blank(small ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiplied);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (small) gl.generateMipmap(gl.TEXTURE_2D);
    if (slant && this.slant !== null) gl.texParameterf(gl.TEXTURE_2D, this.slant.ext.TEXTURE_MAX_ANISOTROPY_EXT, this.slant.most);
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
    const { gl, skeleton } = this;
    const size = COLUMNS * 4 * Math.max(1, men.length);
    if (this.men.length !== size) this.men = new Float32Array(size);
    const patches = new Float32Array(men.length * 3 * 5);
    men.forEach((man, i) => {
      const { kit, number, girth, skin, sleeves, darkGloves, darkShoes } = man.wears;
      const o = i * COLUMNS * 4;
      skeleton.bend(man.pose, man.x, man.y, man.turn, man.size, man.lift, this.men, o);
      this.men.set([...kit.helmet, 1, ...kit.jersey, number, ...kit.pants, girth, ...kit.trim, skin, ...kit.digits, kit.turned ? 1 : 0, kit.mark, sleeves, darkGloves ? 1 : 0, darkShoes ? 1 : 0], o + skeleton.count * 12);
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
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, COLUMNS, Math.max(1, men.length), 0, gl.RGBA, gl.FLOAT, this.men);
    return patches;
  }
  /** What the sun sees of the men: a square around them, straight along its light. */
  private fromSun(men: readonly Standing[]): number[] {
    const count = Math.max(1, men.length);
    const [cx, cy] = [men.reduce((sum, m) => sum + m.x, 0) / count, men.reduce((sum, m) => sum + m.y, 0) / count];
    const reach = clamp(6 + men.reduce((far, m) => Math.max(far, Math.hypot(m.x - cx, m.y - cy)), 8), 14, 46);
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
  draw({ men, ball, roar, lines, call }: Scene, aim: Aim, time: number, fade = 0): Shown {
    const { gl, programs, textures } = this;
    const { width: w, height: h } = this.canvas;
    const shown = this.camera.show(aim, w, h);
    const enlarged = shown.lens / SEAT.lens;
    const patches = this.laid(men);
    const toSun = this.fromSun(men);

    /** Turns to a program and tells it what it needs of this moment: single numbers, rows of two to four, and the pictures it reads. */
    const use = ({ program, at }: Program, numbers: Record<string, number | readonly number[]>, pictures: Record<string, WebGLTexture | null> = {}): Program["at"] => {
      gl.useProgram(program);
      gl.uniformMatrix3x4fv(at["uView"] ?? null, false, shown.field as number[]);
      gl.uniformMatrix4fv(at["uToSun"] ?? null, false, toSun);
      gl.uniformMatrix3fv(at["uToPhoto"] ?? null, true, shown.fromPicture as number[]);
      const all = { ...LIT, uSize: [w, h], uTime: time, ...numbers };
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
    const everybody = (): void => {
      gl.bindVertexArray(this.body);
      if (men.length > 0) gl.drawElementsInstanced(gl.TRIANGLES, this.corners, gl.UNSIGNED_SHORT, 0, men.length);
    };
    const theBall = (program: Program, fromSun: boolean): void => {
      if (ball === undefined) return;
      use(program, { uFromSun: fromSun ? 1 : 0, uAt: ball.at, uNose: ball.dir, uSpin: ball.spin, uLarge: BALL_SIZE }, fromSun ? {} : { uSunMap: textures.sun, uShadow: textures.shadow });
      gl.bindVertexArray(this.none);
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
    use(programs.manInSun, { uFromSun: 1 }, { uMen: textures.men });
    everybody();
    gl.disable(gl.CULL_FACE);
    theBall(programs.ballInSun, true);

    // 2. the ground
    const { soft, picture, flat, before } = this.beside(w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, soft);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const ground = use(programs.ground, {
      uPhotoSize: SEAT.size, uZoom: enlarged, uRoar: roar, uPaintInSun: LIGHT.paintInSun, uPaintInShade: LIGHT.paintInShade, uShade: LIGHT.shade,
      // the people in front move by their film while the camera is wide; a close look has the sharper photo
      uPeopleBox: PEOPLE, uPeoplePicture: PEOPLE_PICTURE, uPeopleOn: this.people === null ? 0 : 1 - clamp((enlarged - 0.55) / 0.5, 0, 1),
      uLines: [lines.scrimmage, lines.first, lines.shows],
      uCallBox: [this.call?.from ?? 0, this.call?.long ?? 1], uCallShow: [call.drawn, this.call === null ? 0 : call.shows], uCallFirst: this.call?.first ?? [1, 1, 1],
    }, {
      uPhoto: textures.photo, uPaint: this.paint, uSunMap: textures.sun, uShadow: textures.shadow, uCrowd: textures.crowd, uBoard: this.board, uPeople: this.people, uCall: this.call?.sheet ?? null,
    });
    gl.uniformMatrix3fv(ground["uToField"] ?? null, true, SEAT.toField as number[]);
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

    // 4. the men and the ball
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    use(programs.man, { uFromSun: 0, uEye: SEAT.at, uHaze: 0.03 }, { uMen: textures.men, uDigits: textures.digits, uSunMap: textures.sun, uShadow: textures.shadow, uMarks: this.marks });
    everybody();
    gl.disable(gl.CULL_FACE);
    theBall(programs.ball, false);

    // 5. the goal posts in front of them
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    const away = shown.spot(POSTS_AT, 26.67, 3)[2];
    const depth = (((FAR + NEAR) * away - 2 * FAR * NEAR) / (FAR - NEAR) / away) * 0.5 + 0.5;
    use(programs.front, { uPhotoSize: SEAT.size, uFrontBox: NEAR_POSTS, uDepth: depth }, { uPhoto: textures.photo, uFront: textures.front });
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
    use(programs.finish, { uGrain: 0.03, uSoft: clamp(enlarged * 0.62 - 0.12, 0, 1.5), uFade: before === null ? 0 : fade }, { uPicture: picture, uBefore: before });
    whole();
    return shown;
  }

  /** Lets go of everything on the card. */
  free(): void {
    const { gl } = this;
    this.dropCanvases();
    for (const texture of [...Object.values(this.textures), this.paint, this.marks, this.board, this.people, this.call?.sheet ?? null]) gl.deleteTexture(texture);
    for (const { program } of Object.values(this.programs)) gl.deleteProgram(program);
    for (const array of [this.body, this.patches.array, this.none]) gl.deleteVertexArray(array);
    gl.deleteBuffer(this.patches.buffer);
    gl.deleteFramebuffer(this.shadows);
    // a browser keeps only so many cards' contexts, and would take the office's for the next game's
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
