/**
 * The players' own body and how it is drawn: a real model made light, with what it lost (folds, pads, laces, his face) kept in
 * three pictures of his skin. The officials still wear the plain body (`MAN_AT`, `MAN` in shaders.ts).
 */
import { HEAD, LIGHT, ROW } from "./shaders.js";

export const PLAYER_AT = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
` + ROW + `
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aAbout;                 // what he turns about here when two bones disagree
layout(location = 3) in vec2 aSpot;
layout(location = 4) in uvec4 aBone;
layout(location = 5) in vec4 aShare;
layout(location = 6) in uint aPiece;
uniform sampler2D uMen;
uniform mat3x4 uView;
uniform mat4 uToSun;
uniform vec2 uSize, uNearFar;
uniform bool uFromSun;
uniform int uFirst;
out vec3 vRest, vRestNormal, vPos;
out vec4 vTurn;
out vec2 vSpot;
flat out int vPiece, vMan;

const int SKIN = 1, JERSEY = 2, PANTS = 3, ARM = 4, SOCK = 6;
vec4 at(int column) { return texelFetch(uMen, ivec2(column, uFirst + gl_InstanceID), 0); }
vec3 turned(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }

void main() {
  int piece = int(aPiece);
  // the model weighs 228 pounds, and a man's girth counts from 205
  float girth = at(CLOTHES + 2).a - .0095, share = piece == JERSEY ? 1. : piece == PANTS ? 1. + .5 * smoothstep(.62, .80, aPos.z) * smoothstep(1.0, .9, aPos.z) : piece == ARM || piece == SOCK ? .5 : piece == SKIN && aPos.z < 1.5 ? .5 : 0.;
  float belly = girth > 0. && (piece == JERSEY || piece == PANTS) ? smoothstep(.32, .0, abs(aPos.z - 1.10)) * smoothstep(-.12, .10, aPos.y) : 0.;
  vec3 p = aPos + aNormal * girth * (share + belly * 1.4);

  vec4 first = at(TURNS + int(aBone.x)), q = first * aShare.x;
  vec3 about = vec3(0.);
  for (int i = 0; i < 4; i++) {
    if (aShare[i] == 0.) continue;
    int b = int(aBone[i]);
    if (i > 0) { vec4 t = at(TURNS + b); q += (dot(t, first) < 0. ? -aShare[i] : aShare[i]) * t; }
    vec4 a = vec4(aAbout, 1.);
    about += aShare[i] * vec3(dot(at(b * 3), a), dot(at(b * 3 + 1), a), dot(at(b * 3 + 2), a));
  }
  q = normalize(q);
  vPos = about + turned(q, p - aAbout) * at(REST).x;
  vTurn = q;
  vRest = aPos;
  vRestNormal = aNormal;
  vSpot = aSpot;
  vPiece = piece;
  vMan = uFirst + gl_InstanceID;
  if (uFromSun) { gl_Position = uToSun * vec4(vPos, 1.); return; }
  vec3 s = vec4(vPos, 1.) * uView;
  float a = uNearFar.x, z = uNearFar.y;
  gl_Position = vec4(2. * s.x / uSize.x - s.z, s.z - 2. * s.y / uSize.y, ((z + a) * s.z - 2. * z * a) / (z - a), s.z);
}`;

export const PLAYER = HEAD + LIGHT + ROW + `
in vec3 vRest, vRestNormal, vPos;
in vec4 vTurn;
in vec2 vSpot;
flat in int vPiece, vMan;
out vec4 color;
uniform sampler2D uMen, uDigits, uMarks, uShape, uLook, uWear, uNames;
uniform vec3 uEye, uAcross;
uniform float uHaze, uDeep, uNamed;

