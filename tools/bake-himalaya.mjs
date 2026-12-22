/* Bakes the terrain of the Himalayan expedition (/expedition/). No dependencies.
 *
 *   node tools/bake-himalaya.mjs            full bake, about 12 s
 *   node tools/bake-himalaya.mjs --near     only the land the camera flies through
 *   node tools/bake-himalaya.mjs --far      only the distant ranges, a few seconds
 *   node tools/bake-himalaya.mjs --preview  low resolution, plus a hillshade PNG in $PREVIEW_DIR
 *
 * The mountains are REAL: Mount Everest with its West Shoulder, Nuptse and Lhotse, then Ama
 * Dablam, Makalu, Pumori, Kangtega and Gyachung Kang, from satellite elevation data. Each is
 * turned to its best-known side and set down where the flight expects a summit. What a 30 m
 * grid cannot hold (gullies, snow flutes, rock ledges) is added by eroding it a little further.
 * The distant ranges are simulated: uplift against river erosion.
 *
 * Input: tools/everest-dem.dat, Copernicus DEM GLO-30, cut to 27.67-28.22 N, 86.52-87.22 E.
 *   Credit (required by the licence): "(c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space
 *   GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved."
 *
 * Output (public/expedition/):
 *   near.dat  2048² heights, the 40 × 40 km the camera flies through
 *   light.dat 1024² × 2: ambient occlusion, and the horizon angle towards the sun
 *                (one map gives correct self-shadowing for ANY sun height at that azimuth)
 *   far.dat   768² heights of the surrounding 240 km
 * and src/expedition/data/terrain.json (summit positions; the camera is aimed with it).
 *
 * World: 1 unit = 1 km, x = east, z = south, y = up. Region is centred on (0, 0).
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { registerHooks } from "node:module";
import { Worker, isMainThread, parentPort } from "node:worker_threads";

const PREVIEW = process.argv.includes("--preview");
const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "public/expedition");
const PREVIEW_DIR = process.env.PREVIEW_DIR;

// ---- what to build ---------------------------------------------------------
export const SIZE = 40; // km
/* at:    summit in the world [x, y, z]. The camera is aimed at these: moving one moves the flight.
   real:  the summit's latitude and longitude
   turn:  degrees the real mountain is turned, so the flight meets its famous side
   tall:  vertical exaggeration
   sink:  [km, from, to]: neighbours this far from the summit are lowered, so it stays dominant */
