import { useEffect, useRef, useState } from "react";
import "@fontsource/bodoni-moda/latin-400.css"; // editorial serif (uppercase lines)
import "@fontsource/pinyon-script/latin-400.css"; // flowing italic script (middle word)
import "./FoggedGlass.css";

/* Fogged glass over the Home screen.
   A cold, misty, condensation-covered pane covers the page; the visitor drags to wipe it.
   Wherever the glass is wiped, the fog, the droplets AND the engraved typography all go
   (they share one mask), revealing the real Home screen underneath. Once most of the pane
   is clear, the rest fades away and the layer is removed.
   Typography follows the reference composition only (centred, serif caps / overlapping
   script / serif caps); the words are Innowaft's own. */
const WORDS = { top: "WE", script: "Craft", bottom: "TOMORROW" };

const MASK_SCALE = 0.25; // mask canvas resolution vs. CSS px (soft edges for free)
const CLEAR_AT = 0.55; // share of the pane wiped before the rest fades away
let shownThisLoad = false; // once per page load (not again on Home ↔ Projects menu changes)

export default function FoggedGlass() {
  const [state, setState] = useState(() => (shownThisLoad ? "gone" : "fogged"));
  const rootRef = useRef(null);
  const fogRef = useRef(null);
  const dropsRef = useRef(null);
  const typeRef = useRef(null);

  useEffect(() => {
    if (state !== "fogged") return;
    shownThisLoad = true;
    const root = rootRef.current;
    const layers = [fogRef.current, dropsRef.current, typeRef.current];
    const mask = document.createElement("canvas");
    const mctx = mask.getContext("2d", { willReadFrequently: true });
    let w = 0, h = 0, raf = 0, dirty = false, last = null, down = false, checkT = 0, done = false;

    const applyMask = () => {
      raf = 0;
      if (!dirty) return;
      dirty = false;
      const url = `url(${mask.toDataURL()})`;
      for (const el of layers) {
        el.style.maskImage = url;
        el.style.webkitMaskImage = url;
      }
    };
    const schedule = () => {
      dirty = true;
      if (!raf) raf = requestAnimationFrame(applyMask);
    };

    const resize = () => {
      const nw = window.innerWidth, nh = window.innerHeight;
      const old = w ? mctx.getImageData(0, 0, mask.width, mask.height) : null;
      const ow = mask.width, oh = mask.height;
      w = nw; h = nh;
      mask.width = Math.max(1, Math.round(w * MASK_SCALE));
      mask.height = Math.max(1, Math.round(h * MASK_SCALE));
      mctx.fillStyle = "#fff";
      mctx.fillRect(0, 0, mask.width, mask.height);
      if (old) { // keep what was already wiped, stretched to the new size
        const tmp = document.createElement("canvas");
        tmp.width = ow; tmp.height = oh;
        tmp.getContext("2d").putImageData(old, 0, 0);
        mctx.clearRect(0, 0, mask.width, mask.height);
        mctx.drawImage(tmp, 0, 0, mask.width, mask.height);
      }
      paintDrops(dropsRef.current, w, h);
      schedule();
    };

    // one feathered stroke from the previous point to this one (no gaps on fast drags)
    const wipe = (x, y) => {
      const r = Math.max(44, Math.min(w, h) * 0.075) * MASK_SCALE;
      const from = last || { x, y };
      const dx = x - from.x, dy = y - from.y;
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * MASK_SCALE / (r * 0.3)));
      mctx.globalCompositeOperation = "destination-out";
      for (let i = 1; i <= steps; i++) {
        const px = (from.x + (dx * i) / steps) * MASK_SCALE;
        const py = (from.y + (dy * i) / steps) * MASK_SCALE;
        const g = mctx.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, "rgba(0,0,0,0.9)");
        g.addColorStop(0.55, "rgba(0,0,0,0.6)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        mctx.fillStyle = g;
        mctx.beginPath();
        mctx.arc(px, py, r, 0, Math.PI * 2);
        mctx.fill();
      }
      mctx.globalCompositeOperation = "source-over";
      last = { x, y };
      schedule();
      const now = performance.now();
      if (now - checkT > 350) { checkT = now; checkCleared(); }
    };

    const checkCleared = () => {
      if (done) return;
      const d = mctx.getImageData(0, 0, mask.width, mask.height).data;
      let clear = 0, n = 0;
      for (let i = 3; i < d.length; i += 16) { n++; if (d[i] < 110) clear++; }
      if (clear / n >= CLEAR_AT) finish();
    };
    const finish = () => {
      if (done) return;
      done = true;
      setState("clearing");
    };

    const onDown = (e) => {
      down = true; last = null;
      root.setPointerCapture?.(e.pointerId);
      wipe(e.clientX, e.clientY);
    };
    const onMove = (e) => {
      if (!down) return;
      const evs = e.getCoalescedEvents?.() || [e];
      for (const ev of evs) wipe(ev.clientX, ev.clientY);
    };
    const onUp = () => { down = false; last = null; checkCleared(); };
    const onKey = (e) => { if (e.key === "Enter" || e.key === " " || e.key === "Escape") { e.preventDefault(); finish(); } };

    resize();
    window.addEventListener("resize", resize);
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);
    root.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      root.removeEventListener("keydown", onKey);
    };
  }, [state]);

  useEffect(() => {
    if (state !== "clearing") return;
    const t = setTimeout(() => setState("gone"), 1400);
    return () => clearTimeout(t);
  }, [state]);

  if (state === "gone") return null;
  return (
    <div
      ref={rootRef}
      className={`fogged-glass${state === "clearing" ? " is-clearing" : ""}`}
      role="button"
      tabIndex={0}
      aria-label="Fogged glass. Drag to wipe it clear, or press Enter to clear it."
    >
      <div ref={fogRef} className="fogged-glass__fog" />
      <canvas ref={dropsRef} className="fogged-glass__drops" aria-hidden="true" />
      <div ref={typeRef} className="fogged-glass__type" aria-hidden="true">
        <span className="fogged-glass__caps fogged-glass__caps--top">{WORDS.top}</span>
        <span className="fogged-glass__script">{WORDS.script}</span>
        <span className="fogged-glass__caps fogged-glass__caps--bottom">{WORDS.bottom}</span>
      </div>
    </div>
  );
}

