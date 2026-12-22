/* Bakes the terrain of the Himalayan expedition (/expedition/). No dependencies.
 *
 *   node tools/bake-himalaya.mjs            full bake, about 25 s
 *   node tools/bake-himalaya.mjs --far      only the distant ranges, a few seconds
 *   node tools/bake-himalaya.mjs --preview  low resolution, plus a hillshade PNG in $PREVIEW_DIR
 *
 * The ridges are not noise: mountains are lifted (UPLIFT, below) while rivers cut them down
 * (stream-power erosion, solved implicitly over the drainage tree) and faces steeper than
 * the rock can hold collapse. That is what gives real ridgelines, spurs and gullies.
 *
 * Output (public/expedition/):
 *   near.dat  2048² heights, the 40 × 40 km the camera flies through
 *   light.dat 1024² × 2: ambient occlusion, and the horizon angle towards the sun
 *                (one map gives correct self-shadowing for ANY sun height at that azimuth)
 *   far.dat   768² heights of the surrounding 240 km
 * and src/expedition/data/terrain.json (real summit positions; the camera is aimed with it).
 *
 * World: 1 unit = 1 km, x = east, z = south, y = up. Region is centred on (0, 0).
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { Worker, isMainThread, parentPort } from "node:worker_threads";

const PREVIEW = process.argv.includes("--preview");
const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "public/expedition");
const PREVIEW_DIR = process.env.PREVIEW_DIR;

// ---- what to build ---------------------------------------------------------
export const SIZE = 40; // km
/* horn: km added as a sharp point, the way ice carves a summit from several sides.
   arms: [bearing in degrees (0 = east, 90 = south), length km, strength]: the ridges */
const PEAKS = [
  { id: "summit", x: 0, z: 9, height: 5.9, horn: 0.12, radius: 6.0, arms: [[172, 8, 0.8], [18, 9, 0.72], [285, 7, 0.62], [98, 3.6, 0.5]] },
  { id: "climb", x: 10.5, z: 2.5, height: 4.7, horn: 0.62, radius: 4.4, arms: [[205, 7, 0.85], [20, 7, 0.8], [110, 5, 0.6]] },
  { id: "toolkit", x: 1, z: -5, height: 4.5, horn: 0.12, radius: 5.0, arms: [[0, 7, 0.86], [60, 5, 0.75], [130, 6, 0.8], [190, 7, 0.86], [285, 5, 0.7]] },
  { id: "expedition", x: -11, z: -1.5, height: 5.0, horn: 0.42, radius: 5.0, arms: [[70, 7, 0.8], [185, 6, 0.7], [310, 7, 0.76]] },
  { id: "achievements", x: -9.5, z: -12.5, height: 5.4, horn: 0.8, radius: 5.2, arms: [[25, 8, 0.74], [150, 7, 0.7], [265, 6, 0.65]] },
  { id: "beyond", x: 5, z: -14, height: 5.2, horn: 0.55, radius: 5.0, arms: [[170, 8, 0.78], [350, 9, 0.8], [80, 6, 0.65]] },
];
const SUN_AZIMUTH = 22; // degrees, bearing of the sun as above (from the east, a little south)

