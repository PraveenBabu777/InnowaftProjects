/* The soft forms every world stands on: rounded slabs with a fine seam below the lid, sockets with cables
   between them, and low relief lines on the floor. Everything is one plaster; only shape and shadow speak. */
import * as THREE from "three";
import { Route, random } from "./kit";

const CORNER = 8; // steps of a quarter turn
/** A solid with a rounded-square plan (w along x, d along z, corner radius r) and the given side view:
    `profile` = [[inset, y], …] from the foot to the top. Bends are smooth, seams stay crisp. */
export function loft(w, d, r, profile) {
  r = Math.min(r, w / 2 - 0.001, d / 2 - 0.001); const ring = [];
  for (let c = 0; c < 4; c++) for (let k = 0; k <= CORNER; k++) { const a = (c + k / CORNER) * Math.PI / 2; ring.push([Math.cos(a), Math.sin(a), (c === 0 || c === 3 ? 1 : -1) * (w / 2 - r), (c < 2 ? 1 : -1) * (d / 2 - r)]); }
  const side = profile.slice(1).map(([i1, y1], j) => { const [i0, y0] = profile[j], l = Math.hypot(i1 - i0, y1 - y0) || 1; return [(y1 - y0) / l, (i1 - i0) / l]; }); // outwards, upwards
  const lean = (j, near) => { const s = side[j], o = side[near]; if (!o || s[0] * o[0] + s[1] * o[1] < 0.72) return s; const x = s[0] + o[0], y = s[1] + o[1], l = Math.hypot(x, y); return [x / l, y / l]; };
  const pos = [], nor = [], put = ([cx, cz, ox, oz], [inset, y], [out, up]) => { pos.push(ox + cx * (r - inset), y, oz + cz * (r - inset)); nor.push(cx * out, up, cz * out); };
  for (let j = 0; j < side.length; j++) {
    const n0 = lean(j, j - 1), n1 = lean(j, j + 1), p0 = profile[j], p1 = profile[j + 1];
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; put(a, p0, n0); put(a, p1, n1); put(b, p1, n1); put(a, p0, n0); put(b, p1, n1); put(b, p0, n0); }
  }
  const top = profile.at(-1); for (let i = 0; i < ring.length; i++) { pos.push(0, top[1], 0); nor.push(0, 1, 0); put(ring[(i + 1) % ring.length], top, [0, 1]); put(ring[i], top, [0, 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); return g;
}
/** Side view of a slab from y0 to y1 with a soft upper edge and seams at the given heights. */
export function sideOf(y0, y1, bevel = 0.1, seams = [], deep = 0.07, wide = 0.055) {
  const foot = Math.min(0.03, (y1 - y0) / 5), p = [[foot, y0], [0, y0 + foot]], c = 0.022;
  for (const s of seams) p.push([0, s - wide / 2 - c], [c, s - wide / 2], [deep, s - wide / 2], [deep, s + wide / 2], [c, s + wide / 2], [0, s + wide / 2 + c]);
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; p.push([bevel * (1 - Math.cos(a)), y1 - bevel + bevel * Math.sin(a)]); }
  return p;
}

/** Corners of a line rounded off: a dense list of points. */
export function fillet(points, radius) {
  const out = [points[0].clone()], a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i]; a.subVectors(points[i - 1], p); b.subVectors(points[i + 1], p); const la = a.length(), lb = b.length(); if (la < 1e-4 || lb < 1e-4) continue;
    const c = Math.min(radius, la * 0.49, lb * 0.49); a.multiplyScalar(c / la).add(p); b.multiplyScalar(c / lb).add(p);
    for (let k = 0; k <= 9; k++) { const t = k / 9; out.push(a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p, 2 * t * (1 - t)).addScaledVector(b, t * t)); }
  }
  out.push(points.at(-1).clone()); return out;
}
class Along extends THREE.Curve { constructor(route) { super(); this.route = route; } getPoint(t, out = new THREE.Vector3()) { return this.route.point(t, out); } }
/** Round tube along a route. */
export const tube = (route, r, sides = 10) => new THREE.TubeGeometry(new Along(route), Math.max(4, Math.min(220, Math.ceil(route.length / 0.13))), r, sides);

