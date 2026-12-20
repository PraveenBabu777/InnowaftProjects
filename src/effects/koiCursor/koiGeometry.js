import * as THREE from "three";
import { KOI } from "./koiConfig";

/* =============================================================================
 * Procedural koi geometry, after the owner's reference sculpture.
 *
 * Every part is built in "fish space", in units of one body length L:
 *   x = distance along the spine from the snout (0) towards the tail (1 = base of
 *       the plume, 1 + KOI.plume = tips of the longest tail strands)
 *   y = sideways, z = up (dorsal).
 * The vertex shader (koiMaterial.js) wraps x onto the live, bending spine, so all
 * parts bend with the swimming body. Extra per-vertex data:
 *   aUv   → groove coordinates for the sculpted ridges (see koiHeight in the shader)
 *   aAnim → per-part animation data (fin span/chord/side, strand phase/amp/root)
 *   color → vertex colour (rgba, linear), multiplied by the material colour
 * ========================================================================== */

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lin = (hex) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
const C = Object.fromEntries(Object.entries(KOI.colors).map(([k, v]) => [k, lin(v)]));
const mixC = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const shadeC = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

/* ---------- body shape (shared by every part that sits on the body) ---------- */

/** half width of the body at u: round blunt head, broad shoulders, long taper. */
export function halfW(u) {
  const head = Math.sqrt(clamp01(1 - (1 - Math.min(u / 0.17, 1)) ** 2));
  const taper = 1 - 0.75 * sstep(0.2, 1.02, u);
  const close = 1 - sstep(0.985, 1.07, u); // closes the body under the tail plume
  return (0.104 * head * taper + 0.0015) * (0.06 + 0.94 * close);
}
const topH = (u) => halfW(u) * 0.84 * (1 + 0.08 * (1 - u));
const botH = (u) => halfW(u) * 0.62;

function surf(u, phi) {
  const w = halfW(u);
  const s = Math.sin(phi);
  return [u, w * Math.cos(phi), s >= 0 ? topH(u) * s : botH(u) * s];
}
function surfNormal(u, phi) {
  const e = 1e-4;
  const a = surf(Math.max(0, u - e), phi), b = surf(u + e, phi);
  const c = surf(u, phi - 1e-3), d = surf(u, phi + 1e-3);
  const du = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const dp = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
  const n = [dp[1] * du[2] - dp[2] * du[1], dp[2] * du[0] - dp[0] * du[2], dp[0] * du[1] - dp[1] * du[0]];
  const l = Math.hypot(...n) || 1;
  if (u < 0.004) return [-1, 0, 0];
  return [n[0] / l, n[1] / l, n[2] / l];
}
/** height of the body's upper surface at (u, y): used to lay markings on the skin. */
export function topZ(u, y) {
  const w = halfW(u);
  const c = Math.min(1, Math.abs(y) / w);
  return topH(u) * Math.sqrt(1 - c * c);
}

/* ---------- builder ---------- */

class Builder {
  constructor() {
    this.p = [];
    this.n = [];
    this.uv = [];
    this.c = [];
    this.a = [];
    this.i = [];
  }
  get count() {
    return this.p.length / 3;
  }
  vert(p, uv, c, a = [0, 0, 0, 0], n = [0, 0, 1]) {
    this.p.push(p[0], p[1], p[2]);
    this.n.push(n[0], n[1], n[2]);
    this.uv.push(uv[0], uv[1]);
    this.c.push(c[0], c[1], c[2], c[3] ?? 1);
    this.a.push(a[0], a[1], a[2], a[3]);
  }
  /** (nA+1)×(nB+1) vertex grid; fn(a, b, ia, ib) → { p, uv, c, a, n } */
  grid(nA, nB, fn, flip = false) {
    const base = this.count;
    for (let ia = 0; ia <= nA; ia++)
      for (let ib = 0; ib <= nB; ib++) {
        const v = fn(ia / nA, ib / nB, ia, ib);
        this.vert(v.p, v.uv, v.c, v.a, v.n);
      }
    const row = nB + 1;
    for (let ia = 0; ia < nA; ia++)
      for (let ib = 0; ib < nB; ib++) {
        const q = base + ia * row + ib;
        if (flip) this.i.push(q, q + 1, q + row, q + 1, q + row + 1, q + row);
        else this.i.push(q, q + row, q + 1, q + 1, q + row, q + row + 1);
      }
  }
  build(computeNormals) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("aUv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 4));
    g.setAttribute("aAnim", new THREE.Float32BufferAttribute(this.a, 4));
    g.setIndex(this.i);
    if (computeNormals) g.computeVertexNormals();
    return g;
  }
}

