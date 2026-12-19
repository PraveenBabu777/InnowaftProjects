/* =============================================================================
 * Smoke dissolve on scroll — tuning
 *
 * As the page scrolls, the hero text dissolves in irregular patches (noise
 * fixed to the page, so letters break up unevenly) and the dissolving edges
 * drift up/sideways like smoke. Scrolling back up brings it back exactly.
 * Used by the WebGL text layers (FluidTextLayer).
 * ========================================================================== */
export const SMOKE_START = 0; // px scrolled before the dissolve begins
export const SMOKE_END = 520; // px scrolled when the text is fully gone
export const SMOKE_SOFTNESS = 0.1; // width of the dissolving edge (higher = hazier)
export const SMOKE_SCALE = 0.03; // noise size (higher = smaller, finer patches)
export const SMOKE_DRIFT = 26; // px the dissolving edges drift (smoke wisps)
export const SMOKE_RISE = 18; // px the dissolving parts lift upward

/** The sticky box that holds the hero text; layers measure relative to it so the
    smoke pattern stays locked to the letters (no scroll reads → no jitter). */
export const heroPin = { el: null };

/** 0..1 dissolve for a layer; `delay` (0..0.6) makes it start a little later. */
export function smokeAmount(delay = 0) {
  if (typeof window === "undefined") return 0;
  const p = Math.min(1, Math.max(0, (window.scrollY - SMOKE_START) / (SMOKE_END - SMOKE_START)));
  return Math.min(1, Math.max(0, (p - delay) / (1 - delay)));
}

/**
 * GLSL. Needs: uniform float u_smoke (0..1); uniform vec2 u_smokeOrigin (page px
 * of this canvas's top-left, so the noise is shared by all layers).
 * smokeOffset(p) → px offset to sample from (wisps); smokeMask(p) → 0..1 visibility.
 */
export const SMOKE_GLSL = `
uniform float u_smoke;
uniform vec2 u_smokeOrigin;
float s_hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float s_noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(s_hash(i), s_hash(i + vec2(1.0, 0.0)), u.x),
             mix(s_hash(i + vec2(0.0, 1.0)), s_hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float s_fbm(vec2 p) {
  return s_noise(p) * 0.55 + s_noise(p * 2.1 + 5.2) * 0.3 + s_noise(p * 4.3 + 1.7) * 0.15;
}
float smokeField(vec2 pLocal) {
  return s_fbm((pLocal + u_smokeOrigin) * ${SMOKE_SCALE.toFixed(4)});
}
float smokeMask(vec2 pLocal) {
  if (u_smoke <= 0.0) return 1.0;
  float t = mix(-${SMOKE_SOFTNESS.toFixed(3)}, 1.0 + ${SMOKE_SOFTNESS.toFixed(3)}, u_smoke);
  return smoothstep(t - ${SMOKE_SOFTNESS.toFixed(3)}, t + ${SMOKE_SOFTNESS.toFixed(3)}, smokeField(pLocal));
}
vec2 smokeOffset(vec2 pLocal) {
  if (u_smoke <= 0.0) return vec2(0.0);
  vec2 q = (pLocal + u_smokeOrigin) * 0.012;
  vec2 swirl = vec2(s_noise(q + 3.1) - 0.5, s_noise(q + 9.7) - 0.5);
  float edge = 1.0 - smokeMask(pLocal);                    // more drift where it is dissolving
  return (swirl * ${SMOKE_DRIFT.toFixed(1)} + vec2(0.0, ${SMOKE_RISE.toFixed(1)})) * edge * u_smoke;
}`;
