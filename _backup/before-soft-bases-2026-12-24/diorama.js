/* The miniature-model kit all four worlds are built from: jointed plaster blocks, platforms, stairs,
   voxel trees and clouds, inlaid light paths, and smooth solids for the hero objects.
   Worlds are laid out on an isometric plan: +x runs to the lower right of the screen, +z to the
   lower left. `at(across, toward)` gives the plan position of a place on the screen instead. */
import * as THREE from "three";
import { Route, RoundedBoxGeometry, Springs, Swarm, near, random } from "./kit";

export const TURN = -Math.PI / 4; // how the plan is turned towards the camera
export const FRONT = Math.PI / 4; // rotation.y of an object on the plan that should face the camera
const D = Math.SQRT1_2;
export const at = (across, toward) => [(across + toward) * D, (toward - across) * D];

const tint = (t) => [t, t, t]; // the warmth is in the material
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), v4 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);

/** Collects many still parts, each with its own tone, into one mesh. `seg`: 1 = lighter geometry. */
export class Build {
  constructor(low) { this.seg = low ? 1 : 2; this.parts = []; this.m = new THREE.Matrix4(); }
  /** Runs `fn` with everything placed and turned relative to a point. */
  in(x, y, z, turn, fn) { const old = this.m; this.m = old.clone().multiply(m4.compose(v4.set(x, y, z), q4.setFromEuler(e4.set(0, turn, 0)), one)); fn(); this.m = old; return this; }
  add(geometry, tone = 1) {
    let g = geometry; if (g.index) { g = g.toNonIndexed(); geometry.dispose(); }
    g.applyMatrix4(this.m); this.parts.push([g, tint(tone), this.name]); return this;
  }
  /** Everything `fn` adds is one object for the hand (grab.js); the same name joins it to others. */
  one(fn, name = {}) { const old = this.name; this.name ??= name; fn(); this.name = old; return this; }
  /** Box standing on y. */
  box(x, y, z, w, h, d, tone = 1, r = 0.05) { return this.add(new RoundedBoxGeometry(w, h, d, this.seg, Math.min(r, w / 2.05, h / 2.05, d / 2.05)).translate(x, y + h / 2, z), tone); }
  puck(x, y, z, r, h, tone = 1, bevel = 0.06, n = 40) { return this.add(puck(r, h, bevel, n).translate(x, y, z), tone); }
  mesh(M) {
    let n = 0; for (const [g] of this.parts) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), parts = [], keys = []; let o = 0;
    for (const [g, c, name] of this.parts) { const k = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); for (let i = 0; i < k; i++) col.set(c, (o + i) * 3); parts.push([o, k]); keys.push(name); o += k; g.dispose(); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.userData = { parts, keys }; // which vertices are one piece: for the building-up (assemble.js), and which object it is part of (grab.js)
    this.parts = []; const mesh = new THREE.Mesh(g, M.voxel); mesh.castShadow = mesh.receiveShadow = true; return mesh;
  }
}

/** Round solid with soft rims, standing on y = 0. */
export function puck(r, h, bevel = 0.06, n = 40, r2 = r) {
  const b = Math.min(bevel, h / 2.05, r2 / 2, r / 2), p = [new THREE.Vector2(0, 0)];
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; p.push(new THREE.Vector2(r - b + Math.sin(a) * b, b - Math.cos(a) * b)); }
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; p.push(new THREE.Vector2(r2 - b + Math.cos(a) * b, h - b + Math.sin(a) * b)); }
  p.push(new THREE.Vector2(0, h)); return new THREE.LatheGeometry(p, n);
}

