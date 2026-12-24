/* Shared building blocks of the four worlds: the two-theme palette, geometry helpers and the
   spring-driven instances that float on their own and give way to the cursor. */
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export { mergeGeometries, RoundedBoxGeometry };

/* ---- palette: [light, dark]. Page and accent are the site's own tokens (theme.css) ---- */
export const LOOK = {
  light: { page: 0xfffafa, key: 2.9, keyColor: 0xfffaf6, fill: 0.55, ground: 0xcfc7c7, rim: 0.3, env: 0.62, exposure: 1, shadow: 0.2 },
  dark: { page: 0x121010, key: 3.5, keyColor: 0xf6f1f0, fill: 0.55, ground: 0x0a0909, rim: 2.6, env: 0.7, exposure: 1.1, shadow: 0.6 },
};
const INKS = {
  body: { color: [0xe9e4e4, 0x575353], rough: [0.72, 0.58], metal: [0, 0.25] }, // plaster / graphite
  pale: { color: [0xf7f3f3, 0x767171], rough: [0.6, 0.42], metal: [0, 0.35] },
  mid: { color: [0xc6c0c0, 0x353232], rough: [0.6, 0.5], metal: [0.1, 0.4] },
  dark: { color: [0x2c2929, 0x0f0e0e], rough: [0.45, 0.4], metal: [0.2, 0.4] },
  cloth: { color: [0x4a4646, 0x1b1919], rough: [0.95, 0.95], metal: [0, 0] },
  metal: { color: [0xd8d3d3, 0xa39f9f], rough: [0.3, 0.26], metal: [0.85, 1] },
  screen: { color: [0x151313, 0x070606], rough: [0.16, 0.14], metal: [0.1, 0.2] }, // glossy black glass
  accent: { color: [0x000000, 0xffffff], rough: [1, 1], metal: [1, 0], glow: [0.12, 0.8] },
};
const FLAT = { // unlit: lines, light pulses, interface marks
  line: { color: [0xaaa3a3, 0x5e5959], opacity: [1, 1] },
  ink: { color: [0x1c1a1a, 0xf4efef], opacity: [1, 1] },
  soft: { color: [0x8f8888, 0x8a8484], opacity: [1, 1] },
  onScreen: { color: [0xf4efef, 0xe6e0e0], opacity: [1, 1] }, // marks on a black screen: light in both themes
  onScreenSoft: { color: [0x6d6868, 0x5a5555], opacity: [1, 1] },
  card: { color: [0x2e2a2a, 0x242121], opacity: [1, 1] },
  glass: { color: [0xffffff, 0xd8d2d2], opacity: [0.42, 0.075] },
  edge: { color: [0x8d8686, 0xbcb6b6], opacity: [0.75, 0.5] },
};

export function createMaterials() {
  const m = {};
  for (const [k, d] of Object.entries(INKS)) m[k] = new THREE.MeshStandardMaterial({ roughness: d.rough[0], metalness: d.metal[0] });
  m.accent.fog = false; // the same black or white at any distance
  m.voxel = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.gloss = new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.06 });
  for (const k of Object.keys(FLAT)) {
    m[k] = new THREE.MeshBasicMaterial({ toneMapped: false });
    if (k === "glass" || k === "edge") Object.assign(m[k], { transparent: true, depthWrite: false, side: THREE.DoubleSide });
  }
  const grids = [];
  const set = (look) => {
    const i = look === "dark" ? 1 : 0;
    for (const [k, d] of Object.entries(INKS)) {
      m[k].color.set(d.color[i]); m[k].roughness = d.rough[i]; m[k].metalness = d.metal[i];
      if (d.glow) { m[k].emissive.set(d.color[i]); m[k].emissiveIntensity = d.glow[i]; }
    }
    m.voxel.color.copy(m.body.color); m.voxel.roughness = m.body.roughness; m.voxel.metalness = m.body.metalness;
    m.gloss.color.copy(m.screen.color); m.gloss.roughness = m.screen.roughness; m.gloss.metalness = m.screen.metalness;
    for (const [k, d] of Object.entries(FLAT)) { m[k].color.set(d.color[i]); m[k].opacity = d.opacity[i]; }
    for (const g of grids) { g.uniforms.uInk.value.set(FLAT.line.color[i]); g.uniforms.uStrong.value.set(FLAT.ink.color[i]); g.uniforms.uAmount.value = [0.55, 0.6][i]; }
  };
  return { ...m, set, grids, dispose() { [...Object.values(m), ...grids].forEach((x) => x.dispose()); } };
}