/* ---------- 1 + 2. body and head: one continuous lofted surface, split at the gills ---------- */

const GILL = 0.24;
const RADIAL = 84;

function loft(b, u0, u1, nU, dist) {
  b.grid(nU, RADIAL, (t, k) => {
    const u = u0 + (u1 - u0) * dist(t);
    const phi = k * TAU;
    const s = Math.sin(phi);
    // pearl, a touch warmer/darker on the flanks and belly (as the reference's shaded sides)
    const c = mixC(C.pearl, C.pearlShade, sstep(0.55, -0.7, s) * 0.85);
    return {
      p: surf(u, phi),
      n: surfNormal(u, phi),
      // grooves run along the body and drift slightly around it, like the reference's combed lines
      uv: [u, k + 0.035 * Math.sin(u * 7.0) + 0.02 * u],
      c,
    };
  }, true);
}

export function buildHead() {
  const b = new Builder();
  loft(b, 0.0015, GILL, 34, (t) => t ** 1.55);
  // eyes: small pearl bulbs set into the sides of the head (as in the reference)
  for (const side of [1, -1]) {
    const ue = 0.07, phi = side > 0 ? 0.5 : Math.PI - 0.5;
    const s0 = surf(ue, phi), n0 = surfNormal(ue, phi);
    const r = 0.0105;
    const cx = s0[0] + n0[0] * r * 0.35, cy = s0[1] + n0[1] * r * 0.35, cz = s0[2] + n0[2] * r * 0.35;
    b.grid(10, 16, (a, bb) => {
      const th = a * Math.PI, ph = bb * TAU;
      const n = [Math.cos(th), Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph)];
      return { p: [cx + n[0] * r, cy + n[1] * r, cz + n[2] * r], n, uv: [0, 0.25], c: shadeC(C.pearl, 0.93) };
    });
  }
  return b.build(false);
}

export function buildBody() {
  const b = new Builder();
  loft(b, GILL, 1.07, 96, (t) => t);
  return b.build(false);
}

/* ---------- 3. forehead marking: a stack of layered vermilion petals (the tancho) ---------- */

export function buildForehead() {
  const b = new Builder();
  const uc = 0.112, ax = 0.05, by = 0.06, LAYERS = 7;
  for (let i = 0; i < LAYERS; i++) {
    const s = 1 - i * 0.118;
    const shift = -i * 0.0045;
    const lift = i * 0.0042;
    b.grid(12, 72, (r, k) => {
      const th = k * TAU;
      const edge = 1 + 0.03 * Math.sin(th * 7 + i * 1.3) + 0.018 * Math.sin(th * 13 + i * 2.1);
      const x = uc + shift + ax * s * r * edge * Math.cos(th);
      const y = by * s * r * edge * Math.sin(th);
      const roll = sstep(0.78, 1.0, r); // each layer's rim rolls down onto the one below
      const z = topZ(x, y) + 0.0022 + lift * (1 - 0.8 * roll) + 0.0045 * s * (1 - r * r);
      const base = i % 2 ? C.vermilion : C.red;
      const c = mixC(base, C.crimson, roll * 0.75 + (i === 0 ? 0.25 : 0));
      return { p: [x, y, z], uv: [th, r * s * 1.25 + i * 0.37], c };
    });
  }
  return b.build(true);
}

/* ---------- 4. red ornament along the upper body: flowing ribbons + loose flecks ---------- */

