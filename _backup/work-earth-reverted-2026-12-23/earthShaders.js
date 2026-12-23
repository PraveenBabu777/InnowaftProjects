/* Shaders of the Earth that grows out of the O of WORK (WorkEarth.jsx).

   The mesh is a round patch seen from the front: `phi` runs around it, `t` from its middle (0)
   to its rim (1). The same vertices are
     - the flat letter O: t runs across the ring, from the counter's outline to the outer outline;
     - an inflated ring;
     - the front of a true sphere: t is the angle from the viewing axis. The counter has closed.
   All lengths are in globe radii (final radius = 1). z points at the viewer (orthographic).

   Relief: the height map holds real NASA elevation (tools/bake-globe.py). Land is raised for real
   (vertices), its fine detail comes from per-pixel normals of the same map. */

const COMMON = /* glsl */ `
uniform sampler2D uTex;   // R = height, G = land, B = plaster cracks
uniform mat3 uView;       // viewing direction -> direction on the Earth
uniform float uPlate;     // 0..1 how far the continents have risen
uniform float uPeaks;     // 0..1 how far the terrain on them has
const float PI = 3.14159265;
const float PLATE = 0.34; // height of the flat lowland in the map

vec2 mapUv(vec3 dir) {
  vec3 e = uView * dir;
  return vec2(atan(e.x, e.z) / (2.0 * PI) + 0.5, asin(clamp(e.y, -1.0, 1.0)) / PI + 0.5);
}
// the source map has speckle in the sea off Antarctica (30..72 E, 60..66 S): not land
float clean(vec2 uv) {
  return 1.0 - step(0.583, uv.x) * step(uv.x, 0.70) * step(0.133, uv.y) * step(uv.y, 0.167);
}
float rise(float h) {
  float plate = min(h, PLATE);
  return plate * uPlate + (h - plate) * uPeaks;
}`;

export const EARTH_VERT = /* glsl */ `
${COMMON}
attribute float phi;
attribute float t;
attribute vec2 ring;      // the O's outline in this direction: counter, outer edge
uniform float uInflate;   // 0 flat letter, 1 rounded ring
uniform float uSphere;    // 0 ring, 1 sphere
uniform float uDisp;
varying vec3 vDir;
varying vec3 vNormal;

const float REACH = 1.75; // rad: a little past the rim, so raised land closes the silhouette

vec3 shape(float t, float phi) {
  float a = t * REACH;
  float s = min(1.0, a / (0.5 * PI));
  float w = (ring.y - ring.x) * 0.5;
  float rr = mix(ring.x, ring.y, s);
  float bulge = sqrt(max(0.0, 1.0 - (2.0 * s - 1.0) * (2.0 * s - 1.0)));
  vec2 flat_ = vec2(rr, bulge * w * uInflate);
  vec2 ball = vec2(sin(a), cos(a));
  vec2 q = mix(flat_, ball, uSphere);
  return vec3(q.x * cos(phi), q.x * sin(phi), q.y);
}

void main() {
  float a = t * REACH;
  vDir = vec3(sin(a) * cos(phi), sin(a) * sin(phi), cos(a));
  vec3 p = shape(t, phi);
  float e = 0.004;
  float t0 = max(0.0, t - e);
  vec3 n = cross(shape(t0 + 2.0 * e, phi) - shape(t0, phi), shape(t, phi + 0.01) - shape(t, phi - 0.01));
  n = normalize(n + vec3(0.0, 0.0, 1e-7));
  vNormal = normalize(mix(n, vDir, smoothstep(0.55, 1.0, uSphere)));
  vec2 uv = mapUv(vDir);
  float h = rise(textureLod(uTex, uv, 3.0).r) * clean(uv); // about one mesh step: no spikes on the rim
  p += vNormal * h * uDisp;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

export const EARTH_FRAG = /* glsl */ `
${COMMON}
uniform float uStep;      // rad: the finest detail worth sampling (a texel or a pixel)
uniform float uTexels;    // map texels per radian
uniform float uBump;
uniform float uShade;     // 0 = the letter's flat ink, 1 = lit plaster
uniform vec3 uInk;
uniform vec3 uLand;
uniform vec3 uOcean;
uniform vec3 uLight;
uniform float uShadow;    // strength of the shadows
uniform float uDim;       // brightness of the side away from the light
varying vec3 vDir;
varying vec3 vNormal;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float heightAt(vec3 dir, float lod) {
  vec2 uv = mapUv(normalize(dir));
  return rise(textureLod(uTex, uv, lod).r) * clean(uv);
}

