/* Builds public/models/macaw.glb: a rigged, textured red-and-blue (scarlet) macaw.
 *
 * Why generated: no free, licence-clean photoreal rigged macaw exists (2026-12-19 search:
 * all are paid). This writes a real glTF 2.0 skinned model, not primitives: a lofted body,
 * ~1,300 individually placed feather cards (contour feathers, lesser/median/greater
 * coverts, primaries, secondaries, tail) with procedurally painted feather textures
 * (rachis, barbs, vane splits, downy bases) plus a normal map and roughness map, a hooked
 * two-part beak, eyes with blinking lids, scaled legs and zygodactyl toes with claws.
 * Skeleton: 38 joints (spine, neck, head, jaw, lids, 3-bone wings + feather carriers,
 * tail + fan, legs, 2-segment toes). Bind pose = wings spread, body level, facing +Z.
 *
 *   node tools/build-macaw.mjs            → public/models/macaw.glb
 *
 * A bought/scanned GLB can replace the output file as long as it keeps these joint names
 * (or map them in src/components/Macaw/macawConfig.js). */
import * as THREE from "three";
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const V3 = THREE.Vector3;
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), "../public/models/macaw.glb");

/* ---------------------------------------------------------------- helpers */
let seed = 20261219;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const rr = (a, b) => a + (b - a) * rnd();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const fract = (x) => x - Math.floor(x);
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
function hash(x, y) {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y) => 0.5 * vnoise(x, y) + 0.25 * vnoise(2 * x, 2 * y) + 0.125 * vnoise(4 * x, 4 * y) + 0.0625 * vnoise(8 * x, 8 * y);

/* ---------------------------------------------------------------- palette (sRGB) */
const RED = [0.78, 0.06, 0.05];
const RED_D = [0.5, 0.02, 0.03];
const RED_L = [0.92, 0.16, 0.08];
const YEL = [0.99, 0.8, 0.12];
const GRN = [0.32, 0.6, 0.2];
const TEAL = [0.08, 0.45, 0.55];
const BLU = [0.07, 0.24, 0.74];
const BLU_D = [0.03, 0.1, 0.42];
const BLU_L = [0.16, 0.46, 0.9];
const GOLD_U = [0.62, 0.36, 0.1]; // underside of flight feathers (golden red)
const SKIN = [0.94, 0.93, 0.9];

/* ---------------------------------------------------------------- texture atlas */
const AT = 1024;
const COL = new Float32Array(AT * AT * 4);
const HGT = new Float32Array(AT * AT);
const RGH = new Float32Array(AT * AT).fill(0.6);
const slots = {};
function paint(name, x, y, w, h, fn, rough = 0.55) {
  slots[name] = { x, y, w, h };
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      const o = fn((px + 0.5) / w, (py + 0.5) / h);
      const i = (y + py) * AT + (x + px);
      COL[i * 4] = clamp(o[0], 0, 1);
      COL[i * 4 + 1] = clamp(o[1], 0, 1);
      COL[i * 4 + 2] = clamp(o[2], 0, 1);
      COL[i * 4 + 3] = clamp(o[3], 0, 1);
      HGT[i] = o[4] ?? 0;
      RGH[i] = o[5] ?? rough;
    }
}

/** A feather, u = root→tip, v = across (0.5 = rachis). */
function feather(o) {
  const { base, mid = base, tip = mid, midAt = 0.5, tipStart = 0.78, width = 0.9, round = 0.35, asym = 0, barbs = 60, fluff = 0.14, quill = 0.05, rachisW = 0.07, rachis = null, gaps = 0.55, k = 0, dark = 0.18 } = o;
  return (u, v) => {
    const x = (v - 0.5) * 2, ax = Math.abs(x);
    let w = width;
    const r0 = 1 - round;
    if (u > r0) w *= Math.sqrt(Math.max(0, 1 - ((u - r0) / round) ** 2));
    w *= smooth(quill * 0.4, quill + 0.14, u);
    if (x < 0) w *= 1 - asym;
    w *= 0.96 + 0.08 * vnoise(u * 7 + k, x > 0 ? 1 : 5); // slightly irregular outline
    const sp = vnoise(u * 8 + k * 3.1, x > 0 ? 3.3 : 7.7);
    let gap = 0;
    if (gaps > 0) {
      const band = Math.abs(fract(u * 11 + ax * 1.5 + sp * 2.5) - 0.5);
      if (sp > 1 - gaps * 0.4 && band < 0.035 && ax > 0.22 && u > 0.2) gap = 1;
    }
    const edge = smooth(w, w - 0.07, ax);
    const rw = rachisW * (1 - 0.75 * u);
    const onR = ax < rw && u < 0.97;
    const rFac = onR ? 1 - ax / rw : 0;
    let a = Math.max(edge * (1 - gap), rFac > 0 ? 1 : 0);
    let c = mix3(base, mid, smooth(0, midAt, u));
    c = mix3(c, tip, smooth(tipStart, 1, u));
    const bt = u * barbs - ax * barbs * 0.55;
    const barb = 0.5 + 0.5 * Math.cos(bt * Math.PI * 2);
    let shade = 1 - dark + dark * barb;
    shade *= 0.88 + 0.24 * fbm(u * 5 + k, x * 2.5 + k);
    shade *= 0.8 + 0.2 * smooth(0, 0.35, ax);
    const f = 1 - smooth(quill, quill + fluff, u); // downy base
    c = mix3(c, [0.78, 0.74, 0.72], f * 0.55);
    a *= 1 - f * 0.5 * (0.4 + 0.6 * barb);
    if (rFac > 0) c = rachis ? mix3(c, rachis, 0.7) : mix3(c, [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6], 0.5);
    const h = barb * 0.3 * (1 - f) + rFac * 0.9 + (1 - ax) * 0.35;
    return [c[0] * shade, c[1] * shade, c[2] * shade, a, h, 0.48 + 0.12 * (1 - barb)];
  };
}