/* ---- architecture ---- */
/** A platform of jointed blocks of uneven size; courses of stone on its sides. */
export function platform(b, rnd, x, z, w, d, y, h, { max = 2.3, tone = 0.87, jitter = 0.05, course = 1.15 } = {}) {
  const rows = Math.max(1, Math.round(h / course)), hh = h / rows;
  for (let r = 0; r < rows; r++) {
    const top = r === rows - 1, cut = (x0, z0, w0, d0) => {
      const big = Math.max(w0, d0);
      if (big > max || (big > max * 0.62 && rnd() < 0.4)) { const f = 0.34 + rnd() * 0.32; if (w0 >= d0) { cut(x0, z0, w0 * f, d0); cut(x0 + w0 * f, z0, w0 * (1 - f), d0); } else { cut(x0, z0, w0, d0 * f); cut(x0, z0 + d0 * f, w0, d0 * (1 - f)); } return; }
      if (!top && x0 > x - w / 2 + 0.01 && z0 > z - d / 2 + 0.01 && x0 + w0 < x + w / 2 - 0.01 && z0 + d0 < z + d / 2 - 0.01) return; // never seen
      const out = rnd() < 0.2 ? 0.05 : 0; // some stones stand proud
      b.box(x0 + w0 / 2, y + r * hh, z0 + d0 / 2, w0 - 0.025 + out, hh - 0.012 + (top ? (rnd() - 0.3) * jitter : 0), d0 - 0.025 + out, tone * (0.95 + rnd() * 0.06), 0.045);
    }; cut(x - w / 2, z - d / 2, w, d);
  }
}
/** Loose cubes gathered along the edges of an area; now and then one on top of another. */
export function rubble(b, rnd, x, z, w, d, y, n, s0 = 0.3, s1 = 0.75) {
  for (let i = 0; i < n; i++) {
    const s = s0 + rnd() * (s1 - s0), side = Math.floor(rnd() * 4), t = rnd() - 0.5, px = side < 2 ? x + t * w : x + (side === 2 ? 1 : -1) * (w / 2 - s * 0.4), pz = side < 2 ? z + (side ? 1 : -1) * (d / 2 - s * 0.4) : z + t * d;
    b.box(px, y, pz, s, s * (0.8 + rnd() * 0.4), s, 0.82 + rnd() * 0.09); if (rnd() < 0.3) b.box(px + (rnd() - 0.5) * s * 0.3, y + s * 0.95, pz, s * 0.62, s * 0.62, s * 0.62, 0.9);
  }
}
/** A mound of cubes, `n` layers. */
export function mound(b, rnd, x, z, y, n, s) {
  b.one(() => { for (let l = 0; l < n; l++) { const k = n - l; for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { if (l && i && j && i < k - 1 && j < k - 1) continue; if (rnd() < 0.1 && l < n - 1) continue; b.box(x + (i - (k - 1) / 2) * s, y + l * s * 0.9, z + (j - (k - 1) / 2) * s, s * 0.985, s * (0.9 + rnd() * 0.22), s * 0.985, 0.83 + rnd() * 0.1); } } });
}
/** Steps rising towards -z from (x, z), between two rails. */
export function stairs(b, x, z, y, w, n, rise, run, turn = 0) {
  b.one(() => b.in(x, y, z, turn, () => {
    for (let i = 0; i < n; i++) b.box(0, 0, -(i + 0.5) * run, w, (i + 1) * rise, run - 0.01, 0.98, 0.025);
    const len = Math.hypot(n * run, n * rise), a = Math.atan2(n * rise, n * run);
    for (const s of [-1, 1]) b.add(new RoundedBoxGeometry(0.2, 0.24, len + 0.1, b.seg, 0.04).rotateX(a).translate(s * (w / 2 + 0.1), (n * rise) / 2 + 0.16, (-n * run) / 2), 1).box(s * (w / 2 + 0.1), 0, 0.02, 0.28, 0.42, 0.28, 1);
  }));
}
/** Voxel tree on a small jointed base. */
export function tree(b, rnd, x, z, y, s = 1, base = true) {
  b.one(() => {
  if (base) platform(b, rnd, x, z, 2.5 * s, 2.5 * s, y, 0.42 * s, { max: 1.3 * s, course: 9 });
  const y0 = y + (base ? 0.42 * s : 0), c = 0.68 * s; b.box(x, y0, z, 0.72 * s, 0.14 * s, 0.72 * s, 0.95); b.box(x, y0 + 0.12 * s, z, 0.46 * s, 0.62 * s, 0.46 * s, 0.86); b.box(x, y0 + 0.72 * s, z, 0.43 * s, 0.6 * s, 0.43 * s, 0.9);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = 0; k < 2; k++) { if (Math.abs(i) + Math.abs(j) === 2 && rnd() < (k ? 0.75 : 0.35)) continue; const q = c * (0.94 + rnd() * 0.14); b.box(x + i * c * 0.95, y0 + (1.2 + k * 0.6 + (rnd() - 0.5) * 0.24) * s, z + j * c * 0.95, q, q, q, 0.85 + rnd() * 0.1); }
  b.box(x + 0.12 * s, y0 + 2.32 * s, z - 0.08 * s, c * 1.15, c * 0.95, c * 1.15, 1); b.box(x - 0.36 * s, y0 + 2.2 * s, z + 0.3 * s, c * 0.8, c * 0.7, c * 0.8, 0.96);
  });
}
/** Voxel cloud: its own mesh, to drift. */
export function cloud(M, low, seed, s = 1) {
  const b = new Build(low), rnd = random(seed), c = 0.62 * s;
  for (let i = -3; i <= 3; i++) { const h = [1, 2, 3, 3, 2, 2, 1][i + 3]; for (let j = 0; j < h; j++) for (const k of [0, 1]) { if (k && rnd() < 0.35) continue; const q = c * (0.98 + rnd() * 0.12); b.box(i * c * 0.92, j * c * 0.82 + (rnd() - 0.5) * 0.12 * s, (k - 0.5) * c * 0.9, q, q, q, 0.96 + rnd() * 0.04, 0.05 * s); } }
  const m = b.mesh(M); return m;
}

