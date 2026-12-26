/**
 * What the graphics card runs to draw a room (LivingScene.ts). The room is one flat picture and a map
 * of how near every point of it is, so the camera can move a little and near things slide over far ones.
 * Places in a picture are fractions of it: x from the left, y from the top. Nearness is 1 / distance.
 */

/** One triangle that covers the screen. */
export const ROOM_VERTEX = `#version 300 es
out vec2 s;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  s = vec2(p.x * .5 + .5, .5 - p.y * .5);
  gl_Position = vec4(p, 0., 1.);
}`;

/** Noise, a point on a flat thing through its matrix, and whether it is on it. */
export const NOISE_GLSL = `float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
vec2 on(mat3 m, vec2 p) { vec3 h = m * vec3(p, 1.); return h.xy / h.z; }
bool within(vec2 u) { return all(greaterThan(u, vec2(0.))) && all(lessThan(u, vec2(1.))); }
`;

/** The camera of a room: \`uView\`, \`uFocus\`, \`uK\`, \`uRest\`, \`uPic\` and \`uNear\` are the program's own. */
export const CAMERA_GLSL = `// The point of the picture seen along the line of sight q, for a surface of nearness d.
vec2 at(vec2 q, float d) { float k = d - uRest; return (q - (uView - uFocus * uK) * k) / (1. + uK * k); }
float near(vec2 p) { return textureLod(uNear, clamp(p, 0., 1.), 0.).r; }

// Where that line meets the room: walk from near to far, stop at the first surface, then close in on it.
vec3 meet(vec2 q) {
  const float HI = .56, LO = .2;
  float run = length((at(q, HI) - at(q, LO)) * uPic);
  int n = int(clamp(run / 12., 4., 24.));
  float st = (HI - LO) / float(n), lo = LO, hi = LO + st;
  for (int i = 1; i <= n; i++) {
    float d = HI - st * float(i);
    if (near(at(q, d)) >= d) { lo = d; hi = d + st; break; }
  }
  for (int i = 0; i < 8; i++) { float m = (hi + lo) * .5; if (near(at(q, m)) >= m) lo = m; else hi = m; }
  return vec3(at(q, lo), lo);
}
`;

/** Rain on glass: the streams that run down it and the drops that sit on it, by \`uTime\`. */
export const RAIN_GLSL = `// Water on a pane a few steps away. xy: how it bends the view. z: how much lighter or darker it makes it. w: how much of it there is.
vec4 rivers(vec2 u, float n, float seed) {                // thin streams that wander down the glass, with drops running in them
  float col = floor(u.x * n), r = h1(col + seed), r2 = h1(col * 1.7 + seed + 3.);
  if (r2 < .42) return vec4(0.);
  float w = (.07 + .09 * r) / n, path = (col + .5 + .26 * sin(u.y * 4.3 + r * 20.) + .10 * sin(u.y * 12. + r * 50.)) / n;
  float e = (u.x - path) / w, band = exp(-e * e);
  float flow = .25 + .75 * smoothstep(.25, .85, n1(u.y * 5. - uTime * (1.1 + 1.8 * r) + r * 40.));
  vec4 stream = vec4(e * band * flow * .006, 0., band * flow * (.030 - .055 * e), band * flow);
  float ph = uTime * (.05 + .09 * r2) + r * 7., t = fract(ph), y = 1.3 * (t + .05 * sin(t * 27. + r * 6.) * (1. - t)) - .15;   // a drop hangs, then lets go
  vec2 d = vec2(e * .62, (u.y - y) / (w * 3.4));
  float b = exp(-dot(d, d) * 1.3), tail = (1. - smoothstep(0., .34, y - u.y)) * step(u.y, y) * exp(-e * e * 2.);
  return stream + vec4(d.x * b * .012, d.y * b * .013, b * (.05 + .22 * d.y) + tail * .035, b + tail);
}
float specks(vec2 u, float n, float seed) {               // the small drops that gather, sit and dry
  vec2 g = floor(u * n), f = fract(u * n) - .5;
  float r = h2(g + seed), life = fract(uTime * (.04 + .05 * h2(g + seed + 4.)) + r), size = .10 + .26 * h2(g + seed + 3.) * h2(g + seed + 5.);
  vec2 c = (vec2(h2(g + seed + 1.), h2(g + seed + 2.)) - .5) * .5, e = (f - c) / size;
  return exp(-dot(e, e) * 1.6) * step(.45, h2(g + seed + 6.)) * smoothstep(0., .1, life) * (1. - smoothstep(.6, 1., life)) * (.08 + .30 * e.y);
}
`;

