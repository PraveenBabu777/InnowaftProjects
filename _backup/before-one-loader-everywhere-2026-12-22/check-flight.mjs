/* Checks the camera flight of /expedition/ without a browser:  node tools/check-flight.mjs
 * Ground clearance, sudden turns and speed jumps, for the desktop and the mobile path. Also
 * writes the loader's skyline into expedition/index.html (it is the first view's real outline). */
import fs from "node:fs";
import zlib from "node:zlib";
import { registerHooks } from "node:module";
import { PerspectiveCamera, Vector3 } from "three";
// let plain Node read the app's modules the way Vite does
registerHooks({
  resolve(s, c, next) { try { return next(s, c); } catch (e) { if (s.startsWith(".")) return next(`${s}.js`, c); throw e; } },
  load(u, c, next) { return u.endsWith(".json") ? { format: "module", shortCircuit: true, source: `export default ${fs.readFileSync(new URL(u), "utf8")}` } : next(u, c); },
});
const { buildCameraPath, makeSample } = await import("../src/expedition/components/Experience/CameraPath.js");
const info = JSON.parse(fs.readFileSync("src/expedition/data/terrain.json", "utf8"));

function heights(file, n, step) {
  const b = zlib.gunzipSync(fs.readFileSync(`public/expedition/${file}`)), N = n * n, q = new Int32Array(N);
  for (let i = 0; i < N; i++) { const x = i % n, y = i >= n, z = (b[i] << 8) | b[N + i], d = z & 1 ? -((z + 1) >> 1) : z >> 1; q[i] = d + (x && y ? q[i - 1] + q[i - n] - q[i - n - 1] : x ? q[i - 1] : y ? q[i - n] : 0); }
  return Float32Array.from(q, (v) => (v * step) / 1000);
}
const sampler = (h, n, size) => (x, z) => { const u = (x / size + 0.5) * n - 0.5, v = (z / size + 0.5) * n - 0.5; if (u < 0 || v < 0 || u >= n - 1 || v >= n - 1) return 0; const i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * n + i; return (h[k] * (1 - f) + h[k + 1] * f) * (1 - g) + (h[k + n] * (1 - f) + h[k + n + 1] * f) * g; };
const near = sampler(heights("near.dat", info.n, info.step), info.n, info.size), far = sampler(heights("far.dat", info.farN, info.farStep), info.farN, info.farSize);
const ground = (x, z) => Math.max(near(x, z), far(x, z) - 0.12);

let bad = 0;
const skyline = {};
for (const mobile of [false, true]) {
  const path = buildCameraPath({ mobile, heightAt: near }), a = makeSample(), b = makeSample(), N = 6000, d1 = new Vector3(), d2 = new Vector3();
  let clear = 9, clearAt = 0, turn = 0, turnAt = 0, jump = 0, jumpAt = 0, prev = 0;
  for (let i = 0; i <= N; i++) {
    const c = (i / N) * path.max; path.sample(c, a);
    const g = a.pos.y - ground(a.pos.x, a.pos.z); if (g < clear) { clear = g; clearAt = c; }
    if (i) {
      const w = d1.copy(a.look).sub(a.pos).angleTo(d2.copy(b.look).sub(b.pos)) * 57.3 / (path.max / N), v = a.pos.distanceTo(b.pos) / (path.max / N);
      const screens = c > 9 ? 3.2 : 2.3; // scroll length of a leg, from expedition.css
      if (w / screens > turn) { turn = w / screens; turnAt = c; }
      if (i > 1 && Math.abs(v - prev) > jump) { jump = Math.abs(v - prev); jumpAt = c; }
      prev = v;
    }
    path.sample(c, b);
  }
  const ok = clear > 0.35 && turn < 210; bad += !ok;
  console.log(`${mobile ? "mobile " : "desktop"} ${path.total.toFixed(0)} km  lowest ${(clear * 1000).toFixed(0)} m above ground (c=${clearAt.toFixed(2)})  sharpest turn ${turn.toFixed(0)}° per screen of scroll (c=${turnAt.toFixed(2)})  biggest speed step ${jump.toFixed(2)} km/leg (c=${jumpAt.toFixed(2)})  lifted by ${(path.maxLift * 1000).toFixed(0)} m  ${ok ? "OK" : "CHECK"}`);

  // skyline of the first view, in units of the screen height (so any aspect ratio works)
  path.sample(0, a);
  const cam = new PerspectiveCamera(a.fov, 2, 0.02, 260); cam.position.copy(a.pos); cam.lookAt(a.look); cam.updateMatrixWorld();
  const top = new Float32Array(260).fill(9), p = new Vector3();
  const ray = new Vector3();
  for (let x = 0; x < 260; x++) {
    // march outwards in plan along this column, keep the highest point on screen
    ray.set((x / 259) * 2 - 1, 0, 0.5).unproject(cam).sub(a.pos).setY(0).normalize();
    for (let d = 0.5; d < 14.5; d += 0.02) {
      const wx = a.pos.x + ray.x * d, wz = a.pos.z + ray.z * d; p.set(wx, near(wx, wz), wz).project(cam);
      top[x] = Math.min(top[x], 0.5 - p.y / 2);
    }
  }
  const sx = a.shift[0] * 100, sy = a.shift[1] * -50; // shift: half-screens; x is resolved in CSS by the svg's own offset
  skyline[mobile ? "tall" : "wide"] = { d: [...top].map((y, x) => `${x ? "L" : "M"}${((x / 259) * 200).toFixed(1)} ${(y * 100 + sy).toFixed(2)}`).join(""), x: sx / 2 };
}
const file = "expedition/index.html", html = fs.readFileSync(file, "utf8");
const svg = Object.entries(skyline).map(([k, s]) => `<svg class="${k}" style="margin-left:${s.x}vw" viewBox="0 0 200 100" aria-hidden="true"><path d="${s.d}"/></svg>`).join("\n      ");
fs.writeFileSync(file, html.replace(/<!-- skyline:start -->[\s\S]*<!-- skyline:end -->/, `<!-- skyline:start -->${svg}<!-- skyline:end -->`));
process.exit(bad ? 1 : 0);
