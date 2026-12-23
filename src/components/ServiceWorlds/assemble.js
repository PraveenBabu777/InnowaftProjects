/* How a world appears: first only its ground plan is drawn on the page, then it is built, piece by piece,
   from the middle outwards and from the ground up. Every block drops into place in a raw, darker tone and gets its
   finish a moment later; the small things follow, and the hero object is put together last.
   Each world has its own clock (seconds since its building began, `clocks`). The work is done on the
   graphics card: every piece knows its foot (aFoot) and when it is due (aDue: start, duration). When the
   clock has run out the shader changes nothing, so the finished world is exactly the modelled one. */
import * as THREE from "three";
import { merge, random, slab } from "./kit";

export const BUILD = 3.6; // seconds from the first block to the finished world
const DONE = BUILD + 1; // every piece also has its finish by then
const OUTWARD = 0.085, UPWARD = 0.15, LOOSE = 0.22; // delay per unit of distance and of height, and by chance
const HERO = 1.5; // how much later the hero object begins

const head = (gap) => `#include <common>
  #ifdef CLAY
    varying vec3 vRaw;
  #endif
  attribute vec3 aFoot; attribute vec2 aDue; uniform vec4 uClocks;
  float builtTime(){ return uClocks[int(clamp(floor(-modelMatrix[3].z / ${gap.toFixed(1)} + .5), 0., 3.))] - aDue.x; }`;
const body = `#include <begin_vertex>
  { float t = builtTime(), k = clamp(t / aDue.y, 0., 1.);
    if (k < 1.) {
      float q = k - 1., wide = 1. - pow(1. - min(k * 1.7, 1.), 3.), high = max(0., 1. + 2.3 * q * q * q + 1.3 * q * q); // the footprint opens first, the height settles with a small overshoot
      transformed = aFoot + (transformed - aFoot) * vec3(wide, high, wide); transformed.y -= q * q * q * 1.3;
    }
    #ifdef CLAY
      vRaw = mix(vec3(.62, .59, .59), vec3(1.), smoothstep(0., .55, t - aDue.y * .8)); // raw → finished
    #endif
  }`;
const varying = "#include <common>\n#ifdef CLAY\n varying vec3 vRaw;\n#endif", tint = "#include <color_fragment>\n#ifdef CLAY\n diffuseColor.rgb *= vRaw;\n#endif";

