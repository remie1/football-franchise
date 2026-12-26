/**
 * What the graphics card runs to draw the street (StreetScene.ts): one wide picture, with what lies far
 * behind it (the stadium and the sky) as a picture of its own, a film shown only where something moves, and
 * the rain. Places in a picture are fractions of it: x from the left, y from the top. Nearness is 1 / distance.
 */
import { CAMERA_GLSL, NOISE_GLSL } from "./shaders.js";

export const STREET_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 s;
out vec4 o;

uniform sampler2D uNear, uGlass, uMask, uBound;   // how near every point is; where the far picture shows, and where on game day; the least and the most near that the points around are
uniform sampler2D uA, uFarA, uFilmA;              // the street, what is far behind it and its film, now
uniform sampler2D uB, uFarB, uFilmB;              // the same in the light it is fading to
uniform sampler2D uFaces, uWallA, uWallB;         // where the signs are; the bare walls under them in both lights
uniform float uMix, uMoveA, uMoveB, uGameA, uGameB;     // how far the fade is along; how much of each film shows; whether each light is a game day
uniform float uDark, uTime, uSun, uGrain, uRain, uK, uRest, uDof, uDofAt, uLod, uFilmLod, uWide, uAspect;
uniform vec2 uView, uFocus, uC, uS, uPic, uVan, uCut;   // uVan: the vanishing point; uCut: how much of a film's frame is the picture, and how wide the map under it is
uniform vec4 uBox, uLamp;                         // the part of the picture the far one holds; the lamp that flickers
uniform vec3 uBeacon;                             // the light on top of the mast

const float FAR = .08;                            // the farthest anything is

${NOISE_GLSL}float n2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y);
}
float light(vec3 c) { return dot(c, vec3(.3, .6, .1)); }

${CAMERA_GLSL.slice(0, CAMERA_GLSL.indexOf("// Where that line meets"))}
// Where that line meets the street: walk from near to far, only as far as the points around it can be, then close in.
vec3 meet(vec2 q) {
  float hi = 1.01, lo = FAR - .004;
  if (uK < .001) { vec2 b = textureLod(uBound, clamp(q, 0., 1.), 0.).rg; lo = max(lo, b.r - .004); hi = b.g + .004; }
  float run = length((at(q, hi) - at(q, lo)) * uPic);
  int n = int(clamp(ceil(run / 3.), 1., 40.));
  float st = (hi - lo) / float(n), a = lo, b = lo + st;
  for (int i = 1; i <= n; i++) {
    float d = hi - st * float(i);
    if (near(at(q, d)) >= d) { a = d; b = d + st; break; }
  }
  for (int i = 0; i < 8; i++) { float m = (a + b) * .5; if (near(at(q, m)) >= m) a = m; else b = m; }
  return vec3(at(q, a), a);
}

float open(float game, vec2 p) { return game > .5 ? textureLod(uMask, p, 0.).r : textureLod(uGlass, p, 0.).r; }
// A picture at u and, where something moves at the point p of the street, its film there.
vec3 shown(sampler2D t, vec2 u, sampler2D film, sampler2D wall, float move, vec2 p, float l) {
  vec3 c = textureLod(t, u, l).rgb;
  if (move > 0.) {
    float m = move * smoothstep(.06, .94, textureLod(film, vec2(clamp(p.x, .001, .999) * uCut.y, mix(uCut.x + .0015, .9992, p.y)), 0.).r);
    // A film's walls are bare: on a sign it shows only what is unlike the wall, somebody passing in front.
    float sign = textureLod(uFaces, p, 0.).r;
    if (m > .003 && sign > 0.) {
      vec3 d = abs(textureLod(film, vec2(p.x, p.y * uCut.x), 1.).rgb - textureLod(wall, p, 0.).rgb);
      m *= 1. - sign * (1. - smoothstep(.16, .3, max(d.r, max(d.g, d.b))));
    }
    if (m > .003) c = mix(c, textureLod(film, vec2(p.x, min(p.y, .998) * uCut.x), max(0., l - uFilmLod)).rgb, m);
  }
  return c;
}
vec3 street(sampler2D t, sampler2D far, sampler2D film, sampler2D wall, float move, float game, vec2 p, vec2 v, float l, float coc, float turn) {
  float f = open(game, p);
  vec2 k = 1. / uBox.zw;
  if (coc < .0004) {
    vec3 c = shown(t, p, film, wall, move, p, l);
    // Where the street ends against the stadium or the sky, only what is behind it slides.
    if (f > .003 && length((p - v) * uPic) > .05) {
      c = max(vec3(0.), c + f * (shown(far, clamp((v - uBox.xy) * k, .001, .999), film, wall, move * open(game, v), v, l)
                               - shown(far, clamp((p - uBox.xy) * k, .001, .999), film, wall, move * f, p, l)));
    }
    return c;
  }
  vec3 a = vec3(0.), b = vec3(0.);
  for (int i = 0; i < 14; i++) {
    float r = sqrt((float(i) + .5) / 14.), w = turn + float(i) * 2.39996;
    vec2 e = vec2(cos(w), sin(w) * uAspect) * r * coc, g = clamp(p + e, 0., 1.), h = clamp(v + e, 0., 1.);
    if (f < .99) a += shown(t, g, film, wall, move, g, l);
    if (f > .01) b += shown(far, clamp((h - uBox.xy) * k, .001, .999), film, wall, move * open(game, h), h, l);
  }
  return mix(a, b, f < .01 ? 0. : f > .99 ? 1. : f) / 14.;
}

