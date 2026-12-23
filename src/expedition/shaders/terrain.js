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
#define SNOW_LINE 0.765
precision highp float; precision highp sampler2D;
uniform sampler2D uMap, uDetail; uniform float uSize, uDetailScale;
in vec3 vPos; out vec4 outColor;
${ATMOSPHERE}
uniform vec3 uSnowLight; // light thrown back and forth between snowfields
uniform float uSnowSun; // share of direct sun the snow shows (uniforms.js)
uniform float uPaperFrom; // km from the camera: a little behind the hero's summit

vec3 gWeights;
// three projections of the surface texture: returns a slope in world space, and its height
vec4 surface(vec3 p, float s) {
  vec4 a = texture(uDetail, p.zy * vec2(1.0, 0.8) * s), b = texture(uDetail, p.xz * s + 0.37), c = texture(uDetail, p.xy * vec2(1.0, 0.8) * s + 0.71);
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

  float steep = 1.0 - N.y;
  // the rock is laid down in tilted beds (tools/bake-himalaya.mjs cuts its ledges along the same ones)
  vec4 wide = texture(uDetail, vPos.xz * 0.045 + 0.2), mid = texture(uDetail, vPos.xy * 0.13 + vPos.zy * 0.11);
  float bed = vPos.y + 0.16 * vPos.x - 0.10 * vPos.z + 0.55 * (wide.b - 0.4) + 0.24 * (mid.b - 0.4) + 0.08 * (d1.a - 0.4);
  float bedded = smoothstep(0.30, 0.62, wide.b * 0.5 + mid.b * 0.7); // bedding shows in some walls, not in others
  float near = exp(-dist * 0.045 * uDetailScale);
  float shelf = abs(fract(bed * 7.7 + 0.35 * d1.a) - 0.5) * 2.0, thin = abs(fract(bed * 21.0 + 0.8 * d1.a) - 0.5) * 2.0;
  float tone = texture(uDetail, vec2(bed * 0.21, 0.13)).b; // some beds are pale, some nearly black

  // Deep winter: about 95 % of what the camera sees is snow. Rock is left only where snow cannot
  // hold: broken edges of the steepest cliffs and ribs, never a whole face. SNOW_LINE sets how much.
  // (past about 60 degrees extra steepness counts for little, or the great walls would turn black)
  float cliff = min(steep, 0.48) + 0.12 * max(steep - 0.48, 0.0);
  float bare = cliff - SNOW_LINE + (relief - 0.42) * 1.45 + (mid.b - 0.42) * 0.26 + (wide.b - 0.42) * 0.16 + (m.b - 0.70) * 0.35;
  bare -= 0.045 * smoothstep(7.0, 2.5, distance(vPos.xz, vec2(-9.4, -12.5))); // the Work mountain is all cliffs: more snow clings to it
  bare -= 0.115 * bedded * smoothstep(0.55, 0.98, shelf);
  bare -= 0.075 * bedded * smoothstep(0.5, 0.98, thin) * near;
  float w = 0.022 + 0.045 * (1.0 - f2);
  float rock = smoothstep(-w, w, bare);
  float dusted = smoothstep(0.09, 0.0, bare) * rock; // spindrift caught in the cracks next to the snow

  // steep snow is combed into flutes by sliding powder; on gentler ground the wind carves it into low waves
  float flute = (1.0 - rock) * smoothstep(0.20, 0.42, steep) * mix(0.35, 1.0, near);
  vec3 q = vPos + (vec3(wide.r, mid.r, wide.g) - 0.5) * 0.55 + d1.xyz * 0.10; // no two flutes run quite parallel
  vec4 fa = texture(uDetail, q.zy * vec2(1.7, 0.34)), fb = texture(uDetail, q.xy * vec2(1.7, 0.34) + 0.31);
  vec4 ga = texture(uDetail, q.zy * vec2(0.52, 0.13) + 0.13), gb = texture(uDetail, q.xy * vec2(0.52, 0.13) + 0.57);
  vec3 comb = vec3(0.0, 0.0, (fa.r - 0.5) * 0.7 + ga.r - 0.5) * gWeights.x + vec3((fb.r - 0.5) * 0.7 + gb.r - 0.5, 0.0, 0.0) * gWeights.z;
  vec2 wind = vec2(dot(vPos.xz, vec2(0.97, -0.24)), dot(vPos.xz, vec2(0.24, 0.97)));
  float wave = (texture(uDetail, wind * vec2(3.1, 0.7)).r - 0.5) * smoothstep(0.34, 0.12, steep) * near;

  vec3 rockN = normalize(N - g * 2.5 + vec3(0.0, bedded * (0.40 * (smoothstep(0.5, 0.95, shelf) - 0.3) + 0.25 * near * (thin - 0.5)), 0.0));
  vec3 snowN = normalize(N - g * 1.05 - comb * 1.25 * flute - vec3(0.97, 0.0, -0.24) * wave * 0.8);
  vec3 n = normalize(mix(snowN, rockN, rock));

  vec3 rockC = mix(vec3(0.050, 0.053, 0.058), vec3(0.165, 0.167, 0.173), clamp(relief * 0.55 + tone * 0.75 - 0.12, 0.0, 1.0));
  rockC *= 0.50 + 1.15 * relief; // cracks are dark, edges catch dust and light
  rockC = mix(rockC, vec3(0.55, 0.57, 0.60), dusted * 0.6);
  vec3 snowC = vec3(0.90, 0.92, 0.945) * (0.90 + 0.10 * relief) * mix(1.0, 0.90, flute * smoothstep(0.5, 0.2, relief));
  vec3 albedo = mix(snowC, rockC, rock);

  float elev = asin(clamp(uSun.y, 0.0, 1.0));
  float lit = smoothstep(-0.035, 0.045, elev - m.a * 1.4);
  float ndl = dot(n, uSun);
  float diff = mix(max((ndl + 0.12) / 1.12, 0.0), max(ndl, 0.0), rock) * smoothstep(-0.12, 0.10, dot(N, uSun));
  float ao = m.b * m.b * mix(1.0, 0.42 + 0.95 * relief, mix(0.45, 0.85, rock));

  // the open sky opposite the sun models the shadows; without it they are flat
  float fill = 0.72 + 0.85 * dot(n, normalize(vec3(-0.55, 0.35, 0.75)));
  vec3 amb = uAmbient * (0.55 + 0.45 * n.y) * fill + uHorizon * 0.16 * (0.6 - 0.4 * n.y); // sky above, bright cloud sea below
  // snow is so bright that full sun would burn out every fold of it: hold it just below white
  vec3 col = albedo * (uSunColor * diff * lit * mix(uSnowSun, 1.0, rock) + amb * ao);
  // snowfields light each other: shadows on snow are pale and soft, deepest in the hollows
  float open = clamp(0.62 + 0.50 * dot(n, normalize(vec3(0.35, 0.80, 0.45))), 0.0, 1.2);
  col += albedo * uSnowLight * open * mix(0.45, 1.0, m.b) * mix(0.70, 1.0, relief) * mix(1.0, 0.45, rock);
  // light passing through snow crests, and a cold sheen on wind-packed slopes
  vec3 hv = normalize(uSun - V);
  col += uSunColor * lit * (1.0 - rock) * (0.05 * pow(max(dot(n, hv), 0.0), 24.0) + 0.05 * pow(clamp(1.0 - dot(n, -V), 0.0, 1.0), 4.0));

  vec4 h = haze(cameraPosition, V, dist);
  // hero: the page's own light lies between the ridges, so each one stands off the next
  col = mix(col, uSunColor * 0.36, uPaper * 0.20 * smoothstep(5.0, uPaperFrom, dist) * smoothstep(5.2, 2.8, vPos.y));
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
