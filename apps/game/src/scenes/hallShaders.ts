/**
 * What the graphics card runs to draw the great hall (HallScene.ts): one wide picture, with real rooms
 * behind its glass. Places in a picture are fractions of it: x from the left, y from the top. Nearness is
 * 1 / distance.
 */
import { NUMBERS } from "./hallLights.js";

export const HALL_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 s;
out vec4 o;

uniform sampler2D uNear, uBound;                  // how near every point is, and how near what is behind the openings is; the least and the most of both around it
uniform sampler2D uMask, uRooms;                  // openings (red), roof glass (green) and floor (blue); which room lights a point, and how much of its light that is
uniform sampler2D uA, uFarA, uFilmA;              // the hall, what is behind its glass and the people in it, now
uniform sampler2D uB, uFarB, uFilmB;              // the same in the light they are fading to
uniform sampler2D uOff;                           // the hall with every room's light out
uniform float uMix, uMoveA, uMoveB, uNightA, uNightB;    // how far the fade is along; how much of each film shows; whether each light is a night
uniform float uDark, uTime, uSun, uGrain, uRain, uK, uRest, uDof, uDofAt;
uniform float uLod, uFilmLod, uWide, uAspect, uGlow, uMaskLod;
uniform float uStart[3], uFirst[3], uLit[${NUMBERS}];    // where each part of the far picture begins in the scene and in the file; how much light each room has
uniform vec2 uView, uFocus, uC, uS, uPic;
uniform vec2 uVan, uCut;                          // the vanishing point; the part of a film that is picture, and how much of the scene's width the far picture holds

const float LEAST = .170, FAR = .040;             // the farthest the hall is, and what is behind its glass

float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
float n2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y);
}

// The point of the picture seen along the line of sight q, for a surface of nearness d.
vec2 at(vec2 q, float d) { float k = d - uRest; return (q - (uView - uFocus * uK) * k) / (1. + uK * k); }
vec2 near(vec2 p) { return textureLod(uNear, clamp(p, 0., 1.), 0.).rg; }

// Where that line meets the hall: walk from near to far, only as far as the points around it can be, then close in.
vec3 meet(vec2 q) {
  float hi = 1.01, lo = LEAST;
  if (uK < .001) { vec2 b = textureLod(uBound, clamp(q, 0., 1.), 0.).rg; lo = max(lo, b.r - .004); hi = b.g + .004; }
  float run = length((at(q, hi) - at(q, lo)) * uPic);
  int n = int(clamp(ceil(run / 3.), 1., 40.));
  float st = (hi - lo) / float(n), a = lo, b = lo + st;
  for (int i = 1; i <= n; i++) {
    float d = hi - st * float(i);
    if (near(at(q, d)).r >= d) { a = d; b = d + st; break; }
  }
  for (int i = 0; i < 8; i++) { float m = (a + b) * .5; if (near(at(q, m)).r >= m) a = m; else b = m; }
  return vec3(at(q, a), a);
}
// Where it goes on to, behind an opening that is as near as top.
vec3 behind(vec2 q, float top) {
  float hi = top + .004, lo = FAR;
  if (uK < .001) { vec2 b = textureLod(uBound, clamp(q, 0., 1.), 0.).ba; lo = max(lo, b.r - .004); hi = min(hi, b.g + .004); }
  hi = max(hi, lo + .002);
  float run = length((at(q, hi) - at(q, lo)) * uPic);
  int n = int(clamp(ceil(run / 4.), 1., 28.));
  float st = (hi - lo) / float(n), a = lo, b = lo + st;
  for (int i = 1; i <= n; i++) {
    float d = hi - st * float(i);
    if (near(at(q, d)).g >= d) { a = d; b = d + st; break; }
  }
  for (int i = 0; i < 7; i++) { float m = (a + b) * .5; if (near(at(q, m)).g >= m) a = m; else b = m; }
  return vec3(at(q, a), a);
}

// Which room lights a point (x), and how much of the light there is that room's (y).
vec2 whose(vec2 p) { vec2 r = textureLod(uRooms, p, 0.).rg; return vec2(floor(r.r * 255. / 8. + .5), r.g); }
// Where a point of the scene is in the far picture.
vec2 part(vec2 v) {
  int i = v.x < .36 ? 0 : v.x < .60 ? 1 : 2;
  float w = (i == 2 ? 1. : uFirst[i + 1]) - uFirst[i];
  return vec2(uFirst[i] + clamp((v.x - uStart[i]) / uCut.y, .0015, w - .0015), clamp(v.y, .0005, .9995));
}

