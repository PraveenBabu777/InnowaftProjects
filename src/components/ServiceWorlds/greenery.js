/* Leaves and grass as real shapes: trees with a round crown of overlapping leaves, and turf with blades standing
   on it. Used by the Games, AR / VR and Hybrid Applications worlds. Every blade and leaf is one-sided and faces the side the camera is on. */
import * as THREE from "three";
import { RoundedBoxGeometry, merge, random } from "./kit";

const UP = new THREE.Vector3(0, 1, 0), FACING = Math.PI / 4; // the direction of the camera on the plan
const shape = (pos, nor) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); return g; };

/** Blades of grass on the top and the two visible sides of a box standing on y = 0. `r`: its corner radius, `long`: length of a blade. */
function blades(w, h, d, r, long, dense, seed) {
  const rnd = random(seed), pos = [], nor = [], n = new THREE.Vector3(), tip = new THREE.Vector3(), side = new THREE.Vector3(), p = new THREE.Vector3(), wide = long * 0.34;
  const blade = (lean) => {
    const l = long * (0.6 + rnd() * 0.7), a = FACING + (rnd() - 0.5) * 1.5; if (lean) side.crossVectors(UP, n).normalize(); else side.set(Math.cos(a), 0, -Math.sin(a));
    tip.copy(n).multiplyScalar(lean ? 0.45 : 0).addScaledVector(UP, lean ? 0.7 : 1).add(new THREE.Vector3(rnd() - 0.5, 0, rnd() - 0.5).multiplyScalar(0.9)).normalize().multiplyScalar(l);
    pos.push(p.x - side.x * wide / 2, p.y, p.z - side.z * wide / 2, p.x + side.x * wide / 2, p.y, p.z + side.z * wide / 2, p.x + tip.x, p.y + tip.y, p.z + tip.z);
    const m = n.clone().add(new THREE.Vector3(rnd() - 0.5, lean ? 0.35 : 0, rnd() - 0.5).multiplyScalar(0.9)).normalize(); for (let k = 0; k < 3; k++) nor.push(m.x, m.y, m.z);
  };
  const inside = (x, z) => { const X = Math.abs(x) - w / 2 + r, Z = Math.abs(z) - d / 2 + r; return X < 0 || Z < 0 || X * X + Z * Z < r * r; };
  for (let i = w * d * dense; i > 0; i--) { p.set((rnd() - 0.5) * w * 0.98, h - 0.01, (rnd() - 0.5) * d * 0.98); if (!inside(p.x, p.z)) continue; n.copy(UP); blade(false); }
  const flat = 1 - (r * 2) / Math.min(w, d);
  for (let i = d * h * dense * 0.8; i > 0; i--) { p.set(w / 2 - 0.005, rnd() * h * 0.94, (rnd() - 0.5) * d * flat); n.set(1, 0, 0); blade(true); }
  for (let i = w * h * dense * 0.8; i > 0; i--) { p.set((rnd() - 0.5) * w * flat, rnd() * h * 0.94, d / 2 - 0.005); n.set(0, 0, 1); blade(true); }
  for (let i = r * h * dense * 1.3; i > 0; i--) { const a = rnd() * Math.PI / 2; n.set(Math.cos(a), 0, Math.sin(a)); p.set(w / 2 - r + n.x * r, rnd() * h * 0.94, d / 2 - r + n.z * r); blade(true); }
  return shape(pos, nor);
}
/** A piece of lawn standing on y. */
export function turf(b, x, y, z, w, h, d = w, r = 0.12) {
  const seed = Math.round(Math.abs(x * 71 + z * 37 + w * 13)) + 1, low = b.seg === 1;
  b.one(() => { b.as("moss"); if (r > 0.2) b.slab(x, y, z, w, h, d, 0.94, r, 0.08); else b.box(x, y, z, w, h, d, 0.94, r); b.add(blades(w, h, d, r, 0.17, low ? 55 : 120, seed).translate(x, y, z), 1); });
}
/** The same as one shape around its middle, for instances. `long` is relative to the shape. */
export function turfBlock(w, h, d, low, long = 0.13) {
  return merge([new RoundedBoxGeometry(w, h, d, 2, Math.min(0.07, h / 3)), blades(w, h, d, 0.07, long, low ? 70 : 170, 5).translate(0, -h / 2, 0)]);
}