/** An office block with rows of windows on the two sides that face the camera. */
export function building(b, rnd, x, z, y, w, d, h, { cols = 4, tone = 0.93 } = {}) {
  b.one(() => {
  b.box(x, y, z, w + 0.3, 0.22, d + 0.3, 0.96).box(x, y + 0.2, z, w, h, d, tone, 0.04).box(x, y + h + 0.16, z, w + 0.14, 0.16, d + 0.14, 0.99).box(x - w * 0.12, y + h + 0.3, z - d * 0.1, w * 0.5, 0.34, d * 0.45, 0.88).box(x + w * 0.27, y + h + 0.3, z + d * 0.25, w * 0.2, 0.2, d * 0.2, 0.96);
  const rows = Math.max(2, Math.round((h - 0.5) / 0.56)), gap = (h - 0.55) / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const t = 0.6 + rnd() * 0.14, u = (c - (cols - 1) / 2) / cols, yy = y + 0.55 + r * gap; b.box(x + u * w * 0.94, yy, z + d / 2, (w / cols) * 0.6, gap * 0.56, 0.05, t, 0.015).box(x + w / 2, yy, z + u * d * 0.94, 0.05, gap * 0.56, (d / cols) * 0.6, t, 0.015); }
  });
}
/** Low tiles, mounds and trees that fill the edges of a world. [across, toward, kind, size] */
export function scenery(b, rnd, list) {
  for (const [a, t, kind, s = 1] of list) {
    const [x, z] = at(a, t);
    if (kind === "tree") tree(b, rnd, x, z, 0, s); else if (kind === "mound") mound(b, rnd, x, z, 0, 3, 0.85 * s);
    else { const w = (2.6 + rnd() * 1.2) * s, d = (2.2 + rnd()) * s; platform(b, rnd, x, z, w, d, 0, 0.35 + rnd() * 0.4 * s, { max: 1.6 }); rubble(b, rnd, x, z, w + 0.4, d + 0.4, 0, 6, 0.3, 0.75); }
  }
}