/* ---- sockets and cables. A base is { x, z, w, d, h }; its sides that face the camera are "x" and "z" ---- */
export const CABLE = 0.085;
const spot = (base, side, u) => { const y = Math.min(0.62, base.h * 0.4); return side === "x" ? new THREE.Vector3(base.x + base.w / 2, y, base.z + u * base.d) : new THREE.Vector3(base.x + u * base.w, y, base.z + base.d / 2); };
export function socket(b, base, side, u, r = 0.17) {
  const p = spot(base, side, u); r = Math.min(r, p.y * 0.62); const turn = (g) => (side === "x" ? g.rotateY(Math.PI / 2) : g).translate(p.x, p.y, p.z);
  b.add(turn(new THREE.CircleGeometry(r, 28).translate(0, 0, 0.008)), 0.44).add(turn(new THREE.TorusGeometry(r, 0.024, 8, 32)), 0.97);
}
/** A small group of vents beside the sockets. */
export function vents(b, base, side, u, cols = 4) {
  for (let i = 0; i < cols; i++) for (let j = 0; j < 2; j++) { const p = spot(base, side, u), g = new THREE.CircleGeometry(0.045, 12).translate((i - (cols - 1) / 2) * 0.17, (j - 0.5) * 0.17, 0.006); b.add((side === "x" ? g.rotateY(Math.PI / 2) : g).translate(p.x, p.y, p.z), 0.5); }
}
/** The way of a cable from one socket to another: out of the wall, down to the floor, round the corners. */
export function cableWay([A, sa, ua], [B, sb, ub], out = 0.9) {
  const n = (s, k) => (s === "x" ? new THREE.Vector3(k, 0, 0) : new THREE.Vector3(0, 0, k)), a = spot(A, sa, ua), b = spot(B, sb, ub), low = (p, s) => { const q = p.clone().add(n(s, out)); q.y = CABLE; return q; }, p = low(a, sa), q = low(b, sb), mid = [];
  if (sa === "z" && sb === "z") { const z = Math.max(p.z, q.z) + 0.7; mid.push([p.x, z], [q.x, z]); } else if (sa === "x" && sb === "x") { const x = Math.max(p.x, q.x) + 0.7; mid.push([x, p.z], [x, q.z]); }
  else if (sa === "x") mid.push([Math.max(p.x, q.x), p.z], [q.x, Math.max(q.z, p.z)]); else mid.push([p.x, Math.max(p.z, q.z)], [Math.max(p.x, q.x), q.z]);
  return new Route(fillet([a.clone().sub(n(sa, 0.05)), a.clone().add(n(sa, 0.3)), p, ...mid.map(([x, z]) => new THREE.Vector3(x, CABLE, z)), q, b.clone().add(n(sb, 0.3)), b.clone().sub(n(sb, 0.05))], 0.95));
}

/* ---- the floor: thin raised lines that run in right angles, and a few flat plates ---- */
/** `keep(x, z)`: false where nothing should lie. */
export function relief(b, seed, { n = 12, reach = 19, keep = () => true } = {}) {
  const rnd = random(seed), W = 0.13, H = 0.06;
  for (let i = 0; i < n; i++) {
    const a = ((i + rnd() * 0.7) / n) * Math.PI * 2, far = 7 + rnd() * (reach - 7); let x = Math.cos(a) * far, z = Math.sin(a) * far, along = rnd() < 0.5; if (!keep(x, z)) continue;
    const s = rnd() < 0.5 ? -1 : 1, steps = [3 + rnd() * 4, 0.9 + rnd() * 1.3, 2 + rnd() * 4, ...(rnd() < 0.5 ? [1 + rnd() * 2] : [])];
    steps.forEach((l, k) => { const go = k % 2 ? l * (i % 2 ? 1 : -1) : l * s, w = along ? Math.abs(go) + W : W, d = along ? W : Math.abs(go) + W; b.box(x + (along ? go / 2 : 0), 0, z + (along ? 0 : go / 2), w, H, d, 0.97, 0.02); if (along) x += go; else z += go; along = !along; });
    if (i % 4 === 0) b.box(x, 0, z, along ? 2.6 : 0.9, H * 0.8, along ? 0.9 : 2.6, 0.97, 0.02);
  }
}
