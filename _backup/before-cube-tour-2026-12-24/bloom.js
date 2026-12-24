/* The object under the cursor, and the one the red cube is on, shows what it is really made of (colours.js: which colour and material, matter.js: their
   surfaces): colour, texture, sheen and relief come up together at its visual centre and drift outwards over its
   surface like smoke, and draw back the same way when the cursor or the cube leaves. At rest every world is plaster or graphite.
   Uses the objects of the dragging (grab.js, aGrab). Each has its own progress, so any number can come and go at
   the same time; it lies in a small texture that every vertex looks its object up in. Nothing is compiled or
   created while hovering, and an object at progress 0 is drawn exactly as without this file. */
import * as THREE from "three";
import { inkColour, inkOf, partColour } from "./colours";
import { MATTER, grainOf, grainVertex, matterGLSL } from "./matter";

const COME = 0.4, GO = 0.5; // seconds for the colours to spread, and to draw back
const BIG = 0.015; // so much longer per unit of size
const EASE = 20; // how quickly the spreading takes up speed or turns round
const LOOKS = 0.07; // seconds between two looks at what is under a resting cursor, or under the red cube
const BELOW = 0.35, BESIDE = 0.06; // how far from its faces the red cube still counts as being on something, or against it
const VIVID = { light: 1, dark: 0.62 }; // the colours at night, under the brighter lamp

const ACROSS = 64; // objects per row of the texture, two texels each: centre and size | progress and seed
const vertexHead = `#include <common>
  attribute vec4 aSoul, aTint, aGrain; uniform highp sampler2D tBloom; varying vec2 vBloom; varying vec3 vSoul, vSpread; varying vec4 vTint, vGrain;`;
const vertexBody = `#include <project_vertex>
  { int id = int(aGrab + .5); ivec2 at = ivec2((id % ${ACROSS}) * 2, id / ${ACROSS}); vBloom = texelFetch(tBloom, at + ivec2(1, 0), 0).xy; vSoul = vSpread = vec3(0.); vTint = vGrain = vec4(0.);
    if (vBloom.x > 0.) { // how far from the line of sight through the object's centre: from the middle of what is seen to its outline
      vec4 c = texelFetch(tBloom, at, 0); vec3 o = (viewMatrix * vec4(c.xyz, 1.)).xyz, axis = normalize(o); o = mvPosition.xyz - o; vSpread = (o - axis * dot(o, axis)) / c.w;
      vSoul = aSoul.xyz; vTint = aTint; ${grainVertex}
      #ifdef USE_INSTANCING
        vSoul += mat3(instanceMatrix) * position / c.w;
      #endif
    }
  }`;
const fragmentHead = `#include <common>
  uniform float uBloomTime, uVivid, uBloomCalm; varying vec2 vBloom; varying vec3 vSoul, vSpread; varying vec4 vTint, vGrain;
  float bloomHash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float bloomNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(bloomHash(i), bloomHash(i + vec3(1,0,0)), f.x), mix(bloomHash(i + vec3(0,1,0)), bloomHash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(bloomHash(i + vec3(0,0,1)), bloomHash(i + vec3(1,0,1)), f.x), mix(bloomHash(i + vec3(0,1,1)), bloomHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float bloomMask(){
    if (vBloom.x >= 1.) return 1.; if (uBloomCalm > .5) return smoothstep(0., 1., vBloom.x);
    vec3 p = vSoul * 2. + vBloom.y * vec3(31., 17., 23.); float t = uBloomTime * .22; // the smoke lies on the object, and drifts a little
    vec3 w = vec3(bloomNoise(p + vec3(0., -t, 4.)), bloomNoise(p + vec3(7., t, 1.)), bloomNoise(p + vec3(3., 9., t))) - .5;
    float wide = bloomNoise(p + w * 1.9 + vec3(t, 0., 0.)), fine = bloomNoise(p * 2.7 + w * 3.2 - vec3(0., t * 1.6, 0.)) * .72 + bloomNoise(p * 6.1 + w * 4.) * .28;
    float d = length(vSpread) + (wide - .5) * .62 + (fine - .5) * .14, front = mix(-.1, 2.12, vBloom.x);
    float m = clamp((front - d) / .8, 0., 1.); return smoothstep(fine * .26, .74 + fine * .26, m) * smoothstep(0., .1, vBloom.x); // thin wisps at the edge, full behind it
  }`;
