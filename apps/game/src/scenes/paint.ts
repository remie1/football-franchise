/**
 * The home team's colors on what is painted or worn in them. The pictures were made once, in one paint: green
 * steel in the office, green practice shirts, dark blue on game day, some of it with orange. Before a picture or
 * a film frame goes on the graphics card, this finds the old paint by its tint and puts the team's color there,
 * in the light that fell on the old one. So every chip in the paint, every fold and every shadow stays. After the
 * paint come the signs: a name or a logo painted on something flat, in the light that falls there, or lit itself.
 */
import { compile, type Program } from "./gl.js";
import { homography, type Quad } from "./Scene.js";
import { ROOM_VERTEX } from "./shaders.js";

/** Red, green, blue as light (not as they are stored): 0 to 1. */
export type Light = readonly [number, number, number];

/** One old paint, and how to tell it from everything around it. */
export interface Paint {
  /** Its own color. Orange is a red paint. */
  of: "green" | "blue" | "red";
  /** Which of the team's two colors goes there: the first, unless it says so. */
  gets?: "second";
  /** How much red (for a red paint, green) goes with each part of its own color: up to the first number it is the paint, from the second on it is not. */
  red: readonly [number, number];
  /** How much of the third color does (for a red paint, blue): not up to the first number, the paint between the second and the third, not from the fourth on. */
  other: readonly [number, number, number, number];
  /** The same for the two together: gray has 2 of them. */
  both?: readonly [number, number];
  /** How light the old paint is in full light, and how much lighter than that it can get (sun on it): beyond, it is something else. */
  old: number;
  most?: readonly [number, number];
  /** The least light it takes to tell. */
  least?: number;
  /** The part of the picture it is in (left, top, right, bottom). */
  within?: readonly [number, number, number, number];
  /** Rough outlines of what is painted; everywhere when absent. */
  outline?: readonly (readonly (readonly [number, number])[])[];
  /** The color of the light in this picture. */
  lamp?: Light;
  /** How strong the new color comes out (1); old paint has lost some. */
  fresh?: number;
}

