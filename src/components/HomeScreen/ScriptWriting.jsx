import { useCallback, useEffect, useRef } from "react";
import { onSiteEntered, enteredAt } from "../ProjectsSection/FluidTextLayer";
import { SCRIPT_GLYPHS, SCRIPT_PENS } from "./scriptPaths.generated";
import { outroOf } from "./homeOutro";

/* Handwriting of the red script word "Design’s" (home screen).
   The real outlines of the font (scriptPaths.generated.js, made by tools/make-script-paths.mjs)
   are revealed as a pen follows each letter's centre line in writing order: D (stem, then the
   bowl in one sweep), e, s, i, g (bowl, stem and the big loop in one stroke), n, the apostrophe,
   the last s, and finally the dot of the i. The pen is a brush as wide as the stroke: the disc that
   fits in the ink at each point of the pen path is written at once, so the front is a clean cut
   and nothing of the same or another letter (a hairline touching a stem, the dot beside the i)
   shows before its own pen gets there.
   No pen is drawn.

   The mask is not a separate picture: it is painted each frame into the warped copy's mask
   (FluidTextLayer's `mask` prop, see useScriptInk), so the copy is warped by the cursor's fluid
   while it is being written, the same as the finished word. When the word is written the copy
   shows as it is. On scroll the word is un-written: the strokes retract in reverse (the dot of
   the i first, the D last), on the same pen curve, so it is the writing played backwards;
   scrolling up writes it again. */

export const WRITE_START = 0.8; // s after the site opens (UNCOMMON is still appearing)
export const WRITE_END = 3.4; // s: last flourish / the dot of the i is done
const EASE = 2.2; // >1: the pen starts very fast and slows right down towards the end

// One ease-out curve for the whole word (not one per stroke, which made the pen stop and start):
// the pen has covered fraction f of the total length at time WRITE_START + T(f) * span, where
// f = 1 - (1 - t)^EASE. Each stroke is drawn linearly between its own start and end on that curve.
const totalLen = SCRIPT_PENS.reduce((a, p) => a + p.len, 0);
const T = (f) => 1 - Math.pow(1 - f, 1 / EASE);
let covered = 0;
const STARTS = []; // length already written when each stroke begins
const TIMING = SCRIPT_PENS.map((p) => {
  const t0 = T(covered / totalLen);
  STARTS.push(covered);
  covered += p.len;
  const t1 = T(covered / totalLen);
  return { dur: (t1 - t0) * (WRITE_END - WRITE_START), t: WRITE_START + t0 * (WRITE_END - WRITE_START) };
});

/** Stroke i's dash offset while un-writing (1 = not drawn, 0 = fully drawn). */
function closingOffset(i) {
  const q = outroOf(WRITE_START, WRITE_END); // 0 = written, 1 = un-written
  const len = (1 - Math.pow(q, EASE)) * totalLen; // pen length still drawn at writing time 1 - q
  return 1 - Math.min(1, Math.max(0, (len - STARTS[i]) / SCRIPT_PENS[i].len));
}

/** How much of stroke i is drawn (0..1) at writing time tNow (s), or while un-writing (scroll). */
function drawnOf(i, tNow, closing) {
  if (closing) return 1 - closingOffset(i);
  const { t, dur } = TIMING[i];
  if (dur <= 0) return tNow >= t ? 1 : 0;
  return Math.min(1, Math.max(0, (tNow - t) / dur));
}

/** Where the baseline of the text starts, relative to the span (px). */
function measure(span) {
  const node = span?.firstChild;
  if (!node || node.nodeType !== 3) return null;
  const box = span.getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(node);
  const run = range.getBoundingClientRect();
  const probe = document.createElement("i");
  probe.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
  span.insertBefore(probe, node.nextSibling);
  const baseline = probe.getBoundingClientRect().top;
  span.removeChild(probe);
  return { left: run.left - box.left, top: baseline - box.top };
}

// The reveal map. Each ink pixel gets the moment the pen writes it, and the pen is a brush as wide
// as the stroke: at every point of a letter's pen path the largest disc that fits inside the ink
// is "written" at once, so the front of the writing is a clean round cut across the stroke. The
// few pixels no disc reaches (corners, tips) show with the nearest written ink, measured through
// the ink itself. Nothing crosses a gap or jumps to another stroke by being "near": a
// hairline that merely touches a stem, or the dot of the i beside its stem, only shows when its own
// pen gets there.
const RES = 2; // map pixels per font px
const MAP = { x: -12, y: -292, w: 890, h: 330 }; // font px, covers every glyph with a margin
const SAMPLE = 1; // font px between sampled points of a pen path
const DILATE = 6; // font px of margin around the ink (anti-aliasing, the fluid warp)
let reveal = null;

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

