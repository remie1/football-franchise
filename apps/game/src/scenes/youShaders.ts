/**
 * What the graphics card runs to draw your dressing room (YouScene.ts): the room as one flat picture with a
 * map of how near every point of it is, the mirrors, the field through the open door with the rain in it, and
 * you, who stand in front of it all and are never quite still. A second, small program puts pictures with
 * clear parts together. Places in a picture are fractions of it: x from the left, y from the top.
 */
import { CAMERA_GLSL, NOISE_GLSL } from "./shaders.js";

export const YOU_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 s;
out vec4 o;

uniform sampler2D uNear, uMask;                           // how near every point is; where the door shows what is far (red) and the open air (blue)
uniform sampler2D uRoomA, uRoomB;                         // the room now and in the light it is fading to
uniform sampler2D uOutA, uOutB;                           // the field through the door, now and next
uniform sampler2D uSelfA, uSelfB, uMirA, uMirB;           // you, and the mirrors, now and as you will be dressed; premultiplied
uniform float uRoomMix, uOutMix, uSelfMix;                // how far each fade is along
uniform float uDark, uRain, uSun, uTime, uGrain;
uniform float uK, uRest, uDof, uDofAt, uOutNear, uLod, uOutLod, uSelfLod, uRoomWide, uAspect;
uniform vec2 uView, uFocus, uC, uS, uPic;                 // the camera's sway; the point it walks to; the middle and the size of what the screen shows; the picture's size on the screen
uniform vec4 uBox, uMirror, uSelf, uLamp;                 // the part of the picture the field fills; where the mirrors and you are (left, top, right, bottom); the lamp
uniform float uNearSelf, uSelfSoft;                       // how near you are; how small a copy of you is enough where you are out of focus
uniform vec4 uBody, uEyes;                                // how far you have breathed in, how far you lean, how far your eyes are shut; where your eyes are in your picture
float gSoft;                                              // how small a copy of the room is enough where things are out of focus

${NOISE_GLSL}float light(vec3 c) { return dot(c, vec3(.3, .6, .1)); }

${CAMERA_GLSL}
vec3 room(vec2 p, float l) {
  vec3 a = textureLod(uRoomA, p, l).rgb;
  return uRoomMix > 0. ? mix(a, textureLod(uRoomB, p, l).rgb, uRoomMix) : a;
}
// The room with what its mirrors show, which shines by itself.
vec3 paint(vec2 p) {
  float l = max(uLod, gSoft);
  vec3 a = room(p, l);
  vec2 u = (p - uMirror.xy) / (uMirror.zw - uMirror.xy);
  if (within(u)) {
    vec4 m = textureLod(uMirA, u, l);
    if (uSelfMix > 0.) m = mix(m, textureLod(uMirB, u, l), uSelfMix);
    a = a * (1. - m.a) + m.rgb;
  }
  return a;
}
vec3 outside(vec2 v) {
  v = clamp(v, .001, .999);
  float l = max(uOutLod, gSoft);
  vec3 a = textureLod(uOutA, v, l).rgb;
  return uOutMix > 0. ? mix(a, textureLod(uOutB, v, l).rgb, uOutMix) : a;
}
// Rain in the air: thin streaks, each layer at its own distance. u is in heights of the picture.
float streaks(vec2 u, float w, float len, float speed, float seed) {
  u.x += u.y * .06;
  float c = floor(u.x / w), r = h1(c + seed), y = (u.y - uTime * speed * (.85 + .3 * r)) / len + r * 61.;
  vec2 g = vec2(c, floor(y));
  float f = fract(y), e = fract(u.x / w) - .22 - .56 * h2(g + seed + 7.);
  return step(h2(g + seed), .40) * smoothstep(.15, .02, abs(e)) * smoothstep(0., .8, f) * smoothstep(1., .93, f) * (.45 + .55 * h2(g + seed + 3.));
}
/** A storm takes the sun off things, and leaves them in a cool, even light. */
vec3 dull(vec3 c, float much) { return mix(c, mix(c, vec3(light(c)), .55) * mix(vec3(.70, .75, .81), vec3(.86, .88, .92), uDark), much); }
vec3 rained(vec3 c, vec2 q) {
  vec2 k = vec2(uAspect, 1.);
  float r = streaks(at(q, 1.4) * k, .024, .19, 2.5, 3.) * .55 + streaks(at(q, .8) * k, .013, .11, 1.9, 11.) * .8 + streaks(at(q, .45) * k, .008, .066, 1.35, 23.) * .7;
  return c + uRain * r * mix(.22, .26, uDark) * (.10 + light(c) * .9);
}
vec3 look(vec2 p, vec2 q) {
  vec3 c = paint(p);
  vec3 g = textureLod(uMask, p, 0.).rgb;
  if (g.r > .004) {                                       // what the door shows lies far behind the room
    vec3 far = outside((at(q, uOutNear) - uBox.xy) / uBox.zw);
    if (uRain > .01) far = rained(dull(far, uRain), q);
    c = mix(c, far, g.r);
  }
  if (uRain > .01 && g.b > .004) c = mix(c, rained(dull(c, uRain), q), g.b);
  return c;
}

