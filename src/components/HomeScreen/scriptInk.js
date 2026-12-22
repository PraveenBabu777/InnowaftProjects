/* The handwriting engine, shared by the home screen's "Design’s" (ScriptWriting.jsx) and the
   Expedition hero's "Solution’s" (src/expedition/components/Hero/ScriptWord.jsx). It knows one word's
   outlines and pen paths (tools/make-script-paths.mjs) and reveals the ink up to any length along
   the pen, in writing order. It has no clock: each page decides when the pen moves. */

export const EASE = 2.2; // >1: the pen starts very fast and slows right down towards the end

// The reveal map. Each ink pixel gets the moment the pen writes it, and the pen is a brush as wide
// as the stroke: at every point of a letter's pen path the largest disc that fits inside the ink
// is "written" at once, so the front of the writing is a clean round cut across the stroke. The
// few pixels no disc reaches (corners, tips) show with the nearest written ink, measured through
// the ink itself. Nothing crosses a gap or jumps to another stroke by being "near": a
// hairline that merely touches a stem, or the dot of the i beside its stem, only shows when its own
// pen gets there.
const RES = 2; // map pixels per font px
const SAMPLE = 1; // font px between sampled points of a pen path
const DILATE = 6; // font px of margin around the ink (anti-aliasing, the fluid warp)

/** Chamfer distance (map px) from every `ink` pixel to the nearest pixel that is not ink. */
function insideDistance(ink, bw, bh) {
  const d = new Float32Array(bw * bh);
  for (let i = 0; i < d.length; i++) d[i] = ink[i] ? 1e4 : 0;
  const R2 = Math.SQRT2;
  for (let y = 0; y < bh; y++)
    for (let x = 0; x < bw; x++) {
      const i = y * bw + x;
      if (!d[i]) continue;
      let v = d[i];
      if (x > 0) v = Math.min(v, d[i - 1] + 1);
      if (y > 0) {
        v = Math.min(v, d[i - bw] + 1);
        if (x > 0) v = Math.min(v, d[i - bw - 1] + R2);
        if (x < bw - 1) v = Math.min(v, d[i - bw + 1] + R2);
      }
      d[i] = v;
    }
  for (let y = bh - 1; y >= 0; y--)
    for (let x = bw - 1; x >= 0; x--) {
      const i = y * bw + x;
      if (!d[i]) continue;
      let v = d[i];
      if (x < bw - 1) v = Math.min(v, d[i + 1] + 1);
      if (y < bh - 1) {
        v = Math.min(v, d[i + bw] + 1);
        if (x < bw - 1) v = Math.min(v, d[i + bw + 1] + R2);
        if (x > 0) v = Math.min(v, d[i + bw - 1] + R2);
      }
      d[i] = v;
    }
  return d;
}

/** Gives every `ok` pixel without a cost the cost of the nearest pixel that has one, the distance
    measured through the `ok` pixels only (8-neighbour chamfer sweeps), so it never jumps a gap. */
function nearest(cost, ok, bw, bh) {
  const n = bw * bh;
  const dd = new Float32Array(n);
  for (let i = 0; i < n; i++) dd[i] = cost[i] === Infinity ? Infinity : 0;
  const take = (i, j, w) => {
    const v = dd[j] + w;
    if (v < dd[i]) { dd[i] = v; cost[i] = cost[j]; return true; }
    return false;
  };
  const R2 = Math.SQRT2;
  for (let round = 0; round < 16; round++) {
    let changed = false;
    for (let y = 0; y < bh; y++)
      for (let x = 0; x < bw; x++) {
        const i = y * bw + x;
        if (!ok[i]) continue;
        if (x > 0 && ok[i - 1]) changed = take(i, i - 1, 1) || changed;
        if (y > 0) {
          if (ok[i - bw]) changed = take(i, i - bw, 1) || changed;
          if (x > 0 && ok[i - bw - 1]) changed = take(i, i - bw - 1, R2) || changed;
          if (x < bw - 1 && ok[i - bw + 1]) changed = take(i, i - bw + 1, R2) || changed;
        }
      }
    for (let y = bh - 1; y >= 0; y--)
      for (let x = bw - 1; x >= 0; x--) {
        const i = y * bw + x;
        if (!ok[i]) continue;
        if (x < bw - 1 && ok[i + 1]) changed = take(i, i + 1, 1) || changed;
        if (y < bh - 1) {
          if (ok[i + bw]) changed = take(i, i + bw, 1) || changed;
          if (x < bw - 1 && ok[i + bw + 1]) changed = take(i, i + bw + 1, R2) || changed;
          if (x > 0 && ok[i + bw - 1]) changed = take(i, i + bw - 1, R2) || changed;
        }
      }
    if (!changed) break;
  }
}