const PEAKS = [
  { id: "summit", name: "Everest", at: [-0.068, 6.198, 8.74], real: [27.9892, 86.9256], turn: 96, tall: 1.12, sink: [0.5, 2.6, 4.4], reach: 1.35 },
  { id: "climb", name: "Ama Dablam", at: [9.99, 5.341, 2.549], real: [27.8617, 86.8608], turn: 58, tall: 1.2, sink: [0.8, 2.2, 5], reach: 1 },
  { id: "toolkit", name: "Makalu", at: [0.83, 5.117, -4.854], real: [27.8914, 87.0886], turn: 95, tall: 1.12, sink: [0.9, 2.5, 5], reach: 1 },
  { id: "expedition", name: "Pumori", at: [-9.951, 5.502, -1.162], real: [28.0161, 86.8275], turn: 0, tall: 1.2, sink: [0.9, 2.2, 5], reach: 1 },
  { id: "achievements", name: "Kangtega", at: [-9.365, 5.426, -12.471], real: [27.7917, 86.8175], turn: 120, tall: 1.2, sink: [0.9, 1.6, 4.5], reach: 1 },
  { id: "beyond", name: "Gyachung Kang", at: [4.951, 5.466, -12.607], real: [28.0981, 86.7447], turn: 0, tall: 1.15, sink: [0.9, 2, 5], reach: 1 },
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

// ---- the real mountains ----------------------------------------------------
const DEM = { w: 2520, h: 1980, north: 28.22, west: 86.52, perDeg: 3600 };
function loadDem() {
  const b = zlib.gunzipSync(fs.readFileSync(path.join(import.meta.dirname, "everest-dem.dat"))), { w, h } = DEM, N = w * h, q = new Float32Array(N);
  for (let i = 0; i < N; i++) { const x = i % w, y = i >= w, z = (b[i] << 8) | b[N + i], d = z & 1 ? -((z + 1) >> 1) : z >> 1; q[i] = d + (x && y ? q[i - 1] + q[i - w] - q[i - w - 1] : x ? q[i - 1] : y ? q[i - w] : 0); }
  const cr = (t, a, b, c, d) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  return (lat, lon) => { // km, Catmull-Rom
    const u = (lon - DEM.west) * DEM.perDeg, v = (DEM.north - lat) * DEM.perDeg;
    const i = Math.max(1, Math.min(w - 3, Math.floor(u))), j = Math.max(1, Math.min(h - 3, Math.floor(v))), f = Math.min(1, Math.max(0, u - i)), g = Math.min(1, Math.max(0, v - j));
    const row = (k) => cr(f, q[k - 1], q[k], q[k + 1], q[k + 2]), k = j * w + i;
    return cr(g, row(k - w), row(k), row(k + w), row(k + 2 * w)) / 1000;
  };
}
/* The ground must stay clear of the flight: the height it may not pass, near the camera's path. */
async function ceiling(n) {
  registerHooks({
    resolve(s, c, next) { try { return next(s, c); } catch (e) { if (s.startsWith(".")) return next(`${s}.js`, c); throw e; } },
    load(u, c, next) { return u.endsWith(".json") ? { format: "module", shortCircuit: true, source: `export default ${fs.readFileSync(new URL(u), "utf8")}` } : next(u, c); },
  });
  const { buildCameraPath, makeSample } = await import("../src/expedition/components/Experience/CameraPath.js");
  const top = new Float32Array(n * n).fill(99), dx = SIZE / n, R = 2.4, r = Math.ceil(R / dx), s = makeSample();
  for (const mobile of [false, true]) {
    const p = buildCameraPath({ mobile });
    for (let k = 0; k <= 700; k++) {
      p.sample((k / 700) * p.max, s);
      const ci = Math.round((s.pos.x / SIZE + 0.5) * n - 0.5), cj = Math.round((s.pos.z / SIZE + 0.5) * n - 0.5);
      for (let j = Math.max(0, cj - r); j <= Math.min(n - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(n - 1, ci + r); i++) {
        const d = Math.hypot(i - ci, j - cj) * dx; if (d > R) continue;
        const y = s.pos.y - 0.85 + 0.75 * Math.max(0, d - 0.35), q = j * n + i; if (y < top[q]) top[q] = y;
      }
    }
  }
  return top;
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
const K = 0.42, M = 0.42;
async function buildNear(n) {
  const dem = loadDem(), cap = await ceiling(n), h = new Float32Array(n * n), dx = SIZE / n, KY = 110.8, KX = 111.32 * Math.cos((27.95 * Math.PI) / 180);
  const P = PEAKS.map((p) => { const a = (p.turn * Math.PI) / 180; return { ...p, c: Math.cos(a), s: Math.sin(a), top: dem(...p.real) }; });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = coord(i, n, SIZE), z = coord(j, n, SIZE); let sum = 0, W = 0;
    for (const p of P) {
      const ex = x - p.at[0], ez = z - p.at[2], d = Math.hypot(ex, ez), w = Math.pow(p.reach / (d + 0.4), 5);
      const down = p.top - dem(p.real[0] - (ex * p.s + ez * p.c) / KY, p.real[1] + (ex * p.c - ez * p.s) / KX);
      // valleys are cut deeper than they are, to hold the cloud sea
      const y = p.at[1] - down * p.tall - 0.25 * Math.pow(Math.max(0, down - 1.3), 1.3) - p.sink[0] * smooth(p.sink[1], p.sink[2], d);
      sum += w * y; W += w;
    }
    let y = sum / W;
    y = 0.12 + 0.5 * (y - 0.12 + Math.hypot(y - 0.12, 0.35)); // never below the valley floor
    const over = cap[j * n + i] - y; y = cap[j * n + i] > 90 ? y : y + 0.5 * (over - Math.hypot(over, 0.25)); // smooth minimum
    const e = Math.max(Math.abs(x), Math.abs(z)) / (SIZE / 2);
    h[j * n + i] = y * (1 - 0.75 * smooth(0.8, 1, e));
  }
  // rock ledges along tilted strata, and roughness, on what is too steep for deep snow
  const o = h.slice();
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const k = j * n + i, x = coord(i, n, SIZE), z = coord(j, n, SIZE), slope = Math.hypot(o[k + 1] - o[k - 1], o[k + n] - o[k - n]) / (2 * dx), steep = smooth(0.45, 1.1, slope);
    const bed = (o[k] + 0.16 * x - 0.1 * z + 0.34 * fbm(x * 0.7, z * 0.7, 4)) / 0.15, t = bed - Math.floor(bed);
    h[k] += steep * (0.020 * (t < 0.72 ? t / 0.72 : (1 - t) / 0.28) - 0.010) * 1.15 * smooth(-0.02, 0.6, fbm(x * 0.8 + 5, z * 0.8, 2) + 0.12);
    h[k] += (0.10 + 0.9 * steep) * (0.045 * (ridged(x * 2.6, z * 2.6, 4) - 0.55) + 0.010 * fbm(x * 17, z * 17, 2));
  }
  // a little more weather: water and avalanches find the gullies and flutes a 30 m grid has lost
  const e = new Eroder(n, dx), U = new Float32Array(n * n), T = new Float32Array(n * n).fill(3.2);
  for (let s = 0; s < 5; s++) e.step(h, U, 0.035, K, M, T);
  diffuse(h, n, 0.12, 3); // gullies that run along the grid would show as rows of beads
  for (const p of P) { // put each summit back at exactly its height
    const i0 = Math.round((p.at[0] / SIZE + 0.5) * n - 0.5), j0 = Math.round((p.at[2] / SIZE + 0.5) * n - 0.5), miss = p.at[1] - h[j0 * n + i0], r = Math.ceil(1.5 / dx);
    for (let j = Math.max(0, j0 - r); j < Math.min(n, j0 + r); j++) for (let i = Math.max(0, i0 - r); i < Math.min(n, i0 + r); i++) h[j * n + i] += miss * Math.exp(-(((i - i0) ** 2 + (j - j0) ** 2) * dx * dx) / 0.16);
    let max = 0; for (let j = Math.max(0, j0 - r); j < Math.min(n, j0 + r); j++) for (let i = Math.max(0, i0 - r); i < Math.min(n, i0 + r); i++) max = Math.max(max, h[j * n + i]);
    console.log(" ", p.name.padEnd(14), "summit", h[j0 * n + i0].toFixed(3), " highest within 1.5 km", max.toFixed(3), " moved by", miss.toFixed(3));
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
  const nearOnly = process.argv.includes("--near"), farDone = nearOnly ? null : new Promise((ok, no) => new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) }).once("message", ok).once("error", no));
  const { h, n } = await buildNear(PREVIEW ? 512 : 2048);
  const m = PREVIEW ? 256 : 1024, light = lightMaps(h, n, SIZE, m);
if (PREVIEW_DIR) { hillshade(h, n, SIZE, light, m, path.join(PREVIEW_DIR, "near.png")); }
if (PREVIEW) await farDone; else {
  const bytes = { "near.dat": write("near.dat", packHeights(h, n, 2)), "light.dat": write("light.dat", packBytes([light.ao, light.sun], m)), ...(await farDone ?? Object.fromEntries(["far.dat", "farlight.dat"].map((f) => [f, fs.statSync(path.join(OUT, f)).size]))) };
  fs.mkdirSync(path.join(ROOT, "src/expedition/data"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "src/expedition/data/terrain.json"), JSON.stringify({
    size: SIZE, n, step: 2, lightN: m, farSize: FAR, farN: fn, farStep: 8, farLightN: 256, sunAzimuth: SUN_AZIMUTH, bytes,
    peaks: Object.fromEntries(PEAKS.map((p) => [p.id, p.at])),
  }, null, 2) + "\n");
}
console.log(((Date.now() - t0) / 1000).toFixed(1) + " s");
}
