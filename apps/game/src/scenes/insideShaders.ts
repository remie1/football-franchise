/**
 * What the graphics card runs to draw a room of the Building (InsideScene.ts). Like the office
 * (shaders.ts), a room is one flat picture and a map of how near every point of it is. It has one thing on
 * its wall, steam, a lamp, and in one of them a pool of water and glass with the rain running on it.
 * Places in a picture are fractions of it: x from the left, y from the top. Nearness is 1 / distance.
 */
import { CAMERA_GLSL, NOISE_GLSL, RAIN_GLSL } from "./shaders.js";

export const INSIDE_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 s;
out vec4 o;

uniform sampler2D uNear, uGlass;                          // how near every point is; where the water (green) and the glass the rain runs on (blue) are
uniform sampler2D uRoomA, uRoomB;                         // the room now and in the light it is fading to
uniform sampler2D uBoard, uPinned;                        // what is on the wall: a board, white where it is bare, or a thing pinned up, clear where there is nothing
uniform mat3 uBoardM, uPinnedM, uWinM;                    // from the picture onto each of those, and onto the glass
uniform float uRoomMix, uPinnedLight;                     // how far the fade is along; how much lighter than the wall under it a pinned thing is (0: there is none; below zero: a screen, that shines that strongly)
uniform float uDark, uRain, uCloudy, uSun, uTime, uGrain, uWater, uWet;   // uCloudy: how much of the sun the rain takes off the room; uWet: whether there is glass or water
uniform float uK, uRest, uAspect, uWinA, uLod;
uniform vec2 uView, uFocus, uC, uS, uPic;                 // the camera's sway; the point it walks to; the middle and the size of what the screen shows; the picture's size on the screen
uniform vec4 uLamp, uSteam[2];                            // the lamp (middle, reach, strength); where steam rises (the middle of its foot, how wide, how high)
uniform vec2 uSteamD, uSteamA;                            // how near each steam is, and how much of it there is

${NOISE_GLSL}float n2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y);
}
float light(vec3 c) { return dot(c, vec3(.3, .6, .1)); }

${CAMERA_GLSL}
vec3 room(vec2 p, float l) {
  vec3 a = textureLod(uRoomA, p, l).rgb;
  return uRoomMix > 0. ? mix(a, textureLod(uRoomB, p, l).rgb, uRoomMix) : a;
}
// The picture itself, with the water moving and what is on the wall.
vec3 paint(vec2 p) {
  float shine = 0.;
  if (uWater > 0.) {   // ripples bend what the water shows, and catch the light
    float g = textureLod(uGlass, p, 0.).g;
    if (g > .01) {
      vec2 v = vec2(p.x * uAspect, p.y) * .3 / max(.05, near(p));
      float x = n2(v * vec2(22., 58.) + uTime * vec2(.35, .8)) - n2(v * vec2(27., 47.) + uTime * vec2(-.5, .55) + 7.);
      float y = n2(v * vec2(7., 16.) + uTime * vec2(.2, .3) + 3.) - .5;
      g *= uWater;
      p += vec2(x * .0022 + y * .0016, x * .0030 + y * .0022) * g;
      shine = (x * .7 + y * .6) * g;
    }
  }
  vec3 a = room(p, uLod) * (1. + shine * .6);
  vec2 dx = vec2(1. / uPic.x, 0.), dy = vec2(0., 1. / uPic.y), u = on(uBoardM, p);
  if (within(u)) a *= textureGrad(uBoard, u, on(uBoardM, p + dx) - u, on(uBoardM, p + dy) - u).rgb;
  if (uPinnedLight != 0.) {
    u = on(uPinnedM, p);
    dx = on(uPinnedM, p + dx) - u;
    dy = on(uPinnedM, p + dy) - u;
    vec2 k = clamp((.5 - abs(u - .5)) / (abs(dx) + abs(dy)) + .5, 0., 1.), away = max(abs(u - .5) - .5, 0.);   // its edge is as soft as one point of the display
    float lit = uPinnedLight < 0. ? -uPinnedLight : clamp(light(room(p, uLod + 5.)) * uPinnedLight, .25, 1.12);   // lit as the wall under it is
    if (uPinnedLight < 0.) a *= 1. + textureLod(uPinned, vec2(.5), 16.).rgb * 1.1 * exp(-dot(away, away) * 2.2);    // a screen lights what is around it, in the color of what it shows
    if (k.x * k.y > 0.) {
      vec4 t = textureGrad(uPinned, u, dx, dy) * k.x * k.y;
      a = a * (1. - t.a) + t.rgb * lit;
    }
  }
  return a;
}
${RAIN_GLSL}
/** A storm takes the sun off things, and leaves them in a cool, even light. */
vec3 dull(vec3 c, float much) { return mix(c, mix(c, vec3(light(c)), .55) * mix(vec3(.70, .75, .81), vec3(.86, .88, .92), uDark), much); }
/** Rain takes the sun out of a room, too: no warm patches on its walls and floor, only the cool light of the sky. Its lamp stays as it is. */
vec3 cloudy(vec3 c, vec2 p) {
  float w = light(c), k = uCloudy;
  if (uLamp.w > 0.) { float f = length((p - uLamp.xy) * vec2(1., 1. / uAspect)) / uLamp.z; k *= 1. - .85 * exp(-f * f); }
  float over = max(0., w - .26);
  vec3 g = c * (w - over * (.16 + .36 * smoothstep(.3, .8, w))) / max(w, .001);
  return mix(c, mix(g, vec3(light(g)), .22) * vec3(.93, .98, 1.03), k);
}
// Glass with the room close behind it: the rain runs over it, and nothing slides.
vec3 wet(vec3 c, vec2 p) {
  vec2 u = on(uWinM, p), a = vec2(u.x * uWinA, u.y);
  vec4 w = rivers(a, 6., 1.) + rivers(a + 3.7, 10., 5.) + rivers(a + 8.1, 17., 9.) * .7;
  float dots = specks(a, 34., 0.) + specks(a + 5.3, 58., 7.) * .8;
  c = mix(c, vec3(.60, .63, .65) * mix(1., .15, uDark), uRain * .07);
  return c + uRain * (w.z + dots) * mix(.85, .42, uDark) * (.35 + light(c));
}
vec3 look(vec2 p) {
  vec3 raw = paint(p), c = uCloudy > .01 ? cloudy(raw, p) : raw;
  if (uWet > 0. && uRain > .01) {
    float g = textureLod(uGlass, p, 0.).b;
    if (g > .004) c = mix(c, wet(dull(raw, uRain * .9), p), g);
  }
  return c;
}