/* ---- numbers ---- */
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export function random(seed) { // the same world on every visit
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function noise2(seed) {
  const r = random(seed), g = Float32Array.from({ length: 4096 }, r), at = (x, y) => g[((y & 63) << 6) | (x & 63)];
  const one = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, h = y - j, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h); return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v); };
  return (x, y) => one(x, y) * 0.55 + one(x * 2.1 + 9, y * 2.1 + 4) * 0.3 + one(x * 4.3 + 3, y * 4.3 + 7) * 0.15;
}

/* ---- geometry ---- */
/** A box with soft edges at any place; for merging many still parts into one mesh. */
export const block = (w, h, d, x = 0, y = 0, z = 0, r = 0.03, seg = 1) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)).translate(x, y, z);
export const slab = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
export const merge = (list) => {
  const flat = list.map((g) => { const f = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(f.attributes)) if (n !== "position" && n !== "normal") f.deleteAttribute(n); return f; });
  const out = mergeGeometries(flat); list.forEach((g) => g.dispose()); flat.forEach((g) => g.dispose()); return out;
};
/** A smooth rounded solid that can be bent: `bend(v)` moves each point. */
export function softBox(w, h, d, r, seg, bend) {
  let g = new THREE.BoxGeometry(w, h, d, seg[0], seg[1], seg[2]); g.deleteAttribute("uv"); g.deleteAttribute("normal"); g = mergeVertices(g, 1e-5);
  const p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3(), inner = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); c.copy(v).clamp(inner.clone().negate(), inner); v.sub(c);
    if (v.lengthSq() > 1e-10) v.setLength(r); v.add(c); bend?.(v); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
/** A flat band (a strap, a ring) swept along `path(t)`; `side(t)` is the direction of its width. */
export function band(path, side, width, thick, steps = 64) {
  const ring = 14, pos = [], idx = [], a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, c = path(t), w = side(t).normalize(), W = (typeof width === "function" ? width(t) : width) / 2, T = thick / 2;
    a.copy(path(Math.max(0, t - 0.004))); b.copy(path(Math.min(1, t + 0.004))).sub(a).normalize(); n.crossVectors(b, w).normalize();
    for (let k = 0; k < ring; k++) { const q = (k / ring) * Math.PI * 2, x = Math.sign(Math.cos(q)) * Math.abs(Math.cos(q)) ** 0.35 * W, y = Math.sin(q) * T; pos.push(c.x + w.x * x + n.x * y, c.y + w.y * x + n.y * y, c.z + w.z * x + n.z * y); }
  }
  for (let i = 0; i < steps; i++) for (let k = 0; k < ring; k++) { const p = i * ring + k, q = i * ring + ((k + 1) % ring); idx.push(p, p + ring, q, q, p + ring, q + ring); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function roundedShape(w, h, r) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2; r = Math.min(r, x, y);
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0).lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2).lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI).lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
/** Rounded plate facing +z. */
export const plate = (w, h, r, d = 0.05, bevel = 0.015, x = 0, y = 0, z = 0) => new THREE.ExtrudeGeometry(roundedShape(w - bevel * 2, h - bevel * 2, r), { depth: Math.max(0.001, d - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10 }).translate(x, y, z - d / 2 + bevel);
export const face = (w, h, r, x = 0, y = 0, z = 0) => new THREE.ShapeGeometry(roundedShape(w, h, r), 10).translate(x, y, z);
/** Rounded outline (a thin frame) facing +z. */
export function frame(w, h, r, t = 0.02, d = 0.02, x = 0, y = 0, z = 0) {
  const s = roundedShape(w, h, r); s.holes.push(roundedShape(w - t * 2, h - t * 2, Math.max(0.001, r - t)));
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }).translate(x, y, z - d / 2);
}

