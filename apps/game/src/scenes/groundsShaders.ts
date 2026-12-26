/**
 * What the graphics card runs to draw the grounds from above (GroundsScene.ts): the photograph with all that
 * stirs in it, and the pieces that are drawn on top. Places are fractions of the picture, sizes are fractions
 * of its width, unless they say points: those are points of a view 1960 x 840.
 */
import { HORIZON, KIND, SLOPE, VIEW } from "./grounds.js";

/** The camera and the sky, how near the ground is, and noise. */
const COMMON = `
uniform vec2 uView, uFocus, uC, uS, uPic;      // the camera's sway; the point it walks to; the middle and the size of what the screen shows; the picture's size on the screen
uniform float uK, uRest, uAspect, uTime, uDark, uRain;
const float SKY = ${HORIZON / VIEW[1]}, SLOPE = ${SLOPE * VIEW[1]};
float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
float lie(float y) { return max(0., y - SKY) * SLOPE; }
// The point of the picture seen along the line of sight q, for a surface of nearness d; and the other way: where a point that near is on the screen (-.5 to .5).
vec2 at(vec2 q, float d) { float k = d - uRest; return (q - (uView - uFocus * uK) * k) / (1. + uK * k); }
vec2 seen(vec2 p, float d) { return (p + (uView + (p - uFocus) * uK) * (d - uRest) - uC) / uS; }`;

export const GROUNDS_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 s;
out vec4 o;

uniform sampler2D uNear, uBound, uMask;        // how near every point is, and the least and the most of that in each small block; water (red) and far lights (green)
uniform sampler2D uA, uFilmA, uB, uFilmB;      // the picture and its film, now and in the light it is fading to
uniform float uMix, uMoveA, uMoveB;            // how far that fade is, and how much of each film shows
uniform float uSun, uGrain, uDof, uDofAt, uLod, uFilmLod, uWide, uCalm, uHotBy;   // uCalm: 0 when nothing is to move by itself
uniform vec2 uCut;                             // in the film's file: how much of its height the frame takes, and of its width the map of what moves
uniform vec4 uBox, uHot;                       // the part of the picture that the film shows; the place that is pointed at, its middle and how far it reaches
uniform vec3 uBeacon[4];                       // where each red light is, and that there is one
uniform vec4 uPuff[3];                         // where steam rises, how wide, how far under that the roof is
${COMMON}

float near(vec2 p) { return textureLod(uNear, clamp(p, 0., 1.), 0.).r; }
float beat(vec2 c) { return sin(uTime * (.8 + 2.6 * h2(c)) + 40. * h2(c + 4.)); }
float twinkle(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return .5 * mix(mix(beat(i), beat(i + vec2(1., 0.)), f.x), mix(beat(i + vec2(0., 1.)), beat(i + vec2(1., 1.)), f.x), f.y); }

// Where the line of sight meets the grounds: walk from near to far, only as far as the points around it can be, then close in.
vec3 meet(vec2 q) {
  float hi = .56, lo = 0.;
  if (uK < .001) { vec2 b = textureLod(uBound, clamp(q, 0., 1.), 0.).rg; lo = max(0., b.r - .003); hi = b.g + .003; }
  float run = length((at(q, hi) - at(q, lo)) * uPic);
  int n = int(clamp(ceil(run / 2.5), 1., 48.));
  float st = (hi - lo) / float(n), a = lo, b = lo + st;
  for (int i = 1; i <= n; i++) {
    float d = hi - st * float(i);
    if (near(at(q, d)) >= d) { a = d; b = d + st; break; }
  }
  for (int i = 0; i < 8; i++) { float m = (a + b) * .5; if (near(at(q, m)) >= m) a = m; else b = m; }
  return vec3(at(q, a), a);
}

// The picture and, where something moves, its film.
vec3 shown(sampler2D still, sampler2D film, float move, vec2 p, float l) {
  vec3 c = textureLod(still, p, l).rgb;
  vec2 f = (p - uBox.xy) / uBox.zw;
  if (move <= 0. || f != clamp(f, 0., 1.)) return c;
  float m = move * smoothstep(.06, .94, textureLod(film, vec2(clamp(f.x, .001, .999) * uCut.y, mix(uCut.x + .0015, .9992, f.y)), 0.).r);
  return m > .003 ? mix(c, textureLod(film, vec2(f.x, min(f.y, .998) * uCut.x), max(0., l - uFilmLod)).rgb, m) : c;
}
vec3 pic(vec2 p, float l) {
  p = clamp(p, .0006, .9994);
  vec3 a = shown(uA, uFilmA, uMoveA, p, l);
  return uMix > 0. ? mix(a, shown(uB, uFilmB, uMoveB, p, l), uMix) : a;
}