const LONG_W = 512, LONG_H = 96;
paint("primaryTop", 0, 0, LONG_W, LONG_H, feather({ base: BLU_D, mid: BLU, tip: BLU_D, tipStart: 0.85, asym: 0.45, round: 0.22, barbs: 90, k: 1 }));
paint("primaryUnder", 0, 96, LONG_W, LONG_H, feather({ base: [0.5, 0.42, 0.3], mid: GOLD_U, tip: [0.25, 0.18, 0.15], asym: 0.45, round: 0.22, barbs: 90, k: 2, gaps: 0.3 }));
paint("secondaryTop", 0, 192, LONG_W, LONG_H, feather({ base: TEAL, mid: BLU, tip: BLU_D, midAt: 0.35, asym: 0.25, round: 0.4, barbs: 80, k: 3 }));
paint("secondaryUnder", 0, 288, LONG_W, LONG_H, feather({ base: [0.55, 0.3, 0.15], mid: GOLD_U, tip: [0.3, 0.15, 0.12], asym: 0.25, round: 0.4, barbs: 80, k: 4, gaps: 0.3 }));
paint("tailRed", 0, 384, LONG_W, LONG_H, feather({ base: RED, mid: RED_L, tip: BLU, midAt: 0.5, tipStart: 0.74, round: 0.3, width: 0.82, barbs: 130, k: 5 }));
paint("tailBlue", 0, 480, LONG_W, LONG_H, feather({ base: RED, mid: BLU, tip: BLU_D, midAt: 0.55, tipStart: 0.8, round: 0.3, width: 0.82, asym: 0.2, barbs: 120, k: 6 }));
paint("tailUnder", 0, 576, LONG_W, LONG_H, feather({ base: RED_D, mid: [0.7, 0.2, 0.08], tip: [0.45, 0.2, 0.1], round: 0.3, width: 0.82, barbs: 120, k: 7, gaps: 0.25 }));
paint("covertYG", 0, 672, LONG_W, LONG_H, feather({ base: YEL, mid: YEL, tip: GRN, tipStart: 0.62, round: 0.6, width: 0.95, barbs: 34, k: 8, gaps: 0.2 }));
paint("covertBlue", 0, 768, LONG_W, LONG_H, feather({ base: GRN, mid: TEAL, tip: BLU, midAt: 0.6, round: 0.55, width: 0.95, barbs: 40, k: 9, gaps: 0.2 }));
paint("covertRed", 0, 864, LONG_W, LONG_H, feather({ base: RED, mid: RED, tip: RED_L, round: 0.6, width: 0.95, barbs: 30, k: 10, gaps: 0.15 }));
// feet: grey scutes
paint("feet", 0, 960, LONG_W, 64, (u, v) => {
  const r = Math.floor(u * 40), cx = fract(u * 40), cy = fract(v * 6 + (r % 2) * 0.5);
  const d = Math.hypot(cx - 0.5, (cy - 0.5) * 0.8);
  const s = 0.72 + 0.28 * smooth(0.55, 0.2, d);
  const g = 0.42 + 0.08 * fbm(u * 30, v * 4);
  return [g * s, g * s * 0.98, g * s * 1.02, 1, s * 0.6, 0.72];
});

// small contour-feather slots (rounder, mostly downy at the base)
const C = 128;
paint("contourRed", 512, 512, C, C, feather({ base: RED, mid: RED, tip: RED_L, round: 0.62, width: 0.98, barbs: 26, fluff: 0.3, quill: 0.09, rachisW: 0.05, k: 11, gaps: 0.15 }));
paint("contourRed2", 640, 512, C, C, feather({ base: RED_D, mid: RED, tip: RED, round: 0.62, width: 0.98, barbs: 26, fluff: 0.3, quill: 0.09, rachisW: 0.05, k: 12, gaps: 0.15 }));
paint("contourBlue", 768, 512, C, C, feather({ base: BLU, mid: BLU_L, tip: BLU, round: 0.62, width: 0.98, barbs: 26, fluff: 0.3, quill: 0.09, rachisW: 0.05, k: 13, gaps: 0.15 }));
paint("contourHead", 896, 512, C, C, feather({ base: RED, mid: RED_L, tip: RED_L, round: 0.7, width: 0.98, barbs: 18, fluff: 0.25, quill: 0.02, rachisW: 0.04, k: 14, gaps: 0.05, dark: 0.1 }));
paint("contourYellow", 512, 640, C, C, feather({ base: YEL, mid: YEL, tip: GRN, tipStart: 0.65, round: 0.62, width: 0.98, barbs: 26, fluff: 0.3, quill: 0.09, rachisW: 0.05, k: 15, gaps: 0.15 }));
paint("contourGreen", 640, 640, C, C, feather({ base: GRN, mid: TEAL, tip: BLU, round: 0.62, width: 0.98, barbs: 26, fluff: 0.3, quill: 0.09, rachisW: 0.05, k: 16, gaps: 0.15 }));
// beak (u around, v base→tip), polished horn
paint("beakUpper", 768, 640, C, C, (u, v) => {
  const side = Math.abs(Math.sin(u * Math.PI * 2)); // 1 at the sides
  const low = Math.cos(u * Math.PI * 2) < -0.2 ? 1 : 0; // underside (cutting edge)
  let c = mix3([0.93, 0.89, 0.8], [0.78, 0.74, 0.66], v);
  c = mix3(c, [0.12, 0.11, 0.11], smooth(0.55, 0.95, side) * smooth(0.55, 0.0, v) * 0.85); // black base edge
  c = mix3(c, [0.35, 0.33, 0.32], smooth(0.75, 1, v) * 0.6); // grey tip
  if (low) c = mix3(c, [0.1, 0.1, 0.1], 0.6);
  const g = 0.92 + 0.08 * fbm(u * 12, v * 30); // growth lines
  return [c[0] * g, c[1] * g, c[2] * g, 1, fbm(u * 8, v * 40) * 0.3, 0.3];
});
paint("beakLower", 896, 640, C, C, (u, v) => {
  const g = 0.09 + 0.05 * fbm(u * 10, v * 20) + 0.05 * smooth(0.7, 1, Math.cos(u * Math.PI * 2));
  return [g, g, g * 1.05, 1, 0.2, 0.32];
});
paint("skin", 512, 768, C, C, (u, v) => {
  const n = 0.95 + 0.05 * fbm(u * 20, v * 20);
  return [SKIN[0] * n, SKIN[1] * n, SKIN[2] * n, 1, fbm(u * 30, v * 30) * 0.2, 0.62];
});
// eye: polar map (v = angle from the gaze axis, 0..1 = 0..180°)
paint("eye", 640, 768, C, C, (u, v) => {
  if (v < 0.1) return [0.02, 0.02, 0.02, 1, 0, 0.1];
  if (v < 0.3) {
    const s = 0.85 + 0.15 * vnoise(u * 60, v * 10);
    const ring = smooth(0.1, 0.13, v) * (1 - smooth(0.26, 0.3, v) * 0.5);
    return [0.95 * s * ring, 0.86 * s * ring, 0.55 * s * ring, 1, 0, 0.1];
  }
  return [0.15, 0.12, 0.1, 1, 0, 0.3];
});
paint("claw", 768, 768, C, C, (u, v) => {
  const g = 0.05 + 0.06 * v + 0.03 * fbm(u * 10, v * 10);
  return [g, g, g, 1, 0.1, 0.3];
});

