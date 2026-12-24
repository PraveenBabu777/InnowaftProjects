/* The miniature-model kit all four worlds are built from: smooth rounded bases with cables between them
   (forms.js), stairs, plain blocks, round trees and clouds, and smooth solids for the hero objects.
   Worlds are laid out on an isometric plan: +x runs to the lower right of the screen, +z to the
   lower left. `at(across, toward)` gives the plan position of a place on the screen instead. */
import * as THREE from "three";
import { Route, RoundedBoxGeometry, Springs, Swarm, near, random } from "./kit";
import { CABLE, cableWay, fillet, loft, relief, sideOf, socket, tube, vents } from "./forms";

export const TURN = -Math.PI / 4; // how the plan is turned towards the camera
export const FRONT = Math.PI / 4; // rotation.y of an object on the plan that should face the camera
const D = Math.SQRT1_2;
export const at = (across, toward) => [(across + toward) * D, (toward - across) * D];

const tint = (t) => [t, t, t]; // the warmth is in the material
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), v4 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);

/** Collects many still parts, each with its own tone, into one mesh. `seg`: 1 = lighter geometry. */
export class Build {
  constructor(low, { led = false } = {}) { this.led = led; this.seg = low ? 1 : 2; this.parts = []; this.m = new THREE.Matrix4(); }
  /** Runs `fn` with everything placed and turned relative to a point. */
  in(x, y, z, turn, fn) { const old = this.m; this.m = old.clone().multiply(m4.compose(v4.set(x, y, z), q4.setFromEuler(e4.set(0, turn, 0)), one)); fn(); this.m = old; return this; }
  add(geometry, tone = 1) {
    let g = geometry; if (g.index) { g = g.toNonIndexed(); geometry.dispose(); }
    g.applyMatrix4(this.m); this.parts.push([g, tint(tone), this.name, this.ink ?? []]); return this;
  }
  /** Everything `fn` adds is one object for the hand (grab.js); the same name joins it to others. */
  one(fn, name = {}) { const old = this.name, { ink } = this; this.name ??= name; fn(); this.name = old; this.ink = ink; return this; }
  /** The natural colour (colours.js) of what is added from here on, until the end of `one`; `always`: of black parts too. */
  as(ink, always = false) { this.ink = [ink, always]; return this; }
  /** Box standing on y. */
  box(x, y, z, w, h, d, tone = 1, r = 0.09) { return this.add(new RoundedBoxGeometry(w, h, d, this.seg, Math.min(r, w / 2.05, h / 2.05, d / 2.05)).translate(x, y + h / 2, z), tone); }
  /** Slab with a rounded-square plan and soft upper edge, standing on y; `seams`: heights of fine grooves above y. */
  slab(x, y, z, w, h, d, tone = 1, r = 0.3, bevel = 0.08, seams = []) { return this.add(loft(w, d, r, sideOf(0, h, Math.min(bevel, h / 2.5, r * 0.8), seams)).translate(x, y, z), tone); }
  puck(x, y, z, r, h, tone = 1, bevel = 0.06, n = 40) { return this.add(puck(r, h, bevel, n).translate(x, y, z), tone); }
  mesh(M) {
    let n = 0; for (const [g] of this.parts) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), parts = [], keys = [], inks = [], tones = []; let o = 0;
    for (const [g, c, name, ink] of this.parts) { const k = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); for (let i = 0; i < k; i++) col.set(c, (o + i) * 3); parts.push([o, k]); keys.push(name); inks.push(ink); tones.push(c[0]); o += k; g.dispose(); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.userData = { parts, keys, inks, tones }; // which vertices are one piece: for the building-up (assemble.js), and which object it is part of (grab.js); its colour (bloom.js)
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
/** The base everything stands on: one smooth slab with generous corners and a fine seam under its lid; tall ones
    are ribbed below it. Returns what cables need to know. */
export function platform(b, rnd, x, z, w, d, y, h, { tone = 0.96 } = {}) {
  const least = Math.min(w, d), r = Math.min(0.95, Math.max(0.2, least * 0.16)), lid = Math.min(0.42, h * 0.42), seams = h < 0.3 ? [] : [h - lid], base = { x, z, w, d, h };
  if (h > 1.05) seams.unshift(...(h > 2.6 ? [0.55] : [h - lid - 0.34, h - lid - 0.17]));
  b.one(() => {
    b.slab(x, y, z, w, h, d, tone, r, Math.min(0.13, h * 0.3), seams);
    if (b.led && seams.length) { const { ink } = b; b.as("led").add(loft(w - 0.05, d - 0.05, r - 0.025, [[0, h - lid - 0.024], [0, h - lid + 0.024]]).translate(x, y, z), 1); b.ink = ink; } // a strip of light in the seam
    if (y === 0 && h > 0.75 && least > 2.4) { if (rnd() < 0.5) vents(b, base, "x", -0.24); else socket(b, base, "z", -0.2, 0.12); }
  });
  return base;
}
/** Plain upright blocks standing on the floor. [across, toward, width, height, depth] */
export function blocks(b, list) { for (const [a, t, w, h, d = w] of list) { const [x, z] = at(a, t); b.box(x, 0, z, w, h, d, 0.97, 0.05); } }
/** `n` steps of rounded slabs, each smaller than the one below; on the floor a group of plain blocks instead. */
export function mound(b, rnd, x, z, y, n, s) {
  if (y === 0) { b.as("moss"); const h = s * (1.3 + rnd() * 1.1); b.box(x, 0, z, s * 1.15, h, s * 1.15, 0.97, 0.05).box(x + s * 1.15, 0, z + s * 0.1, s, h * 0.42, s, 0.97, 0.05); if (n > 2) b.box(x - s * 0.1, 0, z + s * 1.15, s, h * 0.24, s, 0.97, 0.05); b.as(); return; }
  b.one(() => { b.as("moss"); for (let l = 0; l < n; l++) { const w = (n - l) * s; b.slab(x, y + l * s * 0.62, z, w, s * 0.6, w, 0.97, w * 0.2, 0.09); } });
}
/** Steps rising towards -z from (x, z). */
export function stairs(b, x, z, y, w, n, rise, run, turn = 0) {
  b.one(() => b.in(x, y, z, turn, () => { b.as("step"); for (let i = 0; i < n; i++) b.box(0, i * rise, -(n + i) * run / 2, w, rise, (n - i) * run, 0.98, 0.05); }));
}
const crowns = {}; // the leaves of all trees: three spheres grown into one
const crown = (seg) => (crowns[seg] ??= solid((x, y, z) => sd.join(sd.join(Math.hypot(x, y - 1.7, z) - 0.86, Math.hypot(x - 0.42, y - 1.42, z - 0.2) - 0.6, 0.5), Math.hypot(x + 0.12, y - 2.35, z) - 0.56, 0.5), [-1.2, 0.5, -1.2], [1.3, 3.2, 1.2], seg === 1 ? 0.16 : 0.09));
/** Round tree on a small base. */
export function tree(b, rnd, x, z, y, s = 1, base = true) {
  b.one(() => {
    b.as("moss"); if (base) platform(b, rnd, x, z, 2.5 * s, 2.5 * s, y, 0.42 * s);
    const y0 = y + (base ? 0.42 * s : 0); b.as("trunk").puck(x, y0, z, 0.42 * s, 0.1 * s, 0.95).puck(x, y0 + 0.08 * s, z, 0.15 * s, 1.2 * s, 0.92, 0.03, 24);
    b.as("leaf").add(crown(b.seg).clone().scale(s, s, s).translate(x, y0, z), 0.98);
  });
}
/** Cloud: a smooth body of joined spheres, its own mesh, to drift. */
export function cloud(M, low, seed, s = 1) {
  const b = new Build(low), rnd = random(seed), v = () => 0.9 + rnd() * 0.2, balls = [[-0.75, 0.62, 0.05, 0.66 * v()], [0.2, 0.98, -0.05, 0.86 * v()], [1.02, 0.5, 0.05, 0.6 * v()]];
  const f = (x, y, z) => balls.reduce((d, [a, h, c, r]) => sd.join(d, Math.hypot(x - a, y - h, z - c) - r, 0.22), sd.limb(x, y, z, [-1.35, 0.12, 0], [1.4, 0.12, 0], 0.44, 0.42));
  b.as("cloud").add(solid(f, [-2.1, -0.6, -1.2], [2.1, 2.2, 1.2], low ? 0.19 : 0.11).scale(s, s, s), 1); return b.mesh(M);
}

/** An office block: a rounded tower on a slab. Long slots on the front, two handles or slots on the side, a perforated roof. */
export function building(b, rnd, x, z, y, w, d, h, { cols = 4, tone = 0.97, wall = ["brick", "sand", "teal", "slate"][Math.round(w * 13 + h * 7) % 4] } = {}) {
  const top = y + 0.24 + h, handles = rnd() < 0.55, rows = Math.max(1, Math.round((h - 0.9) / 0.62)), n = cols + 1;
  b.one(() => {
    b.as("trim").slab(x, y, z, w + 0.36, 0.24, d + 0.36, 0.97, 0.42).as(wall).slab(x, y + 0.24, z, w, h, d, tone, 0.34, 0.1, [0.42, h - 0.4]).as("window");
    for (let r = 0; r < rows; r++) { const yy = y + 0.95 + r * 0.62, l = w * (r % 3 === 1 ? 0.38 : 0.56); b.box(x - w * 0.28 + l / 2, yy, z + d / 2, l, 0.13, 0.09, 0.9, 0.04); if (!handles || h < 2.2) b.box(x + w / 2, yy, z + d * 0.28 - (d * 0.56 - l) / 2, 0.09, 0.13, l, 0.9, 0.04); }
    b.as("pipe"); if (handles && h >= 2.2) for (const s of [-0.16, 0.16]) { const X = x + w / 2, Z = z + s * d, y0 = y + 0.85, y1 = top - 0.7; b.add(tube(new Route(fillet([[-0.02, y0], [0.17, y0], [0.17, y1], [-0.02, y1]].map(([o, q]) => new THREE.Vector3(X + o, q, Z)), 0.16)), 0.055), 0.99); }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) b.add(new THREE.CircleGeometry(0.045, 10).rotateX(-Math.PI / 2).translate(x + (i / (n - 1) - 0.5) * w * 0.52, top + 0.006, z + (j / (n - 1) - 0.5) * d * 0.52), 0.5);
  });
}
/** Low bases, blocks and trees that fill the edges of a world. [across, toward, kind, size] */
export function scenery(b, rnd, list) {
  for (const [a, t, kind, s = 1] of list) {
    const [x, z] = at(a, t);
    if (kind === "tree") tree(b, rnd, x, z, 0, s); else if (kind === "mound") mound(b, rnd, x, z, 0, 3, 0.85 * s); else platform(b, rnd, x, z, (2.6 + rnd() * 1.2) * s, (2.2 + rnd()) * s, 0, 0.35 + rnd() * 0.4 * s);
  }
}

