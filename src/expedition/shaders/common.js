/* GLSL shared by terrain, sky, clouds and plume, so they all sit in the same air. */
export const ATMOSPHERE = /* glsl */ `
uniform vec3 uSun, uSunColor, uZenith, uHorizon, uAmbient;
uniform float uHaze, uTime, uPaper;

vec3 skyColor(vec3 d) {
  float h = max(d.y, 0.0);
  vec3 c = mix(uHorizon, uZenith, 1.0 - exp(-h * 5.2));
  float s = max(dot(d, uSun), 0.0);
  float low = exp(-h * 5.0);
  c += uSunColor * (0.05 * pow(s, 5.0) + 0.10 * pow(s, 40.0)) * (0.35 + 0.65 * low);
  return c;
}
// haze that thins with altitude: valleys fill up, summits stay crisp
vec4 haze(vec3 ro, vec3 rd, float dist) {
  const float b = 0.42;
  float k = b * rd.y * dist;
  float path = abs(k) < 1e-3 ? dist : dist * (1.0 - exp(-k)) / k;
  float amount = 1.0 - exp(-uHaze * exp(-b * ro.y) * path);
  vec3 c = skyColor(normalize(vec3(rd.x, max(rd.y, 0.0) * 0.5 + 0.03, rd.z)));
  return vec4(c * 0.92, amount);
}
`;

export const HASH = /* glsl */ `
uvec3 pcg(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
vec3 hash3(ivec3 p, int period) {
  p = ((p % period) + period) % period;
  return vec3(pcg(uvec3(p) + uint(period) * 7u)) / 4294967295.0;
}
float gnoise(vec3 x, int period) { // tileable gradient noise, about -1..1
  ivec3 i = ivec3(floor(x)); vec3 f = fract(x);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float r[8];
  for (int k = 0; k < 8; k++) {
    ivec3 o = ivec3(k & 1, (k >> 1) & 1, k >> 2);
    r[k] = dot(hash3(i + o, period) * 2.0 - 1.0, f - vec3(o));
  }
  return 1.3 * mix(mix(mix(r[0], r[1], u.x), mix(r[2], r[3], u.x), u.y), mix(mix(r[4], r[5], u.x), mix(r[6], r[7], u.x), u.y), u.z);
}
float worley(vec3 x, int period) {
  ivec3 i = ivec3(floor(x)); vec3 f = fract(x); float d = 1.0;
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) {
    ivec3 o = ivec3(a, b, c); vec3 r = vec3(o) + hash3(i + o, period) - f; d = min(d, dot(r, r));
  }
  return 1.0 - sqrt(d);
}
`;

export const FULLSCREEN = /* glsl */ `
out vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
