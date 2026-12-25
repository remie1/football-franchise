/**
 * What the graphics card runs to draw the League's table (TableScene.ts): the table itself, the threads of
 * light and the brass wires that lie on it, and the pieces that stand on it. Places are fractions of the
 * picture, sizes are fractions of its width.
 */
import { FLAT_GLSL } from "./flat.js";

/** How round a disc looks from here (1 is from straight above), how thick it is, and the lamp over the table. */
const NUMBERS = `const float ROUND = .865, THICK = .17;
const vec2 LAMP = vec2(.45, .4);`;

export const TABLE_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 s;
out vec4 o;

uniform sampler2D uSea, uCities, uA, uB, uClouds;     // where the black water is, and where the cities' lights are; the table now and in the light it is fading to; clouds, for the mist
uniform float uMix, uDark, uSun, uGrain, uRain, uDof, uDofAt, uLod, uWide, uCalm, uHotBy;   // uCalm: 0 when nothing is to move by itself
uniform vec4 uFlash, uHot;                            // lightning, where and how strong; the thing that is pointed at, its middle and how far it reaches
${FLAT_GLSL}
${NUMBERS}

// How far inside the table's edge a point is, in widths of the picture (below zero: outside), and which way is in.
vec3 edge(vec2 p) {
  vec2 P = vec2(p.x, p.y / uAspect);
  vec3 a = vec3(P.y - .0489, 0., 1.);
  vec3 l = vec3(dot(P - vec2(.06176, .0489), vec2(.8918, .4525)), .8918, .4525);
  vec3 r = vec3(dot(P - vec2(.93603, .0489), vec2(-.8959, .4442)), -.8959, .4442);
  if (l.x < a.x) a = l;
  if (r.x < a.x) a = r;
  return a;
}
vec3 pic(vec2 p, float l) {
  vec3 a = textureLod(uA, p, l).rgb;
  return uMix > 0. ? mix(a, textureLod(uB, p, l).rgb, uMix) : a;
}
// Mist, thick in the middle of the storm and torn at its edges.
float mist(vec2 p, float layer) {
  vec2 z = (p - vec2(.795, .47)) / vec2(.185, .44);
  z.x += .35 * z.y;
  float far = 1. - smoothstep(.25, 1.05, length(z) + .35 * (n2(p * vec2(9., 5.) + layer * 3. + uTime * .03) - .5));
  if (far <= 0.) return 0.;
  vec2 u = p * vec2(.62, .40) + vec2(.16, .22);
  float t = uTime * .0042;
  float a = textureLod(uClouds, u + vec2(t * .6, -t) + layer * .21, 1.).r;
  float b = textureLod(uClouds, u.yx * vec2(1.5, 1.2) + vec2(-t * 1.3, t * .7) + layer * .37, 1.).r;
  return far * smoothstep(.10, .80, a * .75 + b * .55);
}