/* ---------------------------------------------------------------- skeleton */
const bones = [];
const J = {};
function bone(name, parent, pos) {
  J[name] = bones.length;
  bones.push({ name, parent: parent == null ? -1 : J[parent], pos: new V3(...pos) });
}
bone("root", null, [0, 0, 0]);
bone("spine", "root", [0, 0.005, 0.07]);
bone("neck", "spine", [0, 0.03, 0.13]);
bone("head", "neck", [0, 0.07, 0.185]);
bone("jaw", "head", [0, 0.06, 0.24]);
const EYE = { x: 0.034, y: 0.088, z: 0.222 };
bone("lidL", "head", [EYE.x, EYE.y, EYE.z]);
bone("lidR", "head", [-EYE.x, EYE.y, EYE.z]);
bone("tail1", "root", [0, -0.005, -0.08]);
bone("tail2", "tail1", [0, -0.012, -0.13]);
bone("tailL", "tail2", [0.012, -0.012, -0.135]);
bone("tailR", "tail2", [-0.012, -0.012, -0.135]);
for (const [S, m] of [["L", 1], ["R", -1]]) {
  bone("shoulder" + S, "spine", [0.045 * m, 0.03, 0.075]);
  bone("elbow" + S, "shoulder" + S, [0.165 * m, 0.03, 0.055]);
  bone("wrist" + S, "elbow" + S, [0.3 * m, 0.03, 0.065]);
  bone("sec1" + S, "shoulder" + S, [0.1 * m, 0.03, 0.06]);
  bone("sec2" + S, "elbow" + S, [0.19 * m, 0.03, 0.058]);
  bone("sec3" + S, "elbow" + S, [0.26 * m, 0.03, 0.062]);
  bone("thigh" + S, "root", [0.03 * m, -0.035, 0.01]);
  bone("shin" + S, "thigh" + S, [0.034 * m, -0.07, 0.03]);
  bone("foot" + S, "shin" + S, [0.034 * m, -0.105, 0.035]);
  bone("toeF" + S, "foot" + S, [0.034 * m, -0.107, 0.042]);
  bone("toeF2" + S, "toeF" + S, [0.034 * m, -0.107, 0.07]);
  bone("toeB" + S, "foot" + S, [0.034 * m, -0.107, 0.028]);
  bone("toeB2" + S, "toeB" + S, [0.034 * m, -0.107, 0.002]);
}

/* ---------------------------------------------------------------- geometry */
const newPrim = () => ({ P: [], N: [], UV: [], J: [], W: [], F: [], I: [] });
const prims = { body: newPrim(), eye: newPrim() };
function vert(pr, p, n, uv, jw, fl = 0) {
  pr.P.push(p.x, p.y, p.z);
  const nn = n.clone().normalize();
  pr.N.push(nn.x, nn.y, nn.z);
  pr.UV.push(uv[0], uv[1]);
  const list = jw.filter((e) => e[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = list.reduce((s, e) => s + e[1], 0) || 1;
  const js = [0, 0, 0, 0], ws = [0, 0, 0, 0];
  list.forEach(([j, w], k) => {
    js[k] = j;
    ws[k] = w / sum;
  });
  pr.J.push(...js);
  pr.W.push(...ws);
  pr.F.push(fl);
  return pr.P.length / 3 - 1;
}
const slotUV = (s, u, v) => [(s.x + clamp(u, 0.002, 0.998) * s.w) / AT, (s.y + clamp(v, 0.002, 0.998) * s.h) / AT];

/** One feather card: a gently curved grid, root at `root`, pointing along `dir`, lying
    on the plane with normal `normal`. side = normal × dir keeps the front face outward. */
function card(pr, { root, dir, normal, len, wid, slot, jw, flutter = 1, curl = 0.08, cup = 0.08, twist = 0, sl = 3, sw = 2 }) {
  const d = dir.clone().normalize();
  let n = normal.clone().sub(d.clone().multiplyScalar(normal.dot(d))).normalize();
  if (twist) n.applyAxisAngle(d, twist);
  const s = new V3().crossVectors(n, d).normalize();
  const sx = slots[slot];
  const base = pr.P.length / 3;
  const jwf = typeof jw === "function" ? jw : () => jw;
  for (let i = 0; i <= sl; i++) {
    const u = i / sl;
    for (let k = 0; k <= sw; k++) {
      const v = k / sw, a = v - 0.5;
      const p = root.clone()
        .addScaledVector(d, u * len)
        .addScaledVector(s, a * wid)
        .addScaledVector(n, -curl * len * u * u + cup * wid * (0.25 - a * a) * 0.5);
      const nn = n.clone().addScaledVector(s, -a * cup).addScaledVector(d, curl * u * 1.2);
      vert(pr, p, nn, slotUV(sx, u, v), jwf(p, u), flutter * u * u);
    }
  }
  const rowN = sw + 1;
  for (let i = 0; i < sl; i++)
    for (let k = 0; k < sw; k++) {
      const a = base + i * rowN + k, b = a + rowN, c = a + 1, e = b + 1;
      pr.I.push(a, b, c, c, b, e);
    }
}

/** A tube along points with radii; uv: around × along over `slot`. */
function tube(pr, pts, radii, slot, jwFn, segs = 10, { open = false, capTip = true } = {}) {
  const sx = slots[slot];
  const base = pr.P.length / 3;
  const T = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    return b.clone().sub(a).normalize();
  });
  let ref = Math.abs(T[0].y) < 0.9 ? new V3(0, 1, 0) : new V3(1, 0, 0);
  pts.forEach((p, i) => {
    const t = T[i];
    const nrm = ref.clone().sub(t.clone().multiplyScalar(ref.dot(t))).normalize();
    const bin = new V3().crossVectors(t, nrm);
    ref = nrm;
    for (let k = 0; k <= segs; k++) {
      const ang = (k / segs) * Math.PI * 2;
      const dir = nrm.clone().multiplyScalar(Math.cos(ang)).addScaledVector(bin, Math.sin(ang));
      const q = p.clone().addScaledVector(dir, radii[i]);
      vert(pr, q, dir, slotUV(sx, k / segs, i / (pts.length - 1)), jwFn(q, i / (pts.length - 1)));
    }
  });
  const rowN = segs + 1;
  for (let i = 0; i < pts.length - 1; i++)
    for (let k = 0; k < segs; k++) {
      const a = base + i * rowN + k, b = a + rowN, c = a + 1, e = b + 1;
      pr.I.push(a, c, b, c, e, b);
    }
  if (capTip && !open) {
    const tip = pts[pts.length - 1].clone().addScaledVector(T[T.length - 1], radii[radii.length - 1] * 0.8);
    const ti = vert(pr, tip, T[T.length - 1], slotUV(sx, 0.5, 1), jwFn(tip, 1));
    const last = base + (pts.length - 1) * rowN;
    for (let k = 0; k < segs; k++) pr.I.push(last + k, last + k + 1, ti);
  }
}

