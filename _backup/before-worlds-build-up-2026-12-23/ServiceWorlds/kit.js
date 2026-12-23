/* Shared building blocks of the four worlds: the clay palette, geometry helpers and the
   spring-driven instances that float on their own and give way to the cursor. */
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export { mergeGeometries, RoundedBoxGeometry };

/* ---- the look: one white and cool-grey clay model. By day it stands in a bright studio; in dark mode
   it is dusk: the same clay in low blue light, and the light lines, displays and
   small lamps glow. `page` is the site's own page colour (--bg-primary in theme.css), so hero, worlds and
   book share one background. Lights are balanced so that a white top face lands just under white: no tone mapping. ---- */
export const LOOK = {
  light: { page: 0xfffafa, key: 1.5, keyColor: 0xffffff, fill: 1.5, sky: 0xffffff, ground: 0xcfd8e6, env: 0.14, shadow: 0.34, shadowColor: 0x7f8ca2, ao: 1, glow: 0.22 },
  dark: { page: 0x121010, key: 1.15, keyColor: 0xdde7ff, fill: 0.68, sky: 0xbfd0f5, ground: 0x7f93b8, env: 0.05, shadow: 0.5, shadowColor: 0x0e1219, ao: 1.1, glow: 0.8 },
};
export const SHADE = 0x7f8ca2; // what shadows and corners tend to
const CLAY = { // [colour, roughness]: matte, no metal anywhere
  body: [0xe8ebf1, 0.92],
  pale: [0xf7f8fa, 0.86],
  mid: [0xd3d9e2, 0.92],
  dark: [0xb7c0cd, 0.92],
  cloth: [0xcdd4de, 1],
  metal: [0xeef0f5, 0.7], // the smoothest clay: device shells
  screen: [0xc6ceda, 0.75], // a switched-on display: grey, so that white marks read on it
};
const FLAT = { // unlit: light lines, pulses, interface marks. [colour, opacity, colour at dusk, opacity at dusk]
  line: [0xffffff, 1],
  ink: [0xffffff, 1],
  soft: [0xa9b4c4, 1, 0xdfe8f8],
  onScreen: [0xffffff, 1],
  onScreenSoft: [0xdfe5ed, 1, 0x9fadc3],
  card: [0xcad2dd, 1, 0x64718a],
  glass: [0xffffff, 0.34, 0xc4d3f0, 0.2],
  edge: [0xffffff, 0.95, 0xdfe8f8, 0.8],
  glow: [0xffffff, 1],
  halo: [0xffffff, 0.42, 0xc4d3f0, 0.24],
};

export function createMaterials() {
  const m = {};
  for (const [k, [color, roughness]] of Object.entries(CLAY)) m[k] = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
  m.voxel = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xf9fafc, roughness: 0.9, metalness: 0 }); // tones baked per block (Build)
  m.gloss = m.screen;
  m.accent = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, emissive: 0xffffff, emissiveIntensity: 0.22 }); // the leading cube: the whitest thing here
  for (const [k, [color, opacity]] of Object.entries(FLAT)) m[k] = new THREE.MeshBasicMaterial({ color, opacity, ...(opacity < 1 ? { transparent: true, depthWrite: false, side: THREE.DoubleSide } : {}) });
  const extra = []; // made by one world, thrown away with the rest
  const set = (name) => {
    const dusk = name === "dark"; m.accent.emissiveIntensity = LOOK[name].glow;
    for (const [k, [c, o, c2 = c, o2 = o]] of Object.entries(FLAT)) { m[k].color.set(dusk ? c2 : c); m[k].opacity = dusk ? o2 : o; }
  };
  return { ...m, set, extra, dispose() { [...Object.values(m), ...extra].forEach((x) => x.dispose()); } };
}

/* ---- numbers ---- */
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export function random(seed) { // the same world on every visit
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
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