// ---- noise -----------------------------------------------------------------
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = rng(20261222);
const perm = new Uint8Array(512);
{
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = (R() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
}
const GX = new Float64Array(256), GY = new Float64Array(256);
for (let i = 0; i < 256; i++) { const a = (i / 256) * Math.PI * 2; GX[i] = Math.cos(a); GY[i] = Math.sin(a); }
function noise(x, y) { // gradient noise, about -1..1
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const X = xi & 255, Y = yi & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const g = (h, a, b) => GX[h] * a + GY[h] * b;
  const a = g(perm[perm[X] + Y], fx, fy), b = g(perm[perm[X + 1] + Y], fx - 1, fy);
  const c = g(perm[perm[X] + Y + 1], fx, fy - 1), d = g(perm[perm[X + 1] + Y + 1], fx - 1, fy - 1);
  return 1.5 * (a + u * (b - a) + v * (c - a + u * (a - b - c + d)));
}
function fbm(x, y, oct) { let s = 0, a = 0.5; for (let i = 0; i < oct; i++) { s += a * noise(x, y); a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; } return s; }
function ridged(x, y, oct) { let s = 0, a = 0.5; for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(noise(x, y)); s += a * n * n; a *= 0.5; x = x * 2.07 + 5.3; y = y * 2.07 + 11.9; } return s; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- erosion ---------------------------------------------------------------
const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];
/* One time step. Priority-flood from the border gives a pit-free surface AND an order in which
   every cell comes after the cell it drains to, so the implicit solve is a single sweep. */
class Eroder {
  constructor(n, dx) {
    this.n = n; this.dx = dx;
    const N = n * n;
    this.fill = new Float32Array(N); this.order = new Int32Array(N); this.recv = new Int32Array(N);
    this.dist = new Float32Array(N); this.area = new Float32Array(N); this.seen = new Uint8Array(N);
    this.heap = new Int32Array(N + 1); this.jit = new Float32Array(N);
    for (let i = 0; i < N; i++) this.jit[i] = 0.75 + 0.5 * R();
  }
  /* outlets: optional mask of cells held at their height, where rivers may end (besides the border) */
  step(h, U, dt, K, m, talus, outlets) {
    const { n, dx, fill, order, recv, dist, area, seen, heap, jit } = this, N = n * n;
    seen.fill(0);
    let size = 0, count = 0;
    const push = (i) => { let c = ++size; const k = fill[i]; while (c > 1) { const p = c >> 1; if (fill[heap[p]] <= k) break; heap[c] = heap[p]; c = p; } heap[c] = i; };
    const pop = () => { const top = heap[1], last = heap[size--]; if (size) { const k = fill[last]; let c = 1; for (;;) { let q = c * 2; if (q > size) break; if (q < size && fill[heap[q + 1]] < fill[heap[q]]) q++; if (fill[heap[q]] >= k) break; heap[c] = heap[q]; c = q; } heap[c] = last; } return top; };
    for (let i = 0; i < n; i++) for (const j of [i, (n - 1) * n + i, i * n, i * n + n - 1]) if (!seen[j]) { seen[j] = 1; fill[j] = h[j]; recv[j] = -1; push(j); }
    if (outlets) for (let q = 0; q < N; q++) if (outlets[q] && !seen[q]) { seen[q] = 1; fill[q] = h[q]; recv[q] = -1; push(q); }
    while (size) {
      const c = pop(); order[count++] = c;
      const x = c % n, y = (c / n) | 0;
      for (let k = 0; k < 8; k++) {
        const a = x + DX[k], b = y + DY[k];
        if (a < 0 || b < 0 || a >= n || b >= n) continue;
        const q = b * n + a; if (seen[q]) continue;
        seen[q] = 1; recv[q] = c; dist[q] = k & 1 ? dx * Math.SQRT2 : dx;
        fill[q] = Math.max(h[q], fill[c] + 1e-6); push(q);
      }
    }
    // steepest descent (slightly randomised, which hides the grid's 8 directions)
    for (let q = 0; q < N; q++) {
      if (recv[q] < 0) continue;
      const x = q % n, y = (q / n) | 0; let best = 0;
      for (let k = 0; k < 8; k++) {
        const c = (y + DY[k]) * n + x + DX[k], d = k & 1 ? dx * Math.SQRT2 : dx;
        const s = ((fill[q] - fill[c]) / d) * jit[(q * 7 + k * 131) % N];
        if (fill[c] < fill[q] && s > best) { best = s; recv[q] = c; dist[q] = d; }
      }
    }
    area.fill(dx * dx);
    // popped order is ascending in `fill`, so it is still valid for the new receivers
    for (let i = N - 1; i >= 0; i--) { const q = order[i]; if (recv[q] >= 0) area[recv[q]] += area[q]; }
    for (let i = 0; i < N; i++) {
      const q = order[i], r = recv[q]; if (r < 0) continue;
      const f = (K * dt * Math.pow(area[q], m)) / dist[q];
      let v = (h[q] + dt * U[q] + f * h[r]) / (1 + f);
      const cap = h[r] + talus[q] * dist[q];
      h[q] = v > cap ? cap : v;
    }
  }
}
function diffuse(h, n, k, times) {
  const t = new Float32Array(h.length);
  for (let s = 0; s < times; s++) {
    t.set(h);
    for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const i = y * n + x; h[i] = t[i] + k * (t[i - 1] + t[i + 1] + t[i - n] + t[i + n] - 4 * t[i]); }
  }
}
function upsample(h, n) { // ×2, Catmull-Rom
  const m = n * 2, o = new Float32Array(m * m), tmp = new Float32Array(m * n);
  const w = (f) => [-0.5 * f + f * f - 0.5 * f ** 3, 1 - 2.5 * f * f + 1.5 * f ** 3, 0.5 * f + 2 * f * f - 1.5 * f ** 3, -0.5 * f * f + 0.5 * f ** 3];
  const W = [w(0.75), w(0.25)], c = (i) => (i < 0 ? 0 : i >= n ? n - 1 : i);
  for (let y = 0; y < n; y++) for (let x = 0; x < m; x++) { const b = Math.floor((x - 0.5) / 2), k = W[x & 1]; let s = 0; for (let j = 0; j < 4; j++) s += k[j] * h[y * n + c(b - 1 + j)]; tmp[y * m + x] = s; }
  for (let y = 0; y < m; y++) { const b = Math.floor((y - 0.5) / 2), k = W[y & 1]; for (let x = 0; x < m; x++) { let s = 0; for (let j = 0; j < 4; j++) s += k[j] * tmp[c(b - 1 + j) * m + x]; o[y * m + x] = s; } }
  return o;
}
const coord = (i, n, size) => ((i + 0.5) / n - 0.5) * size;