/* --- skin weights along the body chain (by z) */
const CHAIN = [["tail2", -0.13], ["tail1", -0.08], ["root", 0], ["spine", 0.07], ["neck", 0.13], ["head", 0.185]];
function chainW(z) {
  if (z <= CHAIN[0][1]) return [[J[CHAIN[0][0]], 1]];
  for (let i = 0; i < CHAIN.length - 1; i++) {
    const [a, za] = CHAIN[i], [b, zb] = CHAIN[i + 1];
    if (z <= zb) {
      const t = smooth(0, 1, (z - za) / (zb - za));
      return [[J[a], 1 - t], [J[b], t]];
    }
  }
  return [[J.head, 1]];
}

/* --- body loft: rows of (z, centre y, half-width, half-height) */
const LOFT = [
  [-0.135, -0.01, 0.012, 0.01],
  [-0.11, -0.008, 0.03, 0.026],
  [-0.06, -0.002, 0.052, 0.05],
  [0.0, 0.0, 0.066, 0.07],
  [0.06, 0.008, 0.064, 0.068],
  [0.11, 0.03, 0.05, 0.052],
  [0.15, 0.056, 0.043, 0.045],
  [0.19, 0.076, 0.043, 0.045],
  [0.225, 0.083, 0.041, 0.042],
  [0.25, 0.081, 0.03, 0.032],
  [0.264, 0.078, 0.012, 0.014],
];
function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}
function loftAt(s) {
  const f = clamp(s, 0, 1) * (LOFT.length - 1);
  const i = Math.min(LOFT.length - 2, Math.floor(f)), t = f - i;
  const r = (k) => cr(LOFT[Math.max(0, i - 1)][k], LOFT[i][k], LOFT[i + 1][k], LOFT[Math.min(LOFT.length - 1, i + 2)][k], t);
  return { z: r(0), cy: r(1), rx: Math.max(0.002, r(2)), ry: Math.max(0.002, r(3)) };
}
// θ = 0 on top (dorsal), π/2 bird's left (+x), π belly
function surf(s, th) {
  const L = loftAt(s);
  // belly a little fuller, back flatter
  const ry = L.ry * (Math.cos(th) > 0 ? 0.92 : 1.04);
  return new V3(Math.sin(th) * L.rx, L.cy + Math.cos(th) * ry, L.z);
}
function surfN(s, th) {
  const e = 1e-3;
  const dS = surf(s + e, th).sub(surf(s - e, th));
  const dT = surf(s, th + e).sub(surf(s, th - e));
  const n = new V3().crossVectors(dT, dS).normalize();
  const L = loftAt(s);
  const c = new V3(0, L.cy, L.z);
  if (n.dot(surf(s, th).sub(c)) < 0) n.negate();
  return n;
}
const isFace = (p, th) => p.z > 0.21 && Math.abs(Math.sin(th)) > 0.62 && Math.cos(th) < 0.58 && Math.cos(th) > -0.75 && p.z < 0.27;

// body texture (u = θ/2π, v = s): fine overlapping feather scales + face patch with lines
paint("body", 512, 0, 512, 512, (u, v) => {
  const th = u * Math.PI * 2;
  const p = surf(v, th);
  const rows = 120, cols = 90;
  const row = Math.floor(v * rows);
  const cx = fract(u * cols + (row % 2) * 0.5) - 0.5, cy = fract(v * rows);
  const d = Math.hypot(cx * 1.6, cy - 0.15);
  const sc = 0.72 + 0.28 * smooth(0.95, 0.15, d);
  let c = mix3(RED, RED_D, 0.25 * fbm(u * 20, v * 20));
  if (v < 0.2 && Math.cos(th) > 0.1) c = mix3(c, BLU, smooth(0.2, 0.08, v));
  if (isFace(p, th)) {
    // bare white skin with rows of tiny dark-red feathers
    const ln = fract(th * 9);
    const dash = fract(v * 160 + Math.floor(th * 9) * 0.37);
    const line = ln < 0.22 && dash < 0.55 && p.z < 0.255 ? 1 : 0;
    const edge = smooth(0.21, 0.222, p.z);
    const s2 = 0.95 + 0.05 * fbm(u * 40, v * 40);
    const skin = mix3([SKIN[0] * s2, SKIN[1] * s2, SKIN[2] * s2], [0.35, 0.05, 0.05], line);
    return [...mix3(c, skin, edge), 1, line * 0.4, 0.6];
  }
  return [c[0] * sc, c[1] * sc, c[2] * sc, 1, sc * 0.15, 0.9];
});

/* body surface */
{
  const pr = prims.body;
  const RS = 70, SG = 36;
  const base = pr.P.length / 3;
  for (let i = 0; i <= RS; i++) {
    const s = i / RS;
    for (let k = 0; k <= SG; k++) {
      const th = (k / SG) * Math.PI * 2;
      const p = surf(s, th);
      vert(pr, p, surfN(s, th), slotUV(slots.body, k / SG, s), chainW(p.z));
    }
  }
  for (let i = 0; i < RS; i++)
    for (let k = 0; k < SG; k++) {
      const a = base + i * (SG + 1) + k, b = a + SG + 1, c = a + 1, e = b + 1;
      pr.I.push(a, c, b, c, e, b);
    }
}

