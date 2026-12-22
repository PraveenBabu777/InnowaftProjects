import { useEffect, useImperativeHandle, useRef } from "react";
import { createScriptInk, EASE } from "../../../components/HomeScreen/scriptInk";
import { SCRIPT_GLYPHS, SCRIPT_PENS } from "../../data/heroScript.generated";

/* "Solution’s" in handwriting: the home screen's writing engine (scriptInk.js) with this word's
   outlines and pen paths. A canvas draws the crisp letter shapes and keeps only what the pen has
   reached. To write another word: SOLUTIONS_PENS in tools/make-script-paths.mjs. */
const MAP = { x: -12, y: -325, w: 1020, h: 340 }; // font px: the canvas covers exactly this area
const ink = createScriptInk({ glyphs: SCRIPT_GLYPHS, pens: SCRIPT_PENS, map: MAP });

/** ref.write(t): shows the word as written at t = 0…1. */
export default function ScriptWord({ ref, className = "" }) {
  const canvas = useRef(null), state = useRef({ t: 0, draw: () => {} });
  useImperativeHandle(ref, () => ({ write(t) { state.current.t = t; state.current.draw(); } }), []);
  useEffect(() => {
    const el = canvas.current, ctx = el.getContext("2d"), st = state.current;
    const shapes = SCRIPT_GLYPHS.map((g) => new Path2D(g.d));
    st.draw = () => {
      const k = el.width / MAP.w;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, el.width, el.height);
      if (st.t <= 0 || !k) return;
      ctx.setTransform(k, 0, 0, k, -MAP.x * k, -MAP.y * k);
      shapes.forEach((s) => ctx.fill(s)); // black; the dark theme inverts it (expedition.css)
      if (st.t >= 1) return;
      ink.revealUpTo((1 - (1 - st.t) ** EASE) * ink.totalLen);
      ctx.globalCompositeOperation = "destination-in";
      ink.drawMask(ctx);
      ctx.globalCompositeOperation = "source-over";
    };
    const fit = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(el.clientWidth * dpr);
      if (w === el.width) return;
      el.width = w; el.height = Math.round((w * MAP.h) / MAP.w);
      st.draw();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    ink.prepare(); // ~0.2 s, now: the loading screen is still up
    return () => ro.disconnect();
  }, []);
  return <canvas ref={canvas} className={className} style={{ aspectRatio: `${MAP.w} / ${MAP.h}` }} aria-hidden="true" />;
}