// You are never quite still: your shoulders rise and your chest widens as you breathe, you shift your weight, and you blink.
vec4 self(vec2 u, float l) {
  vec4 a = textureLod(uSelfA, u, l);
  return uSelfMix > 0. ? mix(a, textureLod(uSelfB, u, l), uSelfMix) : a;
}
vec4 body(vec2 u, float l) {
  float chest = (u.y - .27) / .11;
  u.y += uBody.x * smoothstep(.52, .20, u.y);
  u.x += uBody.y * max(0., .95 - u.y);
  u.x = .6 + (u.x - .6) * (1. - uBody.x * 4. * exp(-chest * chest));
  if (!within(u)) return vec4(0.);
  vec4 c = self(u, l);
  if (uBody.z <= 0.) return c;
  for (int i = 0; i < 2; i++) {                           // the lid comes down over the eye, with the lashes on its edge
    vec2 eye = i == 0 ? uEyes.xy : uEyes.zw, e = (u - eye) / vec2(.0285, .0043);
    float r = dot(e, e), lid = mix(-1.2, .55, uBody.z) + .4 * (1. - e.x * e.x);
    if (r < 1. && e.y < lid) {
      vec4 skin = self(vec2(u.x, eye.y + .0125 - (u.y - eye.y) * .35), l);
      c = mix(c, vec4(skin.rgb * vec3(1.05, .97, .92) * mix(.54, .86, smoothstep(-1., .5, e.y)) * (1. - .55 * smoothstep(-.6, .05, e.y - lid)), skin.a), smoothstep(1., .5, r));
    }
  }
  return c;
}
vec4 you(vec2 p, float l) {
  vec2 u = (p - uSelf.xy) / (uSelf.zw - uSelf.xy);
  return within(u) ? body(u, l) : vec4(0.);
}
float blur(float d) { return uDof * smoothstep(.05, .55, abs(d - uDofAt)); }
// You, on your own flat sheet in front of the room.
vec4 figure(vec2 q, float turn) {
  vec2 p = at(q, uNearSelf);
  float c = blur(uNearSelf);
  if (c < .0004) return you(p, uSelfLod);
  vec4 sum = vec4(0.);
  for (int k = 0; k < 24; k++) {
    float r = sqrt((float(k) + .5) / 24.), a = turn + float(k) * 2.39996;
    sum += you(p + vec2(cos(a), sin(a) * uAspect) * r * c, max(uSelfLod, uSelfSoft));
  }
  return sum / 24.;
}

void main() {
  vec2 q = uC + (s - .5) * uS;
  vec3 hit = meet(q), c;
  vec2 p = clamp(hit.xy, 0., 1.);
  float d = hit.z, turn = h2(gl_FragCoord.xy) * 6.2832, coc = blur(d);
  gSoft = coc < .0004 ? 0. : max(0., log2(coc * uRoomWide * .34));
  if (coc > .0004) {
    vec3 sum = vec3(0.);
    float w = 0.;
    for (int i = 0; i < 24; i++) {
      float r = sqrt((float(i) + .5) / 24.), a = turn + float(i) * 2.39996;
      vec2 e = vec2(cos(a), sin(a) * uAspect) * r * coc, t = clamp(p + e, 0., 1.);
      float dt = near(t), k = dt > d + .08 ? smoothstep(.05, .55, abs(dt - uDofAt)) : 1.;   // what is sharp and near does not smear over what lies behind it
      sum += look(t, q + e) * k;
      w += k;
    }
    c = sum / max(w, .001);
  } else c = look(p, q);
  vec4 me = figure(q, turn);
  c = c * (1. - me.a) + me.rgb;

  float lum = light(c);
  c *= 1. + (1. - uDark) * (1. - uRain) * (uSun - 1.) * smoothstep(.12, .7, lum);
  if (uLamp.w > 0.) {                                     // the bulbs flicker a little
    float f = length((p - uLamp.xy) * vec2(1., 1. / uAspect)) / uLamp.z;
    c *= 1. + uLamp.w * mix(.35, 1., uDark) * exp(-f * f) * (n1(uTime * 7.) * .6 + n1(uTime * 1.3) * .4 - .5);
  }
  c *= (1. - smoothstep(0., .03, hit.y - 1.)) * (1. - smoothstep(0., .05, -hit.y));   // below and above the picture (on a phone) it is dark
  vec2 v = s - .5;
  c *= 1. - dot(v, v) * .42;
  c += (h2(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * uGrain;
  o = vec4(c, 1.);
}`;

/** A part of a picture, put at a part of what is being made. */
export const PIECE_VERTEX = `#version 300 es
uniform vec4 uTo, uFrom;                                  // left, top, right, bottom, as parts of the target and of the picture
out vec2 v;
void main() {
  vec2 p = vec2(gl_VertexID % 2, gl_VertexID / 2);
  v = mix(uFrom.xy, uFrom.zw, p);
  gl_Position = vec4(mix(uTo.xy, uTo.zw, p) * 2. - 1., 0., 1.);
}`;
/** Premultiplied, with the clear parts read off another picture: a painted picture has lost its own. */
export const PIECE_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 v;
out vec4 o;
uniform sampler2D uColor, uShape;
uniform float uStraight;                                  // the color is as stored, so it is multiplied by the clear part here
void main() {
  float a = texture(uShape, v).a;
  vec4 c = texture(uColor, v);
  o = uStraight > 0. ? vec4(c.rgb * a, a) : c;
}`;