/* ---- voxels: one mesh without hidden faces, ambient occlusion baked into the corners ---- */
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export function voxelMesh(cells, size, rnd) {
  const key = (x, y, z) => x + 64 + (y + 64) * 128 + (z + 64) * 16384, solid = new Map();
  cells.forEach(([x, y, z, s = 1]) => solid.set(key(x, y, z), [x, y, z, s * (0.94 + rnd() * 0.1)]));
  const has = (x, y, z) => (solid.has(key(x, y, z)) ? 1 : 0), pos = [], nor = [], col = [], idx = [];
  for (const [x, y, z, tone] of solid.values()) for (const [dx, dy, dz] of DIRS) {
    if (has(x + dx, y + dy, z + dz)) continue;
    const u = dx ? [0, 1, 0] : [1, 0, 0], v = dx ? [0, 0, 1] : dy ? [0, 0, 1] : [0, 1, 0], base = pos.length / 3, ao = [];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const f = [x + dx, y + dy, z + dz], s1 = has(f[0] + u[0] * a, f[1] + u[1] * a, f[2] + u[2] * a), s2 = has(f[0] + v[0] * b, f[1] + v[1] * b, f[2] + v[2] * b);
      const c = has(f[0] + u[0] * a + v[0] * b, f[1] + u[1] * a + v[1] * b, f[2] + u[2] * a + v[2] * b), o = s1 && s2 ? 0 : 3 - s1 - s2 - c;
      ao.push(o); const k = tone * [0.42, 0.62, 0.82, 1][o];
      pos.push((x + (dx + u[0] * a + v[0] * b) / 2) * size, (y + (dy + u[1] * a + v[1] * b) / 2) * size, (z + (dz + u[2] * a + v[2] * b) / 2) * size); nor.push(dx, dy, dz); col.push(k, k, k);
    }
    const flip = (dx || -dy || dz) * (dx ? 1 : dy ? 1 : 1) < 0, t = ao[0] + ao[2] > ao[1] + ao[3] ? [0, 1, 2, 0, 2, 3] : [1, 2, 3, 1, 3, 0];
    if (flip) t.reverse(); t.forEach((i) => idx.push(base + i));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}