/* uplift from the peaks: a broad body plus a ridge line along each arm, all bent by noise */
function nearUplift(n, gains) {
  const U = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x0 = coord(i, n, SIZE), z0 = coord(j, n, SIZE);
    const x = x0 + 1.5 * fbm(x0 * 0.17 + 40, z0 * 0.17, 3), z = z0 + 1.5 * fbm(x0 * 0.17, z0 * 0.17 + 80, 3);
    let u = 0.1 + 0.16 * ridged(x * 0.1 + 3, z * 0.1 + 7, 4);
    PEAKS.forEach((p, pi) => {
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      let v = 0.52 * Math.exp(-((d / (p.radius * 0.62)) ** 2)) + 0.75 * Math.exp(-((d / (p.radius * 0.2)) ** 2));
      for (const [deg, len, str] of p.arms) {
        const a = (deg * Math.PI) / 180, cx = Math.cos(a), cz = Math.sin(a);
        const t = Math.min(len, Math.max(0, dx * cx + dz * cz));
        const off = Math.hypot(dx - cx * t, dz - cz * t);
        v = Math.max(v, str * (1 - 0.72 * (t / len)) * Math.exp(-((off / (0.55 + 0.1 * t)) ** 2)) + 0.4 * str * (1 - t / len) * Math.exp(-((off / 2) ** 2)));
      }
      u = Math.max(u, v * gains[pi]) + 0.12 * Math.min(u, v * gains[pi]);
    });
    const e = Math.max(Math.abs(x0), Math.abs(z0)) / (SIZE / 2);
    U[j * n + i] = u * (1 - 0.75 * smooth(0.72, 1, e));
  }
  return U;
}
function talusMap(n, size, h) {
  const T = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = coord(i, n, size), z = coord(j, n, size), y = h[j * n + i];
    // steeper high up; hard bands in the rock make cliffs and ledges
    const band = 0.5 + 0.5 * Math.sin(y * 9 + 3 * fbm(x * 0.5, z * 0.5, 3));
    T[j * n + i] = 0.78 + 0.5 * smooth(1.2, 5, y) + 0.45 * band * smooth(1.5, 3.5, y) + 0.5 * fbm(x * 0.8 + 9, z * 0.8, 3);
  }
  return T;
}
function localMax(h, n, p) {
  let best = -1, bi = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = coord(i, n, SIZE), z = coord(j, n, SIZE); if (Math.hypot(x - p.x, z - p.z) < 2.6 && h[j * n + i] > best) { best = h[j * n + i]; bi = j * n + i; } }
  return { x: coord(bi % n, n, SIZE), z: coord((bi / n) | 0, n, SIZE), y: best };
}