function getReveal() {
  if (reveal) return reveal;
  const W = Math.ceil(MAP.w * RES), H = Math.ceil(MAP.h * RES);
  const NS = "http://www.w3.org/2000/svg";
  const host = document.createElementNS(NS, "svg");
  host.setAttribute("width", "0");
  host.setAttribute("height", "0");
  host.style.cssText = "position:absolute;visibility:hidden";
  document.body.appendChild(host);
  // Points along each pen: x, y and the place along the whole writing (length units of the timing).
  const samples = SCRIPT_GLYPHS.map(() => []);
  SCRIPT_PENS.forEach((p, i) => {
    const el = document.createElementNS(NS, "path");
    el.setAttribute("d", p.d);
    host.appendChild(el);
    const L = el.getTotalLength();
    const n = Math.max(2, Math.ceil(L / SAMPLE));
    for (let k = 0; k <= n; k++) {
      const pt = el.getPointAtLength((k / n) * L);
      samples[p.g].push(pt.x, pt.y, STARTS[i] + (k / n) * p.len);
    }
    host.removeChild(el);
  });
  document.body.removeChild(host);

  const owner = new Float32Array(W * H).fill(Infinity);
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d", { willReadFrequently: true });
  const grids = SCRIPT_GLYPHS.map((gl) => {
    const [bx1, by1, bx2, by2] = gl.bbox;
    const x0 = Math.max(0, Math.floor((bx1 - DILATE - MAP.x) * RES));
    const y0 = Math.max(0, Math.floor((by1 - DILATE - MAP.y) * RES));
    const x1 = Math.min(W, Math.ceil((bx2 + DILATE - MAP.x) * RES));
    const y1 = Math.min(H, Math.ceil((by2 + DILATE - MAP.y) * RES));
    return { x0, y0, bw: x1 - x0, bh: y1 - y0 };
  });
  const rasterOf = (gi, stroke) => {
    const { x0, y0, bw, bh } = grids[gi];
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.setTransform(RES, 0, 0, RES, -MAP.x * RES, -MAP.y * RES);
    const path = new Path2D(SCRIPT_GLYPHS[gi].d);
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
  const inkTimes = SCRIPT_GLYPHS.map((gl, gi) => {
    const pts = samples[gi];
    const { x0, y0, bw, bh } = grids[gi];
    const ink = rasterOf(gi, false);
    const cost = new Float32Array(bw * bh).fill(Infinity);
    if (!pts.length) return { ink, cost };
    const dist = insideDistance(ink, bw, bh);
    for (let k = 0; k < pts.length; k += 3) {
      const gx = (pts[k] - MAP.x) * RES - x0, gy = (pts[k + 1] - MAP.y) * RES - y0, t = pts[k + 2];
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

/** Paints the handwriting into the mask canvas of the warped copy (ctx is in CSS px of the span). */
function paintInk(ctx, now, st) {
  if (!st.go || !st.place) return "hide";
  // The strokes run on the SAME clock as UNCOMMON's entrance (FluidTextLayer's introAt): seconds
  // since the visitor entered, advanced frame by frame with each step capped at 1/30 s. A slow
  // first load therefore delays the handwriting together with the letters, instead of the pen
  // racing ahead on wall-clock time while UNCOMMON is still fading in.
  if (st.clock == null) st.clock = Math.max(0, (now - (enteredAt() || now)) / 1000);
  else st.clock += Math.min(1 / 30, Math.max(0, (now - st.last) / 1000));
  st.last = now;
  const tNow = st.clock;
  const closing = outroOf(WRITE_START, WRITE_END) > 0; // scrolled: the writing runs backwards
  if (!closing && tNow >= WRITE_END) return "full"; // written: the copy as it is
  const len = SCRIPT_PENS.reduce((a, p, i) => a + drawnOf(i, tNow, closing) * p.len, 0);
  // Nothing written yet / fully un-written: hide outright. The pixels at the very start of the pen
  // (length 0) would otherwise stay revealed, leaving a red blob of the D after everything has gone.
  if (len <= 0.5) {
    revealUpTo(-1);
    return "hide";
  }
  if (!revealUpTo(len)) return "hide";
  ctx.save();
  ctx.translate(st.place.left, st.place.top);
  ctx.scale(st.scale, st.scale); // the script's font px → page px (the --s scale)
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(reveal.cv, MAP.x, MAP.y, reveal.W / RES, reveal.H / RES);
  ctx.restore();
  return "mask";
}

/** The mask for FluidTextLayer's `mask` prop on the script word: positions the handwriting on the
    span (measured), waits until the site is open, and keeps the scale of the --s stage. */
export function useScriptInk(spanRef, scale) {
  const st = useRef({ place: null, go: false, clock: null, last: 0, scale });
  st.current.scale = scale;
  useEffect(() => {
    const span = spanRef.current;
    if (!span) return undefined;
    const update = () => {
      const m = measure(span);
      if (m) st.current.place = m;
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(span);
    document.fonts?.ready.then(update);
    // build the reveal map (~0.3 s) while the site is idle, not on the first frame of the writing
    const idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 200));
    idle(() => getReveal());
    const off = onSiteEntered(() => { st.current.go = true; });
    return () => {
      ro.disconnect();
      off();
    };
  }, [spanRef]);
  return useCallback((ctx, now) => paintInk(ctx, now, st.current), []);
}