void main() {
  vec2 q = uC + (s - .5) * uS, p = ground(q);
  float d = lie(p.y), one = 1. / uPic.x;
  vec3 e = edge(p), c = vec3(0.);
  float w = smoothstep(-one, one, e.x), turn = h2(gl_FragCoord.xy) * 6.2832;
  float coc = uDof * smoothstep(.02, .16, abs(d - uDofAt)), l = coc < .0004 ? uLod : max(uLod, log2(max(1., coc * uWide * .42)));

  if (w > 0.) {
    vec2 u = clamp(p, .0006, .9994);
    if (coc < .0004) c = pic(u, l);
    else {
      for (int i = 0; i < 12; i++) {
        float r = sqrt((float(i) + .5) / 12.), a = turn + float(i) * 2.39996;
        c += pic(clamp(u + vec2(cos(a), sin(a) * uAspect) * r * coc, .0006, .9994), l);
      }
      c /= 12.;
    }
    // The water is black lacquer. What it mirrors, the window above all, lies as far below the table as it stands above it, and slides on its own.
    float sea = textureLod(uSea, u, 1.).r;
    if (sea > .01 && u.x < .16 && coc < .0004) {
      vec2 m = clamp(at(q, d - .13), .0006, .9994);
      sea *= smoothstep(.5, 1., textureLod(uSea, m, 1.5).r) * smoothstep(.16, .12, u.x);
      c = mix(c, pic(m, l), sea * (1. - uDark));
    }
    float city = textureLod(uCities, u, 0.).r, lum = dot(c, vec3(.3, .6, .1));
    // The cities: points of light that are never quite still, with a little glow around them.
    c *= 1. + uCalm * .5 * twinkle(u * vec2(420., 236.)) * smoothstep(.45, .80, lum) * city;
    c += max(vec3(0.), pic(u, uLod + 3.5) - .30) * mix(.10, .38, uDark) * textureLod(uCities, u, 2.5).r;
    if (uHotBy > 0.) {
      vec2 z = (u - uHot.xy) * vec2(1., 1. / uAspect) / uHot.zw;
      c *= 1. + .42 * uHotBy * exp(-dot(z, z) * dot(z, z) * .9);
    }
  }
  if (w < 1.) {   // behind it is the workshop. What the table hides of that is not in the picture, so its edge is drawn on
    vec2 b = at(q, .17);
    b = at(q, .15 + .05 * b.y);
    vec3 f = edge(b);
    if (f.x > -.002) b -= f.yz * vec2(1., uAspect) * (f.x + .002);
    c = mix(pic(clamp(b, .0006, .9994), l), c, w);
  }

  // The lamp hangs on a long cord and is never quite still either.
  if (uCalm * uDark > 0.) {
    vec2 k = vec2(.42, .42 * uAspect), a = (p - LAMP) / k, b = (p - LAMP - vec2(.026 * sin(uTime * .62), .020 * sin(uTime * .47 + 1.))) / k;
    c *= 1. + uDark * .5 * (exp(-dot(b, b)) - exp(-dot(a, a)));
  }
  c *= 1. + (1. - uDark) * (1. - uRain) * (uSun - 1.);
  if (uRain > .01) {
    float g = dot(c, vec3(.3, .6, .1));
    c = mix(c, mix(c, vec3(g) * vec3(.94, .99, 1.06), .34) * mix(.74, .92, uDark), uRain);
    if (w > 0.) {
      c *= 1. - uRain * .55 * mist(p + vec2(.004, .018), 0.);      // its shadow
      for (int i = 0; i < 2; i++) {
        vec2 m = at(q, d + (i == 0 ? .014 : .040));
        float a = mist(m, float(i));
        if (a < .004) continue;
        float relief = clamp(1. + (a - mist(m + vec2(-.007, -.012), float(i))) * 1.7, .55, 1.5), z = length((m - uFlash.xy) * vec2(1., 1. / uAspect));
        vec3 lit = mix(vec3(.60, .635, .665), vec3(.20, .21, .235) + pic(clamp(m, .0006, .9994), uLod + 6.) * .75, uDark) * relief
                 + vec3(.62, .72, 1.) * uFlash.w * exp(-z * z / .0028) * relief * mix(.5, 1., uDark);
        c = mix(c, lit, a * uRain * (i == 0 ? .70 : .60));
      }
      vec2 f = (p - uFlash.xy) * vec2(1., 1. / uAspect);
      c += vec3(.5, .62, 1.) * uFlash.w * uRain * exp(-dot(f, f) / .012) * .05;
    }
  }
  c *= 1. - smoothstep(.985, 1.04, ground(q).y);
  vec2 v = s - .5;
  c *= 1. - dot(v, v) * .40;
  c += (h2(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * uGrain;
  o = vec4(c, 1.);
}`;

/** How many straight pieces a thread or a wire is bent from. */
export const BENDS = 40;

// A ribbon lies on the table, bent a little to one side. iHow: half as wide as it is, in 1600ths of the picture;
// how bright; 0 a thread of light, 1 a wire, 2 its shadow. iRun: how fast its light runs, from where, and how strongly.
export const RIBBON_VERTEX = `#version 300 es
precision highp float;
${FLAT_GLSL}
layout(location = 0) in vec4 iEnds;
layout(location = 1) in vec2 iMid;
layout(location = 2) in vec3 iHow;
layout(location = 3) in vec3 iColorA;
layout(location = 4) in vec3 iColorB;
layout(location = 5) in vec3 iRun;
uniform vec2 uSize;
out float t, v;
out vec4 tint;
flat out vec2 how;       // half as wide as it is, in pixels, and what it is
flat out vec3 flow;
vec2 point(float t) { return mix(mix(iEnds.xy, iMid, t), mix(iMid, iEnds.zw, t), t); }
void main() {
  t = float(gl_VertexID / 2) / ${BENDS}.;
  v = float(gl_VertexID % 2) * 2. - 1.;
  float w = max(iHow.x * uPic.x / 1600., iHow.z < .5 ? 2.5 : 1.);
  vec2 a = seen(point(t), 0.) * uSize, n = (seen(point(min(1., t + .02)), 0.) - seen(point(max(0., t - .02)), 0.)) * uSize;
  n = length(n) > 1e-4 ? normalize(n) : vec2(1., 0.);
  a += vec2(-n.y, n.x) * v * w;
  tint = vec4(mix(iColorA, iColorB, t), iHow.y);
  how = vec2(w, iHow.z);
  flow = iRun;
  gl_Position = vec4(a.x / uSize.x * 2., -a.y / uSize.y * 2., 0., 1.);
}`;

export const RIBBON_FRAGMENT = `#version 300 es
precision highp float;
in float t, v;
in vec4 tint;
flat in vec2 how;
flat in vec3 flow;
uniform float uTime, uDark;
out vec4 o;
void main() {
  float w = abs(v) * how.x;
  if (how.y > 1.5) { o = vec4(0., 0., 0., exp(-v * v * 3.) * tint.a); return; }
  if (how.y > .5) {
    float a = smoothstep(how.x, how.x - 1., w) * tint.a, k = 1. - v * v;
    o = vec4(tint.rgb * (.42 + .62 * k) + vec3(1., .86, .58) * pow(max(0., 1. - abs(v + .25)), 6.) * .55, 1.) * a;
    return;
  }
  float thin = how.x * .10, core = exp(-w * w / (thin * thin + .35)), glow = exp(-w * w / (how.x * how.x * .13)) * .36, ends = smoothstep(0., .07, t) * smoothstep(1., .93, t);
  vec3 c = tint.rgb * (core * .75 + glow) * ends;
  float solid = (core * .5 + glow * .7) * ends;
  if (flow.z > 0.) {                        // two lights run along it, one behind the other
    for (int i = 0; i < 2; i++) {
      float e = t - fract(uTime * flow.x + flow.y + float(i) * .5);
      if (e > .5) e -= 1.;
      float run = exp(-e * e / .00016) * 1.5 + (e < 0. ? exp(e / .08) * .8 : 0.);
      c += (tint.rgb * .7 + vec3(.40, .36, .28)) * run * (core + glow) * ends * flow.z;
    }
  }
  o = vec4(c * tint.a, solid * tint.a * mix(.75, .30, uDark));
}`;

// What stands on the table: a square for each piece, as large as the piece and its thickness need.
// iAt: where its middle is, half as wide as it is, and how high it is lifted.
// iHow: what it is (0 a shadow, 1 a ball, 2 a disc); its cell in the sheet of logos; whether it is your own; its mood.
export const THING_VERTEX = `#version 300 es
precision highp float;
${FLAT_GLSL}
${NUMBERS}
layout(location = 0) in vec4 iAt;
layout(location = 1) in vec4 iHow;
out vec2 e;
flat out vec4 where_, how;
flat out float px;       // one pixel of the screen, in halves of the piece's width
void main() {
  vec2 k = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.;
  int kind = int(iHow.x + .5);
  float r = iAt.z, up = iAt.w;
  e = kind == 0 ? k * 2.4 : k * 1.12;
  if (kind == 2) e.y = k.y > 0. ? 1.12 + THICK / ROUND : -1.12;
  float tall = kind == 2 || kind == 0 ? ROUND + .06 * up : 1.;
  vec2 p = iAt.xy + vec2(e.x, e.y * tall * uAspect) * r - vec2(0., kind == 0 ? 0. : up * r * .42 * uAspect);
  where_ = iAt;
  how = iHow;
  px = 1. / max(1., r * uPic.x * (1. + uK * (lie(iAt.y) - uRest)));
  vec2 a = seen(p, kind == 0 ? 0. : up * .012);
  gl_Position = vec4(a.x * 2., -a.y * 2., 0., 1.);
}`;

export const THING_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 e;
flat in vec4 where_, how;
flat in float px;
out vec4 o;
uniform sampler2D uCoins;
uniform float uDark, uRain;
uniform vec4 uFlash;
${NUMBERS}
float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float bump(float x, float m, float w) { x = (x - m) / w; return exp(-x * x); }
float gray(vec3 c) { return dot(c, vec3(.3, .6, .1)); }

// How strong the light is here, its color, and where it comes from.
vec3 light(vec2 p) {
  vec2 z = (p - LAMP) / vec2(.50, .62);
  vec3 night = vec3(1., .90, .755) * (.60 + .50 * exp(-dot(z, z))), day = vec3(.985, 1., 1.025) * (1.02 - .20 * p.x) * mix(1., .76, uRain);
  return mix(day, night, uDark);
}
vec3 from(vec2 p) { return normalize(mix(vec3(-.62, -.62, .70), vec3((LAMP - p) * vec2(1., .56), .34), uDark)); }

// A disc: a band of brass for its side, and a face with a rounded brass rim and the logo fired into enamel.
// A disc whose team lost loses color, light and shine; one whose team won turns toward gold.
vec4 coin() {
  float up = where_.w, T = THICK, R = ROUND + .06 * up, r = length(e), Y = e.y * R, low = length(vec2(e.x, (Y - T) / R));
  float sd = Y < 0. ? r - 1. : Y < T ? abs(e.x) - 1. : low - 1., aa = px * .8, body = 1. - smoothstep(-aa, aa, sd);
  if (body <= 0.) return vec4(0.);
  vec3 L = from(where_.xy), I = light(where_.xy), H = normalize(L + vec3(0., .42, .91)), c;
  vec2 dir = e / max(r, .001);
  float you = how.z, mood = how.w, dull = clamp(-mood, 0., 1.6), won = clamp(mood, 0., 1.), gloss = max(0., 1. - .6 * dull);
  vec3 brass = mix(vec3(.70, .505, .265), vec3(.86, .62, .29), max(you, won)) * (1. - .28 * dull);

  // The side: bright under its upper edge and dark where it meets the table.
  float x = clamp(e.x, -1., 1.), deep = clamp((Y - R * sqrt(max(0., 1. - x * x))) / T, 0., 1.), ridges = 1. + .13 * sin(asin(x) * 88.) * smoothstep(.045, .018, px);
  vec3 side = brass * (.30 + .34 * bump(x, L.x * .7, .42) + .20 * bump(x, .62, .16)) * mix(1.25, .42, deep) * ridges
            + vec3(1., .86, .60) * (.26 * bump(x, L.x * .7 - .02, .09) + .10 * bump(x, .66, .05)) * (1. - deep) * gloss;

  // The face: the rim, rounded, and enamel inside it.
  const float IN = .895;
  float b = (r - (IN + 1.) * .5) / ((1. - IN) * .5);
  vec3 n = normalize(vec3(dir * b * 1.05, 1.));
  float sheen = pow(max(dot(n, H), 0.), 26.), turned = atan(dir.y, dir.x);
  vec3 rim = brass * (.36 + .72 * max(dot(n, L), 0.) + .16 * cos(turned * 2. + 1.1)) + vec3(1., .90, .68) * (sheen * .85 + .10 * pow(max(0., cos(turned * 2. - 2.6)), 6.)) * gloss;
  vec3 enamel = vec3(.905, .875, .815);
  vec2 u = e * .625;
  if (max(abs(u.x), abs(u.y)) < .498) {
    float i = how.y;
    vec4 g = textureGrad(uCoins, (vec2(mod(i, 8.), floor(i / 8.)) + .5 + u) / vec2(8., 4.), dFdx(e) * .625 / vec2(8., 4.), dFdy(e) * .625 / vec2(8., 4.));
    enamel = enamel * (1. - g.a) + g.rgb;
  }
  enamel = mix(enamel, vec3(gray(enamel)), min(.45 * dull, .7)) * (1. - .34 * dull);
  enamel *= .80 + .24 * max(dot(normalize(vec3(e * .10, 1.)), L), 0.);
  enamel *= 1. - .30 * smoothstep(IN - .075, IN, r) - .16 * bump(dot(dir, L.xy) * r, .84, .10);   // the rim's own shadow, and enamel that runs up to it
  vec2 z = e - L.xy * .62;
  float shine = exp(-dot(z, z) * 3.1) * .155 + smoothstep(.10, .0, abs(length(e - L.xy * .10) - .80)) * max(0., dot(dir, normalize(L.xy + .001))) * .10;
  enamel += shine * gloss * (1. + .10 * h2(floor(e * 90.)));

  c = mix(enamel, rim, smoothstep(IN - aa, IN + aa, r));
  c *= 1. - .45 * bump(r, IN, .012 + aa);
  c = mix(side, c, 1. - smoothstep(1. - aa, 1. + aa, r));
  c *= I * (1. + .20 * up + .10 * you) * (1. + .14 * won);
  float near = length((where_.xy - uFlash.xy) * vec2(1., .56));
  c += c * vec3(.55, .68, 1.) * uFlash.w * uRain * exp(-near * near / .010) * .7;
  return vec4(c, 1.) * body;
}
// Its shadow: tight and dark where it touches, wide and soft when it is lifted. Under your own disc the table
// glows, and faintly under a winner's.
vec4 shade() {
  float up = where_.w, ring = max(how.z, .4 * clamp(how.w, 0., 1.));
  vec2 L = from(where_.xy).xy, p = vec2(e.x, e.y * ROUND - THICK * .72) + L * (.13 + .55 * up);
  float r = length(p / vec2(1., ROUND)), a = smoothstep(1.42 + .62 * up, .74 - .35 * up, r) * (.86 - .36 * up);
  r = length(vec2(e.x, e.y * ROUND - THICK) / vec2(1., ROUND));
  a = max(a, smoothstep(1.20, .94, r) * .92 * (1. - up));
  a = max(a, exp(-r * r * .62) * .55 * (1. - .5 * up));
  float g = ring * (bump(r, 1.02, .20) * .62 + exp(-r * r * .75) * .30) * mix(.55, 1., uDark);
  return vec4(vec3(1., .70, .33) * g, a * (1. - .35 * ring));
}
// A brass ball on a pin, where a disc stands away from its city.
vec4 ball() {
  float r = length(e);
  if (r > 1.) return vec4(0.);
  vec3 n = vec3(e, sqrt(max(0., 1. - r * r))), L = from(where_.xy);
  float h = pow(max(dot(n, normalize(L + vec3(0., .42, .91))), 0.), 38.);
  return vec4((vec3(.80, .57, .28) * (.28 + .85 * max(dot(n, L), 0.)) + h * .95) * light(where_.xy), 1.) * (1. - smoothstep(1. - px * 1.5, 1., r));
}
void main() {
  int kind = int(how.x + .5);
  o = kind == 0 ? shade() : kind == 1 ? ball() : coin();
}`;