const K = 0.42, M = 0.42;
function buildNear(target) {
  let n = 256, gains = PEAKS.map((p) => p.height / 5), h;
  for (let round = 0; round < 5; round++) { // tune the uplift until each summit has its height
    const U = nearUplift(n, gains), e = new Eroder(n, SIZE / n);
    h = new Float32Array(n * n);
    for (let i = 0; i < h.length; i++) h[i] = U[i] * 2.2 + 0.03 * R();
    let T;
    for (let s = 0; s < 60; s++) { if (s % 10 === 0) T = talusMap(n, SIZE, h); e.step(h, U, 0.12, K, M, T); }
    gains = gains.map((g, i) => g * Math.min(1.6, Math.max(0.6, PEAKS[i].height / localMax(h, n, PEAKS[i]).y)));
  }
  while (n < target) {
    h = upsample(h, n); n *= 2;
    const U = nearUplift(n, gains), e = new Eroder(n, SIZE / n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const f = 5.5 * n / 512 / 4; h[j * n + i] += (0.55 * SIZE / n) * fbm(i / f / 4, j / f / 4, 3) * smooth(0.2, 1.5, h[j * n + i]); }
    const T = talusMap(n, SIZE, h), steps = n === 512 ? 22 : n === 1024 ? 14 : 8;
    for (let s = 0; s < steps; s++) e.step(h, U, 0.05, K, M, T);
    diffuse(h, n, 0.1, n === 2048 ? 2 : 1);
    console.log("  near", n);
  }
  return { h, n };
}
function buildFar(n, size) {
  // broad valleys (and the hole where the near terrain sits) are where the far rivers end
  const field = (m) => {
    const U = new Float32Array(m * m), O = new Uint8Array(m * m);
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      const x = coord(i, m, size), z = coord(j, m, size), k = j * m + i;
      const wx = x + 10 * fbm(x * 0.03, z * 0.03 + 5, 4), wz = z + 10 * fbm(x * 0.03 + 7, z * 0.03, 4);
      const d = Math.max(Math.abs(x), Math.abs(z)), valley = Math.abs(noise(wx * 0.066 + 31, wz * 0.066 + 13));
      const near = smooth(SIZE / 2 + 1, SIZE / 2 + 16, d);
      U[k] = (0.25 + 1.3 * smooth(0.02, 0.5, valley)) * (0.35 + 1.1 * ridged(wx * 0.02 + 2, wz * 0.02 + 1, 3)) * near * (1 - smooth(size * 0.42, size * 0.5, Math.hypot(x, z)));
      O[k] = d < SIZE / 2 + 1 || valley < 0.035 ? 1 : 0;
    }
    return { U, O };
  };
  let m = n / 2, { U, O } = field(m), h = new Float32Array(m * m), e = new Eroder(m, size / m);
  for (let i = 0; i < h.length; i++) h[i] = O[i] ? 0 : U[i] * 2 + 0.05 * R();
  for (let s = 0; s < 40; s++) e.step(h, U, 0.1, 0.3, 0.36, talusMap(m, size, h), O);
  h = upsample(h, m); ({ U, O } = field(n)); e = new Eroder(n, size / n);
  for (let i = 0; i < h.length; i++) h[i] = O[i] ? 0 : Math.max(0, h[i]) + 0.06 * R();
  for (let s = 0; s < 14; s++) e.step(h, U, 0.05, 0.3, 0.36, talusMap(n, size, h), O);
  let top = 0; for (const v of h) top = Math.max(top, v);
  for (let i = 0; i < h.length; i++) h[i] = 4.6 * Math.pow(Math.max(0, h[i]) / top, 1.15);
  return h;
}

