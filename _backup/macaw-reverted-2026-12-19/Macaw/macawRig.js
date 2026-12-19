/* Macaw rig: loads the skinned glTF and turns a small "pose state" into joint rotations.
 *
 * The animation is skeletal and procedural, blended from separate poses:
 *   flap (cycle) · glide · flare (landing brake) · folded (perched)    — wings
 *   tucked (flight) · reach (landing) · grip (perched)                — legs
 * plus head/neck look-around and stabilisation, tail pitch/fan, blinking and breathing,
 * and a vertex-shader feather flutter. Bind pose = wings spread, body level, facing +Z,
 * every joint unrotated, so a pose is simply a rotation per joint.
 * Left-side poses are written once; the right side is mirrored (x, -y, -z). */
import { Euler, Quaternion, Vector3, DoubleSide } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { BONE_NAMES } from "./macawConfig";

const D = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const ORDER = "YZX"; // sweep (Y) · roll (Z) · twist (X, along the bone)

/* ---- static poses (left side), radians [x, y, z] */
const FOLDED = {
  shoulder: [1.5, 1.52, 0.25],
  elbow: [0.0, -2.6, 0.0],
  wrist: [0.0, 1.55, 0.0],
  sec1: [0.0, -1.57, 0.0],
  sec2: [0.0, 1.03, 0.0],
  sec3: [0.0, 1.03, 0.0],
};
const LEGS = {
  tucked: { thigh: [1.2, 0, -0.06], shin: [0.35, 0, 0], toeF: [1.0, 0, 0], toeF2: [0.9, 0, 0], toeB: [-1.0, 0, 0], toeB2: [-0.9, 0, 0] },
  reach: { thigh: [-0.3, 0, -0.1], shin: [0.15, 0, 0], toeF: [-0.2, 0, 0], toeF2: [0.15, 0, 0], toeB: [0.2, 0, 0], toeB2: [-0.15, 0, 0] },
  grip: { thigh: [-0.06, 0, -0.06], shin: [0.12, 0, 0], toeF: [0.55, 0, 0], toeF2: [0.95, 0, 0], toeB: [-0.6, 0, 0], toeB2: [-0.95, 0, 0] },
};

export class MacawRig {
  constructor(scene, bones, meshes, uniforms) {
    this.object = scene;
    this.bones = bones;
    this.meshes = meshes;
    this.u = uniforms;
    this._e = new Euler();
    this._q = new Quaternion();
    // lid axes (same formula as the generator): cross(gaze, up)
    this.lidAxis = {
      L: new Vector3().crossVectors(new Vector3(0.9, 0.08, 0.42).normalize(), new Vector3(0, 1, 0)).normalize(),
      R: new Vector3().crossVectors(new Vector3(-0.9, 0.08, 0.42).normalize(), new Vector3(0, 1, 0)).normalize(),
    };
  }

  set(name, x, y, z) {
    const b = this.bones[name];
    if (!b) return;
    this._e.set(x, y, z, ORDER);
    b.quaternion.setFromEuler(this._e);
  }
  /* left values → both sides */
  pair(base, [x, y, z]) {
    this.set(base + "L", x, y, z);
    this.set(base + "R", x, -y, -z);
  }