export function createAssembly(gap) {
  const clocks = new THREE.Vector4(), uniforms = { uClocks: { value: clocks } }, plans = [], own = [], seen = new Set();
  const patch = (material) => {
    if (seen.has(material)) return; seen.add(material); if (material.isMeshStandardMaterial) material.defines = { ...material.defines, CLAY: "" };
    const before = material.onBeforeCompile, key = material.customProgramCacheKey(); // the lit materials bring their own tone curve (kit.js): kept
    material.onBeforeCompile = (s, gl) => { before.call(material, s, gl); Object.assign(s.uniforms, uniforms); s.vertexShader = s.vertexShader.replace("#include <common>", head(gap)).replace("#include <begin_vertex>", body); s.fragmentShader = s.fragmentShader.replace("#include <common>", varying).replace("#include <color_fragment>", tint); };
    material.customProgramCacheKey = () => `assemble ${key}`;
  };
  const depth = new THREE.MeshDepthMaterial(); patch(depth); own.push(depth); // shadows grow with what casts them
  const going = [false, false, false, false], box = new THREE.Box3(), v = new THREE.Vector3(), m = new THREE.Matrix4();

  /** Something that belongs to no world, and is always there. */
  const always = (mesh) => { const n = mesh.geometry.attributes.position.count; mesh.geometry.setAttribute("aFoot", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); mesh.geometry.setAttribute("aDue", new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? 1 : -1e3)), 2)); };

  /** Gives every piece of a finished world its foot and its turn. `world.hero`: the objects built last. */
  const prepare = (world, index) => {
    const { group } = world, rnd = random(41 + index), jobs = [], outlines = [], hero = new Map(); group.updateMatrixWorld(true);
    const home = group.matrixWorld.clone().invert(); (world.hero ?? []).forEach((o) => o.traverse((x) => { if (x.isMesh) hero.set(x, hero.size); }));
    const due = (p, height, mesh) => { // when, and for how long
      const late = hero.has(mesh), start = Math.hypot(p.x, p.z) * OUTWARD + Math.max(0, p.y) * UPWARD + (late ? HERO + Math.min(0.9, hero.get(mesh) * 0.03) : rnd() * LOOSE) + (mesh.userData.after ?? 0);
      return [start, 0.42 + Math.min(6, height) * 0.15];
    };
    group.traverse((mesh) => {
      if (!mesh.isMesh) return; const g = mesh.geometry, pos = g.attributes.position, n = pos.count, toWorld = m.multiplyMatrices(home, mesh.matrixWorld).clone(), one = new THREE.Vector3().setFromMatrixScale(toWorld).y;
      patch(mesh.material); if (mesh.castShadow) mesh.customDepthMaterial = depth;
      if (mesh.isInstancedMesh) { // each instance is a piece
        g.computeBoundingBox(); const b = g.boundingBox, foot = [(b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2], when = new Float32Array(mesh.count * 2);
        for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); const h = (b.max.y - b.min.y) * v.setFromMatrixScale(m).y; v.setFromMatrixPosition(m).applyMatrix4(toWorld); jobs.push([when, i, 1, ...due(v, h * one, mesh)]); }
        g.setAttribute("aFoot", new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => foot[i % 3]), 3)); g.setAttribute("aDue", new THREE.InstancedBufferAttribute(when, 2)); return;
      }
      const foot = new Float32Array(n * 3), when = new Float32Array(n * 2);
      for (const [from, count] of g.userData.parts ?? [[0, n]]) {
        box.makeEmpty(); for (let i = from; i < from + count; i++) box.expandByPoint(v.fromBufferAttribute(pos, i));
        const x = (box.min.x + box.max.x) / 2, y = box.min.y, z = (box.min.z + box.max.z) / 2; for (let i = from; i < from + count; i++) { foot[i * 3] = x; foot[i * 3 + 1] = y; foot[i * 3 + 2] = z; }
        jobs.push([when, from, count, ...due(v.set(x, y, z).applyMatrix4(toWorld), (box.max.y - y) * one, mesh)]);
      }
      g.setAttribute("aFoot", new THREE.BufferAttribute(foot, 3)); g.setAttribute("aDue", new THREE.BufferAttribute(when, 2));
      if (g.userData.plan?.length) outlines.push([mesh, g.userData.plan]);
    });
    const end = jobs.reduce((a, [, , , s, d]) => Math.max(a, s + d), 0), k = BUILD / end; // whatever its size, a world takes BUILD seconds
    for (const [when, from, count, s, d] of jobs) for (let i = from; i < from + count; i++) { when[i * 2] = s * k; when[i * 2 + 1] = d * k; }

    // the ground plan: thin outlines of everything that will stand on the floor
    const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }); own.push(material); plans[index] = { material, meshes: [] };
    for (const [mesh, plan] of outlines) {
      const T = 0.055, lines = plan.flatMap(([x, z, w, d]) => [slab(w + T, 0.004, T, x, 0.02, z - d / 2), slab(w + T, 0.004, T, x, 0.02, z + d / 2), slab(T, 0.004, d, x - w / 2, 0.02, z), slab(T, 0.004, d, x + w / 2, 0.02, z)]);
      const o = new THREE.Mesh(merge(lines), material); mesh.add(o); plans[index].meshes.push(o);
    }
  };

  return {
    clocks, prepare, always,
    setLook(name) { plans.forEach(({ material }) => material.color.set(name === "dark" ? 0x8a8484 : 0x8f8888)); }, // the tone of the fine lines (`soft` in kit.js)
    dispose() { own.forEach((x) => x.dispose()); },
    /** `u`: place on the flight. A world begins when the camera is on its way to it, and starts over once it has been out of sight. */
    step(u, dt, calm) {
      for (let i = 0; i < 4; i++) {
        const d = Math.abs(u - i); let c = clocks.getComponent(i);
        if (calm) c = DONE; else if (d >= 0.97) { c = 0; going[i] = false; } else { if (d < (i ? 0.45 : 0.4)) going[i] = true; if (going[i]) c = Math.min(DONE, c + dt); }
        clocks.setComponent(i, c); const p = plans[i]; if (p) { const a = 0.75 * (1 - THREE.MathUtils.smoothstep(c, BUILD * 0.4, BUILD * 0.85)); p.material.opacity = a; p.meshes.forEach((o) => { o.visible = a > 0.002; }); }
      }
    },
    /** How far world i has been built, 0..1. */
    built: (i) => Math.min(1, clocks.getComponent(i) / BUILD),
  };
}