// ---- light -----------------------------------------------------------------
function sampler(h, n, size) {
  return (x, z) => { const u = (x / size + 0.5) * n - 0.5, v = (z / size + 0.5) * n - 0.5; if (u < 0 || v < 0 || u >= n - 1 || v >= n - 1) return 0; const i = u | 0, j = v | 0, f = u - i, g = v - j, q = j * n + i; return (h[q] * (1 - f) + h[q + 1] * f) * (1 - g) + (h[q + n] * (1 - f) + h[q + n + 1] * f) * g; };
}
function lightMaps(h, n, size, m) {
  const at = sampler(h, n, size), ao = new Uint8Array(m * m), sun = new Uint8Array(m * m), A = 12;
  const horizon = (x, z, y, cx, cz, far) => { let t = 0; for (let d = size / n * 1.2; d < far; d *= 1.17) { const q = (at(x + cx * d, z + cz * d) - y) / d; if (q > t) t = q; } return Math.atan(t); };
  const s = (SUN_AZIMUTH * Math.PI) / 180;
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const x = coord(i, m, size), z = coord(j, m, size), y = at(x, z) + 0.004;
    let o = 0;
    for (let k = 0; k < A; k++) { const a = (k / A) * Math.PI * 2 + 0.13; o += 1 - Math.sin(horizon(x, z, y, Math.cos(a), Math.sin(a), 7)); }
    ao[j * m + i] = Math.round((255 * o) / A);
    // average of a small fan of azimuths = the soft edge of a real sun shadow
    let q = 0; for (const e of [-0.04, 0, 0.04]) q += horizon(x, z, y, Math.cos(s + e), Math.sin(s + e), 24);
    sun[j * m + i] = Math.min(255, Math.round((q / 3 / 1.4) * 255));
  }
  return { ao, sun };
}

// ---- files -----------------------------------------------------------------
/* planar prediction + zigzag, high and low bytes apart: gzip then does well (see utils/terrainData.js) */
function packHeights(h, n, step) {
  const N = n * n, q = new Uint16Array(N), hi = Buffer.alloc(N), lo = Buffer.alloc(N);
  for (let i = 0; i < N; i++) q[i] = Math.max(0, Math.round((h[i] * 1000) / step));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, a = i ? q[k - 1] : 0, b = j ? q[k - n] : 0, c = i && j ? q[k - n - 1] : 0;
    const d = q[k] - (i && j ? a + b - c : i ? a : b), z = d >= 0 ? d * 2 : -d * 2 - 1;
    hi[k] = z >> 8; lo[k] = z & 255;
  }
  return zlib.gzipSync(Buffer.concat([hi, lo]), { level: 9 });
}
function packBytes(maps, n) {
  return zlib.gzipSync(Buffer.concat(maps.map((m) => { const o = Buffer.alloc(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, v = m[k] >> 1, p = i ? m[k - 1] >> 1 : j ? m[k - n] >> 1 : 0; o[k] = (v - p) & 255; } return o; })), { level: 9 });
}
function png(file, w, h, gray) {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), e = Buffer.alloc(4); l.writeUInt32BE(d.length); e.writeUInt32BE(crc(b)); return Buffer.concat([l, b, e]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8;
  const raw = Buffer.alloc((w + 1) * h); for (let y = 0; y < h; y++) Buffer.from(gray.buffer, y * w, w).copy(raw, y * (w + 1) + 1);
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ih), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}
function hillshade(h, n, size, light, m, file) {
  const o = new Uint8Array(n * n), dx = size / n, s = (SUN_AZIMUTH * Math.PI) / 180, L = [Math.cos(s) * 0.82, 0.57, Math.sin(s) * 0.82];
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const k = j * n + i, a = -(h[k + 1] - h[k - 1]) / (2 * dx), b = -(h[k + n] - h[k - n]) / (2 * dx), l = Math.hypot(a, 1, b);
    const q = ((j * m / n) | 0) * m + ((i * m / n) | 0), lit = light.sun[q] / 255 * 1.4 < 0.6 ? 1 : 0;
    o[k] = Math.min(255, 60 * light.ao[q] / 255 + 190 * lit * Math.max(0, (a * L[0] + L[1] + b * L[2]) / l));
  }
  png(file, n, n, o);
}

