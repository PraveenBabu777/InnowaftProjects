/* What is printed on a page forms out of smoke while the page opens: from the foot of the paper to
 * its head, in patches with a thin veil just ahead (the look of the site's own smoke, theme.js
 * createSmokeField). It is part of the paper's shader, so it bends with the sheet and follows the
 * scroll both ways. The paper itself, its light and its shadows are not touched. */
import { Color } from "three";

const SPREAD = [0.2, 0.985]; // while the leaf turns (0 = lying right, 1 = lying left): both pages it opens
const TITLE = [0.4, 0.97]; // while the cover opens: the title page
const BLANK = { light: 0xffffff, dark: 0x1e1b1b }; // unprinted paper, as PAPER in pageArt.js
const within = ([from, to], v) => Math.min(1, Math.max(0, (v - from) / (to - from)));

const GLSL = `
uniform float uPrint, uLeft; uniform vec3 uBlank;
float ps_hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ps_noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(ps_hash(i), ps_hash(i + vec2(1., 0.)), u.x), mix(ps_hash(i + vec2(0., 1.)), ps_hash(i + vec2(1.)), u.x), u.y);
}
float ps_fbm(vec2 p) { return ps_noise(p) * .5 + ps_noise(p * 2.1 + 7.) * .27 + ps_noise(p * 4.3 + 1.) * .15 + ps_noise(p * 8.7 + 5.) * .08; }
`;
const PRINT = `
#ifdef USE_MAP
  vec4 printed;
  if (uPrint >= 1.) printed = texture2D(map, vMapUv);
  else {
    vec2 at = vec2(vMapUv.x + 1. - uLeft, vMapUv.y * 1.4);  // both pages of a spread share one cloud
    float front = uPrint * 1.62;
    float core = smoothstep(0., .12, front - vMapUv.y - ps_fbm(at * 6. + 3.) * .45);
    float veil = smoothstep(0., .28, front - vMapUv.y - ps_fbm(at * 5. + 31.) * .5) * .55;
    float ink = max(core, veil);
    // what is still smoke swirls and hangs a little low, then lifts into place
    vec2 swirl = vec2(ps_noise(at * 9. + 3.1), ps_noise(at * 9. + 9.7)) - .5;
    vec2 from = clamp(vMapUv + (swirl * .07 + vec2(0., .02)) * (1. - ink), 0., 1.);
    float spine = clamp(1. - (uLeft > .5 ? 1. - vMapUv.x : vMapUv.x) / .15, 0., 1.);
    vec3 sheet = uBlank * (1. - .5 * spine * spine);         // blank paper darkens into the spine too
    printed = vec4(mix(sheet, texture2D(map, from).rgb, ink), 1.);
  }
  diffuseColor *= printed;
#endif
`;

/** Gives the paper material of page n its smoke. Returns { set(amount 0..1), look(theme) }. */
export function smokePrint(material, n) {
  const u = { uPrint: { value: 0 }, uLeft: { value: n % 2 ? 0 : 1 }, uBlank: { value: new Color(BLANK.light) } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${GLSL}`).replace("#include <map_fragment>", PRINT);
  };
  return { set(v) { u.uPrint.value = v; }, look(theme) { u.uBlank.value.set(BLANK[theme]); } };
}

/** How far page n is printed: the cover opens page 1, leaf i opens the spread behind it. */
export const printed = (n, cover, turns) => (n === 1 ? within(TITLE, cover) : within(SPREAD, turns[(n >> 1) - 1]));
