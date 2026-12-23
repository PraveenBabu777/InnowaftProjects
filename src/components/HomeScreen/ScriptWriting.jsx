import { useCallback, useEffect, useRef } from "react";
import { onSiteEntered, enteredAt } from "../ProjectsSection/FluidTextLayer";
import { SCRIPT_GLYPHS, SCRIPT_PENS } from "./scriptPaths.generated";
import { outroOf } from "./homeOutro";
import { createScriptInk, EASE } from "./scriptInk";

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

const ink = createScriptInk({ glyphs: SCRIPT_GLYPHS, pens: SCRIPT_PENS, map: { x: -12, y: -292, w: 890, h: 330 } });
const { totalLen, starts: STARTS, revealUpTo } = ink;

// One ease-out curve for the whole word (not one per stroke, which made the pen stop and start):
// the pen has covered fraction f of the total length at time WRITE_START + T(f) * span, where
// f = 1 - (1 - t)^EASE. Each stroke is drawn linearly between its own start and end on that curve.
const T = (f) => 1 - Math.pow(1 - f, 1 / EASE);
let covered = 0;
const TIMING = SCRIPT_PENS.map((p) => {
  const t0 = T(covered / totalLen);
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
  ink.drawMask(ctx);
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
    idle(() => ink.prepare());
    const off = onSiteEntered(() => { st.current.go = true; });
    return () => {
      ro.disconnect();
      off();
    };
  }, [spanRef]);
  return useCallback((ctx, now) => paintInk(ctx, now, st.current), []);
}