  /**
   * s = {
   *   t, phase (flap, rad), amp (0..1+), glide (0..1), flare (0..1), fold (0..1),
   *   legs: { tuck, reach, grip }  (weights, ~sum 1), bodyPitch (rad, nose up, for leg/head compensation),
   *   look: { yaw, pitch, roll }, neckPitch, tail: { pitch, fan, yaw }, blinkL, blinkR (0..1), jaw, breath (rad),
   *   flutter (shader amplitude, model metres), shake (0..1 wing-settle ruffle)
   * }
   */
  apply(s) {
    const ph = s.phase || 0;
    const amp = s.amp || 0;
    const glide = s.glide || 0;
    const flare = s.flare || 0;
    const fold = s.fold || 0;
    // --- wing: flap cycle around a spread base (cos φ = 1 → wings up)
    const up = Math.cos(ph), sn = Math.sin(ph);
    const recov = Math.max(0, -sn) * amp; // upstroke: wing partly folds
    const a = amp * (1 - glide);
    let sh = [
      -0.16 * sn * a + 0.1 * flare,
      -0.1 * sn * a - 0.45 * flare + 0.06 * glide,
      a * (0.95 * up + 0.12) + glide * 0.1 + flare * 0.25,
    ];
    let el = [0, -0.6 * recov * (1 - glide) - 0.15 * flare, 0.18 * recov];
    let wr = [0, 0.95 * recov * (1 - glide) + 0.1 * flare, -0.28 * a * up];
    let s1 = [0, 0.1 * recov, 0];
    let s2 = [0, 0.45 * recov * (1 - glide), 0];
    let s3 = [0, 0.55 * recov * (1 - glide), 0];
    // settle shuffle: little lifts while the wings close
    const sk = s.shake || 0;
    if (sk) {
      sh[2] += Math.sin(s.t * 21) * 0.08 * sk;
      wr[1] += Math.sin(s.t * 17) * 0.1 * sk;
    }
    // blend to folded
    const f = fold;
    const mixv = (v, k) => v.map((x, i) => lerp(x, FOLDED[k][i], f));
    sh = mixv(sh, "shoulder");
    el = mixv(el, "elbow");
    wr = mixv(wr, "wrist");
    s1 = mixv(s1, "sec1");
    s2 = mixv(s2, "sec2");
    s3 = mixv(s3, "sec3");
    this.pair("shoulder", sh);
    this.pair("elbow", el);
    this.pair("wrist", wr);
    this.pair("sec1", s1);
    this.pair("sec2", s2);
    this.pair("sec3", s3);

    // --- legs (weights) with body-pitch compensation so "down" stays down in the world
    const L = s.legs || { tuck: 1 };
    const comp = s.bodyPitch || 0;
    const legW = [["tucked", L.tuck || 0], ["reach", L.reach || 0], ["grip", L.grip || 0]];
    const wsum = legW.reduce((t, [, w]) => t + w, 0) || 1;
    for (const j of ["thigh", "shin", "toeF", "toeF2", "toeB", "toeB2"]) {
      const v = [0, 0, 0];
      for (const [k, w] of legW) LEGS[k][j].forEach((x, i) => (v[i] += (x * w) / wsum));
      if (j === "thigh") v[0] += comp * (1 - (L.tuck || 0) / wsum);
      this.pair(j, v);
    }

    // --- spine breathing, neck + head (stabilised against body pitch), jaw
    const br = s.breath || 0;
    this.set("spine", -br * 0.6, 0, 0);
    const look = s.look || { yaw: 0, pitch: 0, roll: 0 };
    const np = s.neckPitch || 0;
    this.set("neck", comp * 0.35 + np + br * 0.4, look.yaw * 0.35, look.roll * 0.3);
    this.set("head", comp * 0.65 - np + look.pitch, look.yaw * 0.65, look.roll * 0.7);
    this.set("jaw", -(s.jaw || 0), 0, 0);

    // --- tail
    const T = s.tail || { pitch: 0, fan: 0, yaw: 0 };
    this.set("tail1", T.pitch * 0.6, T.yaw * 0.6, 0);
    this.set("tail2", T.pitch * 0.4, T.yaw * 0.4, 0);
    this.set("tailL", 0, (T.fan || 0) * 0.5, 0);
    this.set("tailR", 0, -(T.fan || 0) * 0.5, 0);

    // --- eyelids: 0 open → 1 closed (sweep over the top of the eye)
    for (const S of ["L", "R"]) {
      const b = this.bones["lid" + S];
      if (!b) continue;
      const k = S === "L" ? s.blinkL || 0 : s.blinkR || 0;
      b.quaternion.setFromAxisAngle(this.lidAxis[S], -(0.42 + 0.58 * k) * Math.PI);
    }

    this.u.uTime.value = s.t || 0;
    this.u.uFlutter.value = s.flutter ?? 0.0012;
  }

