import { useCallback, useEffect, useRef } from "react";
import { onSiteEntered } from "../ProjectsSection/FluidTextLayer";
import { SCRIPT_GLYPHS, SCRIPT_PENS } from "./scriptPaths.generated";
import { outroOf } from "./homeOutro";

/* Handwriting of the red script word "Design’s" (home screen).
   The real outlines of the font (scriptPaths.generated.js, made by tools/make-script-paths.mjs)
   are revealed as a pen follows each letter's centre line in writing order: D (stem, then the
   bowl in one sweep), e, s, i, g (bowl, stem and the big loop in one stroke), n, the apostrophe,
   the last s, and finally the dot of the i. Every ink pixel belongs to the nearest point of its
   own letter's pen path and shows once the pen has passed that point, so where a letter crosses
   itself (the g, the s) nothing ahead of the pen is uncovered.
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

// The reveal map. Each ink pixel of a letter belongs to the nearest point of that letter's own
// pen path, and shows once the pen has written past that point. A wide stroke therefore never
// uncovers another part of the same letter that it crosses before the pen gets there (the bar
// under the bowl of the g, the tail through the loop of the s).
const RES = 2; // map pixels per font px
const MAP = { x: -12, y: -292, w: 890, h: 330 }; // font px, covers every glyph with a margin
const SAMPLE = 1.5; // font px between sampled points of a pen path
const DILATE = 6; // font px of margin around the ink (anti-aliasing, the fluid warp)
const TIE = 4; // font px: pen points this much further than the nearest still count (earliest wins)
let reveal = null;
function getReveal() {
  if (reveal) return reveal;
  const W = Math.ceil(MAP.w * RES), H = Math.ceil(MAP.h * RES);
  const NS = "http://www.w3.org/2000/svg";
  const host = document.createElementNS(NS, "svg");
  host.setAttribute("width", "0");
  host.setAttribute("height", "0");
  host.style.cssText = "position:absolute;visibility:hidden";
  document.body.appendChild(host);
  // Points along each pen, with their place along the whole writing (length units of the timing).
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
  // Two passes: first the ink itself (a pixel of a letter's ink always belongs to that letter's
  // pen), then the margin around it, only where no letter has ink.
  const inked = new Uint8Array(W * H);
  for (const margin of [false, true]) {
    SCRIPT_GLYPHS.forEach((gl, gi) => {
      const pts = samples[gi];
      if (!pts.length) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, W, H);
      g.setTransform(RES, 0, 0, RES, -MAP.x * RES, -MAP.y * RES);
      const path = new Path2D(gl.d);
      g.fillStyle = g.strokeStyle = "#000";
      g.fill(path);
      if (margin) {
        g.lineWidth = DILATE * 2;
        g.lineJoin = "round";
        g.stroke(path);
      }
      const [bx1, by1, bx2, by2] = gl.bbox;
      const x0 = Math.max(0, Math.floor((bx1 - DILATE - MAP.x) * RES));
      const y0 = Math.max(0, Math.floor((by1 - DILATE - MAP.y) * RES));
      const x1 = Math.min(W, Math.ceil((bx2 + DILATE - MAP.x) * RES));
      const y1 = Math.min(H, Math.ceil((by2 + DILATE - MAP.y) * RES));
      const a = g.getImageData(x0, y0, x1 - x0, y1 - y0).data;
      const bw = x1 - x0;
      for (let y = y0; y < y1; y++) {
        const fy = y / RES + MAP.y;
        for (let x = x0; x < x1; x++) {
          const idx = y * W + x;
          if (margin ? inked[idx] : false) continue;
          if (!a[((y - y0) * bw + (x - x0)) * 4 + 3]) continue;
          const fx = x / RES + MAP.x;
          let best = Infinity;
          for (let k = 0; k < pts.length; k += 3) {
            const dx = pts[k] - fx, dy = pts[k + 1] - fy;
            const d = dx * dx + dy * dy;
            if (d < best) best = d;
          }
          // Near-ties go to the earliest point: where a later stroke crosses ink that is already
          // written (the tail of the s through its body), the nearest point alone left a thin
          // slit of body pixels that waited for the tail.
          const lim = (Math.sqrt(best) + TIE) ** 2;
          let at = Infinity;
          for (let k = 0; k < pts.length; k += 3) {
            const dx = pts[k] - fx, dy = pts[k + 1] - fy;
            if (dx * dx + dy * dy <= lim && pts[k + 2] < at) at = pts[k + 2];
          }
          if (at < owner[idx]) owner[idx] = at; // shared by two letters: the first to write it
        }
      }
    });
    if (!margin) for (let i = 0; i < owner.length; i++) if (owner[i] !== Infinity) inked[i] = 1;
  }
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
  if (st.start == null) st.start = now; // the strokes' clock starts when the word is first shown
  const tNow = (now - st.start) / 1000;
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
  const st = useRef({ place: null, go: false, start: null, scale });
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