/** `count` leaves lying over each other on a ball of radius r, tips down. */
export function leaves(r, count, size, seed, pick) {
  const rnd = random(seed), pos = [], nor = [], n = new THREE.Vector3(), L = new THREE.Vector3(), N = new THREE.Vector3(), W = new THREE.Vector3(), a = new THREE.Vector3(), c = new THREE.Vector3(), f = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count, q = i * 2.39996 + (rnd() - 0.5) * 0.3, s = Math.sqrt(1 - y * y), spin = (rnd() - 0.5) * 1.5, lift = 0.22 + rnd() * 0.5, l = size * (0.75 + rnd() * 0.5), w = l * 0.72, mine = pick(rnd()); if (!mine) continue;
    n.set(Math.cos(q) * s, y, Math.sin(q) * s); L.copy(UP).multiplyScalar(-1).addScaledVector(n, n.y); if (L.lengthSq() < 1e-3) L.set(1, 0, 0); L.normalize().applyAxisAngle(n, spin).multiplyScalar(Math.cos(lift)).addScaledVector(n, Math.sin(lift)).normalize();
    N.copy(n).addScaledVector(L, -n.dot(L)).normalize(); W.crossVectors(L, N);
    const at = (x, t, z) => n.clone().multiplyScalar(r - 0.02).addScaledVector(L, (t - 0.3) * l).addScaledVector(W, x * w).addScaledVector(N, z * l);
    const B = at(0, 0, 0), M1 = at(0, 0.35, 0.02), R1 = at(0.46, 0.33, 0.1), L1 = at(-0.46, 0.33, 0.1), M2 = at(0, 0.7, 0), R2 = at(0.42, 0.68, 0.06), L2 = at(-0.42, 0.68, 0.06), T = at(0, 1, -0.14);
    for (const tri of [[B, R1, M1], [B, M1, L1], [M1, R1, R2], [M1, R2, M2], [M1, M2, L2], [M1, L2, L1], [M2, R2, T], [M2, T, L2]]) {
      f.crossVectors(a.subVectors(tri[1], tri[0]), c.subVectors(tri[2], tri[0])).normalize().addScaledVector(n, 0.45).normalize(); for (const p of tri) { pos.push(p.x, p.y, p.z); nor.push(f.x, f.y, f.z); }
    }
  }
  return shape(pos, nor);
}
const crowns = {};
/** Round tree with a crown of leaves, on a square of lawn standing on y. */
export function leafTree(b, x, z, y, s = 1) {
  const low = b.seg === 1, r = 1.18, high = 2.12, h = 0.42 * s, y0 = y + h;
  crowns[b.seg] ??= [[0, 0.4], [0.4, 0.75], [0.75, 1]].map(([from, to]) => leaves(r, low ? 260 : 460, low ? 0.58 : 0.5, 11, (k) => k >= from && k < to));
  b.one(() => {
    turf(b, x, y, z, 2.5 * s, h, 2.5 * s, 0.4 * s);
    b.as("trunk").add(new THREE.LatheGeometry([[0.5, 0], [0.34, 0.07], [0.24, 0.2], [0.19, 0.45], [0.18, 0.8], [0.26, 1.2]].map(([a, c]) => new THREE.Vector2(a, c)), 24).scale(s, s, s).translate(x, y0, z), 0.95);
    for (const a of [0.2, 1.4, 2.9, 4.6]) b.add(new THREE.CylinderGeometry(0.06, 0.09, 0.75, 8).translate(0, 0.37, 0).rotateZ(-0.75).rotateY(a).scale(s, s, s).translate(x, y0 + 0.78 * s, z), 0.95);
    b.as("leafDeep").add(new THREE.SphereGeometry(r * 0.97, 28, 20).scale(s, s, s).translate(x, y0 + high * s, z), 1);
    ["leaf", "leafLight", "leafDeep"].forEach((ink, i) => b.as(ink).add(crowns[b.seg][i].clone().scale(s, s, s).translate(x, y0 + high * s, z), 1));
  });
}
