/** What is drawn at the Stadium that is small and solid and no man: the ball, and the orange markers of the end zones. */
import { HEAD, LIGHT } from "./shaders.js";
import { PYLONS } from "./stadium.js";
import { TURF } from "./turf.js";

/** How a place on the field comes to the picture and to the sun's map. */
const PLACED = `
uniform mat3x4 uView;
uniform mat4 uToSun;
uniform vec2 uSize, uNearFar;
uniform bool uFromSun;
vec4 placed(vec3 p) {
  if (uFromSun) return uToSun * vec4(p, 1.);
  vec3 q = vec4(p, 1.) * uView;
  float a = uNearFar.x, z = uNearFar.y;
  return vec4(2. * q.x / uSize.x - q.z, q.z - 2. * q.y / uSize.y, ((z + a) * q.z - 2. * z * a) / (z - a), q.z);
}
`;
/** What a thing looks like in this light, with the blades that stand before it; `shine` is how glossy it is. */
const THING = `
uniform vec3 uEye;
vec4 thing(vec3 c, vec3 n, vec3 at, float shine) {
  float shows = pastBlades(at.z);
  float s = inSun(clamp(at.xy, vec2(0.), vec2(120., 53.3))), direct = s * lit(at + n * .02 * uFine, .0007, .8), up = n.z * .5 + .5;
  vec3 halfway = normalize(normalize(uEye - at) + uSunTo);
  vec3 L = c * (uSunColor * max(dot(n, uSunTo), 0.) * direct + uSky * (.55 + .7 * up) + uGrass * mix(.35, 1., s) * (1. - up));
  L += uSunColor * direct * shine * pow(max(dot(n, halfway), 0.), 22.) + uSky * shine * .5 * pow(1. - max(dot(n, normalize(uEye - at)), 0.), 4.);
  return vec4(toScreen(L), shows);
}
`;

/** The ball is this many four-cornered pieces round, and this many from tip to tip; each is two triangles. */
const ROUND = 28;
const LONG = 18;
export const BALL_CORNERS = ROUND * LONG * 6;
export const BALL_AT = `#version 300 es
precision highp float;
` + PLACED + `
uniform vec3 uAt, uNose;
uniform float uSpin, uLarge;
out vec3 vNormal, vPos, vRest;
const int ROUND = ${ROUND}, LONG = ${LONG};
void main() {
  int i = gl_VertexID / 6, k = gl_VertexID % 6;
  ivec2 c = ivec2(i % ROUND, i / ROUND) + ivec2(k == 1 || k == 2 || k == 4 ? 1 : 0, k == 2 || k == 4 || k == 5 ? 1 : 0);
  // half as long as it is, and as thick as it is in the middle, in yards
  float a = float(c.x) / float(ROUND) * 6.2831853, b = float(c.y) / float(LONG) * 3.1415927, r = pow(max(sin(b), 0.), .82) * .093;
  vec3 at = vec3(-cos(b) * .155, r * cos(a), r * sin(a)), n = normalize(vec3(-cos(b) * .36, sin(b) * cos(a), sin(b) * sin(a)));
  vec3 nose = normalize(uNose), s = normalize(cross(nose, abs(nose.z) > .95 ? vec3(1, 0, 0) : vec3(0, 0, 1))), u = cross(s, nose);
  vec3 s2 = s * cos(uSpin) + u * sin(uSpin), u2 = u * cos(uSpin) - s * sin(uSpin);
  vPos = uAt + (nose * at.x + s2 * at.y + u2 * at.z) * uLarge;
  vNormal = nose * n.x + s2 * n.y + u2 * n.z;
  vRest = at;
  gl_Position = placed(vPos);
}`;
/** Brown leather in four panels, and on one of the seams between them the laces: eight stitches over a cord. */
export const BALL = HEAD + LIGHT + TURF + THING + `
in vec3 vNormal, vPos, vRest;
out vec4 color;
void main() {
  vec3 n = normalize(vNormal);
  float thick = length(vRest.yz), soft = max(length(fwidth(vRest)) * .6, .0006);
  float turn = atan(vRest.y, vRest.z), seam = abs(fract(turn / 1.5707963 + .5) - .5) * 1.5707963 * thick, across = turn * thick, along = abs(vRest.x);
  vec3 c = vec3(.180, .058, .024) * (.82 + .36 * noise(vRest * 420.)) * mix(1., .72, smoothstep(.10, .15, along));
  c *= mix(.40, 1., smoothstep(.0009 - soft, .0016 + soft, seam));
  float stitch = abs(fract(vRest.x / .0179) - .5) * .0179, laced = smoothstep(.0716 + soft, .0716 - soft, along);
  float laces = max(smoothstep(.0032 + soft, .0032 - soft, stitch) * smoothstep(.0150 + soft, .0150 - soft, abs(across)), smoothstep(.0026 + soft, .0026 - soft, abs(across))) * laced;
  c = mix(c, vec3(.70, .68, .62), laces);
  color = thing(c, n, vPos, .10);
}`;

/** A marker is a box: four sides and a top, each two triangles; its underside stands on the grass and is never seen. */
export const PYLON_CORNERS = 5 * 6;
export const PYLON_AT = `#version 300 es
precision highp float;
` + PLACED + `
const vec2 STAND[${PYLONS.length}] = vec2[${PYLONS.length}](${PYLONS.map(([x, y]) => `vec2(${x.toFixed(2)}, ${y.toFixed(2)})`).join(", ")});
const vec3 HALF = vec3(.0556, .0556, .25);   // 4 inches square and 18 high, in yards
out vec3 vNormal, vPos;
void main() {
  int side = gl_VertexID / 6, k = gl_VertexID % 6;
  vec2 c = vec2(k == 1 || k == 2 || k == 4 ? 1 : -1, k == 2 || k == 4 || k == 5 ? 1 : -1);
  // the last side is the top; n looks out of a side, u and v run along it
  vec3 n = side == 4 ? vec3(0, 0, 1) : vec3(ivec2(1 - side % 2, side % 2) * (side < 2 ? 1 : -1), 0), u = side == 4 ? vec3(1, 0, 0) : vec3(-n.y, n.x, 0), v = cross(n, u);
  vPos = vec3(STAND[gl_InstanceID], HALF.z) + (n + u * c.x + v * c.y) * HALF;
  vNormal = n;
  gl_Position = placed(vPos);
}`;
export const PYLON = HEAD + LIGHT + TURF + THING + `
in vec3 vNormal, vPos;
out vec4 color;
void main() { color = thing(vec3(.87, .135, .012), normalize(vNormal), vPos, .03); }`;
