/* The paper and the hardcover, as real bending sheets (no rigid planes, no flip cards).
 *
 * World: the table is y = 0, the book's spine runs along z at x = 0, a closed book lies to the
 * right of it (x > 0) and the camera looks from +z. One unit is about 10 cm.
 *
 * A sheet is described by its profile, seen from the foot of the book: the angle of the paper at
 * every distance s from the spine. Walking along those angles gives the shape, so a sheet always
 * keeps its length: it bends, it never stretches. The same code makes the leaves and the case
 * (back cover, spine and front cover are one cloth strip with two soft hinges). */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from "three";

export const PAGE_W = 1.5;
export const PAGE_H = 2.1;
export const LEAF_T = 0.0045; // heavy paper
export const LEAVES = 4; // leaves that turn: title page, then one per service change
export const BLOCK_T = 0.15; // the rest of the pages, under them
export const BOARD = 0.026; // cover board
const LIP = 0.04; // how far the cover stands out beyond the pages
const HINGE = 0.05; // length of each soft hinge
const HINGE_R = HINGE / (Math.PI / 2);
export const COVER_W = PAGE_W + LIP;
export const COVER_H = PAGE_H + LIP * 2;
export const SPINE = BLOCK_T + LEAVES * LEAF_T + BOARD - 2 * HINGE_R + 0.004;
export const CASE_LENGTH = COVER_W * 2 + HINGE * 2 + SPINE;
export const FRONT_START = COVER_W + SPINE + HINGE * 2; // where the front board begins, along the case
export const BLOCK_TOP = BOARD + BLOCK_T;