// Rain in the air: thin streaks, each layer at its own distance. u is in heights of the picture.
float streaks(vec2 u, float w, float len, float speed, float seed) {
  u.x += u.y * .05;
  float c = floor(u.x / w), r = h1(c + seed), y = (u.y - uTime * speed * (.85 + .3 * r)) / len + r * 61.;
  vec2 g = vec2(c, floor(y));
  float f = fract(y), e = fract(u.x / w) - .22 - .56 * h2(g + seed + 7.);
  return step(h2(g + seed), .36) * smoothstep(.15, .02, abs(e)) * smoothstep(0., .8, f) * smoothstep(1., .93, f) * (.45 + .55 * h2(g + seed + 3.));
}
// Drops that hit the ground: a small crown jumps up and a ring runs out from it. xy: how that bends the picture, z: its light.
vec3 drops(vec2 p, float rate) {
  float dy = p.y - uVan.y;
  if (dy < .028) return vec3(0.);
  float row = log(dy) * 8.;
  vec2 g = vec2((p.x - uVan.x) * uAspect / dy / .30 + h1(floor(row)) * 9., row), id = floor(g), f = fract(g);
  float t = uTime * (1.1 + .8 * h2(id + 3.)) + h2(id) * 9.;
  vec2 once = id + floor(t) * vec2(17., 31.);
  float ph = fract(t) * 2.6;
  if (ph > 1. || h2(once + 5.) > rate) return vec3(0.);
  vec2 e = (f - vec2(.25 + .5 * h2(once + 1.), .5 + .3 * h2(once + 2.))) * vec2(.30, .125);
  float radius = .006 + .045 * ph, flatten = dy * .75 + .03, rr = length(e / vec2(1., flatten));
  float ring = exp(-pow((rr - radius) / .009, 2.)) * (1. - ph), up = .10 * ph * (1. - ph), lit = 0.;
  for (int k = -1; k <= 1; k++) {
    vec2 z = e - vec2(float(k) * radius * .55, -up * (1. - .35 * abs(float(k))));
    lit += exp(-dot(z, z) / (.0045 * .0045));
  }
  float fade = smoothstep(.028, .07, dy);
  return vec3(e / max(rr * vec2(1., flatten), .001) * ring * vec2(.0016, .0024) * dy * 3. * fade, (lit * .8 + ring * .35) * fade);
}

void main() {
  vec2 q = uC + (s - .5) * uS;
  vec3 found = meet(q);
  vec2 p = clamp(found.xy, 0., 1.), v = clamp(at(q, FAR), 0., 1.);
  float d = found.z, turn = h2(gl_FragCoord.xy) * 6.2832;
  float coc = uDof * smoothstep(.04, .5, abs(d - uDofAt)), l = coc < .0004 ? uLod : max(uLod, log2(max(1., coc * uWide * .42))), rain = uRain;
  vec3 hit = vec3(0.);
  // Drops show on the ground alone, whose nearness grows with the way down from the vanishing point.
  if (rain > .01 && coc < .0004 && abs(near(p) - (p.y - uVan.y) * 3.1614) < .014) {
    hit = drops(p, .62 * rain);
    p = clamp(p + hit.xy * rain, 0., 1.);
  }
  vec3 c = street(uA, uFarA, uFilmA, uWallA, uMoveA, uGameA, p, v, l, coc, turn);
  if (uMix > 0.) c = mix(c, street(uB, uFarB, uFilmB, uWallB, uMoveB, uGameB, p, v, l, coc, turn), uMix);

  float lum = light(c);
  c *= 1. + (1. - uDark) * (1. - rain) * (uSun - 1.) * smoothstep(.12, .7, lum);
  if (uLamp.w > 0.) {                                     // the lamp flickers a little
    float f = length((p - uLamp.xy) * vec2(uAspect, 1.)) / uLamp.z;
    c *= 1. + uLamp.w * mix(.3, 1., uDark) * exp(-f * f) * (n1(uTime * 9.) * .6 + n1(uTime * 1.7) * .4 - .5);
  }
  if (uBeacon.z > 0. && uDark > .01) {                    // the light on top of the mast goes out and on
    float f = length((p - uBeacon.xy) * vec2(uAspect, 1.)) / uBeacon.z;
    c *= mix(vec3(1.), vec3(.34, .62, .66), uDark * exp(-f * f) * (1. - smoothstep(-.35, .25, sin(uTime * 2.1))));
  }
  if (rain > .01) {
    // Rain shows where there is light behind it or on it: near a lamp more than against a dark wall.
    vec3 g = textureLod(uA, p, uLod + 6.).rgb;
    if (uMix > 0.) g = mix(g, textureLod(uB, p, uLod + 6.).rgb, uMix);
    float w = light(g);
    c = mix(c, mix(g, vec3(w), .4), rain * (.05 + .10 * n2(p * vec2(5., 3.) + vec2(uTime * .05, uTime * .02))) * smoothstep(.34, .08, d));
    vec2 k = vec2(uAspect, 1.);
    float r = streaks(at(q, 1.5) * k, .030, .20, 2.7, 3.) * .55 + streaks(at(q, .75) * k, .016, .12, 2.0, 11.) * .8
            + streaks(at(q, .40) * k, .0095, .075, 1.4, 23.) * .8 + streaks(at(q, .18) * k, .006, .045, .95, 41.) * .6;
    c += rain * (r * mix(.30, .62, uDark) * (g * .75 + w * .25 + .035) * (1. - .55 * smoothstep(.45, .85, lum)) + hit.z * (g * .8 + .05) * mix(.55, .8, uDark));
  }
  vec2 e = s - .5;
  c *= 1. - dot(e, e) * .40;
  c += (h2(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * uGrain;
  o = vec4(c, 1.);
}`;
