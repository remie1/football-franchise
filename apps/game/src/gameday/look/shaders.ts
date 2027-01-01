/**
 * What the graphics card is told to draw at the Stadium: the photo with a true field painted on its grass, shadows and the call
 * on top, the men, the ball, what stands in front of them, and the finish that makes one picture of it.
 */
import { BONE_COUNT } from "../skeleton.js";
import { FAR_POSTS } from "./stadium.js";
import { TURF } from "./turf.js";

/**
 * A man's row of the men's table, column by column: 3 for each of his bones; then 6 for his clothes (helmet, jersey and
 * number, pants and how heavy he is, trim and skin, digits, what he wears on his arms, hands and feet); then a turn for
 * each bone, and in one more his size, his number again and where his name is.
 */
const clothes = BONE_COUNT * 3;
const turns = clothes + 6;
const rest = turns + BONE_COUNT;
export const AT = { clothes, turns, rest, columns: rest + 1 } as const;
/** The same for a shader. */
export const ROW = `
const int CLOTHES = ${AT.clothes}, TURNS = ${AT.turns}, REST = ${AT.rest};
`;

export const HEAD = `#version 300 es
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
export const LIGHT = `
uniform vec3 uSunTo, uSunColor, uSky, uGrass;
uniform sampler2D uSunMap;
uniform sampler2DShadow uShadow;
uniform mat4 uToSun;
uniform float uTexel, uFine;               // how fine the map of shadows is now: 1 for the whole field, less for a closer look