// The hall itself. At night, a room that has put its light out takes it off the steel around it, too.
vec3 steel(sampler2D t, float night, vec2 p, float l) {
  vec3 c = textureLod(t, p, l).rgb;
  if (night < .5) return c;
  vec2 r = whose(p);
  return mix(c, textureLod(uOff, p, max(0., l - 1.)).rgb, (1. - uLit[int(r.x)]) * r.y) * uGlow;
}
// What is behind the glass.
vec3 room(sampler2D far, float night, vec2 p, vec2 v, float l) {
  vec3 c = textureLod(far, part(v), l).rgb;
  if (night < .5) return c;
  return mix(textureLod(uOff, p, max(0., l - 1.)).rgb, c, uLit[int(whose(p).x)]);
}
vec3 hall(sampler2D t, sampler2D far, sampler2D film, float move, float night, vec2 p, vec2 v, float m, float l, float coc, float turn) {
  vec3 c;
  if (coc < .0004) {
    c = m < .997 ? steel(t, night, p, l) : vec3(0.);
    if (m > .003) c = mix(c, room(far, night, p, v, l), m);
  } else {
    vec3 a = vec3(0.), b = vec3(0.);
    for (int i = 0; i < 14; i++) {
      float r = sqrt((float(i) + .5) / 14.), w = turn + float(i) * 2.39996;
      vec2 e = vec2(cos(w), sin(w) * uAspect) * r * coc, g = clamp(p + e, 0., 1.);
      if (m < .99) a += steel(t, night, g, l);
      if (m > .01) b += room(far, night, p, clamp(v + e, 0., 1.), l);
    }
    c = mix(a, b, m < .01 ? 0. : m > .99 ? 1. : m) / 14.;
  }
  if (move > 0.) {
    // Whoever walks on the indoor field, behind the arch, is as far as what is seen through it.
    float id = whose(p).x;
    vec2 u = m > .5 && id > 6.5 && id < 7.5 ? v : p;
    float k = move * smoothstep(.06, .94, textureLod(film, vec2(clamp(u.x, .001, .999) * .25, mix(uCut.x + .0015, .9992, u.y)), 0.).r);
    if (k > .003) c = mix(c, textureLod(film, vec2(u.x, min(u.y, .998) * uCut.x), max(0., l - uFilmLod)).rgb, k);
  }
  return c;
}

// Rain on the glass of the roof: sheets of water run down from the ridge to both sides; on the high windows it runs straight down.
float wet(vec2 p, float d) {
  vec2 w = vec2((p.x - uVan.x) * uAspect, uVan.y - p.y) / d;
  float far = 1. / d, side = abs(w.x), roof = step(side, .78), down = mix(-w.y * .9, side * 2.1, roof);
  float lane = far * mix(5., 7.5, roof) + (roof > .5 ? 0. : 40.), i = floor(lane), f = fract(lane) - .5, r = h1(i + 3.);
  float run = n1(down * 7. - uTime * (1.6 + 1.5 * r) + r * 40.) * n1(down * 19. - uTime * (2.7 + r) + r * 90.);
  float thin = smoothstep(.5, .12, abs(f - .22 * sin(down * 6. + r * 9.)));
  return run * thin * 1.7 + .35 * n2(vec2(down * 16. - uTime * 2.1, far * 21.));
}

void main() {
  vec2 q = uC + (s - .5) * uS;
  vec3 hit = meet(q);
  vec2 p = clamp(hit.xy, 0., 1.), v = p;
  float d = hit.z, turn = h2(gl_FragCoord.xy) * 6.2832;
  vec3 k = textureLod(uMask, p, uMaskLod).rgb;
  float m = k.r, e = d;
  if (m > .003) { vec3 b = behind(q, d); v = clamp(b.xy, 0., 1.); e = mix(d, b.z, m); }
  float coc = uDof * smoothstep(.04, .5, abs(e - uDofAt)), l = coc < .0004 ? uLod : max(uLod, log2(max(1., coc * uWide * .42)));
  vec3 c = hall(uA, uFarA, uFilmA, uMoveA, uNightA, p, v, m, l, coc, turn);
  if (uMix > 0.) c = mix(c, hall(uB, uFarB, uFilmB, uMoveB, uNightB, p, v, m, l, coc, turn), uMix);

  float lum = dot(c, vec3(.3, .6, .1));
  c *= 1. + (1. - uDark) * (1. - uRain) * (uSun - 1.) * smoothstep(.12, .7, lum);
  if (uRain > .01) {
    if (k.g > .01) c *= 1. + k.g * uRain * (wet(p, d) - .38) * mix(.62, .85, uDark);
    if (k.b > .01) {   // and its shadow on the floor
      vec2 g = vec2((p.x - uVan.x) * uAspect, 1.) / max(p.y - uVan.y, .05);
      float w = n2(vec2(g.x * 2.6, g.y * 1.1 - uTime * .9)) * n2(vec2(g.x * 5. + 3., g.y * 2.3 - uTime * 1.7));
      c *= 1. + k.b * uRain * (1. - uDark) * (w - .25) * .16 * smoothstep(.2, .6, lum);
    }
  }
  vec2 z = s - .5;
  c *= 1. - dot(z, z) * .40;
  c += (h2(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * uGrain;
  o = vec4(c, 1.);
}`;