void main() {
  vec3 D = normalize(vDir);
  vec3 N = normalize(vNormal);
  vec3 T = normalize(vec3(D.z, 0.0, -D.x) + vec3(1e-5, 0.0, 0.0));
  vec3 B = cross(D, T);

  vec2 uv = mapUv(D);
  vec2 gx = dFdx(uv); gx.x -= floor(gx.x + 0.5); // no seam at 180 degrees
  vec2 gy = dFdy(uv); gy.x -= floor(gy.x + 0.5);
  vec3 c = textureGrad(uTex, uv, gx, gy).rgb;
  float sea = clean(uv);
  float land = smoothstep(0.2, 0.7, c.g * sea) * uPlate;
  float h = rise(c.r) * sea;

  // relief normal at two scales: crisp coasts and ridges, and the broad swell of the mountains
  float e = uStep;
  float lod = max(0.0, log2(uTexels * e));
  vec2 g = vec2(heightAt(D + e * T, lod) - heightAt(D - e * T, lod),
                heightAt(D + e * B, lod) - heightAt(D - e * B, lod)) / (2.0 * e);
  float e2 = 0.011;
  float lod2 = max(0.0, log2(uTexels * e2 * 0.7));
  vec2 g2 = vec2(heightAt(D + e2 * T, lod2) - heightAt(D - e2 * T, lod2),
                 heightAt(D + e2 * B, lod2) - heightAt(D - e2 * B, lod2)) / (2.0 * e2);
  vec2 slope = g * uBump + g2 * uBump * 2.2;
  slope /= 1.0 + 0.35 * length(slope);          // steep coasts stay soft, like carved plaster
  vec3 n = normalize(N - slope.x * T - slope.y * B);

  vec3 L = normalize(uLight);
  // cast shadow: higher ground between this point and the light
  vec3 toL = normalize(L - dot(L, D) * D + 1e-5);
  float occ = 0.0;
  for (int i = 1; i <= 6; i++) {
    float d = 0.0045 * float(i);
    float hh = heightAt(D + toL * d, max(0.0, log2(uTexels * d * 0.45)));
    occ += clamp((hh - h - d * 3.0) * 3.2, 0.0, 1.0) * (1.0 - float(i) / 8.0);
  }
  occ = 1.0 - exp(-occ * 0.75);
  // ambient occlusion: the ground around is higher than here
  float ao = clamp((heightAt(D, log2(uTexels * 0.022)) - h) * 1.5, 0.0, 1.0);

  vec3 albedo = mix(uOcean, uLand, land);
  albedo *= 1.0 - 0.07 * c.b * uPeaks * sea;
  albedo *= 0.988 + 0.024 * hash(gl_FragCoord.xy);

  // soft studio light: the ball itself is shaded gently, the relief on it more clearly
  float broad = dot(N, L);
  float relief = dot(n, L) - broad;
  float light = mix(uDim, 1.05, smoothstep(-0.75, 0.95, broad));
  light += relief * (relief > 0.0 ? 0.26 : 0.55);
  light *= 1.0 - uShadow * occ;
  light *= 1.0 - uShadow * 0.6 * ao;
  float facing = clamp(N.z, 0.0, 1.0);
  light *= mix(0.93, 1.0, smoothstep(0.0, 0.4, facing));
  vec3 lit = min(albedo * light, vec3(1.0));
  gl_FragColor = vec4(mix(uInk, lit, uShade), 1.0);
}`;

/* Soft contact shadow the globe throws on the letters behind it. */
export const SHADOW_VERT = /* glsl */ `
varying vec2 vP;
void main() {
  vP = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
export const SHADOW_FRAG = /* glsl */ `
uniform float uRadius;
uniform float uAlpha;
varying vec2 vP;
void main() {
  float d = length(vP - vec2(0.018, -0.03) * uRadius);
  gl_FragColor = vec4(0.0, 0.0, 0.0, uAlpha * (1.0 - smoothstep(uRadius * 0.93, uRadius * 1.13, d))
    * smoothstep(uRadius * 0.55, uRadius * 0.9, length(vP)));  // none in the hole while it closes
}`;