float inSun(vec2 field) { return texture(uSunMap, vec2(field.x / 120., 1. - field.y / 53.333)).r; }
float lit(vec3 p, float bias, float soft) {
  vec3 q = (uToSun * vec4(p, 1.)).xyz * .5 + .5;
  q.z -= bias * uFine;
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

const floats = (row: readonly number[]): string => row.map((v) => v.toFixed(2)).join(", ");
const POSTS = FAR_POSTS.length;
/** The goal posts in the photo. */
const GOALS = `
uniform sampler2D uFront;
uniform vec4 uFrontBox;
const vec4 POSTS[${POSTS}] = vec4[${POSTS}](${FAR_POSTS.map(({ from, to }) => `vec4(${floats([...from, ...to])})`).join(", ")});
const float HALF[${POSTS}] = float[${POSTS}](${floats(FAR_POSTS.map(({ half }) => half))});
/** How much of a far post is at a point of the photo, and which way the post runs. */
vec3 farPost(vec2 ph) {
  vec3 on = vec3(0.);
  for (int i = 0; i < ${POSTS}; i++) {
    vec2 a = POSTS[i].xy, d = POSTS[i].zw - a;
    float k = smoothstep(HALF[i] + .8, HALF[i] - .4, length(ph - a - d * clamp(dot(ph - a, d) / dot(d, d), 0., 1.)));
    if (k > on.x) on = vec3(k, normalize(d));
  }
  return on;
}
/** Whether a near post is there, or as good as there. */
float nearPost(vec2 ph) {
  vec2 at = (ph - uFrontBox.xy) / uFrontBox.zw, e = 1.5 / uFrontBox.zw;
  if (any(lessThan(at, vec2(0.))) || any(greaterThan(at, vec2(1.)))) return 0.;
  float a = 0.;
  for (int i = 0; i < 9; i++) a = max(a, textureLod(uFront, at + e * (vec2(i % 3, i / 3) - 1.), 0.).r);
  return smoothstep(0., .3, a);
}
`;

/**
 * The photo out of focus, made once: every point of it spread into a small disc, as a long lens does with what is far behind
 * the men. The goal posts are left out of it, or they would glow round themselves.
 */
export const BLURRED = HEAD + GOALS + `
out vec4 color;
uniform sampler2D uPhoto;
uniform vec2 uPhotoSize, uSize;
void main() {
  vec2 ph = gl_FragCoord.xy / uSize * uPhotoSize;
  vec3 sum = vec3(0.);
  float all = 0.;
  for (int i = 0; i < 64; i++) {
    // the last ones lie farther out: they count only where a post fills all of the disc
    float far = i < 48 ? 3. * sqrt((float(i) + .5) / 48.) : 9.;
    vec2 at = ph + far * vec2(cos(2.39996 * float(i)), sin(2.39996 * float(i)));
    vec3 c = textureLod(uPhoto, at / uPhotoSize, 0.).rgb;
    float w = max(1. - max(farPost(at).x, nearPost(at)), 1e-4) * (i < 48 ? 1. : .002);
    sum += c * c * w;
    all += w;
  }
  color = vec4(sqrt(sum / all), 1.);
}`;

export const GROUND = HEAD + LIGHT + GOALS + TURF + `
in vec2 vPx;
out vec4 color;
uniform mat3 uToBoard;
uniform vec2 uPhotoSize;
uniform sampler2D uPhoto, uBlurred, uPaint, uCrowd, uBoard, uPeople, uCall, uAbove;
uniform float uTime, uRoar, uPeopleOn;
uniform vec3 uEye;
uniform float uBlurs;                     // how far out of focus the stands are
uniform vec4 uPeopleBox;
uniform float uPeoplePicture;
uniform vec3 uLines;                      // the line of scrimmage, the line to gain, how much of them shows
uniform vec2 uCallBox, uCallShow;         // where the call's sheet starts and how long it is; how far it is drawn and how much of it shows
uniform vec3 uCallFirst;
uniform vec3 uPaintInSun, uPaintInShade, uShade;

const float DRAWN_FROM = 1.3, DRAWN_ALL = 2.8;   // the zoom at which the ground begins to be drawn, and at which it is drawn all the way

float bright(vec3 c) { return dot(c, vec3(.3, .6, .1)); }

/** The photo where it is enlarged, kept crisp (Catmull-Rom). */
vec3 crisp(vec2 uv) {
  vec2 s = vec2(textureSize(uPhoto, 0)), p = uv * s, c = floor(p - .5) + .5, f = p - c;
  vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f);
  vec2 w12 = w1 + w2, t0 = (c - 1.) / s, t3 = (c + 2.) / s, t12 = (c + w2 / w12) / s;
  vec3 sum = texture(uPhoto, vec2(t12.x, t0.y)).rgb * w12.x * w0.y + texture(uPhoto, vec2(t0.x, t12.y)).rgb * w0.x * w12.y
    + texture(uPhoto, t12).rgb * w12.x * w12.y + texture(uPhoto, vec2(t3.x, t12.y)).rgb * w3.x * w12.y + texture(uPhoto, vec2(t12.x, t3.y)).rgb * w12.x * w3.y;
  return sum / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y);
}
/** The photo out of focus, enlarged without an edge (B-spline). */
vec3 blurred(vec2 uv) {
  vec2 s = vec2(textureSize(uBlurred, 0)), p = uv * s - .5, c = floor(p), f = p - c, r = 1. - f;
  vec2 w0 = r * r * r / 6., w1 = (4. + 3. * f * f * (f - 2.)) / 6., w3 = f * f * f / 6., g = w0 + w1;
  vec2 a = (c - .5 + w1 / g) / s, b = (c + 1.5 + w3 / (1. - g)) / s;
  return mix(mix(textureLod(uBlurred, b, 0.).rgb, textureLod(uBlurred, vec2(a.x, b.y), 0.).rgb, g.x), mix(textureLod(uBlurred, vec2(b.x, a.y), 0.).rgb, textureLod(uBlurred, a, 0.).rgb, g.x), g.y);
}
/** A number of its own for every person and place in the stands. */
float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

/** How everybody around a place moves (xy) and shows a lighter or a darker side (z); the place counts in people. When something happens they are up. */
vec3 stir(vec2 place, float roar) {
  vec2 i = floor(place), f = fract(place);
  f = f * f * (3. - 2. * f);
  vec3 sum = vec3(0.);
  for (int k = 0; k < 4; k++) {
    vec2 e = vec2(k & 1, k >> 1), c = i + e;
    float a = chance(c), b = chance(c + 17.3), r = chance(c + 5.1), w = mix(1. - f.x, f.x, e.x) * mix(1. - f.y, f.y, e.y);
    float up = max(smoothstep(.1, .95, sin(uTime * (.22 + .36 * r) + b * 40.)), roar * .9), q = uTime * (1. + .9 * roar * b);
    float hop = roar * smoothstep(.25, .9, roar + .6 * r - .3) * (.55 + .45 * sin(uTime * (7. + 4. * a) + b * 60.));
    sum += w * vec3(sin(q * (1.1 + 2.3 * a) + a * 60.) * up, sin(q * (1.6 + 2.6 * b) + b * 70.) * up * (1. - .6 * roar) + hop * 3.2, sin(q * (.8 + 2. * r) + r * 50.) * (.35 + .65 * up));
  }
  return sum;
}

/**
 * The people in the stands at a point of the photo: from is moved to where they have stirred from, flash is a camera that
 * goes off; what comes back is how much lighter or darker they show.
 */
float crowdAt(vec2 uv, inout vec2 from, out float flash) {
  flash = 0.;
  // red says seated ones, blue ones who walk, green how large they are here
  vec3 crowd = texture(uCrowd, uv).rgb;
  float who = max(crowd.r, crowd.b);
  if (who <= .01) return 0.;
  float roar = uRoar * smoothstep(0., .4, crowd.r - crowd.b), aspect = uPhotoSize.x / uPhotoSize.y;
  float d = max(crowd.g * .56, .045), L = log2(d / .045), k = floor(L), w = .035 * .045 * exp2(k);
  vec2 u = vec2(uv.x, uv.y / aspect);
  vec3 m = mix(stir(u / w + 31. * k, roar), stir(u / (2. * w) + 31. * (k + 1.), roar), L - k);
  from += m.xy * vec2(.17, .14 * aspect) * w * (1. + L - k) * who * mix(1., .42, smoothstep(0., .3, crowd.b - crowd.r));
  // a camera goes off here and there
  vec2 cell = u / (w * 3.), at = floor(cell);
  float beat = floor(uTime * 14.);
  if (uRoar > .2 && chance(at + beat * 7.13) > 1. - .0016 * uRoar) { vec2 e = fract(cell) - .5; flash = exp(-dot(e, e) * 60.) * crowd.r; }
  return m.z * crowd.r;
}

/** The film of the people in front, laid over their place in the photo. */
vec3 peopleInFront(vec3 c, vec2 uv, vec2 f) {
  vec2 at = (uv - uPeopleBox.xy) / uPeopleBox.zw;
  if (!all(greaterThan(at, vec2(.002))) || !all(lessThan(at, vec2(.998)))) return c;
  vec2 e = min(at, 1. - at);
  float outside = max(max(smoothstep(-9., -11., f.y), smoothstep(63., 66., f.y)), max(smoothstep(-9., -12., f.x), smoothstep(129., 132., f.x)));
  float a = uPeopleOn * outside * smoothstep(0., .02, min(e.x, at.y));
  if (a <= .004) return c;
  a *= smoothstep(.15, .6, texture(uPeople, vec2(at.x * .25, uPeoplePicture + (1. - uPeoplePicture) * min(at.y, .995))).r);
  return mix(c, texture(uPeople, vec2(at.x, at.y * uPeoplePicture)).rgb, a);
}

/** The light bulbs of the scoreboard, and their glow in the air. */
vec3 scoreboard(vec3 c, vec2 ph) {
  vec3 b = uToBoard * vec3(ph, 1.);
  vec2 bulb = b.xy / b.z;
  if (b.z > 0. && all(greaterThan(bulb, vec2(-.4))) && all(lessThan(bulb, vec2(1.4)))) {
    vec2 e = max(vec2(0.), abs(bulb - .5) - .5);
    if (all(equal(e, vec2(0.)))) { vec4 v = texture(uBoard, bulb); c = mix(c, v.rgb / max(v.a, .004), v.a); }
    c += textureLod(uBoard, clamp(bulb, 0., 1.), 5.).rgb * .38 * exp(-dot(e, e) * 60.);
  }
  return c;
}

/** The ground drawn close up, where the photo has no blades to show: what there is to draw it with at one point. */
struct Close {
  float drawn;                             // how much of the point is drawn and not the photo's
  float inBorder;                          // how deep inside the white border: above 0 in it, below 0 outside
  float hidden;                            // how little of the photo's own may shine through
  vec4 blades;                             // the light on the blade seen here, next to the mean, and how high it stands
  vec3 above;                              // the ground's own color here, without its blades
  vec3 bladeAt;                            // where on the field that blade stands
};

/**
 * Round the edge of somebody who stands on the grass it is asked whether the photo's point is still him, or the ground that
 * is behind him: how much it is still him. mark is what the picture from above says of who stands there.
 */
float stillHim(vec2 uv, Close close, float mark, float someone, float sun) {
  // what would be behind him: the grass, or the white of the border
  vec3 behind = mix(close.above, .94 * mix(uPaintInShade, uPaintInSun, sun), clamp(close.inBorder / .1 + .5, 0., 1.));
  vec3 photo = toLight(textureLod(uPhoto, uv, 1.6).rgb);
  float offLight = abs(log2(max(bright(photo), .002) / bright(behind))), offTint = abs(photo.b / max(photo.g, .002) - behind.b / behind.g);
  return max(smoothstep(.72, .95, mark), someone * clamp(smoothstep(.35, .9, offLight) + smoothstep(.15, .35, offTint), 0., 1.));
}

/** sun is told again beside the field: the photo's one point is too little to tell it by, the picture from above tells better. */
Close closeUp(vec2 ph, vec2 uv, vec2 f, float away, float soft, bool onField, inout float sun) {
  Close close = Close(smoothstep(DRAWN_FROM, DRAWN_ALL, uZoom), -1., 0., vec4(1., 1., 1., MEAN_HEIGHT), vec3(0.), vec3(f, 0.));
  if (close.drawn <= 0.) return close;
  // the picture from above has 144 by 78 yards of ground: from 12 behind the far end line on, and down from 66 yards off the near
  // sideline; under it, as large again, is what is marked there
  vec2 at = vec2((f.x + 12.) / 144., clamp((66. - f.y) / 156., .001, .499));
  // red says how deep inside the white border, green that somebody stands there, blue that nothing of the photo may shine through
  vec3 marks = texture(uAbove, at + vec2(0., .5)).rgb;
  close.above = toLight(texture(uAbove, at).rgb);
  close.inBorder = marks.r * 2. - 1.;
  if (!onField) sun = mix(sun, smoothstep(.075, .15, bright(close.above)), close.drawn);
  // somebody stands there: the photo has him
  float someone = smoothstep(.02, .3, marks.g);
  close.hidden = max(someone, marks.b);
  if (someone > 0.) close.drawn *= 1. - stillHim(uv, close, marks.g, someone, sun);
  close.drawn *= 1. - soft * (1. - marks.b);     // out of focus there are no blades either
  close.blades = turf(ph, away, soft * 5.);
  close.bladeAt = mix(close.bladeAt, uEye, close.blades.a * BLADE / uEye.z);
  return close;
}

/** The photo's ground L with the drawn blades in it, as far as it is drawn; blade is the light on the blade seen here. */
vec3 bladed(vec3 L, Close close, vec3 blade) {
  // the photo's own lumps under the blades, less and less of them the more they are enlarged
  vec3 lumps = clamp(L / max(close.above, .004), .4, 1.9);
  return mix(L, close.above * blade * mix(vec3(1.), lumps, mix(.22, .62, smoothstep(9., 3., uZoom)) * (1. - close.hidden)), close.drawn);
}

/**
 * The paint and the white border, worn where they play and as uneven as the grass under them. pixel is how much of the field
 * one point of the picture covers, which is how soft their edges are.
 */
vec3 painted(vec3 L, Close close, vec3 blade, vec2 uv, vec2 f, bool onField, float sun, float pixel) {
  // looked up where the blade seen here stands, so that the edges break up on the blades; moved back by what a blade of mean
  // height is off, so that on the whole the paint lies where it is
  vec2 paintAt = mix(f, close.bladeAt.xy + (f - uEye.xy) * MEAN_HEIGHT * BLADE / uEye.z, close.drawn * .7);
  vec4 p = onField ? texture(uPaint, vec2(paintAt.x / 120., 1. - paintAt.y / 53.333)) : vec4(0.);
  // where it is drawn the sheet's soft edges are made as sharp as the picture can show
  if (p.a > .002) p = vec4(p.rgb / p.a, clamp((p.a - .5) / mix(1., max(pixel, .62), close.drawn) + .5, 0., 1.));
  // the white border is wider than the sheet of paint, and comes from the picture from above
  float white = clamp((close.inBorder + (close.blades.a - MEAN_HEIGHT) * .06) / (.12 * pixel + .012) + .5, 0., 1.) * close.drawn;
  if (white > 0.) p = vec4(mix(vec3(.968, .968, .949), p.rgb, step(.002, p.a) * (1. - white)), max(p.a, white));
  if (p.a <= .002) return L;
  vec3 around = toLight(textureLod(uPhoto, uv, 3.6).rgb);
  float grain = clamp(bright(L) / max(bright(around), .004), .45, 1.7), worn = noise(f * 3.1) * .5 + noise(f * 11.) * .5;
  vec3 paint = toLight(p.rgb) * mix(uPaintInShade, uPaintInSun, sun) * mix(vec3(mix(1., grain, .55)), mix(vec3(1.), blade, .7), close.drawn);
  float used = exp(-pow((f.y - 26.7) / 9., 2.)) * smoothstep(4., 22., f.x) * smoothstep(116., 98., f.x);
  float cover = clamp(.95 - .17 * used + .36 * (worn - .5) * (.5 + used), 0., 1.), lowest = MEAN_HEIGHT - .55 * (cover - .5);
  // up close it lies on some blades and not on others: on those that stand high enough
  return mix(L, paint, p.a * mix(cover, mix(.45, 1., smoothstep(lowest - .12, lowest + .08, close.blades.a)), close.drawn * smoothstep(3., 12., uZoom)));
}

/** What TV and the coach draw on the field: the line of scrimmage and the line to gain, and the call. */
vec3 drawnOn(vec3 L, Close close, vec3 blade, vec2 f, float sun) {
  float edge = max(fwidth(f.x), .01), inside = step(.1, f.y) * step(f.y, 53.23);
  vec2 near = smoothstep(vec2(.11 + edge), vec2(.11 - edge * .3), abs(f.xx - uLines.xy)) * uLines.z * inside;
  float rough = mix(1., bright(blade), .3 * close.drawn);
  L = mix(L, vec3(.061, .223, .831) * mix(.62, 1., sun) * rough, near.x * .80);
  L = mix(L, vec3(1., .610, .021) * mix(.62, 1., sun) * rough, near.y * .88);
  // the call, drawn on the grass before the snap: red says where, green how far along the way, blue whether it matters most
  if (uCallShow.y > 0.) {
    vec2 at = vec2((f.x - uCallBox.x) / uCallBox.y, 1. - f.y / 53.333);
    if (at.x > 0. && at.x < 1.) {
      vec3 way = texture(uCall, at).rgb;
      float drawn = smoothstep(way.g - .02, way.g + .02, uCallShow.x), wave = .80 + .20 * sin(6.2832 * (way.g * 2.4 - uTime * .55));
      L = mix(L, mix(vec3(.72, .76, .78), uCallFirst, smoothstep(.4, .6, way.b)) * mix(.66, 1., sun), way.r * drawn * uCallShow.y * mix(.74, .96, way.b) * wave);
    }
  }
  return L;
}

void main() {
  vec3 q = uToPhoto * vec3(vPx, 1.);
  vec2 ph = q.xy / q.z, uv = ph / uPhotoSize, from = uv;
  float flash, lively = crowdAt(uv, from, flash);

  vec3 g = uToField * vec3(ph, 1.);
  vec2 f = g.xy / g.z;
  bool fieldside = f.x > -8. && f.x < 128. && f.y > -9. && f.y < 62.;    // the field and what is round it
  bool onField = f.x > -.02 && f.x < 120.02 && f.y > -.02 && f.y < 53.36;
  // where the ground is drawn all the way there is no need to keep the photo crisp under it
  vec3 c = uZoom > 1.05 && !(onField && uZoom > DRAWN_ALL) ? crisp(from) : texture(uPhoto, from).rgb;
  // out of focus: what is round the field, more and more; over the skyline there is no grass to measure by
  float soft = uBlurs * (g.z < 0. ? smoothstep(2., 11., length(max(max(-f, f - vec2(120., 53.333)), 0.))) : 1.);
  // the goal posts are drawn after the men, in front of who is behind them: here is what the near ones hide
  float off = max(soft, nearPost(ph));
  if (off > 0.) c = mix(c, blurred(from), off);
  c *= 1. + lively * .10;
  c += flash * vec3(.85, .88, .95);

  if (uPeopleOn > 0.) c = peopleInFront(c, uv, f);

  // how much of the field one point of the picture covers, in parts of 1/34 yard; asked here, where every point is asked the same
  float pixel = clamp(34. * max(length(dFdx(f)), length(dFdy(f)) * .4), .12, 1.);
  // what an enlarged photo cannot show any more: the finest grain, fixed to the photo
  float fine = fieldside ? 0. : smoothstep(1.1, 2.6, uZoom) * (1. - off);
  if (fine > 0.) {
    float grain = noise(vec2(ph.x * .86 + ph.y * .51, ph.y * .86 - ph.x * .51) * 1.6) * .5 + noise(vec2(ph.x * .60 - ph.y * .80, ph.y * .60 + ph.x * .80) * 2.7 + 9.) * .5 - .5;
    c *= 1. + grain * .16 * fine;
  }

  c = scoreboard(c, ph);

  if (fieldside) {
    vec3 L = toLight(c);
    float sun = onField ? inSun(f) : smoothstep(.1, .2, bright(L)) * .9 + .05;
    Close close = closeUp(ph, uv, f, g.z, soft, onField, sun);
    float light = lit(close.bladeAt, .0006, 1.1);
    // out of the sun a blade is as light as it stands high
    vec3 blade = mix(.18 + .20 * close.blades.rgb + .62 * close.blades.a / MEAN_HEIGHT, close.blades.rgb, sun * light);
    L = bladed(L, close, blade);
    L = painted(L, close, blade, uv, f, onField, sun, pixel);
    L *= mix(vec3(1.), mix(vec3(1.), uShade, sun), 1. - light);
    if (onField) L = drawnOn(L, close, blade, f, sun);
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

/** For the sun's own view, which is asked only how far away things are. */
export const NOTHING = `#version 300 es
precision mediump float;
void main() {}`;

/** What stands in front of the men and the ball when they are behind it: the goal posts at both ends, cut from the photo. */
export const FRONT = HEAD + GOALS + `
in vec2 vPx;
out vec4 color;
uniform mat3 uToPhoto;
uniform vec2 uPhotoSize, uDepths;         // how deep in the picture the far posts are, and the near ones
uniform sampler2D uPhoto;
uniform float uBlurs;
void main() {
  vec3 q = uToPhoto * vec3(vPx, 1.);
  vec2 ph = q.xy / q.z, at = (ph - uFrontBox.xy) / uFrontBox.zw;
  vec3 c = texture(uPhoto, ph / uPhotoSize).rgb;
  bool near = all(greaterThanEqual(at, vec2(0.))) && all(lessThanEqual(at, vec2(1.)));
  vec3 far = near ? vec3(0.) : farPost(ph);
  float a = near ? textureLod(uFront, at, 0.).r : far.x;
  if (a < .02) discard;
  if (!near && uBlurs > 0.) {
    // an enlarged photo frays what is as thin as the far ones are: each is smoothed along itself
    vec3 along = vec3(0.);
    for (int i = -3; i <= 3; i++) along += textureLod(uPhoto, (ph + far.yz * float(i) * 1.5) / uPhotoSize, 0.).rgb;
    c = mix(c, along / 7., uBlurs);
  }
  color = vec4(c, a);
  gl_FragDepth = near ? uDepths.y : uDepths.x;
}`;

/** One picture of it all: a little glow, a darker rim, the grain of film. */
export const FINISH = HEAD + `
in vec2 vPx;
out vec4 color;
uniform vec2 uSize;
uniform sampler2D uPicture, uBefore;
uniform float uTime, uGrain, uFade;
uniform vec2 uIris;                       // how far the camera's iris is open, now and in the picture before
/** As a camera takes it with its iris so far open; white stays white. */
vec3 taken(vec3 c, float open) { return c * open / (1. + (open - 1.) * c); }
void main() {
  vec2 uv = vec2(vPx.x, uSize.y - vPx.y) / uSize;
  vec3 c = taken(textureLod(uPicture, uv, 0.).rgb, uIris.x);
  if (uFade > 0.) c = mix(c, taken(texture(uBefore, uv).rgb, uIris.y), uFade);
  c += (max(vec3(0.), taken(textureLod(uPicture, uv, 3.).rgb, uIris.x) - .70) + max(vec3(0.), taken(textureLod(uPicture, uv, 5.).rgb, uIris.x) - .62)) * .5 * .55;
  vec2 d = uv - .5;
  c *= 1. - .26 * smoothstep(.18, 1., dot(d, d) * 2.1);
  float l = dot(c, vec3(.3, .6, .1));
  c = mix(c, c * c * (3. - 2. * c), .16);
  float grain = hash(floor(vPx) + fract(uTime * 7.31) * vec2(91., 57.)) + hash(floor(vPx) * 1.31 + fract(uTime * 5.17) * vec2(37., 83.)) - 1.;
  color = vec4(c + grain * uGrain * (1. - .6 * l), 1.);
}`;