export function buildOrnament() {
  const b = new Builder();
  const rand = rng(7);
  const ribbons = [
    { start: 0.4, off: 0.006, w: 1.0, tone: 0 },
    { start: 0.56, off: 0.016, w: 0.55, tone: 1 },
    { start: 0.66, off: -0.01, w: 0.5, tone: 2 },
    { start: 0.74, off: 0.024, w: 0.45, tone: 1 },
    { start: 0.8, off: -0.018, w: 0.42, tone: 0 },
  ];
  ribbons.forEach((rb, k) => {
    b.grid(70, 6, (t, sa) => {
      const s = sa * 2 - 1;
      const u = rb.start + (1.06 - rb.start) * t;
      // a thin red line along the back that swells towards the tail, as in the reference
      let w = (0.0025 + 0.05 * t ** 2.2) * rb.w * (1 + 0.22 * Math.sin(t * 23 + k * 2.3));
      w = Math.min(w, halfW(u) * 0.92);
      const yc = rb.off * sstep(0, 0.4, t) + 0.013 * Math.sin(t * 7 + k * 1.7) * t;
      let y = yc + s * w;
      const lim = halfW(u) * 0.95;
      y = Math.max(-lim, Math.min(lim, y));
      const z = topZ(u, y) + 0.0024 + k * 0.0011 + 0.0028 * (1 - s * s) * sstep(0, 0.2, t);
      const tone = [C.vermilion, C.red, mixC(C.red, C.crimson, 0.4)][rb.tone];
      const c = mixC(tone, C.crimson, Math.abs(s) ** 2 * 0.55);
      return { p: [u, y, z], uv: [u, sa * 1.0 + k * 0.5], c: [...c, sstep(0, 0.05, t)] };
    });
  });
  // flecks: small red chips scattered on the upper body, mostly on one flank (as in the reference)
  for (let f = 0; f < 110; f++) {
    const u = 0.5 + rand() * 0.52;
    const side = rand() < 0.72 ? 1 : -1;
    const yc = side * halfW(u) * (0.2 + rand() * 0.75);
    const r = 0.0035 + rand() * 0.009 * (0.5 + u);
    const rot = rand() * TAU, ell = 0.5 + rand() * 0.5;
    const tone = mixC(C.vermilion, C.crimson, rand() * 0.6);
    b.grid(2, 7, (rr, k) => {
      const th = k * TAU;
      const rad = rr * r * (1 + 0.25 * Math.sin(th * 3 + f));
      const dx = Math.cos(th) * rad, dy = Math.sin(th) * rad * ell;
      const x = u + dx * Math.cos(rot) - dy * Math.sin(rot);
      const y = yc + dx * Math.sin(rot) + dy * Math.cos(rot);
      return { p: [x, y, topZ(x, y) + 0.0026 + 0.0012 * (1 - rr)], uv: [th, rr], c: tone };
    });
  }
  return b.build(true);
}

/* ---------- 6 + 7. pectoral fins: broad, swept, finely grooved pearl lobes ---------- */

export function buildPectoral(side) {
  const b = new Builder();
  const root = 0.185;
  b.grid(26, 18, (a, bb) => {
    const tipRound = a > 0.78 ? Math.sqrt(clamp01(1 - ((a - 0.78) / 0.22) ** 2)) : 1;
    const chord = (0.125 * (1 - 0.42 * a) + 0.025 * Math.sin(Math.PI * a)) * (0.25 + 0.75 * tipRound);
    const lead = root + 0.11 * a ** 1.35 + 0.018 * a;
    const frill = 0.011 * Math.sin(a * 27 + side) * bb ** 4 + 0.006 * Math.sin(a * 61) * bb ** 6;
    const x = lead + bb * chord + frill + (1 - tipRound) * 0.04 * bb;
    const y = side * (halfW(root + 0.05) * 0.78 + 0.235 * a * (1 - 0.1 * bb));
    const z = -0.004 + 0.026 * a * a + 0.011 * Math.sin(Math.PI * bb) * (1 - 0.5 * a) - 0.008 * bb * a;
    const edge = Math.max(sstep(0.72, 1, bb), sstep(0.8, 1, a));
    const c = mixC(C.pearl, C.pearlShade, 0.25 * bb);
    return { p: [x, y, z], uv: [a, bb + 0.05 * Math.sin(a * 5)], c: [...c, 1 - 0.28 * edge], a: [a, bb, side, 0] };
  });
  return b.build(true);
}