/* ---- things that float, turn and give way to the cursor ---- */
const q = new THREE.Quaternion(), qs = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), mat = new THREE.Matrix4();
/** How strongly the cursor's line of sight passes a point (0..1); `away` receives the direction out of its way. */
const away = new THREE.Vector3();
export function near(cursor, x, y, z, radius) {
  if (cursor.power < 0.002) { away.set(0, 0, 0); return 0; }
  const { o, d } = cursor, wx = x - o.x, wy = y - o.y, wz = z - o.z, t = wx * d.x + wy * d.y + wz * d.z;
  away.set(wx - d.x * t, wy - d.y * t, wz - d.z * t); const l2 = away.lengthSq(); away.multiplyScalar(1 / Math.sqrt(l2 + 1e-4));
  return Math.exp(-l2 / (radius * radius)) * cursor.power;
}
/** Damped spring of `n` numbers: physical, never jumps, and independent of the frame rate. */
export class Springs {
  constructor(n, stiff = 38, damp = 9) { this.v = new Float32Array(n); this.s = new Float32Array(n); this.k = stiff; this.c = damp; }
  to(i, target, dt) { this.s[i] += ((target - this.v[i]) * this.k - this.s[i] * this.c) * dt; return (this.v[i] += this.s[i] * dt); }
}
/** Instances of one shape. item: { p, s = 1 | [x,y,z], r, tone, bob: [height, speed, phase], spin: [x,y,z] } */
export class Swarm {
  constructor(geometry, material, items, { cast = true, receive = true, push = 0, radius = 2.4 } = {}) {
    this.items = items; this.push = push; this.radius = radius; this.springs = new Springs(items.length * 3);
    const m = (this.mesh = new THREE.InstancedMesh(geometry, material, items.length)); m.castShadow = cast; m.receiveShadow = receive; m.frustumCulled = false;
    if (items.some((i) => i.tone != null)) { const c = new THREE.Color(); items.forEach((it, i) => m.setColorAt(i, c.setScalar(it.tone ?? 1))); }
    this.update(0, 0, { power: 0 });
  }
  update(t, dt, cursor) {
    const { items, springs: s, mesh } = this;
    for (let i = 0; i < items.length; i++) {
      const it = items[i], b = it.bob, y = it.p[1] + (b ? Math.sin(t * b[1] + b[2]) * b[0] : 0);
      p.set(it.p[0], y, it.p[2]);
      if (this.push) { const f = near(cursor, p.x, p.y, p.z, this.radius) * this.push; p.x += s.to(i * 3, away.x * f, dt); p.y += s.to(i * 3 + 1, away.y * f, dt); p.z += s.to(i * 3 + 2, away.z * f, dt); }
      if (it.r) q.setFromEuler(e.set(...it.r)); else q.identity();
      if (it.spin) q.multiply(qs.setFromEuler(e.set(it.spin[0] * t, it.spin[1] * t, it.spin[2] * t)));
      if (Array.isArray(it.s)) sc.set(...it.s); else sc.setScalar(it.s ?? 1);
      mesh.setMatrixAt(i, mat.compose(p, q, sc));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}
/** Straight thin bars between pairs of points ([a, b] as Vector3), re-laid whenever the points move. */
export class Links {
  constructor(material, pairs, width = 0.02) {
    this.pairs = pairs; this.width = width; this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, pairs.length); this.mesh.frustumCulled = false; this.update();
  }
  update() {
    this.pairs.forEach(([a, b], i) => { p.subVectors(b, a); const l = p.length(); q.setFromUnitVectors(Z, p.multiplyScalar(1 / (l || 1))); mat.compose(p.addVectors(a, b).multiplyScalar(0.5), q, sc.set(this.width, this.width, l)); this.mesh.setMatrixAt(i, mat); });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const Z = new THREE.Vector3(0, 0, 1);
/** Points travelling along polylines at an even speed. */
export class Route {
  constructor(points) { this.p = points; this.at = [0]; for (let i = 1; i < points.length; i++) this.at.push(this.at[i - 1] + points[i].distanceTo(points[i - 1])); this.length = this.at.at(-1); }
  point(t, out) { const d = clamp01(t) * this.length; let i = 1; while (i < this.at.length - 1 && this.at[i] < d) i++; return out.lerpVectors(this.p[i - 1], this.p[i], (d - this.at[i - 1]) / (this.at[i] - this.at[i - 1] || 1)); }
}

/** A floor of fine lines that fades out with distance; it lifts and brightens around the cursor. */
export function gridFloor(materials, { size = 46, cell = 1.5, wave = 0, seg = 1, y = 0.012 }) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uInk: { value: new THREE.Color() }, uStrong: { value: new THREE.Color() }, uAmount: { value: 0.5 }, uCell: { value: cell }, uHalf: { value: size / 2 }, uTime: { value: 0 }, uWave: { value: wave }, uCursor: { value: new THREE.Vector3(0, 0, 0) } },
    vertexShader: `uniform float uTime, uWave, uHalf; uniform vec3 uCursor; varying vec2 vP; varying float vL;
      void main(){ vec3 p = position; vP = p.xz; float r = length(p.xz) / uHalf;
        vec2 c = p.xz - uCursor.xy; vL = exp(-dot(c, c) / 7.) * uCursor.z;
        p.y += uWave * ((sin(p.x * .45 + uTime * .5) + sin(p.z * .6 - uTime * .37)) * .16 * smoothstep(.05, .5, r) + vL * .75);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform vec3 uInk, uStrong; uniform float uAmount, uCell, uHalf; uniform vec3 uCursor; varying vec2 vP; varying float vL;
      float lines(vec2 p, float w){ vec2 g = abs(fract(p - .5) - .5) / fwidth(p); return 1. - min(min(g.x, g.y) / w, 1.); }
      void main(){ vec2 p = vP / uCell, c = vP - uCursor.xy; float near = exp(-dot(c, c) / 9.) * uCursor.z;
        float a = max(lines(p, 1.3) * .55, lines(p / 4., 1.7)) * uAmount; a *= 1. - smoothstep(.35, 1., length(vP) / uHalf);
        gl_FragColor = vec4(mix(uInk, uStrong, near * .8), a * (1. + near * .8));
        #include <colorspace_fragment>
      }`,
  });
  materials.grids.push(material);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2), material); mesh.position.y = y;
  mesh.userData.update = (t, cursor) => { material.uniforms.uTime.value = t; material.uniforms.uCursor.value.set(cursor.ground.x, cursor.ground.z, cursor.power); };
  return mesh;
}
