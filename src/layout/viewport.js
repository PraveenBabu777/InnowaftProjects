import { useEffect, useState } from "react";

/* Shared responsive layout rules.
 *
 * The desktop design is a 1440px artboard. Down to COMPACT_W wide (and at least
 * COMPACT_H tall) it is still drawn as that artboard, scaled; below that — phones in
 * portrait or landscape, small tablets, short windows — each section switches to a
 * compact layout built for the screen (real pixel sizes, viewport-filling hero).
 *
 * Height: on touch devices the browser's toolbar shows and hides while scrolling,
 * which changes innerHeight by ~60–120px. Those changes are ignored (layout would
 * jump mid-scroll); a rotation or a real resize still updates it. */

export const ARTBOARD_W = 1440;
export const COMPACT_W = 900;
export const COMPACT_H = 560;
const TOOLBAR_JITTER = 160; // px of height change ignored on touch devices (same width)

const coarse = () => !!window.matchMedia?.("(pointer: coarse)").matches;

function read(prev) {
  const w = document.documentElement.clientWidth || window.innerWidth;
  const h = window.innerHeight;
  if (prev && prev.w === w && coarse() && Math.abs(h - prev.h) < TOOLBAR_JITTER) return prev;
  if (prev && prev.w === w && prev.h === h) return prev;
  return { w, h };
}

export function layoutFor({ w, h }) {
  const compact = w < COMPACT_W || h < COMPACT_H;
  return {
    w,
    h,
    compact,
    portrait: h >= w,
    /* the artboard's natural scale (1 at 1440px and wider) */
    scale: Math.min(1, w / ARTBOARD_W),
  };
}

export function useViewport() {
  const [v, setV] = useState(() => read(null));
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setV((p) => read(p)));
    };
    on();
    window.addEventListener("resize", on);
    window.addEventListener("orientationchange", on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", on);
      window.removeEventListener("orientationchange", on);
    };
  }, []);
  return layoutFor(v);
}

/* Header scale: follows the artboard on desktop, but never so small that the
   controls are hard to read or tap; on narrow phones it fits the row to the width. */
export function headerScale({ w, scale }) {
  const ROW = 400; // logo + three toggles + margins at full size (px)
  return Math.min(1, Math.max(scale, Math.min(0.9, (w - 8) / ROW)));
}