// ---- run -------------------------------------------------------------------
const FAR = 240, t0 = Date.now(), fn = 768;
const write = (f, b) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, f), b); console.log(f, (b.length / 1024).toFixed(0) + " KB"); return b.length; };
if (!isMainThread) { // the far range is baked beside the near one, in a worker
  const far = buildFar(fn, FAR), farLight = lightMaps(far, fn, FAR, 256);
  if (PREVIEW_DIR) hillshade(far, fn, FAR, farLight, 256, path.join(PREVIEW_DIR, "far.png"));
  parentPort.postMessage(PREVIEW ? {} : { "far.dat": write("far.dat", packHeights(far, fn, 8)), "farlight.dat": write("farlight.dat", packBytes([farLight.ao, farLight.sun], 256)) });
} else if (process.argv.includes("--far")) { // only the far range; the near files stay as they are
  const bytes = await new Promise((ok, no) => new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) }).once("message", ok).once("error", no));
  const file = path.join(ROOT, "src/expedition/data/terrain.json"), j = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!PREVIEW) fs.writeFileSync(file, JSON.stringify({ ...j, farN: fn, bytes: { ...j.bytes, ...bytes } }, null, 2) + "\n");
  console.log(((Date.now() - t0) / 1000).toFixed(1) + " s");
} else {
const farDone = new Promise((ok, no) => new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) }).once("message", ok).once("error", no));
const { h, n } = buildNear(PREVIEW ? 512 : 2048);
for (const p of PEAKS) {
  const c = localMax(h, n, p);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = Math.hypot(coord(i, n, SIZE) - c.x, coord(j, n, SIZE) - c.z); if (d < 4) h[j * n + i] += p.horn * Math.exp(-d / 0.55); }
}
const peaks = PEAKS.map((p) => ({ id: p.id, ...localMax(h, n, p) }));
console.table(peaks);
const m = PREVIEW ? 256 : 1024, light = lightMaps(h, n, SIZE, m);
if (PREVIEW_DIR) { hillshade(h, n, SIZE, light, m, path.join(PREVIEW_DIR, "near.png")); }
if (PREVIEW) await farDone; else {
  const bytes = { "near.dat": write("near.dat", packHeights(h, n, 2)), "light.dat": write("light.dat", packBytes([light.ao, light.sun], m)), ...(await farDone) };
  const r = (v) => +v.toFixed(3);
  fs.mkdirSync(path.join(ROOT, "src/expedition/data"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "src/expedition/data/terrain.json"), JSON.stringify({
    size: SIZE, n, step: 2, lightN: m, farSize: FAR, farN: fn, farStep: 8, farLightN: 256, sunAzimuth: SUN_AZIMUTH, bytes,
    peaks: Object.fromEntries(peaks.map((p) => [p.id, [r(p.x), r(p.y), r(p.z)]])),
  }, null, 2) + "\n");
}
console.log(((Date.now() - t0) / 1000).toFixed(1) + " s");
}