// Steam: wisps that widen and tear as they rise.
vec3 steam(vec3 c, vec2 q) {
  for (int i = 0; i < 2; i++) {
    vec4 S = uSteam[i];
    if (S.z <= 0.) continue;
    vec2 p = at(q, uSteamD[i]), u = vec2((p.x - S.x) / S.z, (S.y - p.y) / S.w);
    if (u.y < 0. || u.y > 1. || abs(u.x) > 1.6) continue;
    float tall = S.w / (S.z * uAspect), k = min(1., tall * .4), T = uTime + float(i) * 13.;
    float sway = u.y * k * (.42 * sin(u.y * 4. - T * .8) + .2 * sin(u.y * 9. - T * 1.6)), x = (u.x - sway) / (.40 + .34 * u.y);
    vec2 w = vec2((u.x - sway) / tall, u.y);
    float n = n2(w * 3.4 - vec2(0., T * .42)) * .62 + n2(w * 8. + vec2(T * .1, -T * .85)) * .38;
    c += (1. - c) * vec3(.90, .95, .98) * uSteamA[i] * exp(-x * x * 1.5) * smoothstep(0., .12, u.y) * (1. - smoothstep(.3, 1., u.y)) * smoothstep(.36, .74, n);
  }
  return c;
}

void main() {
  vec2 q = uC + (s - .5) * uS;
  vec3 hit = meet(q);
  vec2 p = clamp(hit.xy, 0., 1.);
  vec3 c = steam(look(p), q);
  c *= 1. + (1. - uDark) * (1. - uRain * uWet) * (uSun - 1.) * smoothstep(.12, .7, light(c));
  if (uLamp.w > 0.) {                                     // the lamp flickers a little
    float f = length((p - uLamp.xy) * vec2(1., 1. / uAspect)) / uLamp.z;
    c *= 1. + uLamp.w * mix(.35, 1., uDark) * exp(-f * f) * (n1(uTime * 7.) * .6 + n1(uTime * 1.3) * .4 - .5);
  }
  c *= (1. - smoothstep(0., .03, hit.y - 1.)) * (1. - smoothstep(0., .05, -hit.y));   // below and above the picture (on a phone) it is dark
  vec2 v = s - .5;
  c *= 1. - dot(v, v) * .42;
  c += (h2(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * uGrain;
  o = vec4(c, 1.);
}`;