/* ---- light inlaid in the floor ---- */
/** Fine paths ([[x, y, z], …] each) with a soft halo, and pulses that travel along them. */
export class LightPaths {
  constructor(M, group, lines, { width = 0.075, pulses = 1, speed = 0.9, seed = 3 } = {}) {
    const core = [], halo = [], rnd = random(seed), strip = (list, a, b, w, y) => { const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) + w * 0.9, g = new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2); m4.lookAt(a, b, v4.set(0, 1, 0)); g.applyMatrix4(m4).translate((a.x + b.x) / 2, (a.y + b.y) / 2 + y, (a.z + b.z) / 2); list.push(g); };
    this.routes = lines.map((l) => new Route(l.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p)))));
    for (const r of this.routes) for (let i = 1; i < r.p.length; i++) { if (r.p[i].distanceTo(r.p[i - 1]) < 0.01) continue; strip(core, r.p[i - 1], r.p[i], width, 0.03); strip(halo, r.p[i - 1], r.p[i], width * 4.2, 0.022); }
    const up = (list) => { const g = joined(list); return g; };
    const lit = [new THREE.Mesh(up(core), M.soft), new THREE.Mesh(up(halo), M.halo)]; group.add(...lit);
    this.dots = this.routes.flatMap((r, i) => Array.from({ length: pulses }, (_, j) => ({ route: r, at: rnd(), v: (speed * (0.8 + rnd() * 0.5)) / r.length, back: (i + j) % 2, p: [0, 0, 0], s: 0.085 })));
    this.swarm = new Swarm(new THREE.SphereGeometry(1, 12, 8), M.ink, this.dots, { cast: false, receive: false }); group.add(this.swarm.mesh); this.v = new THREE.Vector3(); for (const m of [...lit, this.swarm.mesh]) m.userData.grab = false;
  }
  update(t, dt, cursor) { for (const d of this.dots) { let f = (d.at + t * d.v) % 1; if (d.back) f = 1 - f; d.route.point(f, this.v); d.p[0] = this.v.x; d.p[1] = this.v.y + 0.09; d.p[2] = this.v.z; d.s = 0.085 * Math.min(1, f * 12, (1 - f) * 12); } this.swarm.update(t, dt, cursor); }
}
function joined(list) {
  const pos = []; for (const g of list) { const f = g.toNonIndexed(); pos.push(...f.attributes.position.array); g.dispose(); f.dispose(); }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
}
/** A route on the plan with cut corners: straight along one axis, then along the other. */
export function elbow([ax, ay, az], [bx, by, bz], first = "x", cut = 0.5) {
  const sx = Math.sign(bx - ax), sz = Math.sign(bz - az), c = Math.min(cut, Math.abs(bx - ax), Math.abs(bz - az));
  return first === "x" ? [[ax, ay, az], [bx - sx * c, ay, az], [bx, ay, az + sz * c], [bx, by, bz]] : [[ax, ay, az], [ax, ay, bz - sz * c], [ax + sx * c, ay, bz], [bx, by, bz]];
}

const plan = { o: new THREE.Vector3(), d: new THREE.Vector3(), ground: new THREE.Vector3() }, UP = new THREE.Vector3(0, 1, 0);
/** The cursor as seen from a plan group standing in a world that is not turned itself. */
export function toPlan(c) { for (const k of ["o", "d", "ground"]) plan[k].copy(c[k]).applyAxisAngle(UP, -TURN); plan.power = c.power; plan.x = c.x; plan.y = c.y; return plan; }

