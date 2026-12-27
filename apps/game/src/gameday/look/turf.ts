/**
 * The turf of a close look, where the photo has no blades to show: a patch of it, grown blade by blade and lit by this
 * evening's sun, laid over the ground as it stands before the seat. It is laid in the photo's own points, so nothing of it
 * swims when the camera moves.
 */
import type { Program } from "../../scenes/gl.js";

/** For a fragment shader, after `HEAD`, whose `hash` it uses. */
export const TURF = `
uniform mat3 uToPhoto, uToField;
uniform sampler2D uTurf;                   // the light on the blades next to its mean, a quarter of it; and how high the blade seen there stands
uniform float uZoom;
uniform vec2 uSize;
uniform float uDeep;                       // how much the blades hide of what stands in them: 0 from the seat, 1 close up

const float BLADE = .0492;                 // the height that counts as 1, in yards
const float MEAN_HEIGHT = .478;            // how high a blade stands on average
const vec4 MEAN = vec4(.25, .25, .25, MEAN_HEIGHT);   // the whole patch, seen from so far away that it is one color
/** The patch laid in a honeycomb, moved its own way in every cell, so that it never repeats; p counts patches, less is how much smaller than it is. */
vec4 laid(vec2 p, float less) {
  vec2 q = mat2(1., 0., -.57735, 1.15470) * (p * 1.7), b = floor(q), f = fract(q);
  float z = 1. - f.x - f.y, e = step(z, 0.), g = 2. * e - 1.;
  vec3 w = vec3(-z * g, e - f.y * g, e - f.x * g);
  w = w * w * w * w * w * w;
  w /= w.x + w.y + w.z;
  vec2 v[3] = vec2[3](b + e, b + vec2(e, 1. - e), b + vec2(1. - e, e));
  vec4 sum = vec4(0.);
  for (int i = 0; i < 3; i++) if (w[i] > .004) sum += w[i] * (textureLod(uTurf, p + vec2(hash(v[i]), hash(v[i] + 7.7)), less) - MEAN);
  return MEAN + sum / length(w);           // where two meet they do not even each other out
}
/** The turf at a point of the photo, in the two sizes next to the right one: its light next to its mean, and how high it stands. */
vec4 turf(vec2 ph, float away, float soft) {
  // a patch is larger in the photo the nearer it lies, and it comes in sizes that double
  float l = log2(max(-.51733 * away, .01)), k = floor(l), tile = 62.56 * exp2(k), less = log2(float(textureSize(uTurf, 0).x) / (tile * uZoom)) - .3 + soft, m = smoothstep(.3, .7, l - k);
  vec4 t = vec4(0.);
  if (m < 1.) t += (1. - m) * (laid(ph / tile, less) - MEAN);
  if (m > 0.) t += m * (laid(ph / (tile * 2.) + 3.7, less - 1.) - MEAN);
  t = MEAN + t / length(vec2(m, 1. - m));
  return vec4(max(1. + (t.rgb * 4. - 1.) * mix(1., 1.4, smoothstep(1.5, 3.5, less)), .05), clamp(t.a, 0., 1.));   // from farther away it would look flatter than a photo does
}
/**
 * How much shows of a thing that is this high over the grass, here in the picture: the blades that stand in front of it hide
 * the rest. Where next to nothing shows, nothing is drawn at all, or it would still hide what is behind it.
 */
float pastBlades(float height) {
  if (uDeep <= 0. || height >= BLADE) return 1.;
  vec3 q = uToPhoto * vec3(gl_FragCoord.x, uSize.y - gl_FragCoord.y, 1.);
  vec2 ph = q.xy / q.z;
  float shows = smoothstep(-.12, .12, height / (BLADE * uDeep) - turf(ph, (uToField * vec3(ph, 1.)).z, 0.).a);
  if (shows <= .02) discard;
  return shows;
}
`;

/** Puts the blades' height beside their light. */
export const HEIGHT = `#version 300 es
precision highp float;
uniform sampler2D uHeight;
uniform vec2 uSize;
out vec4 color;
void main() { color = vec4(textureLod(uHeight, gl_FragCoord.xy / uSize, 0.).r); }`;

/**
 * Lays the blades' light and their height into one texture, so that a shader reads both at once. They come as two pictures
 * because a picture with its height for alpha would not keep its colors where the height is low.
 *
 * `into` is an empty texture, `height` the heights on the card, `program` a whole-picture program of `HEIGHT`; the last two
 * are only needed for this, and are thrown away.
 */
export function layTurf(gl: WebGL2RenderingContext, { program, at }: Program, into: WebGLTexture, light: ImageBitmap, height: WebGLTexture): void {
  const { width, height: tall } = light;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, into);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  // the light is kept as a screen's color is, so that the card mixes it as light; alpha is kept as it is, as a height must be
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, light);
  const sheet = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, sheet);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, into, 0);
  gl.viewport(0, 0, width, tall);
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, height);
  gl.uniform1i(at["uHeight"] ?? null, 0);
  gl.uniform2f(at["uSize"] ?? null, width, tall);
  // only the alpha: the light stays as it came
  gl.colorMask(false, false, false, true);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);
  gl.colorMask(true, true, true, true);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(sheet);
  gl.deleteProgram(program);
  gl.deleteTexture(height);
  gl.bindTexture(gl.TEXTURE_2D, into);
  gl.generateMipmap(gl.TEXTURE_2D);
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.REPEAT);
}