  /** Mid-point under the toes (model space, root at origin, unrotated) for the current pose. */
  feetOffset() {
    const o = this.object;
    const keep = { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() };
    const rootBone = this.bones.root;
    const rk = { p: rootBone.position.clone(), q: rootBone.quaternion.clone() };
    o.position.set(0, 0, 0);
    o.quaternion.identity();
    o.scale.set(1, 1, 1);
    rootBone.quaternion.identity();
    o.updateMatrixWorld(true);
    const a = new Vector3(), b = new Vector3(), r = new Vector3();
    this.bones.toeFL.getWorldPosition(a);
    this.bones.toeFR.getWorldPosition(b);
    rootBone.getWorldPosition(r);
    const out = a.add(b).multiplyScalar(0.5).sub(r);
    out.y -= 0.006; // toe pad thickness
    o.position.copy(keep.p);
    o.quaternion.copy(keep.q);
    o.scale.copy(keep.s);
    rootBone.position.copy(rk.p);
    rootBone.quaternion.copy(rk.q);
    o.updateMatrixWorld(true);
    return out;
  }
}

export async function loadMacaw(url, onProgress) {
  const gltf = await new GLTFLoader().loadAsync(url, onProgress);
  const scene = gltf.scene;
  const byName = {};
  const meshes = [];
  scene.traverse((o) => {
    if (o.isBone) byName[o.name] = o;
    if (o.isSkinnedMesh || o.isMesh) meshes.push(o);
  });
  const bones = {};
  for (const [k, n] of Object.entries(BONE_NAMES)) if (byName[n]) bones[k] = byName[n];
  const uniforms = {
    uTime: { value: 0 },
    uFlutter: { value: 0.0012 },
    // letter occlusion: fragments behind the page plane (world z < 0) are hidden where the
    // headline's glyphs are (uMask = the text drawn in screen space, set by the stage)
    uMask: { value: null },
    uMaskOn: { value: 0 },
    uRes: { value: new Vector3(1, 1, 0) },
  };
  const inject = (mat, flutter) => {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader =
        "attribute float _flutter;\nuniform float uTime;\nuniform float uFlutter;\nvarying float vMacawZ;\n" +
        sh.vertexShader
          .replace(
            "#include <begin_vertex>",
            flutter
              ? `#include <begin_vertex>
            float fph = dot(position, vec3(91.0, 57.0, 73.0));
            transformed += objectNormal * _flutter * uFlutter * (sin(uTime * 6.3 + fph) * 0.6 + sin(uTime * 11.7 + fph * 1.7) * 0.4);`
              : "#include <begin_vertex>",
          )
          .replace("#include <project_vertex>", "#include <project_vertex>\n  vMacawZ = (modelMatrix * vec4(transformed, 1.0)).z;");
      sh.fragmentShader =
        "uniform sampler2D uMask;\nuniform float uMaskOn;\nuniform vec3 uRes;\nvarying float vMacawZ;\n" +
        sh.fragmentShader.replace(
          "void main() {",
          `void main() {
            if (uMaskOn > 0.5 && vMacawZ < -0.5 && texture2D(uMask, gl_FragCoord.xy / uRes.xy).a > 0.5) discard;`,
        );
    };
    mat.customProgramCacheKey = () => (flutter ? "macaw-feathers" : "macaw-eye");
  };
  for (const m of meshes) {
    m.frustumCulled = false; // bones move it far from its bind bounds
    m.castShadow = true;
    m.receiveShadow = true;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      if (mat.name === "Feathers" || mat.alphaTest > 0) {
        mat.side = DoubleSide;
        mat.alphaToCoverage = true; // soft feather edges with MSAA instead of hard cut-outs
        mat.alphaTest = 0.4;
        mat.envMapIntensity = 0.9;
        inject(mat, true);
      } else {
        mat.envMapIntensity = 1.2;
        inject(mat, false);
      }
    }
  }
  return new MacawRig(scene, bones, meshes, uniforms);
}

export const DEG = D;
export { FOLDED, LEGS }; // exposed for the dev pose lab
