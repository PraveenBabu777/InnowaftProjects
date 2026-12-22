import { ATMOSPHERE } from "./common";

export const TERRAIN_VERT = /* glsl */ `
precision highp sampler2D;
uniform sampler2D uHeight; uniform float uN, uSize, uDrop;
in vec4 aChunk; // x, z, size
out vec3 vPos;
float height(vec2 xz) {
  vec2 t = clamp((xz / uSize + 0.5) * uN - 0.5, vec2(0.0), vec2(uN - 1.001));
  ivec2 i = ivec2(t); vec2 f = t - vec2(i);
  return mix(mix(texelFetch(uHeight, i, 0).r, texelFetch(uHeight, i + ivec2(1, 0), 0).r, f.x),
             mix(texelFetch(uHeight, i + ivec2(0, 1), 0).r, texelFetch(uHeight, i + ivec2(1, 1), 0).r, f.x), f.y);
}
void main() {
  vec2 xz = aChunk.xy + position.xy * aChunk.z;
  // position.z marks the skirt: a short wall under each tile's edge that hides LOD seams
  vPos = vec3(xz.x, height(xz) - uDrop - position.z * aChunk.z * 0.06, xz.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}`;

export const TERRAIN_FRAG = /* glsl */ `
precision highp float; precision highp sampler2D;
uniform sampler2D uMap, uDetail; uniform float uSize, uDetailScale;
in vec3 vPos; out vec4 outColor;
${ATMOSPHERE}
uniform float uPaperFrom; // km from the camera: a little behind the hero's summit

vec3 gWeights;
// three projections of the surface texture: returns a slope in world space, and its height
vec4 surface(vec3 p, float s) {
  vec4 a = texture(uDetail, p.zy * vec2(1.0, 0.55) * s), b = texture(uDetail, p.xz * s + 0.37), c = texture(uDetail, p.xy * vec2(1.0, 0.55) * s + 0.71);
  vec3 g = vec3(0.0, a.g - 0.5, a.r - 0.5) * gWeights.x + vec3(b.r - 0.5, 0.0, b.g - 0.5) * gWeights.y + vec3(c.r - 0.5, c.g - 0.5, 0.0) * gWeights.z;
  return vec4(g, dot(vec3(a.b, b.b, c.b), gWeights));
}
void main() {
  vec4 m = texture(uMap, vPos.xz / uSize + 0.5);
  vec2 nxz = m.xy * 2.0 - 1.0;
  vec3 N = normalize(vec3(nxz.x, sqrt(max(0.02, 1.0 - dot(nxz, nxz))), nxz.y));
  vec3 toP = vPos - cameraPosition; float dist = length(toP); vec3 V = toP / dist;
  gWeights = pow(abs(N), vec3(3.0)); gWeights /= gWeights.x + gWeights.y + gWeights.z;

  vec4 d1 = surface(vPos, 0.42 * uDetailScale), d2 = surface(vPos, 1.9 * uDetailScale);
  float f2 = exp(-dist * 0.06 * uDetailScale);
  vec3 g = d1.xyz + d2.xyz * 0.75 * f2;
  float relief = d1.a * 0.46 + mix(0.38, d2.a, f2) * 0.54;
#if DETAIL > 2
  float f3 = exp(-dist * 0.32);
  vec4 d3 = surface(vPos, 8.3);
  g += d3.xyz * 0.6 * f3; relief += (d3.a - 0.4) * 0.2 * f3;
#endif

  // snow lies where it can hold; steep, exposed rock breaks through along the relief
  float steep = 1.0 - N.y;
  float line = 0.495 + 0.05 * sin(vPos.y * 5.0 + relief * 6.0) + 0.05 * smoothstep(3.0, 5.5, vPos.y);
  float bare = steep - line + (relief - 0.36) * 0.62 + (m.b - 0.74) * 0.62; // gullies fill with snow, spurs are swept clean
  bare -= smoothstep(1.6, 0.4, vPos.y) * 0.05;
  float w = 0.035 + 0.05 * (1.0 - f2);
  float rock = smoothstep(-w, w, bare);

  vec3 rockN = normalize(N - g * 2.1);
  vec3 snowN = normalize(N - g * 0.62);
  vec3 n = normalize(mix(snowN, rockN, rock));

  float strata = 0.5 + 0.5 * sin(vPos.y * 26.0 + d1.a * 9.0 + vPos.x * 1.5);
  vec3 rockC = mix(vec3(0.038, 0.047, 0.064), vec3(0.108, 0.114, 0.126), relief * 0.7 + strata * 0.3);
  vec3 snowC = vec3(0.86, 0.90, 0.95) * (0.93 + 0.07 * relief);
  vec3 albedo = mix(snowC, rockC, rock);

  float elev = asin(clamp(uSun.y, 0.0, 1.0));
  float lit = smoothstep(-0.035, 0.045, elev - m.a * 1.4);
  float ndl = dot(n, uSun);
  float diff = mix(max((ndl + 0.12) / 1.12, 0.0), max(ndl, 0.0), rock) * smoothstep(-0.12, 0.10, dot(N, uSun));
  float ao = m.b * m.b * mix(1.0, 0.55 + 0.75 * relief, 0.55);

  vec3 amb = uAmbient * (0.55 + 0.45 * n.y) + uHorizon * 0.16 * (0.6 - 0.4 * n.y); // sky above, bright cloud sea below
  vec3 col = albedo * (uSunColor * diff * lit + amb * ao);
  // light passing through snow crests, and a cold sheen on wind-packed slopes
  vec3 hv = normalize(uSun - V);
  col += uSunColor * lit * (1.0 - rock) * (0.05 * pow(max(dot(n, hv), 0.0), 24.0) + 0.05 * pow(clamp(1.0 - dot(n, -V), 0.0, 1.0), 4.0));

  vec4 h = haze(cameraPosition, V, dist);
  // hero: whatever stands behind the main summit dissolves (colours here are premultiplied by it)
  float keep = 1.0 - uPaper * smoothstep(uPaperFrom, uPaperFrom + 2.6, dist);
  outColor = vec4(mix(col, h.rgb, h.a) * keep, keep);
}`;

export const SKY_VERT = /* glsl */ `
uniform mat4 uInvViewProj;
out vec3 vDir;
void main() {
  gl_Position = vec4(position.xy, 0.999999, 1.0);
  vec4 a = uInvViewProj * vec4(position.xy, 1.0, 1.0);
  vDir = a.xyz / a.w - cameraPosition;
}`;
export const SKY_FRAG = /* glsl */ `
precision highp float; precision highp sampler3D;
uniform sampler3D uNoise;
in vec3 vDir; out vec4 outColor;
${ATMOSPHERE}
void main() {
  vec3 d = normalize(vDir);
  vec3 c = skyColor(d);
  float s = max(dot(d, uSun), 0.0);
  c += uSunColor * (smoothstep(0.99955, 0.99985, s) * 6.0 + 0.5 * pow(s, 900.0));
  if (d.y > 0.02) { // thin, wind-drawn cirrus far above
    vec2 p = d.xz / (d.y + 0.12);
    vec3 q = vec3(p.x * 0.10 + uTime * 0.0012, p.y * 0.34, 0.3);
    float n = texture(uNoise, q).b * 0.6 + texture(uNoise, q * vec3(2.7, 3.1, 1.0) + 0.2).b * 0.4;
    float a = smoothstep(0.53, 0.86, n) * smoothstep(0.02, 0.3, d.y) * 0.34;
    c = mix(c, uHorizon * 0.9 + uSunColor * 0.12, a);
  }
  outColor = vec4(c, 1.0) * (1.0 - uPaper);
}`;