/* ---------- 8. dorsal fin: a low, translucent fringe along the back with red tips ---------- */

export function buildDorsal() {
  const b = new Builder();
  const u0 = 0.33, u1 = 0.76;
  b.grid(60, 8, (t, h) => {
    const u = u0 + (u1 - u0) * t;
    const height = 0.05 * Math.sin(Math.PI * t) ** 0.8 * (1 + 0.28 * Math.sin(t * 70) * h);
    const x = u + 0.03 * h * h; // swept back
    const z = topZ(u, 0) - 0.006 + height * h;
    const y = 0.004 * Math.sin(t * 9) * h;
    const c = mixC(C.pearl, C.vermilion, sstep(0.55, 1, h) * 0.75);
    return { p: [x, y, z], uv: [t, t * 9.0 + h * 0.2], c: [...c, 1 - 0.35 * h], a: [t, h, 0, 0] };
  });
  return b.build(true);
}

/* ---------- 9. pelvic fins: a small swept pair under the body, red-tipped ---------- */

export function buildPelvic() {
  const b = new Builder();
  for (const side of [1, -1]) {
    const root = 0.5;
    b.grid(14, 10, (a, bb) => {
      const chord = 0.07 * (1 - 0.5 * a);
      const x = root + 0.08 * a ** 1.2 + bb * chord + 0.006 * Math.sin(a * 20) * bb ** 3;
      const y = side * (halfW(root) * 0.55 + 0.09 * a);
      const z = -botH(root) * 0.55 + 0.012 * a - 0.006 * Math.sin(Math.PI * bb);
      const c = mixC(C.pearl, C.vermilion, sstep(0.55, 1, a) * 0.7);
      return { p: [x, y, z], uv: [a, bb], c: [...c, 1 - 0.3 * sstep(0.7, 1, a)], a: [a, bb, side, 0] };
    });
  }
  return b.build(true);
}

/* ---------- 5. tail: the flowing red plume of layered ribbon strands ---------- */

function strand(b, o) {
  // o: { rootU, rootY, len, spread, wmax, twist, z, k, color(t) → rgba, segs, phase, amp, across, curl }
  const across = o.across ?? 4;
  b.grid(o.segs ?? 40, across, (t, sa) => {
    const s = sa * 2 - 1;
    const x = o.rootU + o.len * t;
    const yc = o.rootY + o.spread * o.len * t * (0.55 + 0.45 * t) + (o.curl ?? 0.018) * Math.sin(t * 6 + o.k) * t;
    const w = o.wmax * Math.sin(Math.PI * (0.07 + 0.93 * t)) ** 0.7 * (1 + 0.28 * Math.sin(t * 29 + o.k * 1.7));
    const tw = o.twist * t + 0.3 * Math.sin(o.k);
    const cup = 0.22 * w * s * s;
    const y = yc + s * w * Math.cos(tw);
    const z = o.z + 0.03 * t * (o.lift ?? 0) + s * w * Math.sin(tw) + cup;
    return { p: [x, y, z], uv: [t * o.len, sa], c: o.color(t, s), a: [o.phase, o.amp, o.rootU, o.rootY] };
  });
}