/** One word. `map`: the area its glyphs cover, font px, with a margin. */
export function createScriptInk({ glyphs, pens, map }) {
  const totalLen = pens.reduce((a, p) => a + p.len, 0);
  const starts = []; // length already written when each stroke begins
  pens.reduce((a, p) => { starts.push(a); return a + p.len; }, 0);
  let reveal = null;

  function getReveal() {
    if (reveal) return reveal;
    const W = Math.ceil(map.w * RES), H = Math.ceil(map.h * RES);
    const NS = "http://www.w3.org/2000/svg";
    const host = document.createElementNS(NS, "svg");
    host.setAttribute("width", "0");
    host.setAttribute("height", "0");
    host.style.cssText = "position:absolute;visibility:hidden";
    document.body.appendChild(host);
    // Points along each pen: x, y and the place along the whole writing (length units of the timing).
    const samples = glyphs.map(() => []);
    pens.forEach((p, i) => {
      const el = document.createElementNS(NS, "path");
      el.setAttribute("d", p.d);
      host.appendChild(el);
      const L = el.getTotalLength();
      const n = Math.max(2, Math.ceil(L / SAMPLE));
      for (let k = 0; k <= n; k++) {
        const pt = el.getPointAtLength((k / n) * L);
        samples[p.g].push(pt.x, pt.y, starts[i] + (k / n) * p.len);
      }
      host.removeChild(el);
    });
    document.body.removeChild(host);

    const owner = new Float32Array(W * H).fill(Infinity);
    const cv = document.createElement("canvas");
    cv.width = W;
    cv.height = H;
    const g = cv.getContext("2d", { willReadFrequently: true });
    const grids = glyphs.map((gl) => {
      const [bx1, by1, bx2, by2] = gl.bbox;
      const x0 = Math.max(0, Math.floor((bx1 - DILATE - map.x) * RES));
      const y0 = Math.max(0, Math.floor((by1 - DILATE - map.y) * RES));
      const x1 = Math.min(W, Math.ceil((bx2 + DILATE - map.x) * RES));
      const y1 = Math.min(H, Math.ceil((by2 + DILATE - map.y) * RES));
      return { x0, y0, bw: x1 - x0, bh: y1 - y0 };
    });
    const rasterOf = (gi, stroke) => {
      const { x0, y0, bw, bh } = grids[gi];
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, W, H);
      g.setTransform(RES, 0, 0, RES, -map.x * RES, -map.y * RES);
      const path = new Path2D(glyphs[gi].d);
      g.fillStyle = g.strokeStyle = "#000";
      g.fill(path);
      if (stroke) {
        g.lineWidth = DILATE * 2;
        g.lineJoin = "round";
        g.stroke(path);
      }
      const a = g.getImageData(x0, y0, bw, bh).data;
      const m = new Uint8Array(bw * bh);
      for (let i = 0; i < m.length; i++) m[i] = a[i * 4 + 3] > 0 ? 1 : 0;
      return m;
    };

    // Pass 1: the ink of every letter, written by that letter's own pen.
    const inkTimes = glyphs.map((gl, gi) => {
      const pts = samples[gi];
      const { x0, y0, bw, bh } = grids[gi];
      const ink = rasterOf(gi, false);
      const cost = new Float32Array(bw * bh).fill(Infinity);
      if (!pts.length) return { ink, cost };
      const dist = insideDistance(ink, bw, bh);
      for (let k = 0; k < pts.length; k += 3) {
        const gx = (pts[k] - map.x) * RES - x0, gy = (pts[k + 1] - map.y) * RES - y0, t = pts[k + 2];
        const cx = Math.floor(gx), cy = Math.floor(gy);
        if (cx < 0 || cy < 0 || cx >= bw || cy >= bh) continue;
        const r = (dist[cy * bw + cx] || 1) + 0.5; // the disc that fits in the ink here (map px)
        const ya = Math.max(0, Math.floor(gy - r)), yb = Math.min(bh - 1, Math.ceil(gy + r));
        const xa = Math.max(0, Math.floor(gx - r)), xb = Math.min(bw - 1, Math.ceil(gx + r));
        for (let y = ya; y <= yb; y++)
          for (let x = xa; x <= xb; x++) {
            const i = y * bw + x;
            if (!ink[i] || cost[i] <= t) continue;
            const dx = x + 0.5 - gx, dy = y + 0.5 - gy;
            if (dx * dx + dy * dy <= r * r) cost[i] = t;
          }
      }
      nearest(cost, ink, bw, bh); // corners and tips the discs left take the nearest written ink, through the ink only
      for (let i = 0; i < cost.length; i++) if (ink[i] && cost[i] === Infinity) cost[i] = totalLen; // no pen reaches it: last
      return { ink, cost };
    });
    const inked = new Uint8Array(W * H);
    inkTimes.forEach(({ ink, cost }, gi) => {
      const { x0, y0, bw, bh } = grids[gi];
      for (let y = 0; y < bh; y++)
        for (let x = 0; x < bw; x++) {
          const i = y * bw + x;
          if (!ink[i]) continue;
          const idx = (y + y0) * W + x + x0;
          inked[idx] = 1;
          if (cost[i] < owner[idx]) owner[idx] = cost[i];
        }
    });
    // Pass 2: the margin around the ink (anti-aliasing, the fluid warp), where no letter has ink,
    // shows with the ink next to it.
    inkTimes.forEach(({ cost }, gi) => {
      const { x0, y0, bw, bh } = grids[gi];
      const ok = rasterOf(gi, true);
      const c2 = Float32Array.from(cost);
      nearest(c2, ok, bw, bh);
      for (let y = 0; y < bh; y++)
        for (let x = 0; x < bw; x++) {
          const i = y * bw + x;
          const idx = (y + y0) * W + x + x0;
          if (!ok[i] || inked[idx] || c2[i] === Infinity) continue;
          if (c2[i] < owner[idx]) owner[idx] = c2[i];
        }
    });
    // Ink pixels sorted by when they are written, so each frame only touches the pixels that change.
    const ids = [];
    for (let i = 0; i < owner.length; i++) if (owner[i] !== Infinity) ids.push(i);
    ids.sort((p, q) => owner[p] - owner[q]);
    const order = Uint32Array.from(ids);
    const at = Float32Array.from(ids, (i) => owner[i]);
    cv.width = W; // clears; this canvas now holds the mask itself
    const img = g.createImageData(W, H);
    reveal = { cv, g, img, order, at, shown: 0, W, H };
    return reveal;
  }

  /** Shows the ink written up to length `len` along the pen (writing or un-writing). */
  function revealUpTo(len) {
    const r = getReveal();
    let n = r.shown;
    const px = r.img.data;
    while (n < r.order.length && r.at[n] <= len) px[r.order[n++] * 4 + 3] = 255;
    while (n > 0 && r.at[n - 1] > len) px[r.order[--n] * 4 + 3] = 0;
    if (n !== r.shown) {
      r.shown = n;
      r.g.putImageData(r.img, 0, 0);
    }
    return n > 0;
  }

  return {
    totalLen, starts, revealUpTo,
    prepare: getReveal,
    /** Draws the mask of what is written; ctx is in font px with the origin on the baseline. */
    drawMask: (ctx) => ctx.drawImage(reveal.cv, map.x, map.y, reveal.W / RES, reveal.H / RES),
  };
}