/* Condensation: a fine frosted speckle plus thousands of tiny beads, denser towards the
   edges, each with a dark rim and a small highlight (light from above). Painted once per size. */
function paintDrops(cv, w, h) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  const c = cv.getContext("2d");
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  let seed = 1337;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // frosted micro-speckle
  const speck = Math.round((w * h) / 90);
  for (let i = 0; i < speck; i++) {
    const x = rnd() * w, y = rnd() * h;
    c.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.10)" : "rgba(20,30,40,0.05)";
    c.fillRect(x, y, 1, 1);
  }
  // beads
  const beads = Math.round((w * h) / 520);
  for (let i = 0; i < beads; i++) {
    const x = rnd() * w, y = rnd() * h;
    const edge = Math.min(x / w, 1 - x / w, y / h, 1 - y / h); // 0 at the edges, 0.5 centre
    if (rnd() < edge * 1.2) continue; // fewer near the centre, where the type sits
    const big = rnd() < 0.04;
    const r = big ? 2.2 + rnd() * 3.2 : 0.5 + rnd() * 1.3;
    c.fillStyle = "rgba(15,25,35,0.10)"; // shadowed rim
    c.beginPath(); c.arc(x, y + r * 0.25, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = "rgba(255,255,255,0.20)"; // clear body
    c.beginPath(); c.arc(x, y, r * 0.85, 0, Math.PI * 2); c.fill();
    c.fillStyle = "rgba(255,255,255,0.55)"; // highlight
    c.beginPath(); c.arc(x - r * 0.3, y - r * 0.35, Math.max(0.35, r * 0.28), 0, Math.PI * 2); c.fill();
  }
}