vec4 at(int column) { return texelFetch(uMen, ivec2(column, vMan), 0); }
vec3 turned(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float bar(float x, float middle, float half_, float soft) { return smoothstep(half_ + soft, half_ - soft, abs(x - middle)); }

const int HELMET = 0, SKIN = 1, JERSEY = 2, PANTS = 3, ARM = 4, GLOVE = 5, SOCK = 6, SHOE = 7, MASK = 8;

/** What a smooth thing mirrors out here: the evening sky, the dark ring of the stands under it, the grass. */
vec3 around(vec3 d, float blur) {
  float up = d.z, soft = .06 + blur * .7;
  vec3 stands = mix(vec3(.030, .030, .034), vec3(.10, .085, .065), smoothstep(-.4, .8, -dot(d.xy, uSunTo.xy)));
  vec3 sky = mix(vec3(.62, .56, .48), vec3(.30, .38, .50), smoothstep(.25, .8, up)) * (1. + 1.3 * pow(max(dot(d, uSunTo), 0.), 5.));
  vec3 c = mix(uGrass * 1.3, stands, smoothstep(-soft, soft, up));
  return mix(c, sky, smoothstep(.30 - soft, .30 + soft, up));
}

void main() {
  // the blades in front of his shoes: how high they stand here, and how far up its blade this spot is
  float tip = 2.;
  if (uDeep > 0. && vPos.z < .06) {
    if (vPos.z < .003 * uDeep) discard;
    float x = dot(vPos, uAcross) * 330. + vPos.z * 60. * sin(dot(vPos, uAcross) * 37.), a = noise(vec2(x, 3.)), b = noise(vec2(x * .57 + 7., 9.));
    tip = vPos.z / (.032 * uDeep * (.12 + max(a * a * a, b * b) * 1.15 + .25 * noise(vec2(x * .06, 5.))));
  }
  vec4 helmet = at(CLOTHES), jersey = at(CLOTHES + 1), pants = at(CLOTHES + 2), trim = at(CLOTHES + 3), digits = at(CLOTHES + 4), wears = at(CLOTHES + 5);
  vec3 r = vRest, rn = normalize(vRestNormal);
  float number = jersey.a, soft = fwidth(vRest.z) * .7 + .0008;
  vec3 look = texture(uLook, vSpot).rgb * 2., wear = texture(uWear, vSpot).rgb, shape = texture(uShape, vSpot).rgb * 2. - 1.;
  float even = clamp(length(shape), .2, 1.);
  vec3 n = normalize(turned(normalize(vTurn), shape));
  vec3 plain = look;
  vec3 skin = mix(vec3(.545, .345, .245), vec3(.075, .038, .024), trim.a);
  look = min(look, 1. + (look - 1.) * .55);               // the light that is baked into his own picture, pressed
  vec2 dx = vec2(dFdx(r.x), dFdx(r.z)), dy = vec2(dFdy(r.x), dFdy(r.z));

  // what each piece is made of: its color, how rough it is, how much it mirrors, how much light goes round into the shade (cloth, skin)
  vec3 c = vec3(.5), sheen = vec3(0.);
  float rough = .8, mirror = .035, wrap = 0.;

  if (vPiece == HELMET) {
    c = helmet.rgb * min(look.r, 1.);
    rough = .20;
    mirror = .05;
    c = mix(c, trim.rgb, bar(r.x, 0., .017, soft) * step(1.72, r.z) * helmet.a);
    // his team's mark on both sides; one that looks ahead does so on both
    if (abs(rn.x) > .4 && r.z > 1.62) {
      float ahead = rn.x > 0. || digits.a > .5 ? 1. : -1.;
      vec2 u = vec2((r.y + .030) * ahead, 1.752 - r.z) / .132 + .5;
      if (all(greaterThan(u, vec2(0.))) && all(lessThan(u, vec2(1.)))) { vec4 t = texture(uMarks, vec2((u.x + wears.r) * .5, u.y)); c = mix(c, toLight(t.rgb / max(t.a, .01)), t.a); }
    }
  } else if (vPiece == MASK) {
    c = (digits.rgb * .50 + .03) * look;
    rough = .38;
    mirror = .05;
  } else if (vPiece == SKIN || (vPiece == ARM && wears.g < .5)) {
    c = skin * look;
    rough = .46;
    mirror = .028;
    wrap = .35;
  } else if (vPiece == ARM) {
    c = mix(vec3(.62), vec3(.02), step(.75, wears.g));
    rough = .62;
    sheen = vec3(.05);
  } else if (vPiece == JERSEY) {
    c = jersey.rgb;
    rough = .74;
    mirror = .028;
    sheen = c * .28 + .004;
    // numbers in front and on the back, stripes on the sleeves
    float back = r.y < 0. ? 1. : -1., middle = back > 0. ? 1.312 : 1.318;
    vec2 box = back > 0. ? vec2(.300, .245) : vec2(.250, .200), u = vec2(r.x * back / box.x + .5, .5 - (r.z - middle) / box.y);
    if (abs(rn.y) > .30 && abs(r.x) < .19 && all(greaterThan(u, vec2(0.))) && all(lessThan(u, vec2(1.)))) {
      bool two = number >= 10.;
      float x = two ? u.x * 2. : u.x * 2. - .5;
      if (x >= 0. && x < 2. && (two || x < 1.)) {
        float digit = two && x < 1. ? floor(number / 10.) : mod(number, 10.);
        vec2 per = vec2(.2 / box.x, 1. / box.y);
        vec4 t = textureGrad(uDigits, vec2((digit + clamp(fract(x), .01, .99)) / 10., u.y), dx * per, dy * per);
        c = mix(mix(c, trim.rgb, t.g), digits.rgb, t.r);
      }
    }
    // his name over it
    float name = at(REST).z;
    vec2 v = vec2(r.x / .345 + .5, .5 - (r.z - 1.470) / .0575);
    if (back > 0. && name >= 0. && rn.y < -.2 && all(greaterThan(v, vec2(0.))) && all(lessThan(v, vec2(1.)))) {
      vec2 per = vec2(1. / .345, 1. / .0575 / uNamed);
      c = mix(c, digits.rgb, textureGrad(uNames, vec2(v.x, (name + clamp(v.y, .02, .98)) / uNamed), dx * per, dy * per).r);
    }
    float down = dot(vec3(abs(r.x), r.y, r.z) - vec3(.205, -.012, 1.455), vec3(.61566, 0., -.78801));     // along his arm, from the shoulder
    if (abs(r.x) > .2) {
      c = mix(c, digits.rgb, bar(down, .052, .008, soft) + bar(down, .094, .008, soft));
      c = mix(c, trim.rgb, bar(down, .073, .0085, soft));
    }
    c *= look;
  } else if (vPiece == PANTS) {
    rough = .52;
    sheen = vec3(.02);
    float t = clamp((.945 - r.z) / .43, 0., 1.);
    vec2 axis = mix(vec2(.098, 0.), vec2(.128, .012), t), o = vec2(abs(r.x), r.y) - axis;
    float seam = step(0., o.x);
    c = mix(pants.rgb, trim.rgb, bar(o.y, 0., .021, soft) * seam);
    c = mix(c, jersey.rgb, bar(o.y, 0., .008, soft) * seam) * look;
  } else if (vPiece == GLOVE) {
    c = (wears.b > .5 ? vec3(.022) : vec3(.62)) * look;
    rough = .50;
    sheen = vec3(.03);
  } else if (vPiece == SOCK) {
    c = (r.z > .27 ? (jersey.r > .5 ? trim.rgb : jersey.rgb * .95 + .01) : vec3(.62)) * look;
    rough = .85;
    sheen = vec3(.03);
  } else if (vPiece == SHOE) {
    bool dark = wears.a > .5;
    c = mix(vec3(.035), dark ? vec3(.022) : vec3(.60), smoothstep(.016, .024, r.z)) * (dark ? look : mix(vec3(1.), look, .45));
    rough = .42;
    mirror = .045;
  }
  else c = vec3(.045) * look;                             // straps and clips
  if (wear.g > .02) {                                 // the belt, the pads in the helmet, his eyes
    c = mix(c, toLight(texture(uLook, vSpot).rgb), wear.g);
    rough = mix(rough, .55, wear.g);
  }
  rough = clamp(sqrt(rough * rough + (1. - even) * .5), .05, 1.);

  float s = inSun(clamp(vPos.xy, vec2(0.), vec2(120., 53.3))), facing = dot(n, uSunTo);
  float direct = lit(vPos + n * .025 * uFine, .0007, .8) * s;
  float open = wear.r, up = n.z * .5 + .5, reached = open * mix(.55, 1., smoothstep(0., .9, vPos.z));
  vec3 V = normalize(uEye - vPos), h = normalize(V + uSunTo);
  float nv = max(dot(n, V), .02), nl = max(facing, 0.), nh = max(dot(n, h), 0.), vh = max(dot(V, h), 0.);

  // the sun, soft round the edge of skin and cloth, a little red where it goes through
  vec3 sunny = max((facing + wrap * vec3(1., .45, .3)) / (1. + wrap * vec3(1., .45, .3)), 0.) * mix(1., open, .35);
  vec3 L = c * (uSunColor * sunny * direct + uSky * mix(.38, 1.42, up) * reached + uGrass * mix(.35, 1., s) * (1. - up) * reached);

  // what shines
  float a2 = pow(rough, 4.), d = nh * nh * (a2 - 1.) + 1., k = (rough + 1.) * (rough + 1.) / 8.;
  float shine = a2 / (3.14159 * d * d) / (4. * (nl * (1. - k) + k) * (nv * (1. - k) + k)) * nl;
  float fresnel = mirror + (1. - mirror) * pow(1. - vh, 5.);
  L += uSunColor * 3.14159 * min(shine, 40.) * fresnel * direct;
  float glance = mirror + (max(1. - rough, mirror) - mirror) * pow(1. - nv, 5.);
  L += around(reflect(-V, n), rough) * glance * mix(1., open, .8);
  L += sheen * (uSunColor * direct * smoothstep(-.2, .5, facing) + uSky * reached) * pow(1. - nv, 3.);

  if (tip < 1.) L = uGrass * mix(.55, 1.5, direct) * (.55 + .7 * tip) * (.75 + .5 * noise(vec2(dot(vPos, uAcross) * 190., 1.)));

  L = mix(L, vec3(.30, .31, .30), uHaze);
  color = vec4(toScreen(L / (1. + max(L - .68, 0.) * .72)), 1.);
}`;