/* ---- cubes set in the ground that swell under the cursor ---- */
/** `spots`: [x, y, z, size]. They breathe a little by themselves. */
export class Field {
  constructor(M, spots, seed = 9) {
    const rnd = random(seed); this.items = spots.map(([x, y, z, s]) => ({ p: [x, y + s / 2, z], y: y + s / 2, s, tone: 0.8 + rnd() * 0.12, ph: rnd() * 6 }));
    this.swarm = new Swarm(new RoundedBoxGeometry(1, 1, 1, 2, 0.07), M.body, this.items); this.mesh = this.swarm.mesh; this.rise = new Springs(spots.length, 26, 7);
  }
  update(t, dt, cursor) {
    const g = cursor.ground; this.items.forEach((it, i) => { const dx = it.p[0] - g.x, dz = it.p[2] - g.z, f = cursor.power > 0.002 ? Math.exp(-(dx * dx + dz * dz) / 5) * cursor.power : 0; it.p[1] = it.y + this.rise.to(i, f * 0.5, dt) + (Math.sin(t * 0.6 + it.ph) - 1) * 0.03; });
    this.swarm.update(t, dt, cursor);
  }
}
/** An object that hovers, and leans out of the way of the cursor. */
export class Floater {
  constructor(object, { bob = 0.12, speed = 0.6, phase = 0, sway = 0.03, reach = 3, lift = 0.35 } = {}) { this.o = object; this.y = object.position.y; this.r = object.rotation.clone(); this.s = new Springs(3, 16, 6); Object.assign(this, { bob, speed, phase, sway, reach, lift }); }
  update(t, dt, cursor) {
    const { o, s } = this, f = near(cursor, o.position.x, this.y, o.position.z, this.reach);
    o.position.y = this.y + Math.sin(t * this.speed + this.phase) * this.bob + s.to(0, f * this.lift, dt);
    o.rotation.set(this.r.x + s.to(1, -f * cursor.y * 0.1, dt), this.r.y + Math.sin(t * this.speed * 0.55 + this.phase * 2) * this.sway + s.to(2, f * cursor.x * 0.14, dt), this.r.z + Math.sin(t * this.speed * 0.7 + this.phase) * this.sway * 0.4);
  }
}

/* ---- smooth solids from a distance function (surface nets) ---- */
export const sd = {
  box: (x, y, z, a, b, c, r) => { const X = Math.abs(x) - a + r, Y = Math.abs(y) - b + r, Z = Math.abs(z) - c + r; return Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(0, Math.max(X, Y, Z)) - r; },
  /** Capsule from a to b whose radius goes from r1 to r2. */
  limb: (x, y, z, a, b, r1, r2) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], h = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz))); return Math.hypot(x - a[0] - dx * h, y - a[1] - dy * h, z - a[2] - dz * h) - (r1 + (r2 - r1) * h); },
  join: (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; },
};
export function solid(f, min, max, step) {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / step) + 1), [nx, ny, nz] = n, val = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), cell = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], idx = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[id(i, j, k)] = f(min[0] + i * step, min[1] + j * step, min[2] + k * step);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0;
    for (let a = 0; a < 8; a++) for (let ax = 0; ax < 3; ax++) { if (a & (1 << ax)) continue; const b = a | (1 << ax), A = [a & 1, (a >> 1) & 1, a >> 2], B = [b & 1, (b >> 1) & 1, b >> 2], u = val[id(i + A[0], j + A[1], k + A[2])], w = val[id(i + B[0], j + B[1], k + B[2])]; if (u < 0 === w < 0) continue; const t = u / (u - w); c++; x += A[0] + (B[0] - A[0]) * t; y += A[1] + (B[1] - A[1]) * t; z += A[2] + (B[2] - A[2]) * t; }
    if (!c) continue; cell[id(i, j, k)] = pos.length / 3; let P = [min[0] + (i + x / c) * step, min[1] + (j + y / c) * step, min[2] + (k + z / c) * step], g; const h = step * 0.5;
    for (let r = 0; r < 2; r++) { g = [0, 1, 2].map((q) => { const p = [...P], m = [...P]; p[q] += h; m[q] -= h; return (f(...p) - f(...m)) / (2 * h); }); const l2 = g[0] ** 2 + g[1] ** 2 + g[2] ** 2 || 1, dd = f(...P) / l2; P = P.map((v, q) => v - g[q] * dd); } // onto the true surface
    const l = Math.hypot(...g) || 1; pos.push(...P); nor.push(g[0] / l, g[1] / l, g[2] / l);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = val[id(i, j, k)] < 0;
    if (s !== val[id(i + 1, j, k)] < 0) quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)], !s);
    if (s !== val[id(i, j + 1, k)] < 0) quad(cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)], !s);
    if (s !== val[id(i, j, k + 1)] < 0) quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)], !s);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
/** Height of the upper surface of a distance function at (x, z). */
export const topOf = (f, x, z, from = 3) => { let y = from; for (let i = 0; i < 80; i++) { const d = f(x, y, z); if (d < 0.002) break; y -= d * 0.7; } return y; };