export const ROOM_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 s;
out vec4 o;

uniform sampler2D uNear, uGlass, uDesk;                   // how near every point is; where the window glass is; where the desk is
uniform sampler2D uRoomA, uRoomB, uThingA, uThingB;       // the room, and the things cut out of it, now and in the light they are fading to
uniform sampler2D uOutA, uOutA2, uOutB, uOutB2;           // the view now and next: a still, and its moving version
uniform sampler2D uTv, uInk, uBoard;                      // what is on the television, the desk calendar and the whiteboard
uniform mat3 uWinM, uTvM, uInkM, uBoardM, uTvBack;        // from the picture onto each of those flat things (uTvBack: onto the television's reflection)
uniform float uRoomMix, uOutMix, uMoveA, uMoveB;          // how far each fade is along
uniform float uDark, uRain, uSun, uTime, uGrain;          // how much of the night and the rain there is; the sun, which dims as clouds pass
uniform float uK, uRest, uDof, uDofAt;                    // the camera: how far it has walked in, the nearness that stands still, how out of focus the rest is, and what is sharp
uniform float uAspect, uWinA, uOutNear, uRoomWide, uLod, uOutLod;
uniform vec2 uView, uFocus, uC, uS, uPic;                 // the camera's sway; the point it walks to; the middle and the size of what the screen shows; the picture's size on the screen
uniform vec4 uBox, uAtlas, uLamp, uTvLight;               // the part of the picture the view fills; where the cut-out things lie; the lamp's and the television's glow
uniform vec3 uLampBack, uSides[3];                        // the lamp's reflection; the desk's far, right and left sides as lines, above zero inside it
uniform int uCount, uTable;
uniform vec4 uAt[4], uTilt[4];                            // each thing, far to near: its box; its nearness (x + y*px + z*py, at most w)
float gSoft;                                              // how small a copy of a picture is enough where things are out of focus

${NOISE_GLSL}float light(vec3 c) { return dot(c, vec3(.3, .6, .1)); }

${CAMERA_GLSL}
vec3 room(vec2 p, float l) {
  vec3 a = textureLod(uRoomA, p, l).rgb;
  return uRoomMix > 0. ? mix(a, textureLod(uRoomB, p, l).rgb, uRoomMix) : a;
}
// Print on something white: white is bare paper, and ink darkens it.
vec3 printed(vec3 c, sampler2D page, mat3 m, vec2 p, vec2 dx, vec2 dy) {
  vec2 u = on(m, p);
  return within(u) ? c * textureGrad(page, u, on(m, p + dx) - u, on(m, p + dy) - u).rgb : c;
}
// The picture itself, with what is written on the desk calendar and the whiteboard, and a live picture on the television.
vec3 paint(vec2 p) {
  float l = max(uLod, gSoft), w = exp2(l - uLod);
  vec2 dx = vec2(w / uPic.x, 0.), dy = vec2(0., w / uPic.y), u = on(uTvM, p);
  vec3 a = printed(printed(room(p, l), uInk, uInkM, p, dx, dy), uBoard, uBoardM, p, dx, dy);
  if (within(u)) a = a * .7 + textureGrad(uTv, u, on(uTvM, p + dx) - u, on(uTvM, p + dy) - u).rgb * mix(.80, .94, uDark);
  return a;
}
// The floor goes on under the desk. The picture does not show it there, so it is the floor beside the desk, mirrored at the desk's edge.
vec2 under(vec2 p) {
  vec2 P = vec2(p.x, p.y / uAspect), n = vec2(0.);
  float best = 1e3;
  for (int i = 0; i < 3; i++) { float inside = dot(uSides[i], vec3(P, 1.)); if (inside < best) { best = inside; n = uSides[i].xy; } }
  if (best <= -.001) return p;
  P -= n * (2. * best + .002);
  return clamp(vec2(P.x, P.y * uAspect), 0., 1.);
}
vec3 outside(vec2 v, float soft) {
  v = clamp(v, .001, .999);
  float l = max(uOutLod + soft, gSoft);
  vec3 a = textureLod(uOutA, v, l).rgb;
  if (uMoveA > 0.) a = mix(a, textureLod(uOutA2, v, l).rgb, uMoveA);
  if (uOutMix > 0.) {
    vec3 b = textureLod(uOutB, v, l).rgb;
    if (uMoveB > 0.) b = mix(b, textureLod(uOutB2, v, l).rgb, uMoveB);
    a = mix(a, b, uOutMix);
  }
  return a;
}