/* contour feathers scattered over the body, pointing back along the surface */
{
  const pr = prims.body;
  let count = 0;
  let s = 0.015;
  while (s < 0.95) {
    const p0 = surf(s, 0);
    const L = p0.z < -0.08 ? 0.055 : p0.z < 0.1 ? 0.048 : p0.z < 0.17 ? 0.036 : 0.017;
    const W = L * 0.78;
    const circ = 2 * Math.PI * Math.sqrt((loftAt(s).rx ** 2 + loftAt(s).ry ** 2) / 2);
    const n = Math.max(6, Math.round(circ / (W * 0.5)));
    const off = rnd();
    for (let k = 0; k < n; k++) {
      const th = ((k + off + rr(-0.25, 0.25)) / n) * Math.PI * 2;
      const ss = s + rr(-0.004, 0.004);
      const p = surf(ss, th);
      if (isFace(p, th) || p.z > 0.255) continue;
      const nrm = surfN(ss, th);
      const back = surf(ss - 0.01, th).sub(surf(ss + 0.01, th)).normalize();
      const tilt = 0.18 + rr(0, 0.12);
      const dir = back.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(nrm, Math.sin(tilt)).applyAxisAngle(nrm, rr(-0.25, 0.25));
      let slot = p.z > 0.16 ? "contourHead" : rnd() < 0.5 ? "contourRed" : "contourRed2";
      if (p.z < -0.06 && Math.cos(th) > 0.25) slot = "contourBlue"; // blue rump
      const sc = rr(0.85, 1.15);
      card(pr, { root: p.clone().addScaledVector(nrm, -0.002), dir, normal: nrm, len: L * sc, wid: W * sc, slot, jw: (q) => chainW(q.z), flutter: 0.6, curl: 0.22, cup: 0.15, sl: 2, sw: 2 });
      count++;
    }
    s += (L * 0.27) / 0.4; // loft length ≈ 0.4 m
  }
  console.log("contour feathers", count);
}

/* wings */
const wingEdgeZ = (x) => (x < 0.165 ? mix(0.075, 0.055, (x - 0.045) / 0.12) : x < 0.3 ? mix(0.055, 0.065, (x - 0.165) / 0.135) : mix(0.065, 0.055, (x - 0.3) / 0.1));
function armW(x, m, S) {
  const ax = Math.abs(x);
  if (ax < 0.15) return [[J["shoulder" + S], 1 - smooth(0.13, 0.18, ax)], [J["elbow" + S], smooth(0.13, 0.18, ax)]];
  if (ax < 0.29) return [[J["elbow" + S], 1 - smooth(0.28, 0.31, ax)], [J["wrist" + S], smooth(0.28, 0.31, ax)]];
  return [[J["elbow" + S], 1 - smooth(0.28, 0.31, ax)], [J["wrist" + S], smooth(0.28, 0.31, ax)]];
}
const carrier = (x, S) => (x < 0.145 ? J["sec1" + S] : x < 0.225 ? J["sec2" + S] : J["sec3" + S]);
for (const [S, m] of [["L", 1], ["R", -1]]) {
  const pr = prims.body;
  const UP = new V3(0, 1, 0), DOWN = new V3(0, -1, 0);
  const Y = 0.03;
  // leading-edge arm
  const xs = [0.04, 0.09, 0.165, 0.23, 0.3, 0.35, 0.405];
  const rads = [0.017, 0.015, 0.013, 0.011, 0.009, 0.007, 0.003];
  tube(pr, xs.map((x) => new V3(x * m, Y, wingEdgeZ(x))), rads, "covertRed", (q) => armW(q.x, m, S), 8);
  // patagium membrane (both sides)
  for (const nrm of [UP, DOWN])
    for (let i = 0; i < xs.length - 2; i++) {
      const x0 = xs[i], x1 = xs[i + 1];
      const root = new V3(((x0 + x1) / 2) * m, Y + (nrm === UP ? 0.001 : -0.001), wingEdgeZ((x0 + x1) / 2) + 0.004);
      card(pr, { root, dir: new V3(0, 0, -1), normal: nrm, len: 0.07, wid: (x1 - x0) * 1.3, slot: "covertRed", jw: (q) => armW(q.x, m, S), flutter: 0, curl: 0, cup: 0 });
    }
  // secondaries (+ tertials), top and under
  for (let i = 0; i < 13; i++) {
    const x = 0.055 + i * 0.019;
    const lean = -0.06 + i * 0.012;
    const dir = new V3(Math.sin(lean) * m, 0, -Math.cos(lean));
    const len = i < 2 ? 0.13 : 0.165 + 0.002 * i;
    const root = new V3(x * m, Y - 0.002, wingEdgeZ(x) - 0.016);
    const jw = [[carrier(x, S), 1]];
    card(pr, { root, dir, normal: UP, len, wid: 0.052, slot: i < 2 ? "covertBlue" : "secondaryTop", jw, flutter: 1, curl: 0.03, cup: 0.06 });
    card(pr, { root: root.clone().add(new V3(0, -0.003, 0)), dir, normal: DOWN, len, wid: 0.052, slot: "secondaryUnder", jw, flutter: 1, curl: -0.03, cup: 0.06 });
  }
  // primaries: inner over outer
  for (let i = 0; i < 10; i++) {
    const x = 0.3 + i * 0.011;
    const a = 0.16 + i * 0.062;
    const dir = new V3(Math.sin(a) * m, 0, -Math.cos(a));
    const len = 0.21 + 0.012 * i - (i > 7 ? 0.025 * (i - 7) : 0);
    const root = new V3(x * m, Y - 0.002 + (9 - i) * 0.0008, wingEdgeZ(x) - 0.01);
    const jw = [[J["wrist" + S], 1]];
    card(pr, { root, dir, normal: UP, len, wid: 0.044, slot: "primaryTop", jw, flutter: 1.2, curl: 0.04, cup: 0.05, twist: 0.05 * m });
    card(pr, { root: root.clone().add(new V3(0, -0.003, 0)), dir, normal: DOWN, len, wid: 0.044, slot: "primaryUnder", jw, flutter: 1.2, curl: -0.04, cup: 0.05 });
  }
  // greater coverts (over secondaries) and primary coverts
  for (let i = 0; i < 15; i++) {
    const x = 0.06 + i * 0.0165;
    const lean = -0.04 + i * 0.01;
    const dir = new V3(Math.sin(lean) * m, 0, -Math.cos(lean));
    card(pr, { root: new V3(x * m, Y + 0.004, wingEdgeZ(x) - 0.01), dir, normal: UP, len: 0.085, wid: 0.04, slot: "covertBlue", jw: [[carrier(x, S), 1]], flutter: 0.5, curl: 0.05, cup: 0.08 });
  }
  for (let i = 0; i < 8; i++) {
    const x = 0.3 + i * 0.012;
    const a = 0.2 + i * 0.07;
    card(pr, { root: new V3(x * m, Y + 0.004, wingEdgeZ(x) - 0.006), dir: new V3(Math.sin(a) * m, 0, -Math.cos(a)), normal: UP, len: 0.09, wid: 0.036, slot: "covertBlue", jw: [[J["wrist" + S], 1]], flutter: 0.5, curl: 0.05 });
  }
  // median coverts (the yellow band)
  for (let i = 0; i < 18; i++) {
    const x = 0.055 + i * 0.0145;
    const dir = new V3(0.02 * i * m, 0, -1);
    card(pr, { root: new V3(x * m, Y + 0.007, wingEdgeZ(x) - 0.004), dir, normal: UP, len: 0.055, wid: 0.032, slot: "covertYG", jw: [[carrier(x, S), 1]], flutter: 0.4, curl: 0.08, cup: 0.1 });
  }
  // lesser coverts (red), two rows on the leading edge
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 24; i++) {
      const x = 0.05 + i * 0.0135 + r * 0.006;
      card(pr, { root: new V3(x * m, Y + 0.011 + r * 0.002, wingEdgeZ(x) + 0.004 - r * 0.012), dir: new V3(0.15 * m * rnd(), 0, -1), normal: UP, len: 0.03, wid: 0.024, slot: r ? "contourRed" : "contourRed2", jw: x < 0.3 ? [[carrier(x, S), 1]] : [[J["wrist" + S], 1]], flutter: 0.3, curl: 0.12, cup: 0.12, sl: 2 });
    }
  // under-wing coverts (red, facing down)
  for (let i = 0; i < 18; i++) {
    const x = 0.06 + i * 0.019;
    card(pr, { root: new V3(x * m, Y - 0.009, wingEdgeZ(x) + 0.004), dir: new V3(0, 0, -1), normal: DOWN, len: 0.07, wid: 0.034, slot: "contourRed", jw: x < 0.3 ? armW(x * m, m, S) : [[J["wrist" + S], 1]], flutter: 0.3, curl: -0.06, sl: 2 });
  }
}