const SPINE_LEAN = 0.2; // rad the spine leans back once the book lies open
const SPINE_SINK = 0.5; // and how much of its height it loses, pressed flat by the open cover
export const PULL = 0.035; // the open spine draws the pages back with it
const GUTTER = 0.05; // how deep the pages dive into the spine
const GUTTER_L = 0.075;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const smoother = (v) => { const t = clamp(v); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------------------------------------------------------------- a sheet with thickness */

/** ss: distances along the profile; nz: rows across; halfZ(s): half width there; bevel: edge rounding. */
export class Sheet {
  constructor({ ss, nz, halfZ, thickness, bevel = 0, rim = 1, mirrorBack = false }) {
    Object.assign(this, { ss, nz, thickness, bevel, rim });
    const ns = ss.length, L = ss[ns - 1], n = ns * nz;
    this.ns = ns;
    this.zs = new Float32Array(n);
    this.p = new Float32Array(n * 3); // the middle surface
    this.nrm = new Float32Array(n * 3);
    for (let i = 0; i < ns; i++) for (let j = 0; j < nz; j++) this.zs[i * nz + j] = halfZ(ss[i]) * (-1 + (2 * j) / (nz - 1));
    // once around the edge, in order
    const loop = [];
    for (let i = 0; i < ns - 1; i++) loop.push(i * nz + nz - 1);
    for (let j = nz - 1; j > 0; j--) loop.push((ns - 1) * nz + j);
    for (let i = ns - 1; i > 0; i--) loop.push(i * nz);
    for (let j = 0; j < nz - 1; j++) loop.push(j);
    this.loop = loop;
    const m = loop.length, rows = rim + 1, count = n * 2 + m * rows;
    const g = (this.geometry = new BufferGeometry());
    this.pos = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
    this.nor = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
    const uv = new Float32Array(count * 2), H = halfZ(L / 2);
    for (let i = 0; i < ns; i++) for (let j = 0; j < nz; j++) {
      const k = i * nz + j, u = ss[i] / L, v = 0.5 - this.zs[k] / (2 * H);
      uv.set([u, v], k * 2);
      uv.set([mirrorBack ? 1 - u : u, v], (n + k) * 2);
    }
    for (let r = 0; r < rows; r++) loop.forEach((k, q) => uv.set([uv[k * 2], uv[k * 2 + 1]], (n * 2 + r * m + q) * 2));
    const idx = [];
    for (let i = 0; i < ns - 1; i++) for (let j = 0; j < nz - 1; j++) { const a = i * nz + j, b = a + nz; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const face = idx.length;
    for (let i = 0; i < face; i += 3) idx.push(idx[i] + n, idx[i + 2] + n, idx[i + 1] + n);
    for (let r = 0; r < rim; r++) for (let q = 0; q < m; q++) {
      const a = n * 2 + r * m + q, b = n * 2 + r * m + ((q + 1) % m), c = a + m, d = b + m;
      idx.push(a, c, b, b, c, d);
    }
    g.setIndex(idx);
    g.setAttribute("position", this.pos); g.setAttribute("normal", this.nor); g.setAttribute("uv", new BufferAttribute(uv, 2));
    g.addGroup(0, face, 0); g.addGroup(face, face, 1); g.addGroup(face * 2, idx.length - face * 2, 2);
  }

  /** Profile for row j: fills x(s), y(s) from the angles and a starting point. */
  row(j, x0, y0, angle, length) {
    const { ss, nz, p, zs, ns } = this;
    let x = x0, y = y0, prev = angle(0, 0);
    for (let i = 0; i < ns; i++) {
      if (i) {
        const ds = (ss[i] - ss[i - 1]) * (length ? length(i) : 1), a = angle(i, ss[i]), mid = (a + prev) / 2; // midpoint rule
        x += Math.cos(mid) * ds; y += Math.sin(mid) * ds; prev = a;
      }
      const k = (i * nz + j) * 3;
      p[k] = x; p[k + 1] = y; p[k + 2] = zs[i * nz + j];
    }
  }

  /** Middle surface → both faces, the edge, and their normals. `dent(i)` pushes the outer face in. */
  finish(dent) {
    const { ns, nz, p, nrm, loop, thickness, bevel, rim } = this, n = ns * nz, P = this.pos.array, N = this.nor.array, h = thickness / 2;
    for (let i = 0; i < ns; i++) for (let j = 0; j < nz; j++) {
      const k = (i * nz + j) * 3;
      const a = (Math.min(ns - 1, i + 1) * nz + j) * 3, b = (Math.max(0, i - 1) * nz + j) * 3;
      const c = (i * nz + Math.min(nz - 1, j + 1)) * 3, d = (i * nz + Math.max(0, j - 1)) * 3;
      const sx = p[a] - p[b], sy = p[a + 1] - p[b + 1], sz = p[a + 2] - p[b + 2], zx = p[c] - p[d], zy = p[c + 1] - p[d + 1], zz = p[c + 2] - p[d + 2];
      let nx = zy * sz - zz * sy, ny = zz * sx - zx * sz, nz_ = zx * sy - zy * sx;
      const l = Math.hypot(nx, ny, nz_) || 1; nx /= l; ny /= l; nz_ /= l;
      nrm[k] = nx; nrm[k + 1] = ny; nrm[k + 2] = nz_;
      const o = dent ? h - dent.depth[i] : h, w = n * 3 + k;
      P[k] = p[k] + nx * o; P[k + 1] = p[k + 1] + ny * o; P[k + 2] = p[k + 2] + nz_ * o;
      P[w] = p[k] - nx * h; P[w + 1] = p[k + 1] - ny * h; P[w + 2] = p[k + 2] - nz_ * h;
      N[k] = nx; N[k + 1] = ny; N[k + 2] = nz_; N[w] = -nx; N[w + 1] = -ny; N[w + 2] = -nz_;
      if (dent) { // the dented face leans along the strip
        const t = dent.slope[i], tl = Math.hypot(sx, sy, sz) || 1, q = Math.hypot(1, t);
        N[k] = (nx + (sx / tl) * t) / q; N[k + 1] = (ny + (sy / tl) * t) / q; N[k + 2] = nz_ / q;
      }
    }
    const m = loop.length;
    for (let q = 0; q < m; q++) {
      const k = loop[q] * 3, a = loop[(q + 1) % m] * 3, b = loop[(q + m - 1) % m] * 3;
      const tx = p[a] - p[b], ty = p[a + 1] - p[b + 1], tz = p[a + 2] - p[b + 2], nx = nrm[k], ny = nrm[k + 1], nz_ = nrm[k + 2];
      let dx = ny * tz - nz_ * ty, dy = nz_ * tx - nx * tz, dz = nx * ty - ny * tx; // outwards, in the sheet's plane
      const l = -Math.hypot(dx, dy, dz) || -1; dx /= l; dy /= l; dz /= l;
      for (let r = 0; r <= rim; r++) {
        const t = (0.5 - r / rim) * Math.PI, up = Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 0.6 * (dent && t > 0 ? h - dent.depth[(loop[q] / nz) | 0] : h), out = bevel * Math.max(0, Math.cos(t)) ** 0.6;
        const w = (n * 2 + r * m + q) * 3, su = bevel ? Math.sin(t) : 0, co = bevel ? Math.max(0.25, Math.cos(t)) : 1, e = Math.hypot(su, co);
        P[w] = p[k] + nx * up + dx * out; P[w + 1] = p[k + 1] + ny * up + dy * out; P[w + 2] = p[k + 2] + nz_ * up + dz * out;
        N[w] = (nx * su + dx * co) / e; N[w + 1] = (ny * su + dy * co) / e; N[w + 2] = (nz_ * su + dz * co) / e;
      }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}

/* ---------------------------------------------------------------- the hardcover case */

const steps = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 1)) / n);
const CORNER = 0.035;
const cornerSteps = Array.from({ length: 6 }, (_, i) => CORNER * (1 - Math.cos((i / 6) * (Math.PI / 2))));

export function makeCase() {
  const L = CASE_LENGTH, A = COVER_W, B = A + HINGE, C = B + SPINE, D = C + HINGE;
  const ss = [...cornerSteps, CORNER, ...steps(CORNER, A - 0.16, 8), ...steps(A - 0.16, A, 10), ...steps(A, B, 9), ...steps(B, C, 5), ...steps(C, D, 9), ...steps(D, D + 0.16, 10), ...steps(D + 0.16, L - CORNER, 8), ...cornerSteps.map((c) => L - c).reverse()];
  const halfZ = (s) => { const e = Math.min(s, L - s); return e >= CORNER ? COVER_H / 2 : COVER_H / 2 - CORNER + Math.sqrt(Math.max(0, CORNER ** 2 - (CORNER - e) ** 2)); };
  const sheet = new Sheet({ ss, nz: 12, halfZ, thickness: BOARD, bevel: 0.007, rim: 5 });
  // the French groove: the cloth sinks between board and spine
  const groove = (s) => 0.012 * (Math.exp(-(((s - A + 0.062) / 0.022) ** 2)) + Math.exp(-(((s - D - 0.062) / 0.022) ** 2)));
  const dent = { depth: ss.map(groove), slope: ss.map((s) => (groove(s + 0.002) - groove(s - 0.002)) / 0.004) };

  /** open: 0 closed … 1 lying flat on its back. Returns where the inside of the front cover is. */
  return { sheet, geometry: sheet.geometry, pose(open) {
    const spine = Math.PI / 2 + SPINE_LEAN * smooth((open - 0.3) / 0.7);
    const sunk = 1 - SPINE_SINK * smooth((open - 0.3) / 0.7), length = (i) => (ss[i] > B + 1e-6 && ss[i] <= C + 1e-6 ? sunk : 1);
    let beta = 0;
    const walk = (front) => { // the start of the front board, for a given front angle
      let x = 0, y = BOARD / 2;
      const bend = (from, to) => { for (let i = 0; i < 12; i++) { const a = lerp(from, to, (i + 0.5) / 12); x += (Math.cos(a) * HINGE) / 12; y += (Math.sin(a) * HINGE) / 12; } };
      bend(Math.PI, spine); x += Math.cos(spine) * SPINE * sunk; y += Math.sin(spine) * SPINE * sunk; bend(spine, front);
      return [x, y];
    };
    for (let i = 0; i < 4; i++) beta = Math.asin((walk(Math.PI + beta)[1] - BOARD / 2) / COVER_W); // lands exactly on the table
    const front = (Math.PI + beta) * open;
    const angle = (_, s) => (s <= A ? Math.PI : s < B ? lerp(Math.PI, spine, (s - A) / HINGE) : s <= C ? spine : s < D ? lerp(spine, front, (s - C) / HINGE) : front);
    for (let j = 0; j < sheet.nz; j++) sheet.row(j, COVER_W, BOARD / 2, angle, length);
    sheet.finish(dent);
    const [hx, hy] = walk(front), m = Math.tan(beta);
    return { hx, hy, front, slope: m, inner: hy + BOARD / 2 / Math.cos(beta) - hx * m }; // inner face when open: y = inner + slope · x
  } };
}

/* ---------------------------------------------------------------- the leaves */

const leafSteps = [0, ...steps(0, 0.3, 14), ...steps(0.3, PAGE_W, 34)];

export function makeLeaf(index) {
  const sheet = new Sheet({ ss: leafSteps, nz: 15, halfZ: () => PAGE_H / 2, thickness: LEAF_T, mirrorBack: true });
  const right = new Float32Array(sheet.ns), left = new Float32Array(sheet.ns), turn = new Float32Array(sheet.ns);

  /** p: 0 on the right … 1 on the left; settle: how far the open book has sunk into its gutter. */
  return { sheet, geometry: sheet.geometry, pose(p, settle, cover) {
    const { ss, ns, nz } = sheet;
    const top = BLOCK_TOP + (LEAVES - index - 0.5) * LEAF_T + 0.0035; // height at rest on the right
    const root = lerp(top, BLOCK_TOP - GUTTER + (LEAVES - index) * 0.0008, settle);
    const rise = top - root;
    const land = cover.inner - cover.slope * PULL * settle + (index + 0.5) * LEAF_T + 0.005, drop = root - land; // the same on the left, lying on the open cover
    let r = 0;
    for (let i = 0; i < ns; i++) {
      right[i] = Math.atan((rise / GUTTER_L) * Math.exp(-ss[i] / GUTTER_L));
      // left: arches out of the spine, then lies down on the cover
      const slope = -cover.slope - (drop / 0.14) * Math.exp(-r / 0.14) + (0.072 / 0.13) * Math.exp(1 - r / 0.13) * (1 - r / 0.13);
      left[i] = Math.PI - Math.atan(slope);
      if (i < ns - 1) r += Math.cos(Math.atan(slope)) * (ss[i + 1] - ss[i]);
    }
    const air = 4 * p * (1 - p); // 0 at rest, 1 half way
    // the outer edge is lifted first and pulls the paper after it; coming down it trails a little on the air
    const lead = lerp(0.86, -0.2, smooth(p * 1.05));
    for (let j = 0; j < nz; j++) {
      const corner = (j / (nz - 1) - 0.35) * 0.13 * (1 - p); // the near corner is where the hand is
      for (let i = 0; i < ns; i++) {
        const u = ss[i] / PAGE_W, e = smoother(p + air * (lead * (u - 0.3) + corner * u * u));
        turn[i] = lerp(right[i], left[i], e);
      }
      sheet.row(j, -PULL * settle, root, (i) => turn[i]);
    }
    sheet.finish();
  } };
}

/* ---------------------------------------------------------------- the pages underneath */

/** The solid text block: curved top (group 0) and printed-paper edges (group 1). */
export function makeBlock() {
  const ss = leafSteps, ns = ss.length, g = new BufferGeometry(), H = PAGE_H / 2;
  const count = ns * 2 + ns * 4 + 4, pos = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
  const nor = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage), uv = new Float32Array(count * 2), idx = [];
  for (let i = 0; i < ns; i++) { uv.set([ss[i] / PAGE_W, 1], i * 4); uv.set([ss[i] / PAGE_W, 0], i * 4 + 2); }
  for (let i = 0; i < ns - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const topCount = idx.length;
  for (const side of [0, 1]) for (let i = 0; i < ns; i++) { // tail (near) and head (far)
    const k = ns * 2 + side * ns * 2 + i * 2;
    uv.set([ss[i] / 2, 1, ss[i] / 2, 0], k * 2);
    if (i < ns - 1) idx.push(...(side ? [k, k + 2, k + 1, k + 1, k + 2, k + 3] : [k, k + 1, k + 2, k + 2, k + 1, k + 3]));
  }
  const f = ns * 6;
  uv.set([0, 1, 0, 0, 1.4, 1, 1.4, 0], f * 2); idx.push(f, f + 1, f + 2, f + 2, f + 1, f + 3);
  g.setIndex(idx); g.setAttribute("position", pos); g.setAttribute("normal", nor); g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.addGroup(0, topCount, 0); g.addGroup(topCount, idx.length - topCount, 1);
  return { geometry: g, pose(settle) {
    for (let i = 0; i < ns; i++) {
      const fall = GUTTER * settle * Math.exp(-ss[i] / GUTTER_L), y = BLOCK_TOP - fall, x = ss[i] * (1 - 0.004 * settle) - PULL * settle, t = fall / GUTTER_L, l = Math.hypot(t, 1);
      pos.setXYZ(i * 2, x, y, -H); pos.setXYZ(i * 2 + 1, x, y, H);
      nor.setXYZ(i * 2, -t / l, 1 / l, 0); nor.setXYZ(i * 2 + 1, -t / l, 1 / l, 0);
      const a = ns * 2 + i * 2, b = ns * 4 + i * 2;
      pos.setXYZ(a, x, y, H); pos.setXYZ(a + 1, x, BOARD, H); pos.setXYZ(b, x, y, -H); pos.setXYZ(b + 1, x, BOARD, -H);
      for (const q of [0, 1]) { nor.setXYZ(a + q, 0, 0, 1); nor.setXYZ(b + q, 0, 0, -1); }
    }
    const X = PAGE_W * (1 - 0.004 * settle) - PULL * settle;
    pos.setXYZ(f, X, BLOCK_TOP, H); pos.setXYZ(f + 1, X, BOARD, H); pos.setXYZ(f + 2, X, BLOCK_TOP, -H); pos.setXYZ(f + 3, X, BOARD, -H);
    for (let q = 0; q < 4; q++) nor.setXYZ(f + q, 1, 0, 0);
    pos.needsUpdate = nor.needsUpdate = true;
  } };
}
