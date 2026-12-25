/**
 * The home team's color on what is painted or worn in it. The pictures were made once, in one paint: green
 * steel in the office, green practice shirts, dark blue on game day. Before a picture or a film frame goes on
 * the graphics card, this finds the old paint by its tint and puts the team's color there, in the light that
 * fell on the old one. So every chip in the paint, every fold and every shadow stays.
 */
import { compile, type Program } from "./gl.js";
import { ROOM_VERTEX } from "./shaders.js";

/** Red, green, blue as light (not as they are stored): 0 to 1. */
export type Light = readonly [number, number, number];

/** One old paint, and how to tell it from everything around it. */
export interface Paint {
  /** Its own color. */
  of: "green" | "blue";
  /** How much red goes with each part of its own color: up to the first number it is the paint, from the second on it is not. */
  red: readonly [number, number];
  /** How much of the third color does: not up to the first number, the paint between the second and the third, not from the fourth on. */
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

/** The paints of one picture, and the color they are to get. */
export interface Dress {
  paints: readonly Paint[];
  color: string;
}
/** Undefined when there is nothing to paint or no color to paint it. */
export function dress(paints: readonly Paint[] | undefined, color: string | undefined): Dress | undefined {
  if (paints === undefined || paints.length === 0 || color === undefined || !/^#[0-9a-f]{6}$/i.test(color)) return undefined;
  return { paints, color };
}

export const PAINT_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
out vec4 o;
uniform sampler2D uSrc, uWhere, uOver;       // the picture as it came; where the outlined paint can be; what is written over the picture
uniform vec2 uTo;                            // the size of what is made
uniform int uCount;
uniform bool uOvered;
uniform bool uBlue[4], uOutlined[4];
uniform vec4 uOther[4], uWithin[4], uOld[4]; // the third color: none, all, all, none; its box; how light it is, from where to where it gets too light, and too dark
uniform vec2 uRed[4], uBoth[4];              // red: all, none; red and the third color together: all, none (gray has 2)
uniform vec3 uNew[4];

vec3 lin(vec3 c) { return c * (c * (c * .305306 + .682171) + .012523); }
vec3 srgb(vec3 c) { return max(1.055 * pow(max(c, vec3(0.)), vec3(.4166667)) - .055, vec3(0.)); }
float light(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }

void main() {
  ivec2 size = textureSize(uSrc, 0);
  vec2 p = gl_FragCoord.xy / uTo;
  bool same = size == ivec2(uTo);
  vec3 c = same ? texelFetch(uSrc, ivec2(gl_FragCoord.xy), 0).rgb : textureLod(uSrc, p, 0.).rgb, l = lin(c);
  bool some = false;
  for (int i = 0; i < uCount; i++) some = some || all(greaterThanEqual(p, uWithin[i].xy)) && all(lessThanEqual(p, uWithin[i].zw));
  if (some) {
    vec3 around = l * 2.;                    // pictures store color coarser than light, so the tint is read off the points around it too
    for (int i = 0; i < 4; i++) around += lin(textureLod(uSrc, p + (vec2(i % 2, i / 2) * 2. - 1.) * 1.5 / vec2(size), 0.).rgb);
    around /= 6.;
    float y = light(l), left = 1.;           // a point is one paint or another, never more than all of it
    for (int i = 0; i < uCount; i++) {
      vec4 b = uWithin[i], t = uOther[i], w = uOld[i];
      if (any(lessThan(p, b.xy)) || any(greaterThan(p, b.zw))) continue;
      float own = max(uBlue[i] ? around.b : around.g, 1e-4), red = around.r / own, other = (uBlue[i] ? around.g : around.b) / own, e = y / w.x;
      float k = left * (1. - smoothstep(uRed[i].x, uRed[i].y, red)) * smoothstep(t.x, t.y, other) * (1. - smoothstep(t.z, t.w, other))
              * (1. - smoothstep(uBoth[i].x, uBoth[i].y, red + other)) * (1. - smoothstep(w.y, w.z, e)) * smoothstep(w.w * .5, w.w, light(around));
      if (uOutlined[i]) k *= textureLod(uWhere, p, 0.).r;
      left -= k;
      // The new color in the light that fell on the old one; in the sun it brightens toward white, as paint does, and the darkest keeps a little shine.
      vec3 n = uNew[i];
      l = mix(l, n * e / (1. + max(e - 1., 0.) * max(n.r, max(n.g, n.b))) + .010 * min(e, 1.5), k);
    }
    c = srgb(l);
  }
  if (uOvered) { vec4 w = textureLod(uOver, p, 0.); c = c * (1. - w.a) + w.rgb; }
  o = vec4(c, 1.);
}`;

const MASK = [1024, 512] as const;

/** Paints pictures on the graphics card: one pass from the picture as it came into the texture that is shown. */
export class Painter {
  private readonly program: Program;
  private readonly frame: WebGLFramebuffer;
  private readonly source: WebGLTexture;
  private readonly over: WebGLTexture;
  private readonly white: WebGLTexture;
  private readonly masks = new Map<NonNullable<Paint["outline"]>, WebGLTexture>();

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

  /** The outlines as white shapes on black, drawn once. */
  private mask(outline: NonNullable<Paint["outline"]>): WebGLTexture {
    let texture = this.masks.get(outline);
    if (texture !== undefined) return texture;
    const { gl } = this;
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = MASK;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#000";
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = "#fff";
    for (const shape of outline) {
      c.beginPath();
      for (const [x, y] of shape) c.lineTo(x * canvas.width, y * canvas.height);
      c.fill();
    }
    this.masks.set(outline, (texture = this.texture()));
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    return texture;
  }

  /** Give `into` the size `wide` by `high` and draw `src` into it, painted, with `over` written on top. Mipmaps are the caller's. */
  paint(into: WebGLTexture, src: TexImageSource, wide: number, high: number, dress: Dress | undefined, over?: HTMLCanvasElement): void {
    const { gl } = this;
    const paints = dress?.paints ?? [];
    gl.activeTexture(gl.TEXTURE0);
    const outline = paints.find((p) => p.outline !== undefined)?.outline;
    const where = outline === undefined ? this.white : this.mask(outline);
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
    gl.uniform1i(u.uOvered ?? null, over === undefined ? 0 : 1);
    gl.uniform1i(u.uCount ?? null, paints.length);
    if (dress !== undefined) {
      const color = lightOf(dress.color);
      const gray = color[0] * 0.2126 + color[1] * 0.7152 + color[2] * 0.0722;
      gl.uniform1iv(u.uBlue ?? null, paints.map((p) => (p.of === "blue" ? 1 : 0)));
      gl.uniform1iv(u.uOutlined ?? null, paints.map((p) => (p.outline === undefined ? 0 : 1)));
      gl.uniform2fv(u.uRed ?? null, paints.flatMap((p) => [...p.red]));
      gl.uniform4fv(u.uOther ?? null, paints.flatMap((p) => [...p.other]));
      gl.uniform4fv(u.uWithin ?? null, paints.flatMap((p) => [...(p.within ?? [0, 0, 1, 1])]));
      gl.uniform2fv(u.uBoth ?? null, paints.flatMap((p) => [...(p.both ?? [8, 9])]));
      gl.uniform4fv(u.uOld ?? null, paints.flatMap((p) => [p.old, ...(p.most ?? [1e3, 1e4]), p.least ?? 0.0016]));
      gl.uniform3fv(u.uNew ?? null, paints.flatMap((p) => {
        const fresh = p.fresh ?? 1;
        const lamp = p.lamp ?? [1, 1, 1];
        return color.map((v, i) => (v * fresh + gray * (1 - fresh)) * lamp[i]!);
      }));
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  free(): void {
    const { gl } = this;
    gl.deleteProgram(this.program.program);
    gl.deleteFramebuffer(this.frame);
    for (const t of [this.source, this.over, this.white, ...this.masks.values()]) gl.deleteTexture(t);
    this.masks.clear();
  }
}