/* tail: 12 long feathers, centre pair longest and on top; each with an underside */
{
  const pr = prims.body;
  for (let i = 0; i < 12; i++) {
    const k = i - 5.5, ord = Math.abs(k);
    const len = 0.49 - ord * 0.046;
    const a = k * 0.045;
    const dir = new V3(Math.sin(a), -0.04, -Math.cos(a));
    const root = new V3(k * 0.0055, -0.008 - ord * 0.0013, -0.105);
    const f = smooth(0.5, 5.5, ord);
    const side = k > 0 ? J.tailL : J.tailR;
    const jw = (q, u) => [[J.tail1, (1 - u) * 0.35], [J.tail2, (1 - f) * (0.65 + 0.35 * u)], [side, f * (0.65 + 0.35 * u)]];
    const slot = ord < 1.5 ? "tailRed" : "tailBlue";
    card(pr, { root, dir, normal: new V3(0, 1, 0), len, wid: 0.05, slot, jw, flutter: 0.8, curl: 0.03, cup: 0.12, sl: 5 });
    card(pr, { root: root.clone().add(new V3(0, -0.002, 0)), dir, normal: new V3(0, -1, 0), len, wid: 0.05, slot: "tailUnder", jw, flutter: 0.8, curl: -0.03, cup: 0.12, sl: 5 });
  }
  // under-tail coverts
  for (let i = 0; i < 7; i++) {
    const k = i - 3;
    card(pr, { root: new V3(k * 0.009, -0.03, -0.07), dir: new V3(k * 0.05, -0.05, -1), normal: new V3(0, -1, 0), len: 0.09, wid: 0.04, slot: "contourRed2", jw: [[J.tail1, 0.6], [J.tail2, 0.4]], flutter: 0.3, curl: -0.1 });
  }
}

/* beak: upper mandible (hooked, horn) and lower mandible (black) */
function beakPart(pr, ridge, widths, depths, downSign, slot, jw) {
  const segs = 16;
  const base = pr.P.length / 3;
  const pts = ridge.map(([z, y]) => new V3(0, y, z));
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const t = b.clone().sub(a).normalize();
    const down = new V3(0, -t.z, t.y).multiplyScalar(downSign); // ⟂ tangent in the yz plane
    if (down.y * downSign > 0) down.negate();
    const c = p.clone().addScaledVector(down, depths[i]);
    for (let k = 0; k <= segs; k++) {
      const ph = (k / segs) * Math.PI * 2;
      const q = c.clone().add(new V3(Math.sin(ph) * widths[i], 0, 0)).addScaledVector(down, -Math.cos(ph) * depths[i]);
      const n = new V3(Math.sin(ph) / widths[i], 0, 0).addScaledVector(down, -Math.cos(ph) / depths[i]);
      vert(pr, q, n, slotUV(slots[slot], k / segs, i / (pts.length - 1)), jw);
    }
  });
  const rowN = segs + 1;
  for (let i = 0; i < pts.length - 1; i++)
    for (let k = 0; k < segs; k++) {
      const a = base + i * rowN + k, b = a + rowN, c = a + 1, e = b + 1;
      if (downSign > 0) pr.I.push(a, b, c, c, b, e);
      else pr.I.push(a, c, b, c, e, b);
    }
}
beakPart(prims.body,
  [[0.232, 0.108], [0.256, 0.108], [0.279, 0.099], [0.297, 0.079], [0.305, 0.055], [0.303, 0.032], [0.295, 0.016], [0.287, 0.009], [0.283, 0.007]],
  [0.026, 0.025, 0.022, 0.017, 0.013, 0.009, 0.0055, 0.0025, 0.0008],
  [0.024, 0.022, 0.019, 0.016, 0.013, 0.009, 0.006, 0.003, 0.001],
  1, "beakUpper", [[J.head, 1]]);