${RAIN_GLSL}float fall(vec2 u, float layer) {                         // rain in the air
  float dens = 40. + 46. * layer, x = u.x * dens * uWinA * .42 + u.y * 3., col = floor(x), sp = 1.5 + h1(col + layer * 17.) * .7;
  float y = fract(u.y * .6 - uTime * sp + h1(col * 3.1 + layer));
  return smoothstep(.80, 1., y) * (1. - smoothstep(.05, .26, abs(fract(x) - .5))) * (.5 - .12 * layer) * step(.35, h1(col * 1.7 + layer * 5.));
}

vec3 throughGlass(vec2 q, vec2 p) {
  vec2 v = (at(q, uOutNear) - uBox.xy) / uBox.zw, u = on(uWinM, p), a = vec2(u.x * uWinA, u.y);
  vec3 c;
  if (uRain > .01) {
    vec4 w = rivers(a, 6., 1.) + rivers(a + 3.7, 10., 5.) + rivers(a + 8.1, 17., 9.) * .7;
    float dots = specks(a, 34., 0.) + specks(a + 5.3, 58., 7.) * .8;
    c = outside(v + w.xy * uRain, uRain * (.8 + 3.2 * min(1., w.w)));                                       // a stream is a lens: what it shows is small and smeared
    c = mix(c, vec3(.60, .63, .65) * mix(1., .15, uDark), uRain * (.06 + .12 * smoothstep(.62, .05, v.y))); // the far stands sink into the rain
    c = mix(c, vec3(light(c)), uRain * (1. - uDark) * .16);
    c += uRain * (w.z + dots) * mix(.85, .42, uDark) * (.35 + light(c));
    c += uRain * (fall(v, 0.) + fall(v, 1.) + fall(v, 2.)) * mix(.21, .09, uDark);
  } else c = outside(v, 0.);
  // The glass itself: dust that thickens toward each pane's edge, and at night the lamp and the television thrown back.
  float edge = 1. - textureLod(uGlass, p, 5.).r, dust = edge * .16 + .045 * n1(a.x * 31. + n1(a.y * 9.) * 3.) * n1(a.y * 17. + a.x * 6.);
  c = mix(c, vec3(.80, .77, .70) * mix(1., .16, uDark), dust * (1. - .5 * uRain));
  if (uDark > .01) {
    vec2 r = .5 + (at(q, uLampBack.x) - .5) * uLampBack.y, w = (r - uAtlas.xy) / uAtlas.zw, t = on(uTvBack, at(q, uLampBack.x));
    vec4 l = within(w) && r.x > uLampBack.z ? textureLod(uThingA, w, 4.4) : vec4(0.);
    vec3 b = within(t) ? textureLod(uTv, t, 3.5).rgb : vec3(0.);
    c += uDark * (l.rgb * .24 + b * .10);
  }
  return c;
}
vec3 look(vec2 p, vec2 q) {
  vec3 c = paint(under(p));
  float glass = textureLod(uGlass, p, 0.).r;
  return glass > .004 ? mix(c, throughGlass(q, p), glass) : c;
}