float cloud(vec2 g) { return n2(g) * .52 + n2(g * 2.1 + 3.7) * .27 + n2(g * 4.3 + 9.1) * .14 + n2(g * 8.7 + 1.3) * .07; }
// Rain in the air: thin streaks, each layer at its own distance. u is in heights of the picture.
float streaks(vec2 u, float w, float len, float speed, float seed) {
  u.x += u.y * .06;
  float c = floor(u.x / w), r = fract(sin((c + seed) * 12.9898) * 43758.5453), y = (u.y - uTime * speed * (.85 + .3 * r)) / len + r * 61.;
  vec2 g = vec2(c, floor(y));
  float f = fract(y), e = fract(u.x / w) - .22 - .56 * h2(g + seed + 7.);
  return step(h2(g + seed), .40) * smoothstep(.15, .02, abs(e)) * smoothstep(0., .8, f) * smoothstep(1., .93, f) * (.45 + .55 * h2(g + seed + 3.));
}

void main() {
  vec2 q = uC + (s - .5) * uS;
  vec3 hit = meet(q);
  vec2 p = clamp(hit.xy, 0., 1.);
  float d = hit.z, turn = h2(gl_FragCoord.xy) * 6.2832;
  float coc = uDof * smoothstep(.03, .30, abs(d - uDofAt)), l = coc < .0004 ? uLod : max(uLod, log2(max(1., coc * uWide * .42)));
  vec3 mask = textureLod(uMask, p, 0.).rgb, c = vec3(0.);

  // The harbor: long low ripples that run toward the shore. They bend what the water shows, and catch the light.
  float glint = 0.;
  if (uCalm * mask.r > .01) {
    float below = max(.012, p.y - SKY), k = mask.r * smoothstep(.02, .13, below);
    vec2 u = vec2((p.x - .5) / below * 30., log(below) * 74.);
    float a = n2(u + vec2(uTime * .7, uTime * 1.25)) - n2(u * vec2(1.6, 1.7) + vec2(-uTime * .9, uTime * 1.8) + 7.), b = n2(u * vec2(.16, .22) + vec2(uTime * .13, uTime * .22) + 3.) - .5;
    p += vec2(a * .0010 + b * .0006, a * .0045) * k * below * mix(1., 2.6, uDark);
    glint = (a + b * .8) * k;
  }
  if (coc < .0004) c = pic(p, l);
  else {
    for (int i = 0; i < 14; i++) {
      float r = sqrt((float(i) + .5) / 14.), a = turn + float(i) * 2.39996;
      c += pic(p + vec2(cos(a), sin(a) * uAspect) * r * coc, l);
    }
    c /= 14.;
  }
  float lum = dot(c, vec3(.3, .6, .1)), day = (1. - uDark) * (1. - uRain);
  c *= 1. + glint * mix(.085, .24, uDark);
  c += day * vec3(1., .93, .80) * pow(max(0., glint - .25), 2.) * .16;

  if (uCalm > 0.) {
    // Shadows of clouds, by day, run over everything. They thin out in the far haze.
    if (day > .01) {
      float z = 1. / max(.035, mix(lie(p.y), d, smoothstep(.16, .24, d)));
      vec2 g = vec2((p.x - .5) * z * 1.25, z * .62);
      float w = smoothstep(.52, .70, cloud(g * .62 + vec2(-uTime * .021, uTime * .011))) * smoothstep(.0, .10, d) * day;
      c *= mix(vec3(1.05, 1.035, 1.01), vec3(.66, .71, .78), w);
    }
    // Far lights that are never quite still, each with a little glow around it; and red ones on the masts, for the planes.
    if (uDark > .01) {
      c *= 1. + uDark * .62 * twinkle(p * vec2(760., 330.)) * smoothstep(.40, .80, lum) * mask.g;
      for (int i = 0; i < 4; i++) {
        if (uBeacon[i].z <= 0.) continue;
        float r = length((p - uBeacon[i].xy) * vec2(1., 1. / uAspect)) * ${VIEW[0]}., lit = smoothstep(.15, .65, sin(uTime * 1.9 + float(i) * 2.4));
        c += uDark * vec3(1., .10, .05) * (exp(-r * r / 3.2) * 1.1 + exp(-r * r / 70.) * .42) * lit;
        if (r < 5.) c *= mix(1., .45, (1. - lit) * exp(-r * r / 9.) * uDark);
      }
    }
  }
  if (uDark > .01) c += uDark * max(vec3(0.), pic(p, uLod + 3.2) - .24) * .55 * textureLod(uMask, p, 2.).g;
  c *= 1. + day * (uSun - 1.) * smoothstep(.12, .7, lum);
  if (uHotBy > 0.) {
    vec2 z = (p - uHot.xy) / uHot.zw;
    float w = dot(z, z);
    c *= 1. + mix(.26, .46, uDark) * uHotBy * exp(-w * w * .8);
  }

  // Steam from the roofs: it leans with the wind, widens and tears.
  if (uCalm > 0.) for (int i = 0; i < 3; i++) {
    vec4 S = uPuff[i];
    if (S.z <= 0.) continue;
    vec2 e = at(q, lie(S.y + S.w)), u = vec2((e.x - S.x) / S.z, (S.y - e.y) / (S.z * 3.4 * uAspect));
    if (u.y < 0. || u.y > 1. || abs(u.x) > 3.) continue;
    float T = uTime + float(i) * 9., x = (u.x - u.y * u.y * 1.3 - u.y * .3 * sin(u.y * 5. - T * .9)) / (.30 + .85 * u.y);
    float n = n2(vec2(u.x * 1.6 - T * .12, u.y * 4.6 - T * .62) + float(i) * 7.) * .62 + n2(vec2(u.x * 3.7, u.y * 10. - T * 1.25)) * .38;
    c += (mix(vec3(.93, .94, .95), vec3(.30, .31, .35), uDark) - c) * .62 * exp(-x * x * 1.6) * smoothstep(0., .10, u.y) * (1. - smoothstep(.25, 1., u.y)) * smoothstep(.34, .72, n);
  }

  if (uRain > .01) {
    // Showers drift in from the harbor and take the far side with them; the streaks are close to the camera.
    vec3 g = pic(p, uLod + 6.);
    float w = dot(g, vec3(.3, .6, .1));
    float shower = .18 + .62 * uCalm * smoothstep(.35, .75, n2(vec2(p.x * 3.4 - uTime * .045, p.y * 2. + uTime * .012))) + .2 * (1. - uCalm);
    c = mix(c, mix(g, vec3(w), .6) * mix(1.06, .95, uDark) + mix(.05, .012, uDark), uRain * smoothstep(.30, .0, d) * shower);
    if (uCalm > 0.) {
      vec2 k = vec2(uAspect, 1.);
      float r = streaks(at(q, 1.5) * k, .026, .17, 2.6, 3.) * .55 + streaks(at(q, .85) * k, .014, .10, 1.9, 11.) * .8 + streaks(at(q, .5) * k, .0085, .062, 1.35, 23.) * .7;
      c += uRain * r * mix(.24, .34, uDark) * (g * .7 + w * .3 + .05);
    }
  }
  vec2 v = s - .5;
  c *= 1. - dot(v, v) * .36;
  c += (h2(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * uGrain;
  o = vec4(c, 1.);
}`;

// A square for each piece. iAt: the point it stands on or flies at, in points; how near that is; how large it is.
// iHow: what kind it is, and two numbers that kind needs. iTint: its color, and how much of it there is.
export const PIECE_VERTEX = `#version 300 es
precision highp float;
${COMMON}
layout(location = 0) in vec4 iAt;
layout(location = 1) in vec3 iHow;
layout(location = 2) in vec4 iTint;
out vec2 e, g;               // across the square (-1 to 1), and the point of the picture
flat out vec3 how;
flat out vec4 tint;
flat out float px;           // one pixel of the screen, in halves of the piece's width
const vec2 VIEW = vec2(${VIEW[0]}., ${VIEW[1]}.);
void main() {
  vec2 k = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.;
  int kind = int(iHow.x + .5);
  vec2 off;
  // A car's cell is 56 x 48 points, and the ground under it is a third of the way up. Its shadow and headlights reach further.
  if (kind == ${KIND.car}) off = vec2(k.x * 28., k.y * 24. - 7.68) * iAt.w / VIEW;
  else if (kind == ${KIND.shade}) off = vec2(k.x * 54., k.y * 34.) * iAt.w / VIEW;
  else if (kind == ${KIND.lamps}) off = vec2(k.x * 54. - 22., k.y * 34. + 14.) * iAt.w / VIEW;
  else off = vec2(k.x, k.y * uAspect) * iAt.w / VIEW.x;
  e = k;
  g = iAt.xy / VIEW + off;
  how = iHow;
  tint = iTint;
  px = VIEW.x / max(1., iAt.w * uPic.x);
  vec2 a = seen(g, iAt.z);
  gl_Position = vec4(a.x * 2., -a.y * 2., 0., 1.);
}`;

export const PIECE_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 e, g;
flat in vec3 how;
flat in vec4 tint;
flat in float px;
out vec4 o;
uniform sampler2D uMask, uCars;          // blue: the street where cars can be seen; three cars, one above the other, by day, in the rain and at night
uniform float uDark, uRain;
float spot(vec2 z, vec2 at, vec2 r) { z = (z - at) / r; return exp(-dot(z, z)); }
void main() {
  int kind = int(how.x + .5);
  o = vec4(0.);
  if (kind == ${KIND.light}) {                       // a light, or a car far off
    float r = dot(e, e);
    o = vec4(tint.rgb * (exp(-r * 9.) + .30 * exp(-r * 2.6)) * tint.a, exp(-r * 9.) * tint.a * how.y);
  } else if (kind < ${KIND.gull}) {
    float open = textureLod(uMask, g, 0.).b * tint.a;
    if (open <= .004) return;
    if (kind == ${KIND.shade}) {
      vec2 z = e * vec2(54., 34.);
      o = vec4(0., 0., 0., smoothstep(1., .35, length((z - vec2(1., 1.)) / vec2(25., 12.))) * .66) * open;
    } else if (kind == ${KIND.car}) {
      vec2 cell = vec2(uDark > .5 ? 2. : uRain > .5 ? 1. : 0., how.y);
      o = textureLod(uCars, (cell + clamp(e * .5 + .5, .01, .99)) / 3., 0.) * open;
    } else {                              // its headlights: two lamps, and what they throw on the road
      vec2 z = e * vec2(54., 34.) + vec2(-22., 14.);
      vec2 a = how.y < .5 ? vec2(-18.6, -5.4) : how.y < 1.5 ? vec2(-13., -.6) : vec2(-13.6, -3.2);
      vec2 b = how.y < .5 ? vec2(-1.2, -1.6) : how.y < 1.5 ? vec2(2.6, 1.6) : vec2(2.6, -2.6);
      float wet = 1. + uRain * .8, lamp = spot(z, a, vec2(2.)) + spot(z, b, vec2(2.)), glow = spot(z, a, vec2(7.5)) + spot(z, b, vec2(7.5));
      vec2 t = z - vec2(-24., 17.);
      t = vec2(dot(t, vec2(.76, -.65)), dot(t, vec2(.65, .76)));
      float road = exp(-pow(t.x / 20., 2.) - pow(t.y / 9.5, 2.));
      o = vec4(vec3(1., .93, .80) * (lamp * 1.3 + glow * .24) + vec3(1., .90, .70) * road * .30 * wet, lamp * .6) * open * how.z;
    }
  } else {                                // a gull: two wings that bend in the middle, and a body between them
    vec2 z = vec2(e.x + e.y * how.z * .5, e.y - e.x * how.z * .35);
    float x = abs(z.x), bend = x < .45 ? x * .95 : .4275 - (x - .45) * .42, y = z.y + how.y * bend, w = mix(.12, .035, smoothstep(.05, 1., x));
    float wing = smoothstep(w + px * .8, w - px * .8, abs(y)) * smoothstep(1., .9, x), body = smoothstep(1., .5, length((z - vec2(0., .05)) / vec2(.14, .20)));
    o = vec4(mix(tint.rgb, tint.rgb * .45, smoothstep(.80, .96, x) * .8) * (1. - .30 * smoothstep(-.02, .10, y)), 1.) * max(wing, body) * tint.a;
  }
}`;