beakPart(prims.body,
  [[0.232, 0.044], [0.252, 0.04], [0.27, 0.038], [0.283, 0.036], [0.29, 0.037]],
  [0.022, 0.02, 0.016, 0.009, 0.002],
  [0.014, 0.013, 0.01, 0.006, 0.002],
  -1, "beakLower", [[J.jaw, 1]]);

/* eyes (own glossy material) + white eyelids (blink by rotating lid bones) */
for (const [S, m] of [["L", 1], ["R", -1]]) {
  const c = new V3(EYE.x * m, EYE.y, EYE.z);
  const gaze = new V3(0.9 * m, 0.08, 0.42).normalize();
  const up0 = new V3(0, 1, 0);
  const ax1 = new V3().crossVectors(gaze, up0).normalize();
  const ax2 = new V3().crossVectors(ax1, gaze).normalize();
  const sphere = (pr, r, slot, cut, poleDir, jw) => {
    const ST = 14, SL = 20;
    const base = pr.P.length / 3;
    const pd = poleDir.clone().normalize();
    const e1 = new V3().crossVectors(pd, Math.abs(pd.y) < 0.9 ? up0 : new V3(1, 0, 0)).normalize();
    const e2 = new V3().crossVectors(pd, e1);
    for (let i = 0; i <= ST; i++) {
      const v = (i / ST) * cut;
      const th = v * Math.PI;
      for (let k = 0; k <= SL; k++) {
        const ph = (k / SL) * Math.PI * 2;
        const n = pd.clone().multiplyScalar(Math.cos(th)).addScaledVector(e1, Math.sin(th) * Math.cos(ph)).addScaledVector(e2, Math.sin(th) * Math.sin(ph));
        vert(pr, c.clone().addScaledVector(n, r), n, slotUV(slots[slot], k / SL, v), jw);
      }
    }
    for (let i = 0; i < ST; i++)
      for (let k = 0; k < SL; k++) {
        const a = base + i * (SL + 1) + k, b = a + SL + 1, cc = a + 1, e = b + 1;
        pr.I.push(a, b, cc, cc, b, e);
      }
  };
  sphere(prims.eye, 0.0085, "eye", 1, gaze, [[J.head, 1]]);
  // lid: hemisphere whose pole points back into the head (open). Rotating it -π about
  // the lid axis (cross(gaze, up)) sweeps it over the top until the pole faces the gaze.
  sphere(prims.body, 0.0095, "skin", 0.5, gaze.clone().negate(), [[J["lid" + S], 1]]);
  void ax2;
}

/* legs + feathered thighs */
for (const [S, m] of [["L", 1], ["R", -1]]) {
  const pr = prims.body;
  const shin = bones[J["shin" + S]].pos, foot = bones[J["foot" + S]].pos;
  const legPts = [0, 0.33, 0.66, 1].map((t) => shin.clone().lerp(foot, t));
  tube(pr, legPts, [0.0085, 0.0075, 0.007, 0.0075], "feet", (q, t) => [[J["shin" + S], 1 - t], [J["foot" + S], t]], 10, { capTip: false });
  // toes: two forward, two back (zygodactyl), each 2 segments + claw
  const toes = [
    { b1: "toeF", b2: "toeF2", ang: 0.28, l1: 0.028, l2: 0.024 },
    { b1: "toeF", b2: "toeF2", ang: -0.22, l1: 0.026, l2: 0.022 },
    { b1: "toeB", b2: "toeB2", ang: Math.PI - 0.3, l1: 0.024, l2: 0.02 },
    { b1: "toeB", b2: "toeB2", ang: Math.PI + 0.32, l1: 0.022, l2: 0.018 },
  ];
  for (const t of toes) {
    const a = t.ang * m;
    const dir = new V3(Math.sin(a), 0, Math.cos(a));
    const o = foot.clone().add(new V3(0, -0.002, 0));
    const p1 = o.clone().addScaledVector(dir, t.l1);
    const p2 = p1.clone().addScaledVector(dir, t.l2);
    const pts = [o, o.clone().lerp(p1, 0.5), p1, p1.clone().lerp(p2, 0.5), p2];
    const jw = (q) => {
      const d = q.clone().sub(o).dot(dir);
      const w2 = smooth(t.l1 - 0.004, t.l1 + 0.004, d);
      return [[J[t.b1 + S], 1 - w2], [J[t.b2 + S], w2]];
    };
    tube(pr, pts, [0.0055, 0.0048, 0.0046, 0.004, 0.0034], "feet", jw, 8, { capTip: false });
    // claw: curved, tapering, black
    const cl = [];
    for (let i = 0; i <= 5; i++) {
      const u = i / 5;
      cl.push(p2.clone().addScaledVector(dir, 0.012 * Math.sin(u * 1.4)).add(new V3(0, -0.012 * (1 - Math.cos(u * 1.4)) + 0.001, 0)));
    }
    tube(pr, cl, [0.0034, 0.003, 0.0024, 0.0017, 0.001, 0.0003], "claw", () => [[J[t.b2 + S], 1]], 8, { capTip: false });
  }
  // feathered "trousers" around the top of the leg
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const r = new V3(Math.sin(ang), 0, Math.cos(ang));
    card(pr, { root: shin.clone().add(new V3(0, 0.022, 0)).addScaledVector(r, 0.012), dir: new V3(0, -1, 0).addScaledVector(r, 0.35), normal: r, len: 0.04, wid: 0.026, slot: "contourRed2", jw: [[J["thigh" + S], 0.5], [J["shin" + S], 0.5]], flutter: 0.3, curl: 0.15, sl: 2 });
  }
}

