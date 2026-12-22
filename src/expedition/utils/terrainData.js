import info from "../data/terrain.json";
import { quality } from "./quality";

/* Downloads and unpacks the baked terrain (tools/bake-himalaya.mjs). */
const url = (f) => `${import.meta.env.BASE_URL}expedition/${f}`;

async function download(file, onBytes) {
  const res = await fetch(url(file));
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  const chunks = [];
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    onBytes(value.length);
  }
  const blob = new Blob(chunks);
  const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  // some servers already decode gzip on the way
  const zipped = head[0] === 0x1f && head[1] === 0x8b;
  return new Uint8Array(await (zipped ? new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))) : new Response(blob)).arrayBuffer());
}

function unpackHeights(b, n, step) {
  const N = n * n, q = new Int32Array(N), out = new Float32Array(N), k = step / 1000;
  for (let j = 0, i = 0; j < n; j++) {
    for (let x = 0; x < n; x++, i++) {
      const z = (b[i] << 8) | b[N + i], d = z & 1 ? -((z + 1) >> 1) : z >> 1;
      const p = x && j ? q[i - 1] + q[i - n] - q[i - n - 1] : x ? q[i - 1] : j ? q[i - n] : 0;
      q[i] = p + d;
      out[i] = q[i] * k;
    }
  }
  return out;
}

// two 7-bit maps → one RGBA texture's worth of bytes (r = occlusion, g = sun horizon)
function unpackLight(b, n) {
  const N = n * n, out = new Uint8Array(N * 4);
  for (let m = 0; m < 2; m++) {
    for (let j = 0, i = 0; j < n; j++) {
      let left = 0;
      for (let x = 0; x < n; x++, i++) {
        const p = x ? left : j ? out[(i - n) * 4 + m] >> 1 : 0;
        left = (b[m * N + i] + p) & 255;
        out[i * 4 + m] = left << 1;
      }
    }
  }
  return out;
}

function halve(h, n) {
  const m = n / 2, o = new Float32Array(m * m);
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const k = 2 * j * n + 2 * i; o[j * m + i] = (h[k] + h[k + 1] + h[k + n] + h[k + n + 1]) / 4; }
  return o;
}

/** height in km at a world position (bilinear), 0 outside the region */
export function makeSampler({ h, n, size }) {
  return (x, z) => {
    const u = (x / size + 0.5) * n - 0.5, v = (z / size + 0.5) * n - 0.5;
    if (u < 0 || v < 0 || u >= n - 1 || v >= n - 1) return 0;
    const i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * n + i;
    return (h[k] * (1 - f) + h[k + 1] * f) * (1 - g) + (h[k + n] * (1 - f) + h[k + n + 1] * f) * g;
  };
}

export async function loadTerrain(onProgress) {
  const total = Object.values(info.bytes).reduce((a, b) => a + b, 0);
  let got = 0;
  const add = (n) => onProgress(Math.min(1, (got += n) / total));
  const [near, light, far, farLight] = await Promise.all(["near.dat", "light.dat", "far.dat", "farlight.dat"].map((f) => download(f, add)));
  let h = unpackHeights(near, info.n, info.step), n = info.n;
  for (let q = quality.heights; q > 1; q /= 2) { h = halve(h, n); n /= 2; }
  const nearT = { h, n, size: info.size, light: unpackLight(light, info.lightN), lightN: info.lightN };
  return {
    near: nearT,
    far: { h: unpackHeights(far, info.farN, info.farStep), n: info.farN, size: info.farSize, light: unpackLight(farLight, info.farLightN), lightN: info.farLightN },
    heightAt: makeSampler(nearT),
  };
}
