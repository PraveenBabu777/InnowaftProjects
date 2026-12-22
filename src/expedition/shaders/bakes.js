import { HASH } from "./common";
/* One-off GPU passes at start-up. They replace what would be several MB of downloads. */

// macro map: normal.xz, ambient occlusion, sun horizon
export const NORMAL_BAKE = /* glsl */ `
precision highp float; precision highp sampler2D;
uniform sampler2D uHeight, uLight; uniform float uN, uSize;
in vec2 vUv; out vec4 o;
float H(ivec2 p) { return texelFetch(uHeight, clamp(p, ivec2(0), ivec2(uN) - 1), 0).r; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); float d = 2.0 * uSize / uN;
  vec3 n = normalize(vec3(H(p - ivec2(1, 0)) - H(p + ivec2(1, 0)), d, H(p - ivec2(0, 1)) - H(p + ivec2(0, 1))));
  o = vec4(n.xz * 0.5 + 0.5, texture(uLight, vUv).rg);
}`;

// tileable rock / snow surface: slope.xy, height, fine grain
export const DETAIL_BAKE = /* glsl */ `
precision highp float;
in vec2 vUv; out vec4 o;
${HASH}
float surface(vec2 p) {
  vec2 w = vec2(gnoise(vec3(p * 4.0, 1.5), 4), gnoise(vec3(p * 4.0, 3.5), 4));
  p += 0.05 * w;
  float s = 0.0, a = 0.5, prev = 1.0; int f = 6;
  for (int i = 0; i < 6; i++) {
    float n = 1.0 - abs(gnoise(vec3(p * float(f), 0.5 + float(i)), f));
    n *= n; s += a * n * prev; prev = clamp(n * 1.4, 0.0, 1.0); a *= 0.52; f *= 2;
  }
  return s;
}
void main() {
  const float e = 1.0 / 1024.0;
  float h = surface(vUv);
  vec2 g = vec2(surface(vUv + vec2(e, 0.0)) - h, surface(vUv + vec2(0.0, e)) - h) / e;
  float grain = 0.5 + 0.35 * gnoise(vec3(vUv * 64.0, 0.5), 64) + 0.3 * gnoise(vec3(vUv * 180.0, 0.5), 180);
  o = vec4(clamp(g * 0.035 + 0.5, 0.0, 1.0), clamp(h * 0.95, 0.0, 1.0), grain);
}`;

// tileable 3D cloud noise: billows, erosion
export const CLOUD_BAKE = /* glsl */ `
precision highp float;
uniform float uSlice;
in vec2 vUv; out vec4 o;
${HASH}
void main() {
  vec3 p = vec3(vUv, uSlice);
  float w = 0.6 * worley(p * 4.0, 4) + 0.28 * worley(p * 8.0, 8) + 0.12 * worley(p * 16.0, 16);
  float g = 0.5 + 0.5 * (0.6 * gnoise(p * 4.0, 4) + 0.3 * gnoise(p * 8.0, 8) + 0.15 * gnoise(p * 16.0, 16));
  float e = 0.55 * worley(p * 8.0 + 0.5, 8) + 0.3 * worley(p * 16.0, 16) + 0.15 * worley(p * 24.0, 24);
  o = vec4(clamp(mix(g, w, 0.55) * 1.15, 0.0, 1.0), e, g, 1.0);
}`;