/* ---------------------------------------------------------------- PNG */
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function png(w, h, rgba, channels = 4) {
  const raw = Buffer.alloc((w * channels + 1) * h);
  for (let y = 0; y < h; y++) {
    const ro = y * (w * channels + 1);
    raw[ro] = 1; // sub filter
    for (let x = 0; x < w * channels; x++) {
      const cur = rgba[y * w * channels + x];
      const left = x >= channels ? rgba[y * w * channels + x - channels] : 0;
      raw[ro + 1 + x] = (cur - left) & 0xff;
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = channels === 4 ? 6 : 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
// colour (sRGB, 6-bit-ish dithering-free quantisation helps compression a little)
const colBytes = new Uint8Array(AT * AT * 4);
for (let i = 0; i < AT * AT * 4; i++) colBytes[i] = Math.round(COL[i] * 255);
// normals from the height field (tangent space, +Y up)
const nrmBytes = new Uint8Array(AT * AT * 3);
const STR = 3.0;
for (let y = 0; y < AT; y++)
  for (let x = 0; x < AT; x++) {
    const i = y * AT + x;
    const hx = HGT[y * AT + Math.min(AT - 1, x + 1)] - HGT[y * AT + Math.max(0, x - 1)];
    const hy = HGT[Math.min(AT - 1, y + 1) * AT + x] - HGT[Math.max(0, y - 1) * AT + x];
    const n = new V3(-hx * STR, hy * STR, 1).normalize();
    nrmBytes[i * 3] = Math.round((n.x * 0.5 + 0.5) * 255);
    nrmBytes[i * 3 + 1] = Math.round((n.y * 0.5 + 0.5) * 255);
    nrmBytes[i * 3 + 2] = Math.round((n.z * 0.5 + 0.5) * 255);
  }
// metallic-roughness: G = roughness, B = metalness (0)
const RM = 256, rmBytes = new Uint8Array(RM * RM * 3);
for (let y = 0; y < RM; y++)
  for (let x = 0; x < RM; x++) {
    const i = (y * 4) * AT + x * 4;
    rmBytes[(y * RM + x) * 3] = 255;
    rmBytes[(y * RM + x) * 3 + 1] = Math.round(RGH[i] * 255);
    rmBytes[(y * RM + x) * 3 + 2] = 0;
  }
const images = [png(AT, AT, colBytes, 4), png(AT, AT, nrmBytes, 3), png(RM, RM, rmBytes, 3)];

/* ---------------------------------------------------------------- GLB */
const chunks = [];
let byteLen = 0;
const bufferViews = [], accessors = [];
function addView(buf, target) {
  const pad = (4 - (byteLen % 4)) % 4;
  if (pad) {
    chunks.push(Buffer.alloc(pad));
    byteLen += pad;
  }
  bufferViews.push({ buffer: 0, byteOffset: byteLen, byteLength: buf.length, ...(target ? { target } : {}) });
  chunks.push(buf);
  byteLen += buf.length;
  return bufferViews.length - 1;
}
function addAccessor(typed, componentType, type, count, target, minmax) {
  const view = addView(Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength), target);
  accessors.push({ bufferView: view, componentType, count, type, ...(minmax || {}) });
  return accessors.length - 1;
}
function primAccessors(pr, material) {
  const n = pr.P.length / 3;
  const pos = new Float32Array(pr.P);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], pos[i * 3 + k]);
      max[k] = Math.max(max[k], pos[i * 3 + k]);
    }
  return {
    attributes: {
      POSITION: addAccessor(pos, 5126, "VEC3", n, 34962, { min, max }),
      NORMAL: addAccessor(new Float32Array(pr.N), 5126, "VEC3", n, 34962),
      TEXCOORD_0: addAccessor(new Float32Array(pr.UV), 5126, "VEC2", n, 34962),
      JOINTS_0: addAccessor(new Uint8Array(pr.J), 5121, "VEC4", n, 34962),
      WEIGHTS_0: addAccessor(new Float32Array(pr.W), 5126, "VEC4", n, 34962),
      _FLUTTER: addAccessor(new Float32Array(pr.F), 5126, "SCALAR", n, 34962),
    },
    indices: addAccessor(new Uint32Array(pr.I), 5125, "SCALAR", pr.I.length, 34963),
    material,
  };
}
const meshPrims = [primAccessors(prims.body, 0), primAccessors(prims.eye, 1)];
const imageDefs = images.map((b) => ({ bufferView: addView(b), mimeType: "image/png" }));
const ibm = new Float32Array(bones.length * 16);
bones.forEach((b, i) => {
  const m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -b.pos.x, -b.pos.y, -b.pos.z, 1];
  ibm.set(m, i * 16);
});
const ibmAcc = addAccessor(ibm, 5126, "MAT4", bones.length);

const nodes = [{ name: "Macaw", children: [1, bones.length + 1] }];
bones.forEach((b, i) => {
  const parentPos = b.parent >= 0 ? bones[b.parent].pos : new V3();
  const t = b.pos.clone().sub(parentPos);
  const children = bones.map((c, k) => (c.parent === i ? k + 1 : -1)).filter((k) => k > 0);
  nodes.push({ name: b.name, translation: [t.x, t.y, t.z], ...(children.length ? { children } : {}) });
});
nodes.push({ name: "MacawMesh", mesh: 0, skin: 0 });

const json = {
  asset: { version: "2.0", generator: "innowaft tools/build-macaw.mjs" },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes,
  meshes: [{ name: "Macaw", primitives: meshPrims }],
  skins: [{ joints: bones.map((_, i) => i + 1), inverseBindMatrices: ibmAcc, skeleton: 1 }],
  materials: [
    {
      name: "Feathers",
      pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 1, roughnessFactor: 1, metallicRoughnessTexture: { index: 2 } },
      normalTexture: { index: 1, scale: 0.7 },
      alphaMode: "MASK",
      alphaCutoff: 0.45,
      doubleSided: true,
    },
    { name: "Eye", pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.08 } },
  ],
  samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
  images: imageDefs,
  textures: [{ sampler: 0, source: 0 }, { sampler: 0, source: 1 }, { sampler: 0, source: 2 }],
  buffers: [{ byteLength: 0 }],
  bufferViews,
  accessors,
};
const bin = Buffer.concat(chunks);
const binPadded = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]);
json.buffers[0].byteLength = binPadded.length;
let jsonBuf = Buffer.from(JSON.stringify(json));
jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc((4 - (jsonBuf.length % 4)) % 4, 0x20)]);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + binPadded.length, 8);
const jh = Buffer.alloc(8);
jh.writeUInt32LE(jsonBuf.length, 0);
jh.writeUInt32LE(0x4e4f534a, 4);
const bh = Buffer.alloc(8);
bh.writeUInt32LE(binPadded.length, 0);
bh.writeUInt32LE(0x004e4942, 4);
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, Buffer.concat([header, jh, jsonBuf, bh, binPadded]));
const verts = prims.body.P.length / 3 + prims.eye.P.length / 3;
const tris = (prims.body.I.length + prims.eye.I.length) / 3;
console.log(`wrote ${OUT}: ${(binPadded.length / 1024 / 1024).toFixed(2)} MB, ${bones.length} joints, ${verts} verts, ${tris} tris; textures ${images.map((b) => (b.length / 1024).toFixed(0) + "KB").join(", ")}`);
