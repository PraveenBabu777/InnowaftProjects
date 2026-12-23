/* Checks the services book's paper: no leaf may sink into the cover, the pages below or another leaf.
 * node tools/check-book.mjs */
import { BLOCK_TOP, LEAF_T, LEAVES, PAGE_W, makeCase, makeLeaf } from "../src/components/ServicesBook/bookGeometry.js";
const shell = makeCase(), at = shell.pose(1), leaves = Array.from({ length: LEAVES }, (_, i) => makeLeaf(i));
let bad = 0;
const say = (ok, text) => { if (!ok) bad++; console.log(ok ? "ok  " : "BAD ", text); };
const rows = (l) => { const { p, ns, nz } = l.sheet; return Array.from({ length: ns }, (_, i) => { const k = (i * nz + 7) * 3; return [p[k], p[k + 1]]; }); };
const heightAt = (pts, x) => { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); } return null; };
const inside = (() => { const { pos, ns, nz } = shell.sheet, a = pos.array, out = []; for (let i = 0; i < ns; i++) { const k = (ns * nz + i * nz + 6) * 3; out.push([a[k], a[k + 1]]); } return out.slice(Math.floor(ns / 2)); })(); // inner face of spine and front board
for (const l of leaves) { // resting on the open cover, and every moment of the way there
  const i = leaves.indexOf(l); let gap = 9, right = 9, stretch = 0;
  for (let s = 0; s <= 50; s++) {
    l.pose(s / 50, 1, at); const pts = rows(l); let len = 0;
    pts.forEach(([x, y], k) => { if (x < -0.05) gap = Math.min(gap, y - (heightAt(inside, x) ?? -9)); if (x > 0.3) right = Math.min(right, y - BLOCK_TOP); if (k) len += Math.hypot(x - pts[k - 1][0], y - pts[k - 1][1]); });
    stretch = Math.max(stretch, Math.abs(len - PAGE_W));
  }
  say(gap > LEAF_T / 2, `leaf ${i}: ${gap.toFixed(4)} above the cover at its closest`); say(right > 0, `leaf ${i}: ${right.toFixed(4)} above the pages`); say(stretch < 1e-3, `leaf ${i}: length changes by ${stretch.toExponential(1)}`);
}
leaves.forEach((l) => l.pose(1, 1, at));
for (let i = 1; i < LEAVES; i++) { let gap = 9; const a = rows(leaves[i - 1]), b = rows(leaves[i]); for (let x = -0.15; x > -1.4; x -= 0.01) gap = Math.min(gap, heightAt(b, x) - heightAt(a, x)); say(gap > 0, `turned leaf ${i} lies ${gap.toFixed(4)} above leaf ${i - 1}`); }
process.exitCode = bad ? 1 : 0;
