import { useEffect, useRef } from "react";
import { paintFogForest, paintFogBand, grainTile } from "./fogForestPaint";
import ForestLiquid from "./ForestLiquid";
import "./FogForest.css";

/* The home opening screen's background: an original, procedurally painted misty forest
   (fogForestPaint.js), two slow drifting fog bands over it, and a moving film grain.
   Both theme palettes are painted from the same composition; CSS cross-fades between
   them on [data-theme], so the theme switch smoke reveals the other one naturally. */

const MAX_DPR = 1.5; // the picture is soft by nature: more pixels cost time, add nothing

export default function FogForest() {
  const lightRef = useRef(null);
  const darkRef = useRef(null);
  const fogARef = useRef(null);
  const fogBRef = useRef(null);
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    paintFogBand(fogARef.current, 11);
    paintFogBand(fogBRef.current, 29);
    root.style.setProperty("--fog-grain", `url(${grainTile()})`);

    let painted = { w: 0, h: 0 };
    let idle = 0;
    const paint = () => {
      const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      const w = Math.round(root.clientWidth * dpr);
      const h = Math.round(root.clientHeight * dpr);
      if (!w || !h) return;
      // phones change height as the address bar slides: the canvas just covers that;
      // repaint only when the shape really changes
      if (w === painted.w && Math.abs(h - painted.h) / Math.max(1, painted.h) < 0.18) return;
      painted = { w, h };
      const first = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
      const second = first === "dark" ? "light" : "dark";
      const refs = { light: lightRef.current, dark: darkRef.current };
      paintFogForest(refs[first], w, h, first);
      root.classList.add("is-painted");
      // the other palette when the browser is idle (ready before anyone switches theme)
      cancelIdle(idle);
      idle = requestIdle(() => paintFogForest(refs[second], w, h, second));
    };
    paint();
    let t = 0;
    const onResize = () => {
      clearTimeout(t);
      t = setTimeout(paint, 220);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      clearTimeout(t);
      cancelIdle(idle);
    };
  }, []);

  return (
    <div className="fog-forest" ref={rootRef} aria-hidden="true">
      <div className="fog-forest__photo">
        <canvas ref={lightRef} className="fog-forest__canvas fog-forest__canvas--light" />
        <canvas ref={darkRef} className="fog-forest__canvas fog-forest__canvas--dark" />
        {/* liquid cursor: the picture warps behind the pointer, same fluid as the other pages */}
        <ForestLiquid lightRef={lightRef} darkRef={darkRef} />
      </div>
      <canvas ref={fogARef} className="fog-forest__drift fog-forest__drift--a" />
      <canvas ref={fogBRef} className="fog-forest__drift fog-forest__drift--b" />
      <div className="fog-forest__grain" />
    </div>
  );
}

const requestIdle = (fn) =>
  typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 300);
const cancelIdle = (id) =>
  typeof window.cancelIdleCallback === "function" ? window.cancelIdleCallback(id) : clearTimeout(id);