// How far out of focus a surface of nearness d is.
float blur(float d) { return uDof * smoothstep(.05, .55, abs(d - uDofAt)); }
float softer(float c) { return c < .0004 ? 0. : max(0., log2(c * uRoomWide * .34)); }
bool boxed(vec4 b, vec2 p, float more) { return all(greaterThan(p, b.xy - more)) && all(lessThan(p, b.zw + more)); }
vec4 cut(int i, vec2 p) {
  if (i == uTable) { float m = textureLod(uDesk, p, max(0., gSoft - .5)).r; return m > 0. ? vec4(paint(p) * m, m) : vec4(0.); }
  vec2 u = (p - uAtlas.xy) / uAtlas.zw;
  if (!within(u)) return vec4(0.);
  float l = max(uLod, gSoft);
  vec4 a = textureLod(uThingA, u, l);
  return uRoomMix > 0. ? mix(a, textureLod(uThingB, u, l), uRoomMix) : a;
}
// A thing that stands in front of the room: where the line of sight meets its own plane.
vec4 thing(int i, vec2 q, float turn) {
  vec4 b = uAt[i], t = uTilt[i];
  float B = 1. + uK * (uRest - t.x) + dot(t.yz, uView - uFocus * uK), C = uRest - t.x - dot(t.yz, q), D = B * B - 4. * uK * C;
  if (D < 0. || B <= 0.) return vec4(0.);
  float d = min(uRest - 2. * C / (B + sqrt(D)), t.w), c = blur(d);
  vec2 p = at(q, d);
  if (!boxed(b, p, c * 1.8)) return vec4(0.);
  gSoft = softer(c);
  if (c < .0004) return boxed(b, p, 0.) ? cut(i, p) : vec4(0.);
  vec4 sum = vec4(0.);
  for (int k = 0; k < 24; k++) {
    float r = sqrt((float(k) + .5) / 24.), a = turn + float(k) * 2.39996;
    vec2 e = p + vec2(cos(a), sin(a) * uAspect) * r * c;
    if (boxed(b, e, 0.)) sum += cut(i, e);
  }
  return sum / 24.;
}

void main() {
  vec2 q = uC + (s - .5) * uS;
  vec3 hit = meet(q), c;
  vec2 p = clamp(hit.xy, 0., 1.);
  float d = hit.z, turn = h2(gl_FragCoord.xy) * 6.2832, coc = blur(d);
  gSoft = softer(coc);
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
  for (int i = 0; i < uCount; i++) { vec4 f = thing(i, q, turn); c = c * (1. - f.a) + f.rgb; }

  float lum = light(c);
  c *= 1. + (1. - uDark) * (1. - uRain) * (uSun - 1.) * smoothstep(.12, .7, lum);
  if (uLamp.w > 0.) {                                     // the lamp flickers a little
    float f = length((p - uLamp.xy) * vec2(1., 1. / uAspect)) / uLamp.z;
    c *= 1. + uLamp.w * mix(.35, 1., uDark) * exp(-f * f) * (n1(uTime * 7.) * .6 + n1(uTime * 1.3) * .4 - .5);
  }
  if (uTvLight.w > 0. && !within(on(uTvM, p))) {          // the television lights what is around it
    float f = length((p - uTvLight.xy) * vec2(1., 1. / uAspect)) / uTvLight.z;
    c += textureLod(uTv, vec2(.5), 9.).rgb * uTvLight.w * mix(.10, 1., uDark) * exp(-f * f) * (.12 + lum) * 2.;
  }
  c *= (1. - smoothstep(0., .03, hit.y - 1.)) * (1. - smoothstep(0., .05, -hit.y));   // below and above the picture (on a phone) it is dark
  vec2 v = s - .5;
  c *= 1. - dot(v, v) * .42;
  c += (h2(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * uGrain;
  o = vec4(c, 1.);
}`;

/** Dust in the light that falls into the room: each point drifts on its own. */
export const DUST_VERTEX = `#version 300 es
precision highp float;
uniform float uTime, uAmount, uPx;
uniform vec2 uC, uS, uView;
uniform vec4 uBeam;
out float a;
float h(float n) { return fract(sin(n * 91.345) * 47453.5453); }
void main() {
  float i = float(gl_VertexID), z = h(i + .3);
  vec2 v = vec2(h(i) - .5, h(i + .7) - .5) * .02 + vec2(.004, -.003);
  vec2 r = fract(vec2(h(i + 1.1), h(i + 2.3)) + v * uTime * (.4 + z) + vec2(sin(uTime * .21 + i), cos(uTime * .17 + i * 1.7)) * .012);
  vec2 p = uBeam.xy + (r - .5) * uBeam.zw + uView * (z - .2) * 1.6, s = (p - uC) / uS + .5, e = abs(r - .5) * 2.;
  a = uAmount * (1. - smoothstep(.5, 1., max(e.x, e.y))) * (.25 + .75 * h(i + 5.)) * (.55 + .45 * sin(uTime * (.6 + z) + i));
  gl_PointSize = uPx * (1.2 + z * z * 4.6);
  gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., 0., 1.);
}`;
export const DUST_FRAGMENT = `#version 300 es
precision highp float;
in float a;
out vec4 o;
void main() {
  float k = (1. - smoothstep(.1, 1., length(gl_PointCoord - .5) * 2.)) * a;
  o = vec4(vec3(1., .95, .86) * k, k);
}`;