const flatBody = `if (vBloom.x > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, vTint.rgb * (int(vTint.w * 65535. + .5) % 64 == ${MATTER.indexOf("led")} ? 1. : uVivid), bloomMask());
  #include <alphamap_fragment>`; // lines and marks: colour only
/* Lit surfaces. The slopes are taken outside of any condition, where they are defined. */
const litBody = `float bare = 0.; Matter matter = Matter(vec3(0.), 1., 0., 0., vec3(0.)); vec3 grainX = dFdx(vGrain.xyz), grainY = dFdy(vGrain.xyz);
  if (vBloom.x > 0.) { bare = bloomMask(); if (bare > 0.) {
    matterPx = max(length(grainX), length(grainY)); vec3 flatN = cross(grainX, grainY); matter = matterOf(int(vTint.w * 65535. + .5), vTint.rgb, vGrain.xyz, flatN / max(length(flatN), 1e-12), vGrain.w);
    diffuseColor.rgb = mix(diffuseColor.rgb, matter.colour * uVivid, bare); } }
  #include <alphamap_fragment>`;
const LIT = [
  ["#include <emissivemap_fragment>", "totalEmissiveRadiance += matter.glow * bare;"],
  ["#include <roughnessmap_fragment>", "roughnessFactor = mix(roughnessFactor, matter.rough, bare);"],
  ["#include <metalnessmap_fragment>", "metalnessFactor = mix(metalnessFactor, matter.metal, bare);"],
  ["#include <normal_fragment_maps>", `{ float hx = dFdx(matter.high), hy = dFdy(matter.high); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
    if (bare > 0.) { vec3 a = cross(sy, normal), b = cross(normal, sx); float det = dot(sx, a) * faceDirection; vec3 slope = sign(det) * (hx * a + hy * b) / max(abs(det), 1e-9); slope *= min(1., .7 / max(length(slope), 1e-6)); normal = normalize(normal - slope * bare); } }`], // relief: the height bends the normal, never by more than some 35 degrees
];