/* ---- the floor and what runs over it ---- */
/** Relief lines on the floor and cables from base to base, with a bead travelling along each cable.
    `links`: [from, to] with [base, "x" | "z" (the side it leaves from), place along that side -0.5 … 0.5]. */
export class Ground {
  constructor(M, group, low, links, { seed = 3, speed = 0.9, keep, beads = M.ink } = {}) {
    const rnd = random(seed), lines = new Build(true), wires = new Build(low), ports = new Build(low); relief(lines, seed, { n: low ? 8 : 14, keep });
    this.routes = links.map(([a, b]) => { ports.one(() => socket(ports, ...a)); ports.one(() => socket(ports, ...b)); return cableWay(a, b); });
    for (const r of this.routes) wires.add(tube(r, CABLE, low ? 8 : 12), 0.98);
    const still = [lines.mesh(M)]; if (links.length) still.push(wires.mesh(M), ports.mesh(M)); group.add(...still); this.v = new THREE.Vector3();
    this.dots = this.routes.map((r, i) => ({ route: r, at: rnd(), v: (speed * (0.8 + rnd() * 0.5)) / r.length, back: i % 2, p: [0, 0, 0], s: 0.13 })); for (const m of still) m.userData.grab = false; if (!links.length) return;
    this.swarm = new Swarm(new THREE.SphereGeometry(1, 16, 12), beads, this.dots, { cast: false, receive: false }); this.swarm.mesh.userData.grab = false; group.add(this.swarm.mesh);
  }
  update(t, dt, cursor) { if (!this.swarm) return; for (const d of this.dots) { let f = (d.at + t * d.v) % 1; if (d.back) f = 1 - f; d.route.point(f, this.v); d.p[0] = this.v.x; d.p[1] = this.v.y; d.p[2] = this.v.z; d.s = 0.13 * Math.min(1, f * 12, (1 - f) * 12); } this.swarm.update(t, dt, cursor); }
}

const plan = { o: new THREE.Vector3(), d: new THREE.Vector3(), ground: new THREE.Vector3() }, UP = new THREE.Vector3(0, 1, 0);
/** The cursor as seen from a plan group standing in a world that is not turned itself. */
export function toPlan(c) { for (const k of ["o", "d", "ground"]) plan[k].copy(c[k]).applyAxisAngle(UP, -TURN); plan.power = c.power; plan.x = c.x; plan.y = c.y; return plan; }

/* ---- cubes set in the ground that swell under the cursor ---- */
/** `spots`: [x, y, z, size]. They breathe a little by themselves. */
export class Field {
  constructor(M, spots, seed = 9, shape = new RoundedBoxGeometry(1, 1, 1, 2, 0.07)) {
    const rnd = random(seed); this.items = spots.map(([x, y, z, s]) => ({ p: [x, y + s / 2, z], y: y + s / 2, s, tone: 0.8 + rnd() * 0.12, ph: rnd() * 6 }));
    this.swarm = new Swarm(shape, M.body, this.items); this.mesh = this.swarm.mesh; this.rise = new Springs(spots.length, 26, 7);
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