/** "#c8102e" as light. */
export function lightOf(hex: string): Light {
  return [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as unknown as Light;
}

/** Something painted on a flat thing in the picture, in the light that falls on it. */
export interface Sign {
  /** Clear where nothing is painted. */
  art: HTMLCanvasElement;
  /** Its corners in the picture. */
  at: Quad;
  /** How light the bare wall is in full light. */
  old: number;
  /** The least and the most light the sign takes on. */
  least?: number;
  most?: number;
  /** How much of the wall it covers (1). */
  strength?: number;
  /** Lit from inside: it takes no light, it is added to the picture as light, this strong. */
  shines?: number;
}

/** The paints of one picture, the colors they are to get, and what is painted on it besides. */
export interface Dress {
  paints: readonly Paint[];
  color: string;
  /** The team's other color, for the paints that ask for it. */
  second?: string;
  /** How much of the height, from the top, is picture (1): a film may hold something else below, which stays as it came. */
  part?: number;
  /** The outlines are drawn twice as fine, for a wide picture with people in it. */
  fine?: boolean;
  /**
   * A film in which men in the old colors run past close by, too fast and too blurred for outlines. Under its picture
   * lie small ones side by side, each this part of the width: the second shows where the men are, and the third where
   * they wear the second color (sleeves, collars, and the numbers on their backs).
   */
  runs?: number;
  signs?: readonly Sign[];
}
const isColor = (color: string | undefined): color is string => color !== undefined && /^#[0-9a-f]{6}$/i.test(color);

/** Undefined when there is nothing to paint or no color to paint it, and no sign either. A paint that asks for a second color there isn't stays as it is. */
export function dress(all: readonly Paint[] | undefined, color: string | undefined, { second, part, fine, runs, signs }: { second?: string | undefined } & Pick<Dress, "part" | "fine" | "runs" | "signs"> = {}): Dress | undefined {
  const other = isColor(second);
  const paints = other ? all : all?.filter((p) => p.gets === undefined);
  const painted = paints !== undefined && paints.length > 0 && isColor(color);
  const signed = signs !== undefined && signs.length > 0;
  if (!painted && !signed) return undefined;
  return {
    paints: painted ? paints : [], color: painted ? color : "#000000",
    ...(painted && other && paints.some((p) => p.gets !== undefined) ? { second } : {}), ...(part === undefined ? {} : { part }), ...(fine ? { fine } : {}), ...(painted && runs !== undefined ? { runs } : {}), ...(signed ? { signs } : {}),
  };
}

type Outline = NonNullable<Paint["outline"]>;
/** The different outlines of a picture's paints, and which of them each paint goes by (-1: none, it goes everywhere). */
export function outlinesOf(paints: readonly Paint[]): { outlines: Outline[]; channels: number[] } {
  const outlines: Outline[] = [];
  const channels = paints.map((p) => {
    if (p.outline === undefined) return -1;
    if (!outlines.includes(p.outline)) outlines.push(p.outline);
    return outlines.indexOf(p.outline);
  });
  if (outlines.length > 3) throw new Error("the paints of one picture may have three different outlines at most");
  return { outlines, channels };
}

/** How many paints one picture may have. */
export const MOST_PAINTS = 8;

export const PAINT_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
out vec4 o;
uniform sampler2D uSrc, uWhere, uOver;       // the picture as it came; where the outlined paints can be; what is written over the picture
uniform vec2 uTo;                            // the size of what is made
uniform float uPart;                         // how much of its height, from the top, is picture
uniform int uCount;
uniform bool uOvered;
const int MOST = ${MOST_PAINTS};
uniform int uOwn[MOST];                      // its own color: the green, the blue or the red
uniform int uChannel[MOST];                  // the outline each paint goes by: the red, green or blue of uWhere; below zero, none
uniform vec4 uOther[MOST], uWithin[MOST], uOld[MOST]; // the third color: none, all, all, none; its box; how light it is, from where to where it gets too light, and too dark
uniform vec2 uRed[MOST], uBoth[MOST];        // red: all, none; red and the third color together: all, none (gray has 2)
uniform vec3 uNew[MOST];
uniform float uRuns;                         // how wide each of the small pictures under a film is, where the second and the third show men running past (0: there is none)
uniform vec3 uRunners[2];                    // the two colors of their jerseys

vec3 lin(vec3 c) { return c * (c * (c * .305306 + .682171) + .012523); }
vec3 srgb(vec3 c) { return max(1.055 * pow(max(c, vec3(0.)), vec3(.4166667)) - .055, vec3(0.)); }
float light(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
// A color in light that is so many times full light: in the sun it brightens toward white, as paint does.
vec3 lit(vec3 n, float e) { return n * e / (1. + max(e - 1., 0.) * max(n.r, max(n.g, n.b))); }

void main() {
  ivec2 size = textureSize(uSrc, 0);
  vec2 p = gl_FragCoord.xy / uTo, q = vec2(p.x, p.y / uPart);   // q: in the picture, which boxes and outlines go by
  bool same = size == ivec2(uTo);
  vec3 c = same ? texelFetch(uSrc, ivec2(gl_FragCoord.xy), 0).rgb : textureLod(uSrc, p, 0.).rgb, l = lin(c);
  // Where men run past, nothing is told by outlines.
  float runs = 0., trim = 0.;
  if (uRuns > 0. && q.y <= 1.) {
    vec2 small = vec2(clamp(q.x, .002, .998), uPart + clamp(q.y, .004, .996) * (1. - uPart));
    runs = textureLod(uSrc, vec2((1. + small.x) * uRuns, small.y), 0.).r;
    trim = min(textureLod(uSrc, vec2((2. + small.x) * uRuns, small.y), 0.).r, runs);
  }
  bool some = runs > 0.;
  for (int i = 0; i < uCount; i++) some = some || all(greaterThanEqual(q, uWithin[i].xy)) && all(lessThanEqual(q, uWithin[i].zw));
  if (some) {
    vec3 around = l * 2.;                    // pictures store color coarser than light, so the tint is read off the points around it too
    for (int i = 0; i < 4; i++) around += lin(textureLod(uSrc, p + (vec2(i % 2, i / 2) * 2. - 1.) * 1.5 / vec2(size), 0.).rgb);
    around /= 6.;
    float y = light(l), left = 1. - runs;    // a point is one paint or another, never more than all of it
    for (int i = 0; i < uCount; i++) {
      vec4 b = uWithin[i], t = uOther[i], w = uOld[i];
      if (any(lessThan(q, b.xy)) || any(greaterThan(q, b.zw))) continue;
      vec3 a = uOwn[i] == 0 ? around.grb : uOwn[i] == 1 ? around.brg : around.rgb;   // its own color first, then red (or green), then the third
      float own = max(a.x, 1e-4), red = a.y / own, other = a.z / own, e = y / w.x;
      float k = left * (1. - smoothstep(uRed[i].x, uRed[i].y, red)) * smoothstep(t.x, t.y, other) * (1. - smoothstep(t.z, t.w, other))
              * (1. - smoothstep(uBoth[i].x, uBoth[i].y, red + other)) * (1. - smoothstep(w.y, w.z, e)) * smoothstep(w.w * .5, w.w, light(around));
      if (uChannel[i] >= 0) k *= textureLod(uWhere, q, 0.)[uChannel[i]];
      left -= k;
      // The new color in the light that fell on the old one; the darkest keeps a little shine.
      l = mix(l, lit(uNew[i], e) + .010 * min(e, 1.5), k);
    }
    // Their speed blurs their jerseys into what is behind them and into each other, so as much of the strong blue and of
    // the orange as is in the light of a point is taken out, and the new colors are put in. What is not where the orange
    // is worn has none in it: a face is a face.
    float blue = max(l.b - 1.6 * l.g, 0.) / .57, orange = max(.73 * (l.r - l.g) + .22 * (l.b - l.g), 0.) / .59;
    blue = runs * mix(blue, max(.84 * (l.b - l.g) + .105 * (l.r - l.g), 0.) / .59, trim);
    orange *= trim;
    l = max(l - blue * vec3(.05, .27, 1.) - orange * vec3(1., .16, .055), 0.) + lit(uRunners[0], blue * 10.6) + lit(uRunners[1], orange * 2.8);
    c = srgb(l);
  }
  if (uOvered) { vec4 w = textureLod(uOver, p, 0.); c = c * (1. - w.a) + w.rgb; }
  o = vec4(c, 1.);
}`;

/** The four corners of a sign, as a strip of two triangles. */
const SIGN_VERTEX = `#version 300 es
uniform vec2 uAt[4];
uniform float uPart;
void main() {
  int i = gl_VertexID < 2 ? gl_VertexID : 5 - gl_VertexID;
  gl_Position = vec4(uAt[i] * vec2(1., uPart) * 2. - 1., 0., 1.);
}`;

const SIGN_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
out vec4 o;
uniform sampler2D uSrc, uArt;                // the picture as it came; the sign, premultiplied
uniform vec2 uTo, uSoft;                     // the size of what is made; how far around a point its light is read for the soft half
uniform float uPart, uOld, uLeast, uMost, uStrength, uShines;
uniform mat3 uM;                             // from the picture onto the sign

vec3 lin(vec3 c) { return c * (c * (c * .305306 + .682171) + .012523); }
vec3 srgb(vec3 c) { return max(1.055 * pow(max(c, vec3(0.)), vec3(.4166667)) - .055, vec3(0.)); }
float light(vec2 p) { return dot(lin(textureLod(uSrc, p, 0.).rgb), vec3(.2126, .7152, .0722)); }

void main() {
  vec2 p = gl_FragCoord.xy / uTo;
  vec3 h = uM * vec3(p.x, p.y / uPart, 1.);
  vec2 u = h.xy / h.z;
  vec4 a = texture(uArt, u);
  if (a.a <= 0. || any(lessThan(u, vec2(0.))) || any(greaterThan(u, vec2(1.)))) discard;
  if (uShines > 0.) { o = vec4(a.rgb * uShines * uStrength, 0.); return; }   // nothing of the picture is covered, so this is light on top of it
  // Half the light of the point itself and half that of its surroundings, both as the picture came.
  float soft = light(p) * 2.;
  for (int i = 0; i < 8; i++) {
    float t = float(i) * .7853982;
    vec2 d = vec2(cos(t), sin(t)) * uSoft;
    soft += light(p + d) * .75 + light(p + d * 2.) * .25;
  }
  float e = clamp(.5 * light(p) + .5 * soft / 10., uLeast * uOld, uMost * uOld) / uOld, k = a.a * uStrength;
  vec3 c = lin(a.rgb / a.a) * e / (1. + max(e - 1., 0.) * .6);
  o = vec4(srgb(c) * k, k);
}`;

/** How far the soft half of a sign's light reaches, as a part of the picture's width. */
const SOFT = 0.0022;
/** The size of the outlines' picture, and of a fine one. */
const MASK = [1024, 512] as const;
const FINE_MASK = [2048, 1024] as const;

/** Paints pictures on the graphics card: one pass from the picture as it came into the texture that is shown. */
export class Painter {
  private readonly program: Program;
  private readonly frame: WebGLFramebuffer;
  private readonly source: WebGLTexture;
  private readonly over: WebGLTexture;
  private readonly white: WebGLTexture;
  private readonly masks = new Map<string, WebGLTexture>();
  private readonly ids = new Map<Outline, number>();
  private signer: Program | null = null;
  private readonly arts = new Map<HTMLCanvasElement, WebGLTexture>();
  private sharp: EXT_texture_filter_anisotropic | null = null;

  /** `corners` is the scene's empty vertex array. */
  constructor(private readonly gl: WebGL2RenderingContext, private readonly corners: WebGLVertexArrayObject) {
    this.program = compile(gl, ROOM_VERTEX, PAINT_FRAGMENT);
    this.frame = gl.createFramebuffer()!;
    this.source = this.texture();
    this.over = this.texture();
    this.white = this.texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  }

  /** A texture without mipmaps, left bound. */
  private texture(): WebGLTexture {
    const { gl } = this;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) {
      gl.texParameteri(gl.TEXTURE_2D, name, value);
    }
    return texture;
  }

  /** The outlines as shapes on black, drawn once for each set of them: the first in red, the second in green, the third in blue. One alone is white. */
  private mask(outlines: readonly Outline[], fine = false): WebGLTexture {
    const [wide, high] = fine ? FINE_MASK : MASK;
    const key = `${wide}:${outlines.map((o) => this.ids.get(o) ?? this.ids.set(o, this.ids.size).get(o)!).join(",")}`;
    let texture = this.masks.get(key);
    if (texture !== undefined) return texture;
    const { gl } = this;
    const sheet = (fill: string): CanvasRenderingContext2D => {
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [wide, high];
      const c = canvas.getContext("2d")!;
      c.fillStyle = fill;
      c.fillRect(0, 0, canvas.width, canvas.height);
      return c;
    };
    const shapes = (outline: Outline): HTMLCanvasElement => {
      const c = sheet("#000");
      c.fillStyle = "#fff";
      for (const shape of outline) {
        c.beginPath();
        for (const [x, y] of shape) c.lineTo(x * wide, y * high);
        c.fill();
      }
      return c.canvas;
    };
    let canvas = shapes(outlines[0]!);
    if (outlines.length > 1) {
      const all = sheet("#000");
      outlines.forEach((outline, i) => {
        const one = shapes(outline).getContext("2d")!;
        one.globalCompositeOperation = "multiply";
        one.fillStyle = ["#f00", "#0f0", "#00f"][i]!;
        one.fillRect(0, 0, wide, high);
        all.globalCompositeOperation = "lighter";
        all.drawImage(one.canvas, 0, 0);
      });
      canvas = all.canvas;
    }
    this.masks.set(key, (texture = this.texture()));
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    return texture;
  }

  /** A sign's picture as a texture, made once for as long as it is kept. */
  private art(canvas: HTMLCanvasElement): WebGLTexture {
    let texture = this.arts.get(canvas);
    if (texture !== undefined) return texture;
    const { gl } = this;
    this.arts.set(canvas, (texture = this.texture()));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    this.sharp ??= gl.getExtension("EXT_texture_filter_anisotropic");
    if (this.sharp !== null) gl.texParameteri(gl.TEXTURE_2D, this.sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return texture;
  }

  /** Let go of every sign's texture but those of these canvases. */
  keep(arts: readonly HTMLCanvasElement[]): void {
    for (const [canvas, texture] of this.arts) {
      if (arts.includes(canvas)) continue;
      this.gl.deleteTexture(texture);
      this.arts.delete(canvas);
    }
  }

  /** Paint the signs on the picture that is bound to the frame buffer, `wide` by `high`, in the light of the source. */
  private signs(signs: readonly Sign[], wide: number, high: number, part: number): void {
    const { gl } = this;
    this.signer ??= compile(gl, SIGN_VERTEX, SIGN_FRAGMENT);
    const { program, at } = this.signer;
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1i(at.uSrc ?? null, 0);
    gl.uniform1i(at.uArt ?? null, 1);
    gl.uniform2f(at.uTo ?? null, wide, high);
    gl.uniform2f(at.uSoft ?? null, SOFT, (SOFT * wide) / high);
    gl.uniform1f(at.uPart ?? null, part);
    for (const sign of signs) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.art(sign.art));   // making one binds it to the unit that is active
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.source);
      const m = homography(sign.at, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      gl.uniformMatrix3fv(at.uM ?? null, false, [0, 1, 2].flatMap((c) => m.map((r) => r[c]!)));
      gl.uniform2fv(at.uAt ?? null, sign.at.flatMap((p) => [...p]));
      gl.uniform1f(at.uOld ?? null, sign.old);
      gl.uniform1f(at.uLeast ?? null, sign.least ?? 0);
      gl.uniform1f(at.uMost ?? null, sign.most ?? 1.6);
      gl.uniform1f(at.uStrength ?? null, sign.strength ?? 1);
      gl.uniform1f(at.uShines ?? null, sign.shines ?? 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND);
  }

  /** Give `into` the size `wide` by `high` and draw `src` into it, painted, with `over` written on top. Mipmaps are the caller's. */
  paint(into: WebGLTexture, src: TexImageSource, wide: number, high: number, dress: Dress | undefined, over?: HTMLCanvasElement): void {
    const { gl } = this;
    const paints = dress?.paints ?? [];
    gl.activeTexture(gl.TEXTURE0);
    const { outlines, channels } = outlinesOf(paints);
    const where = outlines.length === 0 ? this.white : this.mask(outlines, dress?.fine);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.bindTexture(gl.TEXTURE_2D, this.source);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    if (over !== undefined) {
      gl.bindTexture(gl.TEXTURE_2D, this.over);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, over);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    }
    gl.bindTexture(gl.TEXTURE_2D, into);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, wide, high, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, into, 0);
    gl.viewport(0, 0, wide, high);
    gl.disable(gl.BLEND);   // the dust leaves it on
    gl.useProgram(this.program.program);
    gl.bindVertexArray(this.corners);
    const u = this.program.at;
    [this.source, where, over === undefined ? this.white : this.over].forEach((texture, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(u.uSrc ?? null, 0);
    gl.uniform1i(u.uWhere ?? null, 1);
    gl.uniform1i(u.uOver ?? null, 2);
    gl.uniform2f(u.uTo ?? null, wide, high);
    gl.uniform1f(u.uPart ?? null, dress?.part ?? 1);
    gl.uniform1i(u.uOvered ?? null, over === undefined ? 0 : 1);
    gl.uniform1i(u.uCount ?? null, paints.length);
    gl.uniform1f(u.uRuns ?? null, dress?.runs ?? 0);
    if (dress !== undefined && paints.length > 0) {
      const first = lightOf(dress.color);
      const second = lightOf(dress.second ?? dress.color);
      gl.uniform3fv(u.uRunners ?? null, [...first, ...second]);
      gl.uniform1iv(u.uOwn ?? null, paints.map((p) => ["green", "blue", "red"].indexOf(p.of)));
      gl.uniform1iv(u.uChannel ?? null, channels);
      gl.uniform2fv(u.uRed ?? null, paints.flatMap((p) => [...p.red]));
      gl.uniform4fv(u.uOther ?? null, paints.flatMap((p) => [...p.other]));
      gl.uniform4fv(u.uWithin ?? null, paints.flatMap((p) => [...(p.within ?? [0, 0, 1, 1])]));
      gl.uniform2fv(u.uBoth ?? null, paints.flatMap((p) => [...(p.both ?? [8, 9])]));
      gl.uniform4fv(u.uOld ?? null, paints.flatMap((p) => [p.old, ...(p.most ?? [1e3, 1e4]), p.least ?? 0.0016]));
      gl.uniform3fv(u.uNew ?? null, paints.flatMap((p) => {
        const fresh = p.fresh ?? 1;
        const lamp = p.lamp ?? [1, 1, 1];
        const color = p.gets === "second" ? second : first;
        const gray = color[0] * 0.2126 + color[1] * 0.7152 + color[2] * 0.0722;
        return color.map((v, i) => (v * fresh + gray * (1 - fresh)) * lamp[i]!);
      }));
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (dress?.signs !== undefined) this.signs(dress.signs, wide, high, dress.part ?? 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  free(): void {
    const { gl } = this;
    gl.deleteProgram(this.program.program);
    if (this.signer !== null) gl.deleteProgram(this.signer.program);
    this.keep([]);
    gl.deleteFramebuffer(this.frame);
    for (const t of [this.source, this.over, this.white, ...this.masks.values()]) gl.deleteTexture(t);
    this.masks.clear();
  }
}