export function buildTail() {
  const b = new Builder();
  const rand = rng(31);
  const N = 26;
  for (let k = 0; k < N; k++) {
    const r1 = rand(), r2 = rand(), r3 = rand();
    const rootU = 0.84 + 0.16 * r1;
    const rootY = (r2 - 0.5) * 1.7 * halfW(rootU);
    const spread = (rand() - 0.5) * 0.85 + 0.07;
    const len = (0.5 + 0.45 * r3) * (1 - 0.25 * Math.abs(spread)) * KOI.plume;
    const red = Math.abs(rootY) < halfW(rootU) * 0.45 || rand() < 0.68;
    const tint = rand();
    const color = red
      ? (t, s) => [...mixC(mixC(C.crimson, C.vermilion, sstep(0.0, 0.35, t)), C.red, tint * 0.6 * (1 - Math.abs(s) * 0.3)), 1]
      : (t) => [...mixC(C.pearl, C.vermilion, sstep(0.55, 1, t) * (tint > 0.5 ? 0.85 : 0.15)), 1];
    strand(b, {
      rootU, rootY, len, spread, k,
      wmax: 0.012 + 0.024 * rand(),
      twist: (rand() - 0.5) * 3.2,
      z: 0.008 + k * 0.0017 + (rand() - 0.5) * 0.01,
      lift: rand() - 0.5,
      color,
      phase: rand() * TAU,
      amp: 0.05 + 0.06 * rand(),
    });
  }
  return b.build(true);
}

/* ---------- 10. fine flowing filaments from the flanks and the plume ---------- */

export function buildFilaments() {
  const b = new Builder();
  const rand = rng(53);
  for (let k = 0; k < 46; k++) {
    const fromPlume = k > 26;
    const side = rand() < 0.66 ? 1 : -1;
    const rootU = fromPlume ? 0.95 + rand() * 0.35 : 0.42 + rand() * 0.55;
    const rootY = fromPlume ? (rand() - 0.5) * 0.12 : side * halfW(rootU) * 0.9;
    const red = rand() < 0.8;
    const tone = mixC(C.vermilion, C.crimson, rand() * 0.5);
    strand(b, {
      rootU, rootY, k, side,
      len: fromPlume ? 0.25 + 0.45 * rand() : 0.18 + 0.45 * rand(),
      spread: side * (fromPlume ? 0.3 + 0.6 * rand() : 0.35 + 0.7 * rand()),
      wmax: 0.0022 + 0.0022 * rand(),
      twist: 0,
      curl: 0.03 + 0.03 * rand(),
      z: fromPlume ? 0.02 + rand() * 0.03 : topZ(rootU, rootY * 0.8) * 0.6,
      color: (t) => [...(red ? tone : mixC(C.pearl, C.vermilion, t * 0.5)), 1 - 0.5 * sstep(0.7, 1, t)],
      phase: rand() * TAU,
      amp: 0.09 + 0.08 * rand(),
      segs: 30,
      across: 1,
    });
  }
  return b.build(true);
}

/* ---------- red and ivory petals drifting off the plume (the reference's scattered flakes) ---------- */

export function buildPetals() {
  const b = new Builder();
  const rand = rng(97);
  for (let p = 0; p < 300; p++) {
    const d = rand() ** 0.85; // 0 = tail root … 1 = furthest
    const u = 0.88 + (KOI.plume + 0.08) * d;
    const spread = 0.03 + 0.5 * d * KOI.plume;
    const y = (rand() - 0.47) * 2 * spread;
    const z = 0.014 + 0.05 * rand();
    const r = (0.006 + 0.016 * rand()) * (1.1 - 0.5 * d);
    const rot = rand() * TAU, ell = 0.45 + 0.55 * rand();
    const ivory = rand() < 0.2;
    const tone = ivory ? mixC(C.pearl, C.pearlShade, rand()) : mixC(C.vermilion, C.crimson, rand() * 0.65);
    const phase = rand() * TAU, amp = 0.07 + 0.07 * rand();
    b.grid(2, 7, (rr, k) => {
      const th = k * TAU;
      const rad = rr * r * (1 + 0.3 * Math.sin(th * 3 + p) + 0.15 * Math.sin(th * 5 + p * 2));
      const dx = Math.cos(th) * rad, dy = Math.sin(th) * rad * ell;
      return {
        p: [u + dx * Math.cos(rot) - dy * Math.sin(rot), y + dx * Math.sin(rot) + dy * Math.cos(rot), z + 0.25 * r * rr * rr],
        uv: [th, rr * 0.6],
        c: [...tone, 1],
        a: [phase, amp, 0.86, 0],
      };
    });
  }
  return b.build(true);
}