/** @param dot  () => the red cube: { t: its object, p: where it is, size, on: what it rides on, if that is known } or null while it is not there */
export function createBloom(canvas, grab, M, { calm, onHover, dot }) {
  const { things } = grab, tex = new THREE.DataTexture(new Float32Array(ACROSS * 8), ACROSS * 2, 1, THREE.RGBAFormat, THREE.FloatType);
  const uniforms = { tBloom: { value: tex }, uBloomTime: { value: 0 }, uVivid: { value: 1 }, uBloomCalm: { value: calm ? 1 : 0 } };
  const seen = new Set(), alive = new Set(); // alive: objects with some colour, or on their way to it
  const v = new THREE.Vector3(), m = new THREE.Matrix4(), c = new THREE.Color();

  const patch = (material) => {
    if (seen.has(material)) return; seen.add(material); const before = material.onBeforeCompile, key = material.customProgramCacheKey(), lit = !!material.isMeshStandardMaterial;
    material.onBeforeCompile = (s, gl) => { before.call(material, s, gl); Object.assign(s.uniforms, uniforms); s.vertexShader = s.vertexShader.replace("#include <common>", vertexHead).replace("#include <project_vertex>", vertexBody); s.fragmentShader = s.fragmentShader.replace("#include <common>", lit ? fragmentHead + matterGLSL : fragmentHead).replace("#include <alphamap_fragment>", lit ? litBody : flatBody); if (lit) for (const [chunk, more] of LIT) s.fragmentShader = s.fragmentShader.replace(chunk, `${chunk}\n${more}`); };
    material.customProgramCacheKey = () => `bloom ${key}`;
  };
  /** The matrix an object moves with: that of its group, or of its instance. */
  const frame = (t) => { if (t.instance == null) return m.copy(t.root.matrixWorld); t.root.getMatrixAt(t.instance, m); return m.premultiply(t.root.matrixWorld); };

  /** Gives every vertex its natural colour and material, and its place in the object and on its part. After grab.prepare for the same group. */
  const prepare = (group, world) => {
    const mine = []; group.updateMatrixWorld(true); group.traverse((mesh) => { if (mesh.isMesh) { patch(mesh.material); if (mesh.geometry.attributes.aGrab && mesh.userData.grab !== false) mine.push(mesh); } });
    const at = new THREE.Matrix4();
    for (const mesh of mine) { // how large each object is around its centre
      const g = mesh.geometry, ids = g.attributes.aGrab.array, p = g.attributes.position;
      const reach = (id) => { const t = things[id]; if (!t) return; t.centre ??= t.box.getCenter(new THREE.Vector3()); t.radius = Math.max(t.radius ?? 1e-3, v.distanceTo(t.centre)); };
      if (mesh.isInstancedMesh) for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); at.multiplyMatrices(mesh.matrixWorld, m); for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(at); reach(ids[i]); } }
      else for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(mesh.matrixWorld); reach(ids[k]); }
    }
    for (const mesh of mine) {
      const g = mesh.geometry, ids = g.attributes.aGrab.array, n = ids.length, soul = new Int16Array(n * 4), tint = new Uint16Array(n * 4), { parts, inks, tones } = g.userData, ink = parts ? null : inkOf(mesh, M);
      let kind = 0; const kinds = []; const put = (i, t) => { v.sub(t.centre).divideScalar(t.radius); soul[i * 4] = v.x * 32767; soul[i * 4 + 1] = v.y * 32767; soul[i * 4 + 2] = v.z * 32767; tint[i * 4] = Math.min(1, c.r) * 65535; tint[i * 4 + 1] = Math.min(1, c.g) * 65535; tint[i * 4 + 2] = Math.min(1, c.b) * 65535; tint[i * 4 + 3] = kind; };
      if (mesh.isInstancedMesh) for (let i = 0; i < n; i++) {
        const t = things[ids[i]]; if (!t) continue; kind = inkColour(c, typeof ink === "function" ? ink(i) : ink, world); if (mesh.instanceColor) c.multiplyScalar(0.4 + 0.6 * mesh.instanceColor.array[i * 3]);
        mesh.getMatrixAt(i, m); v.setFromMatrixPosition(m).applyMatrix4(mesh.matrixWorld); put(i, t);
      } else for (const [k, [from, count]] of (parts ?? [[0, n]]).entries()) for (let i = from; i < from + count; i++) {
        const t = things[ids[i]]; if (!t) continue; if (parts) kind = partColour(c, inks[k], tones[k], world); else { kind = inkColour(c, ink, world); if (g.attributes.color) c.multiplyScalar(Math.max(0.03, g.attributes.color.getX(i))); } kinds[k] = kind;
        v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(mesh.matrixWorld); put(i, t);
      }
      if (!mesh.isInstancedMesh && mesh.material.isMeshStandardMaterial) g.setAttribute("aGrain", grainOf(mesh, parts ?? [[0, n]], kinds));
      const Kind = mesh.isInstancedMesh ? THREE.InstancedBufferAttribute : THREE.BufferAttribute; g.setAttribute("aSoul", new Kind(soul, 4, true)); g.setAttribute("aTint", new Kind(tint, 4, true));
    }
    for (const t of things) if (t?.centre && !t.home) { t.home = t.centre.clone().applyMatrix4(frame(t).invert()); t.glow = 0; t.pace = 0; }
    const rows = Math.ceil(things.length / ACROSS); if (rows > tex.image.height) { tex.dispose(); const data = new Float32Array(ACROSS * 8 * rows); data.set(tex.image.data); tex.image = { data, width: ACROSS * 2, height: rows }; tex.needsUpdate = true; }
  };

  /* ---- what the cursor is on: a mouse or pen only; a finger has nothing to hover with ---- */
  const at = { x: 0, y: 0, on: false, moved: false }; let since = 0, hover = null;
  const move = (e) => { if (e.pointerType === "touch") return; at.x = e.clientX; at.y = e.clientY; at.on = e.target === canvas; at.moved = true; if (at.on || hover) onHover(); };
  const leave = (e) => { if (!e.relatedTarget) { at.on = false; at.moved = true; onHover(); } };
  const on = [[window, "pointermove", move], [document, "mouseout", leave], [window, "blur", leave]]; on.forEach(([t, n, f]) => t.addEventListener(n, f, { passive: true }));

  /* ---- what the red cube is on: the object right below it, else one it is held against ---- */
  const ray = new THREE.Ray(), DOWN = new THREE.Vector3(0, -1, 0), SIDES = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]].map((d) => new THREE.Vector3(...d)); let looked = LOOKS, ridden = null;
  const under = () => {
    const c = dot?.(); if (!c) return null; if (c.on) return things.find((t) => t?.root === c.on) ?? null;
    const meet = (dir, gap) => { ray.origin.copy(c.p); ray.direction.copy(dir); return grab.trace(ray, c.size / 2 + gap, c.t)?.t; };
    let t = meet(DOWN, BELOW); for (let i = 0; !t && c.t.on && i < SIDES.length; i++) t = meet(SIDES[i], BESIDE); return t ?? null; // against something: only while it is dragged about
  };

  const step = (dt) => {
    looked += dt; if (looked > LOOKS || calm) { looked = 0; ridden = under(); if (ridden?.home) alive.add(ridden); }
    since += dt; uniforms.uBloomTime.value += calm ? 0 : dt;
    if (grab.held) hover = grab.held; // in the hand it keeps its colours, wherever the cursor is
    else if (!at.on) hover = null; else if (at.moved || since > LOOKS || calm) { since = 0; at.moved = false; hover = grab.pick(at.x, at.y)?.t ?? null; } // objects and camera move under a resting cursor too
    if (hover && hover.home) alive.add(hover); if (!alive.size) return;
    const data = tex.image.data;
    for (const t of alive) {
      const wanted = t === hover || t === ridden, want = wanted ? 1 / (COME + t.radius * BIG) : -1 / (GO + t.radius * BIG); t.pace += (want - t.pace) * (1 - Math.exp(-dt * EASE)); t.glow += t.pace * dt; // it turns round from where it is
      if (t.glow >= 1) { t.glow = 1; t.pace = Math.min(0, t.pace); } if (t.glow <= 0 && !wanted) { t.glow = 0; t.pace = 0; alive.delete(t); } t.glow = Math.max(0, t.glow);
      grab.carry(t, v.copy(t.home).applyMatrix4(frame(t))); const o = t.id * 8; data[o] = v.x; data[o + 1] = v.y; data[o + 2] = v.z; data[o + 3] = t.radius; data[o + 4] = t.glow; data[o + 5] = (t.id * 0.618) % 1;
    }
    tex.needsUpdate = true;
  };
  return {
    prepare, step, alive, get hover() { return hover; }, get ridden() { return ridden; },
    get busy() { for (const t of alive) if ((t !== hover && t !== ridden) || t.glow < 1) return true; return false; },
    setLook(name) { uniforms.uVivid.value = VIVID[name]; },
    dispose() { on.forEach(([t, n, f]) => t.removeEventListener(n, f)); tex.dispose(); },
  };
}
