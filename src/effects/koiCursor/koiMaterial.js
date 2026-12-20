import * as THREE from "three";
import { KOI } from "./koiConfig";

/* =============================================================================
 * Koi materials: three.js physical (PBR) materials patched so that
 *   - every vertex is wrapped onto the live spine (a float texture, one texel per
 *     spine node: position, back-tangent, side, up),
 *   - each part runs its own secondary motion (fins row and flutter, strands flow),
 *   - fine sculpted grooves are carved into the shading (procedural bump),
 *   - the water surface z = 0 is a real boundary: below it, fragments take on the
 *     water's tint, waver (refraction) and fade with depth (Beer–Lambert), so the
 *     fish is revealed and hidden by moving through the surface, not by a fade.
 * ========================================================================== */

export const SPINE_N = 64;

export const KIND = { rigid: 0, pectoral: 1, pelvic: 2, dorsal: 3, strand: 4 };

/** uniforms shared by every koi material (updated once per frame by the stage) */
export function createShared() {
  const data = new Float32Array(SPINE_N * 4 * 4);
  const tex = new THREE.DataTexture(data, SPINE_N, 4, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return {
    data,
    uniforms: {
      uSpine: { value: tex },
      uSpineLen: { value: 1 + KOI.plume },
      uL: { value: 140 },
      uTime: { value: 0 },
      uFinPhase: { value: 0 },
      uFold: { value: 0 },
      uFan: { value: 1 },
      uFlow: { value: 0 },
      uIdle: { value: 1 },
      uClarity: { value: KOI.clarity },
      uWaterTint: { value: new THREE.Color().fromArray(KOI.waterTint) },
    },
  };
}

const N1 = SPINE_N - 1;

export const VERT_COMMON = /* glsl */ `
uniform sampler2D uSpine;
uniform float uSpineLen, uL, uTime, uFinPhase, uFold, uFan, uFlow, uIdle;
attribute vec4 aAnim;
attribute vec2 aUv;
varying vec2 vKoiUv;
varying float vKoiZ;

vec3 koiRow(int i, int row) { return texelFetch(uSpine, ivec2(i, row), 0).xyz; }

void koiSpine(float u, out vec3 P, out vec3 B, out vec3 S, out vec3 U) {
  float f = clamp(u / uSpineLen, 0.0, 1.0) * ${N1}.0;
  int i0 = int(floor(f));
  int i1 = min(i0 + 1, ${N1});
  float k = f - float(i0);
  // Catmull-Rom on positions keeps the silhouette smooth between nodes
  int im = max(i0 - 1, 0);
  int ip = min(i1 + 1, ${N1});
  vec3 p0 = koiRow(im, 0), p1 = koiRow(i0, 0), p2 = koiRow(i1, 0), p3 = koiRow(ip, 0);
  float k2 = k * k, k3 = k2 * k;
  P = 0.5 * ((2.0 * p1) + (-p0 + p2) * k + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * k2 + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * k3);
  B = normalize(mix(koiRow(i0, 1), koiRow(i1, 1), k));
  S = normalize(mix(koiRow(i0, 2), koiRow(i1, 2), k));
  U = normalize(mix(koiRow(i0, 3), koiRow(i1, 3), k));
  P += B * max(u - uSpineLen, 0.0) * uL;
}

/* per-part secondary motion, in fish space (body lengths) */
vec3 koiAnimate(vec3 lp) {
#if KOI_KIND == 1
  // pectoral fins: independent rowing strokes, fold back along the body when fast
  float a = aAnim.x, b = aAnim.y, side = aAnim.z;
  float ph = uFinPhase + (side > 0.0 ? 0.0 : 2.1);
  lp.z += sin(ph - a * 1.4) * (0.022 + 0.028 * uIdle) * a;
  lp.z += 0.0055 * sin(b * 9.0 - uTime * 5.3 + side * 1.7 + a * 4.0) * a;
  lp.x += (uFold * 0.085 + 0.016 * sin(ph + 0.9)) * a * a;
  lp.y -= side * uFold * 0.07 * a * a;
#elif KOI_KIND == 2
  float a = aAnim.x, side = aAnim.z;
  lp.z += sin(uFinPhase * 1.3 + side * 1.1 - a * 1.6) * 0.012 * a;
  lp.x += uFold * 0.03 * a;
  lp.y -= side * uFold * 0.03 * a;
#elif KOI_KIND == 3
  float t = aAnim.x, h = aAnim.y;
  lp.y += 0.012 * sin(t * 16.0 - uTime * 4.2) * h + 0.008 * sin(uTime * 2.3 + t * 5.0) * h * h;
#elif KOI_KIND == 4
  // tail strands, filaments, petals: fan out when slow, stream together when fast, flowing waves
  float d = max(lp.x - aAnim.z, 0.0);
  lp.y = aAnim.w + (lp.y - aAnim.w) * uFan;
  float w = sin(aAnim.x + uFlow - d * 7.0);
  lp.y += aAnim.y * w * pow(d, 1.25);
  lp.z += aAnim.y * 0.5 * cos(aAnim.x * 1.37 + uTime * 1.9 - d * 5.0) * d;
  lp.x -= aAnim.y * 0.25 * abs(w) * d * d * (1.0 - uFan); // strands pulled back at speed
#endif
  return lp;
}

/* fish space → world (px), with refraction waver below the surface */
vec3 koiWorld(vec3 lp, vec3 n, out vec3 wn) {
  vec3 P, B, S, U;
  koiSpine(lp.x, P, B, S, U);
  vec3 wp = P + (S * lp.y + U * lp.z) * uL;
  float depth = max(-wp.z, 0.0);
  float wav = smoothstep(0.0, 24.0, depth) * 2.4;
  wp.xy += wav * vec2(sin(wp.y * 0.045 + uTime * 2.3), cos(wp.x * 0.04 + uTime * 1.9));
  wn = normalize(B * n.x + S * n.y + U * n.z);
  return wp;
}
`;

const FRAG_COMMON = /* glsl */ `
uniform float uGrooveFreq, uBump, uGrooveAO, uClarity, uFade;
uniform vec3 uWaterTint;
varying vec2 vKoiUv;
varying float vKoiZ;

/* sculpted ridges: rounded crests, narrow valleys, gently wandering like combed clay */
float koiHeight(vec2 uv) {
  float v = uv.y * uGrooveFreq + 0.55 * sin(uv.x * 13.0 + uv.y * 4.0) + 0.22 * sin(uv.x * 37.0 + uv.y * 11.0);
  // fade ridges that get finer than ~3 px on screen (no shimmering pixel grid)
  float fw = fwidth(v);
  return mix(pow(abs(sin(3.14159265 * v)), 0.6), 0.62, smoothstep(0.18, 0.42, fw));
}
vec3 koiBump(vec3 p, vec3 n, float h) {
  vec3 dpx = dFdx(p), dpy = dFdy(p);
  float dhx = dFdx(h), dhy = dFdy(h);
  vec3 r1 = cross(dpy, n), r2 = cross(n, dpx);
  float det = dot(dpx, r1);
  vec3 g = sign(det) * (dhx * r1 + dhy * r2);
  return normalize(abs(det) * n - g);
}
`;

function patch(shader, shared, own, kind) {
  Object.assign(shader.uniforms, shared.uniforms, own);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\n" + VERT_COMMON)
    .replace(
      "#include <beginnormal_vertex>",
      `vec3 koiN;
       vec3 koiPos = koiWorld(koiAnimate(position), normal, koiN);
       vec3 objectNormal = koiN;
       vKoiUv = aUv; vKoiZ = koiPos.z;`
    )
    .replace("#include <begin_vertex>", "vec3 transformed = koiPos;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\n" + FRAG_COMMON)
    .replace("void main() {", "void main() {\n  float koiH = koiHeight(vKoiUv);")
    .replace("#include <color_fragment>", "#include <color_fragment>\n  diffuseColor.rgb *= mix(1.0, 0.84 + 0.16 * koiH, uGrooveAO);")
    .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n  normal = koiBump(-vViewPosition, normal, koiH * uBump);")
    .replace(
      "#include <opaque_fragment>",
      `#include <opaque_fragment>
  {
    float kd = max(-vKoiZ, 0.0);
    // under water: tinted, flattened, fading with depth
    float lum = dot(gl_FragColor.rgb, vec3(0.3333));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, uWaterTint * (0.7 + 0.35 * lum), 1.0 - exp(-kd / 10.0));
    // wet glint right at the waterline as the body passes through the surface
    gl_FragColor.rgb += 0.28 * exp(-vKoiZ * vKoiZ / 2.0);
    gl_FragColor.a *= exp(-kd / uClarity) * uFade;
    if (gl_FragColor.a < 0.004) discard;
  }`
    );
  void kind;
}

/**
 * opts: { kind, look: 'pearl' | 'red' | 'fin' | 'strand', grooves, bump, ao, renderOrder }
 */
export function makeKoiMaterial(shared, opts) {
  const looks = {
    pearl: { roughness: 0.4, clearcoat: 0.75, clearcoatRoughness: 0.2, sheen: 0.55, sheenRoughness: 0.45, sheenColor: new THREE.Color("#fff1e2"), iridescence: 0.14, iridescenceIOR: 1.3 },
    red: { roughness: 0.55, clearcoat: 0.2, clearcoatRoughness: 0.35, sheen: 0.15, sheenRoughness: 0.6, sheenColor: new THREE.Color("#ff2a10"), specularIntensity: 0.35, envMapIntensity: 0.45 },
    fin: { roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.22, sheen: 0.7, sheenRoughness: 0.4, sheenColor: new THREE.Color("#fff6ec"), iridescence: 0.1 },
    strand: { roughness: 0.55, clearcoat: 0.2, clearcoatRoughness: 0.35, sheen: 0.15, sheenRoughness: 0.6, sheenColor: new THREE.Color("#ff2a10"), specularIntensity: 0.35, envMapIntensity: 0.45 },
  };
  const reds = opts.look === "red" || opts.look === "strand";
  const m = new THREE.MeshPhysicalMaterial({
    // reds are lit darker so the tone mapper keeps them a deep, saturated red (not salmon)
    color: reds ? new THREE.Color().setScalar(0.62) : 0xffffff,
    vertexColors: true,
    transparent: true,
    side: opts.kind === KIND.rigid ? THREE.FrontSide : THREE.DoubleSide,
    ...looks[opts.look],
  });
  if (opts.offset) {
    m.polygonOffset = true;
    m.polygonOffsetFactor = -1;
    m.polygonOffsetUnits = -opts.offset;
  }
  m.defines = { KOI_KIND: opts.kind };
  const own = {
    uGrooveFreq: { value: opts.grooves ?? 30 },
    uBump: { value: opts.bump ?? 0.8 },
    uGrooveAO: { value: opts.ao ?? 1 },
    uFade: { value: 1 },
  };
  m.userData.own = own;
  m.onBeforeCompile = (shader) => patch(shader, shared, own, opts.kind);
  m.customProgramCacheKey = () => "koi-" + opts.kind;
  return m;
}

/** flat silhouette for the soft drop shadow (rendered into a small target, then blurred) */
export function makeShadowMaterial(shared, kind) {
  return new THREE.ShaderMaterial({
    defines: { KOI_KIND: kind },
    uniforms: { ...shared.uniforms, uFade: { value: 1 } },
    vertexShader: VERT_COMMON + `
      void main() {
        vec3 wn;
        vec3 wp = koiWorld(koiAnimate(position), normal, wn);
        vKoiZ = wp.z; vKoiUv = aUv;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uClarity, uFade;
      varying float vKoiZ;
      void main() {
        float a = exp(-max(-vKoiZ, 0.0) / (uClarity * 0.35)) * uFade;
        gl_FragColor = vec4(a, a, a, a);
      }`,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.CustomBlending,
    blendEquation: THREE.MaxEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
  });
}
