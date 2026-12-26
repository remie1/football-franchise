/**
 * What the graphics card is told to draw at the Stadium: the photo with a true field painted on its grass, shadows and the call
 * on top, the men, the ball, what stands in front of them, and the finish that makes one picture of it.
 */

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DShadow;

vec3 toLight(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 toScreen(vec3 c) { c = max(c, 0.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;

/** The photo's evening sun: where the stand's shade lies on the field, and what stands between a place and the sun. */
const LIGHT = `
uniform vec3 uSunTo, uSunColor, uSky, uGrass;
uniform sampler2D uSunMap;
uniform sampler2DShadow uShadow;
uniform mat4 uToSun;
uniform float uTexel;

float inSun(vec2 field) { return texture(uSunMap, vec2(field.x / 120., 1. - field.y / 53.333)).r; }
float lit(vec3 p, float bias, float soft) {
  vec3 q = (uToSun * vec4(p, 1.)).xyz * .5 + .5;
  q.z -= bias;
  if (any(lessThan(q.xy, vec2(.002))) || any(greaterThan(q.xy, vec2(.998)))) return 1.;
  float s = 0.;
  for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) s += texture(uShadow, vec3(q.xy + vec2(i, j) * uTexel * soft, q.z));
  return s / 25.;
}
`;

/** A triangle over the whole picture; `vPx` is the place in the picture, in its pixels from the top left. */
export const WHOLE = `#version 300 es
out vec2 vPx;
uniform vec2 uSize;
void main() {
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.;
  vPx = vec2(p.x, 1. - p.y) * uSize;
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;

export const GROUND = HEAD + LIGHT + `
in vec2 vPx;
out vec4 color;
uniform mat3 uToPhoto, uToField, uToBoard;
uniform vec2 uPhotoSize;
uniform sampler2D uPhoto, uPaint, uCrowd, uBoard, uPeople, uCall;
uniform float uZoom, uTime, uRoar, uPeopleOn;
uniform vec4 uPeopleBox;
uniform float uPeoplePicture;
uniform vec3 uLines;                      // the line of scrimmage, the line to gain, how much of them shows
uniform vec2 uCallBox, uCallShow;         // where the call's sheet starts and how long it is; how far it is drawn and how much of it shows
uniform vec3 uCallFirst;
uniform vec3 uPaintInSun, uPaintInShade, uShade;

/** The photo where it is enlarged, kept crisp (Catmull-Rom). */
vec3 crisp(vec2 uv) {
  vec2 s = vec2(textureSize(uPhoto, 0)), p = uv * s, c = floor(p - .5) + .5, f = p - c;
  vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f);
  vec2 w12 = w1 + w2, t0 = (c - 1.) / s, t3 = (c + 2.) / s, t12 = (c + w2 / w12) / s;
  vec3 sum = texture(uPhoto, vec2(t12.x, t0.y)).rgb * w12.x * w0.y + texture(uPhoto, vec2(t0.x, t12.y)).rgb * w0.x * w12.y
    + texture(uPhoto, t12).rgb * w12.x * w12.y + texture(uPhoto, vec2(t3.x, t12.y)).rgb * w3.x * w12.y + texture(uPhoto, vec2(t12.x, t3.y)).rgb * w12.x * w3.y;
  return sum / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y);
}
float own(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

/** How everybody around a place moves (xy) and shows a lighter or a darker side (z); the place counts in people. When something happens they are up. */
vec3 stir(vec2 place, float roar) {
  vec2 i = floor(place), f = fract(place);
  f = f * f * (3. - 2. * f);
  vec3 sum = vec3(0.);
  for (int k = 0; k < 4; k++) {
    vec2 e = vec2(k & 1, k >> 1), c = i + e;
    float a = own(c), b = own(c + 17.3), r = own(c + 5.1), w = mix(1. - f.x, f.x, e.x) * mix(1. - f.y, f.y, e.y);
    float up = max(smoothstep(.1, .95, sin(uTime * (.22 + .36 * r) + b * 40.)), roar * .9), q = uTime * (1. + .9 * roar * b);
    float hop = roar * smoothstep(.25, .9, roar + .6 * r - .3) * (.55 + .45 * sin(uTime * (7. + 4. * a) + b * 60.));
    sum += w * vec3(sin(q * (1.1 + 2.3 * a) + a * 60.) * up, sin(q * (1.6 + 2.6 * b) + b * 70.) * up * (1. - .6 * roar) + hop * 3.2, sin(q * (.8 + 2. * r) + r * 50.) * (.35 + .65 * up));
  }
  return sum;
}

void main() {
  vec3 q = uToPhoto * vec3(vPx, 1.);
  vec2 ph = q.xy / q.z, uv = ph / uPhotoSize, from = uv;

  // the people in the stands: red says seated ones, blue ones who walk, green how large they are here
  vec3 crowd = texture(uCrowd, uv).rgb;
  float lively = 0., flash = 0., who = max(crowd.r, crowd.b);
  if (who > .01) {
    float roar = uRoar * smoothstep(0., .4, crowd.r - crowd.b), aspect = uPhotoSize.x / uPhotoSize.y;
    float d = max(crowd.g * .56, .045), L = log2(d / .045), k = floor(L), w = .035 * .045 * exp2(k);
    vec2 u = vec2(uv.x, uv.y / aspect);
    vec3 m = mix(stir(u / w + 31. * k, roar), stir(u / (2. * w) + 31. * (k + 1.), roar), L - k);
    from += m.xy * vec2(.17, .14 * aspect) * w * (1. + L - k) * who * mix(1., .42, smoothstep(0., .3, crowd.b - crowd.r));
    lively = m.z * crowd.r;
    // a camera goes off here and there
    vec2 cell = u / (w * 3.), at = floor(cell);
    float beat = floor(uTime * 14.);
    if (uRoar > .2 && own(at + beat * 7.13) > 1. - .0016 * uRoar) { vec2 e = fract(cell) - .5; flash = exp(-dot(e, e) * 60.) * crowd.r; }
  }
  vec3 c = uZoom > 1.05 ? crisp(from) : texture(uPhoto, from).rgb;
  c *= 1. + lively * .10;
  c += flash * vec3(.85, .88, .95);

  vec3 g = uToField * vec3(ph, 1.);
  vec2 f = g.xy / g.z;

  // the film of the people in front
  if (uPeopleOn > 0.) {
    vec2 at = (uv - uPeopleBox.xy) / uPeopleBox.zw;
    if (all(greaterThan(at, vec2(.002))) && all(lessThan(at, vec2(.998)))) {
      vec2 e = min(at, 1. - at);
      float off = max(max(smoothstep(-9., -11., f.y), smoothstep(63., 66., f.y)), max(smoothstep(-9., -12., f.x), smoothstep(129., 132., f.x)));
      float a = uPeopleOn * off * smoothstep(0., .02, min(e.x, at.y));
      if (a > .004) {
        a *= smoothstep(.15, .6, texture(uPeople, vec2(at.x * .25, uPeoplePicture + (1. - uPeoplePicture) * min(at.y, .995))).r);
        c = mix(c, texture(uPeople, vec2(at.x, at.y * uPeoplePicture)).rgb, a);
      }
    }
  }

  // what an enlarged photo cannot show any more: the finest grain, fixed to the photo
  float fine = smoothstep(1.1, 2.6, uZoom);
  if (fine > 0.) {
    float grain = noise(vec2(ph.x * .86 + ph.y * .51, ph.y * .86 - ph.x * .51) * 1.6) * .5 + noise(vec2(ph.x * .60 - ph.y * .80, ph.y * .60 + ph.x * .80) * 2.7 + 9.) * .5 - .5;
    c *= 1. + grain * .16 * fine;
  }

  // the light bulbs of the scoreboard, and their glow in the air
  vec3 b = uToBoard * vec3(ph, 1.);
  vec2 bulb = b.xy / b.z;
  if (b.z > 0. && all(greaterThan(bulb, vec2(-.4))) && all(lessThan(bulb, vec2(1.4)))) {
    vec2 e = max(vec2(0.), abs(bulb - .5) - .5);
    if (all(equal(e, vec2(0.)))) { vec4 v = texture(uBoard, bulb); c = mix(c, v.rgb / max(v.a, .004), v.a); }
    c += textureLod(uBoard, clamp(bulb, 0., 1.), 5.).rgb * .38 * exp(-dot(e, e) * 60.);
  }

  if (f.x > -8. && f.x < 128. && f.y > -9. && f.y < 62.) {
    bool on = f.x > -.02 && f.x < 120.02 && f.y > -.02 && f.y < 53.36;
    vec3 L = toLight(c);
    float s;
    if (on) {
      s = inSun(f);
      // blades that the photo cannot show from up here
      float z = smoothstep(1.0, 2.6, uZoom);
      vec2 b1 = vec2(ph.x * .94 + ph.y * .34, ph.y * .94 - ph.x * .34) * vec2(1.25, .50);
      vec2 b2 = vec2(ph.x * .90 - ph.y * .44, ph.y * .90 + ph.x * .44) * vec2(1.45, .58) + 13.7;
      vec2 b3 = vec2(ph.x * .77 + ph.y * .64, ph.y * .77 - ph.x * .64) * 2.3;
      L *= 1. + ((noise(b1) + noise(b2) + noise(b3)) / 3. - .5) * .95 * z;
      // the paint, worn where they play and as uneven as the grass under it
      vec4 p = texture(uPaint, vec2(f.x / 120., 1. - f.y / 53.333));
      if (p.a > .002) {
        vec3 around = toLight(textureLod(uPhoto, uv, 3.6).rgb);
        float grain = clamp(dot(L, vec3(.3, .6, .1)) / max(dot(around, vec3(.3, .6, .1)), .004), .45, 1.7), worn = noise(f * 3.1) * .5 + noise(f * 11.) * .5;
        vec3 paint = toLight(p.rgb / p.a) * mix(uPaintInShade, uPaintInSun, s) * mix(1., grain, .55);
        float used = exp(-pow((f.y - 26.7) / 9., 2.)) * smoothstep(4., 22., f.x) * smoothstep(116., 98., f.x);
        L = mix(L, paint, clamp(p.a * (.95 - .17 * used + .36 * (worn - .5) * (.5 + used)), 0., 1.));
      }
    } else s = smoothstep(.1, .2, dot(L, vec3(.3, .6, .1))) * .9 + .05;

    float light = lit(vec3(f, 0.), .0006, 1.1);
    L *= mix(vec3(1.), mix(vec3(1.), uShade, s), 1. - light);

    if (on) {
      float edge = max(fwidth(f.x), .01), inside = step(.1, f.y) * step(f.y, 53.23);
      vec2 near = smoothstep(vec2(.11 + edge), vec2(.11 - edge * .3), abs(f.xx - uLines.xy)) * uLines.z * inside;
      L = mix(L, vec3(.061, .223, .831) * mix(.62, 1., s), near.x * .80);
      L = mix(L, vec3(1., .610, .021) * mix(.62, 1., s), near.y * .88);
      // the call, drawn on the grass before the snap: red says where, green how far along the way, blue whether it matters most
      if (uCallShow.y > 0.) {
        vec2 at = vec2((f.x - uCallBox.x) / uCallBox.y, 1. - f.y / 53.333);
        if (at.x > 0. && at.x < 1.) {
          vec3 way = texture(uCall, at).rgb;
          float drawn = smoothstep(way.g - .02, way.g + .02, uCallShow.x), wave = .80 + .20 * sin(6.2832 * (way.g * 2.4 - uTime * .55));
          L = mix(L, mix(vec3(.72, .76, .78), uCallFirst, smoothstep(.4, .6, way.b)) * mix(.66, 1., s), way.r * drawn * uCallShow.y * mix(.74, .96, way.b) * wave);
        }
      }
    }
    c = toScreen(L);
  }
  color = vec4(c, 0.);
}`;

/** A soft dark patch under a man, where the sky does not reach. */
export const PATCH_AT = `#version 300 es
layout(location = 0) in vec4 aAt;
layout(location = 1) in float aDark;
uniform mat3x4 uView;
uniform vec2 uSize;
out vec2 vFrom;
out float vDark;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vFrom = c;
  vDark = aDark;
  vec3 q = vec4(aAt.xy + c * aAt.zw, 0., 1.) * uView;
  gl_Position = vec4(2. * q.x / uSize.x - q.z, q.z - 2. * q.y / uSize.y, 0., q.z);
}`;
export const PATCH = `#version 300 es
precision highp float;
in vec2 vFrom;
in float vDark;
out vec4 color;
void main() {
  float r = length(vFrom);
  color = vec4(vec3(1. - exp(-r * r * 3.2) * smoothstep(1., .6, r) * vDark), 1.);
}`;

/**
 * A man: 48 columns of numbers for each, 3 for each of his 14 bones, then helmet, jersey and number, pants and how heavy he is,
 * trim and skin, digits, and what he wears on his arms, hands and feet. A number below 0 is an official's.
 */
export const MAN_AT = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in uvec4 aBone;                 // two bones, how much of the first, and what it is made of
layout(location = 3) in float aHidden;
uniform sampler2D uMen;
uniform mat3x4 uView;
uniform mat4 uToSun;
uniform vec2 uSize, uNearFar;
uniform bool uFromSun;
out vec3 vRest, vNormal, vPos, vRestNormal;
out float vHidden;
flat out int vStuff, vMan;

vec4 at(int column) { return texelFetch(uMen, ivec2(column, gl_InstanceID), 0); }

void main() {
  int b0 = int(aBone.x) * 3, b1 = int(aBone.y) * 3, stuff = int(aBone.w);
  float w = float(aBone.z) / 255.;
  vec4 r0 = at(b0) * w + at(b1) * (1. - w), r1 = at(b0 + 1) * w + at(b1 + 1) * (1. - w), r2 = at(b0 + 2) * w + at(b1 + 2) * (1. - w);
  bool body = stuff == 2 || stuff == 3, official = at(43).a < 0.;
  float girth = at(44).a, share = body ? 1. : stuff == 4 || stuff == 6 ? .45 : stuff == 0 || stuff == 7 ? .12 : .3;
  float belly = body ? smoothstep(.32, .0, abs(aPos.z - 1.10)) * smoothstep(-.12, .10, aPos.y) : 0.;
  vec3 p = aPos + aNormal * girth * (share + belly * 1.4);
  if (official) {                                    // no helmet and no pads
    if (stuff == 0) p = vec3(0., .004, 1.70) + (p - vec3(0., .004, 1.70)) * vec3(.80, .80, .84);
    if (stuff == 2) p -= aNormal * .030 * smoothstep(1.16, 1.36, aPos.z);
  }
  vNormal = vec3(dot(r0.xyz, aNormal), dot(r1.xyz, aNormal), dot(r2.xyz, aNormal));
  vPos = vec3(dot(r0, vec4(p, 1.)), dot(r1, vec4(p, 1.)), dot(r2, vec4(p, 1.)));
  vRest = aPos;
  vRestNormal = aNormal;
  vHidden = aHidden;
  vStuff = stuff;
  vMan = gl_InstanceID;
  if (uFromSun) { gl_Position = uToSun * vec4(vPos, 1.); return; }
  vec3 q = vec4(vPos, 1.) * uView;
  float a = uNearFar.x, z = uNearFar.y;
  gl_Position = vec4(2. * q.x / uSize.x - q.z, q.z - 2. * q.y / uSize.y, ((z + a) * q.z - 2. * z * a) / (z - a), q.z);
}`;
export const MAN = HEAD + LIGHT + `
in vec3 vRest, vNormal, vPos, vRestNormal;
in float vHidden;
flat in int vStuff, vMan;
out vec4 color;
uniform sampler2D uMen, uDigits, uMarks;
uniform vec3 uEye;
uniform float uHaze;

vec4 at(int column) { return texelFetch(uMen, ivec2(column, vMan), 0); }
float bar(float x, float middle, float half_, float soft) { return smoothstep(half_ + soft, half_ - soft, abs(x - middle)); }

const int HELMET = 0, SKIN = 1, JERSEY = 2, PANTS = 3, ARMS = 4, GLOVES = 5, SOCKS = 6;

void main() {
  vec4 helmet = at(42), jersey = at(43), pants = at(44), trim = at(45), digits = at(46), wears = at(47);   // the fourth of the digits: his mark is turned round on the left; wears: whose mark, sleeves, gloves, shoes
  float number = jersey.a, soft = fwidth(vRest.z) * .7 + .0015;
  bool official = number < 0.;
  vec3 r = vRest, rn = normalize(vRestNormal), n = normalize(vNormal);
  vec3 skin = mix(vec3(.62, .36, .23), vec3(.085, .042, .026), trim.a);
  vec2 dx = vec2(dFdx(r.x), dFdx(r.z)), dy = vec2(dFdy(r.x), dFdy(r.z));
  vec3 c = jersey.rgb;
  float gloss = 0., fold = 0.;

  if (vStuff == HELMET && official) {
    // a cap, his hair under it at the back, and his face
    float cap = smoothstep(1.728 - soft, 1.728 + soft, r.z + max(r.y, 0.) * .10), hair = smoothstep(.03, .0, r.y) * smoothstep(1.60, 1.63, r.z);
    c = mix(mix(skin, vec3(.02, .015, .012), hair * .9), helmet.rgb, cap);
    c = mix(c, helmet.rgb * .6, bar(r.z, 1.722, .012, soft) * step(.07, r.y));
    gloss = .04;
  } else if (vStuff == HELMET) {
    c = helmet.rgb;
    gloss = .55;
    c = mix(c, trim.rgb, bar(r.x, 0., .017, soft) * step(1.70, r.z) * helmet.a);
    // his team's mark on both sides; one that looks ahead does so on both
    if (abs(rn.x) > .45 && r.z > 1.62) {
      float ahead = rn.x > 0. || digits.a > .5 ? 1. : -1.;
      vec2 u = vec2((r.y + .012) * ahead, 1.716 - r.z) / .150 + .5;
      if (all(greaterThan(u, vec2(0.))) && all(lessThan(u, vec2(1.)))) { vec4 t = texture(uMarks, vec2((u.x + wears.r) * .5, u.y)); c = mix(c, toLight(t.rgb / max(t.a, .01)), t.a); }
    }
    // the opening, and the mask in front of it
    float open = smoothstep(.088, .10, r.y) * step(r.z, 1.735) * step(1.578, r.z) * step(abs(r.x), .098);
    if (open > 0.) {
      vec3 dark = mix(vec3(.012), skin * .55, step(r.z, 1.725) * step(1.60, r.z) * .75);
      float across = max(max(bar(r.z, 1.664, .0065, soft), bar(r.z, 1.628, .0065, soft)), max(bar(r.z, 1.592, .007, soft), bar(r.z, 1.735, .006, soft)));
      float bars = max(across, bar(abs(r.x), .040, .0055, soft) * step(r.z, 1.664));
      c = mix(c, mix(dark, digits.rgb * .55 + .05, bars), open);
      gloss *= 1. - open * (1. - bars);
    }
  } else if (vStuff == SKIN) {
    c = skin;
    gloss = .08;
  } else if (vStuff == JERSEY && official) {
    fold = .8;
    float wide = .040, stripe = abs(fract(r.x / (wide * 2.) + .25) - .5) * 2. * wide, aa = max(fwidth(r.x), .002);
    c = mix(jersey.rgb, digits.rgb, smoothstep(wide * .5 - aa, wide * .5 + aa, stripe));
    c = mix(c, digits.rgb, smoothstep(.108, .100, length(r.xy + vec2(0., .004))) * smoothstep(1.47, 1.48, r.z));
  } else if (vStuff == JERSEY) {
    // numbers in front and on the back, stripes on the sleeves
    fold = 1.;
    float side = r.y < 0. ? 1. : -1., middle = side > 0. ? 1.335 : 1.318;
    vec2 box = side > 0. ? vec2(.262, .215) : vec2(.215, .175), u = vec2(r.x * side / box.x + .5, .5 - (r.z - middle) / box.y);
    if (abs(rn.y) > .35 && all(greaterThan(u, vec2(0.))) && all(lessThan(u, vec2(1.)))) {
      bool two = number >= 10.;
      float x = two ? u.x * 2. : u.x * 2. - .5;
      if (x >= 0. && x < 2. && (two || x < 1.)) {
        float digit = two && x < 1. ? floor(number / 10.) : mod(number, 10.);
        vec2 per = vec2(.2 / box.x, 1. / box.y);
        vec4 t = textureGrad(uDigits, vec2((digit + clamp(fract(x), .01, .99)) / 10., u.y), dx * per, dy * per);
        c = mix(mix(c, trim.rgb, t.g), digits.rgb, t.r);
      }
    }
    if (abs(r.x) > .285) {
      float s = abs(r.x);
      c = mix(c, digits.rgb, bar(s, .318, .010, soft) + bar(s, .352, .010, soft));
      c = mix(c, trim.rgb, bar(s, .335, .0075, soft));
    }
    c = mix(c, trim.rgb, smoothstep(.108, .100, length(r.xy + vec2(0., .004))) * smoothstep(1.47, 1.48, r.z));
  } else if (vStuff == PANTS) {
    fold = .8;
    gloss = .05;
    float side = step(.6, abs(rn.x)) * step(r.z, 1.0);
    c = mix(pants.rgb, trim.rgb, bar(rn.y, .0, .16, .05) * side);
    if (!official) c = mix(c, jersey.rgb, bar(rn.y, .0, .055, .03) * side);
    if (r.z > 1.015) c = vec3(.02);
  } else if (vStuff == ARMS) {
    bool sleeve = wears.g > .5;
    c = sleeve ? mix(vec3(.62), vec3(.02), step(.75, wears.g)) : skin;
    gloss = sleeve ? 0. : .10;
    fold = sleeve ? .35 : 0.;
  } else if (vStuff == GLOVES) {
    c = official ? skin : wears.b > .5 ? vec3(.015) : vec3(.66);
    gloss = .12;
  } else if (vStuff == SOCKS) {
    fold = .2;
    c = r.z > .30 ? (jersey.r > .5 ? trim.rgb : jersey.rgb * .9 + .01) : vec3(.60);
    if (official) { c = mix(pants.rgb, trim.rgb, bar(rn.y, .0, .16, .05) * step(.6, abs(rn.x))); fold = .6; }
  } else {
    c = mix(vec3(.03), wears.a > .5 ? vec3(.02) : vec3(.62), smoothstep(.02, .03, r.z));
    gloss = .12;
  }

  // folds in the cloth
  if (fold > 0.) {
    vec3 p = r * vec3(9., 9., 14.);
    float b = noise(p);
    n = normalize(n + (vec3(noise(p + vec3(.35, 0, 0)), noise(p + vec3(0, .35, 0)), noise(p + vec3(0, 0, .35))) - b) * fold * 1.15);
    c *= 1. - .16 * fold * (.5 - b);
  }

  float s = inSun(clamp(vPos.xy, vec2(0.), vec2(120., 53.3))), facing = dot(n, uSunTo);
  float direct = facing > 0. ? lit(vPos + n * .03, .0009, .9) * s : 0.;
  float up = n.z * .5 + .5, reached = vHidden * mix(.55, 1., smoothstep(0., .9, vPos.z));
  vec3 L = c * (uSunColor * max(facing, 0.) * direct + uSky * mix(.62, 1.22, up) * reached + uGrass * mix(.35, 1., s) * (1. - up) * reached);
  vec3 V = normalize(uEye - vPos), h = normalize(V + uSunTo);
  float rim = 1. - max(dot(n, V), 0.);
  L += gloss * (pow(max(dot(n, h), 0.), 60.) * 1.6 * uSunColor * direct + pow(rim, 4.) * uSky * .45 * reached + pow(max(dot(n, normalize(V + vec3(0, 0, 1))), 0.), 24.) * uSky * .22);
  L += c * uSunColor * pow(rim, 3.) * smoothstep(-.1, .6, facing) * .55 * (facing > 0. ? direct : 0.);
  L = mix(L, vec3(.30, .31, .30), uHaze);
  color = vec4(toScreen(L / (1. + max(L - .68, 0.) * .72)), 1.);
}`;

export const BALL_AT = `#version 300 es
precision highp float;
uniform mat3x4 uView;
uniform mat4 uToSun;
uniform vec2 uSize, uNearFar;
uniform bool uFromSun;
uniform vec3 uAt, uNose;
uniform float uSpin, uLarge;
out vec3 vNormal, vPos, vRest;
const int ROUND = 14, LONG = 10;
void main() {
  int i = gl_VertexID / 6, k = gl_VertexID % 6;
  ivec2 c = ivec2(i % ROUND, i / ROUND) + ivec2(k == 1 || k == 2 || k == 4 ? 1 : 0, k == 2 || k == 4 || k == 5 ? 1 : 0);
  float a = float(c.x) / float(ROUND) * 6.2831853, b = float(c.y) / float(LONG) * 3.1415927, r = pow(sin(b), .82) * .093;
  vec3 at = vec3(-cos(b) * .155, r * cos(a), r * sin(a)), n = normalize(vec3(-cos(b) * .36, sin(b) * cos(a), sin(b) * sin(a)));
  vec3 nose = normalize(uNose), s = normalize(cross(nose, abs(nose.z) > .95 ? vec3(1, 0, 0) : vec3(0, 0, 1))), u = cross(s, nose);
  vec3 s2 = s * cos(uSpin) + u * sin(uSpin), u2 = u * cos(uSpin) - s * sin(uSpin);
  vPos = uAt + (nose * at.x + s2 * at.y + u2 * at.z) * uLarge;
  vNormal = nose * n.x + s2 * n.y + u2 * n.z;
  vRest = at;
  if (uFromSun) { gl_Position = uToSun * vec4(vPos, 1.); return; }
  vec3 q = vec4(vPos, 1.) * uView;
  float A = uNearFar.x, Z = uNearFar.y;
  gl_Position = vec4(2. * q.x / uSize.x - q.z, q.z - 2. * q.y / uSize.y, ((Z + A) * q.z - 2. * Z * A) / (Z - A), q.z);
}`;
/** The corners of the ball's triangles. */
export const BALL_CORNERS = 14 * 10 * 6;
export const BALL = HEAD + LIGHT + `
in vec3 vNormal, vPos, vRest;
out vec4 color;
void main() {
  vec3 n = normalize(vNormal), c = vec3(.17, .065, .03);
  if (abs(abs(vRest.x) - .085) < .010) c = vec3(.62);           // the stripes
  if (vRest.z > .07 && abs(vRest.x) < .045) c = vec3(.7);       // the laces
  float s = inSun(clamp(vPos.xy, vec2(0.), vec2(120., 53.3)));
  vec3 L = c * (uSunColor * max(dot(n, uSunTo), 0.) * s + uSky * (.7 + .5 * n.z) + uGrass * (.5 - .5 * n.z)) + uSky * .05;
  color = vec4(toScreen(L), 1.);
}`;

/** For the sun's own view, which is asked only how far away things are. */
export const NOTHING = `#version 300 es
precision mediump float;
void main() {}`;

/** What stands in front of the men: the near goal posts, cut from the photo. */
export const FRONT = HEAD + `
in vec2 vPx;
out vec4 color;
uniform mat3 uToPhoto;
uniform vec2 uPhotoSize;
uniform sampler2D uPhoto, uFront;
uniform vec4 uFrontBox;
uniform float uDepth;
void main() {
  vec3 q = uToPhoto * vec3(vPx, 1.);
  vec2 ph = q.xy / q.z, at = (ph - uFrontBox.xy) / uFrontBox.zw;
  if (any(lessThan(at, vec2(0.))) || any(greaterThan(at, vec2(1.)))) discard;
  float a = texture(uFront, at).r;
  if (a < .02) discard;
  color = vec4(texture(uPhoto, ph / uPhotoSize).rgb, a);
  gl_FragDepth = uDepth;
}`;

/** One picture of it all: men as soft as the photo is here, a little glow, a darker rim, the grain of film. */
export const FINISH = HEAD + `
in vec2 vPx;
out vec4 color;
uniform vec2 uSize;
uniform sampler2D uPicture, uBefore;
uniform float uTime, uGrain, uSoft, uFade;
void main() {
  vec2 uv = vec2(vPx.x, uSize.y - vPx.y) / uSize, px = 1. / uSize;
  vec4 t = textureLod(uPicture, uv, 0.);
  vec3 c = t.rgb;
  if (uSoft > .15) {
    vec4 around = vec4(0.);
    for (int i = 0; i < 8; i++) { float a = float(i) * .7854; around += textureLod(uPicture, uv + vec2(cos(a), sin(a)) * px * uSoft, 0.); }
    around /= 8.;
    c = mix(c, (c + around.rgb * 2.) / 3., smoothstep(.02, .5, max(t.a, around.a)));
  }
  if (uFade > 0.) c = mix(c, texture(uBefore, uv).rgb, uFade);
  c += (max(vec3(0.), textureLod(uPicture, uv, 3.).rgb - .70) + max(vec3(0.), textureLod(uPicture, uv, 5.).rgb - .62)) * .5 * .55;
  vec2 d = uv - .5;
  c *= 1. - .26 * smoothstep(.18, 1., dot(d, d) * 2.1);
  float l = dot(c, vec3(.3, .6, .1));
  c = mix(c, c * c * (3. - 2. * c), .16);
  float grain = hash(floor(vPx) + fract(uTime * 7.31) * vec2(91., 57.)) + hash(floor(vPx) * 1.31 + fract(uTime * 5.17) * vec2(37., 83.)) - 1.;
  color = vec4(c + grain * uGrain * (1. - .6 * l), 1.);
}`;
