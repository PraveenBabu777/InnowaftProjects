import { useEffect, useRef } from "react";
import { getWaveGL } from "./waveGL";

/* =============================================================================
 * Scroll-in "single wave" for project images — tuning
 *
 * While an image scrolls into view it starts wider than its frame and squeezes
 * to its real width; during the squeeze one soft wave bends through it.
 * Tied to scroll position (reverses when scrolling up). Once settled, the
 * plain <img> is shown (pixel-exact); the canvas only draws while animating.
 * ========================================================================== */
const START_WIDTH = 1.18; // × real width when the image first appears
const WAVE_HEIGHT = 34; // px, height of the single wave at its peak
const SETTLE_AT = 0.85; // fraction of the image that must be in view to be fully settled
const SMOOTHING = 0.14; // lerp per frame towards the scroll position (lower = softer)
const STRIP = 1.5; // px per drawn strip (smaller = smoother, more work)
const TOUCH_STRIP = 2; // px per strip on touch (was 10px: the top/bottom edges looked like stairs)

// touch devices: a momentum flick passes the whole range in a frame or two, so the
// drawn progress follows the scroll more softly and never settles faster than this
const TOUCH_SMOOTHING = 0.055;
const TOUCH_MIN_SETTLE = 1.3; // s, fastest full wave-in on touch

const ease = (t) => 1 - Math.pow(1 - t, 3); // fast start, gentle landing

export default function WaveInImage({ src, alt, onError, onLoad, loading = "lazy", imgRef: outerImgRef }) {
  const ownImgRef = useRef(null);
  const imgRef = outerImgRef || ownImgRef; // the list's scroll wave (useScrollWave) reads the same <img>
  const canvasRef = useRef(null);

  useEffect(() => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const touch = !!window.matchMedia?.("(pointer: coarse)").matches || window.innerWidth < 900;
    let disposed = false, raf = 0, io = null, ro = null, inView = false, ready = false;
    let shown = 1; // smoothed progress (1 = settled)
    // tells the page once that this image has finished its reveal (the project index waits for #01)
    let announced = false;
    const announceSettled = () => {
      if (announced || targetProgress() < 0.996) return;
      announced = true;
      img.dispatchEvent(new CustomEvent("wavein:settled", { bubbles: true }));
    };
    let bw = 0, bh = 0, padX = 0, padY = 0, res = 1, src0 = null;

    const setup = () => {
      const box = img.parentElement;
      bw = box.offsetWidth;
      bh = box.offsetHeight;
      padX = Math.ceil((bw * (START_WIDTH - 1)) / 2) + 2;
      padY = WAVE_HEIGHT + 4;
      // always draw at 2x: sharp on retina, and on 1x screens the browser scales it down,
      // which softens the wave's edge (1x alone gives only a few anti-alias shades = visible steps)
      res = 2;
      canvas.width = Math.round((bw + padX * 2) * res);
      canvas.height = Math.round((bh + padY * 2) * res);
      canvas.style.left = `${-padX}px`;
      canvas.style.top = `${-padY}px`;
      canvas.style.width = `${bw + padX * 2}px`;
      canvas.style.height = `${bh + padY * 2}px`;
      const s = Math.max(bw / img.naturalWidth, bh / img.naturalHeight); // object-fit: cover
      const sw = bw / s, sh = bh / s;
      src0 = { s, x: (img.naturalWidth - sw) / 2, y: (img.naturalHeight - sh) / 2, w: sw, h: sh };
      ready = true;
    };

    // 0 = just entering at the bottom, 1 = settled (SETTLE_AT of it in view)
    const targetProgress = () => {
      const r = img.parentElement.getBoundingClientRect();
      const vh = window.innerHeight;
      const visible = vh - r.top; // screen px of the image above the viewport bottom
      return Math.min(1, Math.max(0, visible / (r.height * SETTLE_AT)));
    };

    const draw = (p) => {
      const e = ease(p);
      const k = 1 - e; // 1 → 0 as it settles
      const W = bw * (1 + (START_WIDTH - 1) * k); // current drawn width
      const x0 = padX + (bw - W) / 2;
      const amp = WAVE_HEIGHT * Math.sin(Math.PI * e); // the single wave: rises then fades
      // GPU path: one textured, wave-bent mesh drawn by the shared WebGL context (waveGL.js)
      const gpu = getWaveGL();
      if (gpu && gpu.draw(img, ctx, bw + padX * 2, bh + padY * 2, res, { x0, padY, W, bh }, src0, amp, e)) return;
      // fallback (no WebGL): strips on the 2D canvas
      ctx.setTransform(res, 0, 0, res, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high"; // default "low" looks blocky when the image is scaled
      ctx.clearRect(0, 0, bw + padX * 2, bh + padY * 2);
      const n = Math.ceil(W / (touch ? TOUCH_STRIP : STRIP));
      // one wave travelling across while it settles
      const waveY = (u) => amp * Math.sin(Math.PI * u) * Math.sin(Math.PI * (u * 0.9 + e * 0.6));
      for (let i = 0; i < n; i++) {
        const u0 = i / n, u1 = (i + 1) / n;
        const y = waveY((u0 + u1) / 2);
        const dx = x0 + u0 * W;
        const dw = (u1 - u0) * W + 0.6; // overlap hides seams
        // 1px extra top and bottom fills the sliver between the flat strip and the curve (masked off below)
        ctx.drawImage(img, src0.x + u0 * src0.w, src0.y, (u1 - u0) * src0.w + 0.6 / src0.s, src0.h, dx, padY + y - 1, dw, bh + 2);
      }
      // keep only what lies inside the exact wave curve. A filled path is always anti-aliased
      // (a clip() is not in every browser: on desktop Chrome its edge showed 1px stair-steps),
      // so the top and bottom edges stay smooth at any screen size and pixel ratio.
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        ctx.lineTo(x0 + u * W, padY + waveY(u));
      }
      for (let i = n; i >= 0; i--) {
        const u = i / n;
        ctx.lineTo(x0 + u * W, padY + waveY(u) + bh);
      }
      ctx.closePath();
      ctx.globalCompositeOperation = "destination-in";
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    };

    let last = 0;
    const tick = (now = performance.now()) => {
      raf = 0;
      if (disposed || !ready) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      const t = targetProgress();
      const d = t - shown;
      if (touch && d > 0) {
        // rising on touch: soft, and capped so a flick still plays the whole wave
        shown += Math.min(d * (1 - Math.pow(1 - TOUCH_SMOOTHING, dt * 60)) + 0.003, dt / TOUCH_MIN_SETTLE, d);
      } else {
        shown += d * (1 - Math.pow(1 - SMOOTHING, dt * 60)); // same feel at any frame rate
      }
      if (Math.abs(t - shown) < 0.004) shown = t;
      // marks the frame while this scroll-in wave owns the image (the scroll wave waits for it)
      img.parentElement?.classList.toggle("is-wave-in", shown < 0.996);
      if (shown >= 0.996) {
        // settled: plain, pixel-exact image
        canvas.style.visibility = "hidden";
        img.style.visibility = "";
        announceSettled();
      } else if (inView) {
        draw(shown);
        canvas.style.visibility = "visible";
        img.style.visibility = "hidden";
      }
      // (far off-screen and not settled: nothing is drawn or uploaded until it is within half a screen)
      if (inView && shown !== t) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!raf && inView) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const onResize = () => {
      if (!ready) return;
      setup();
      wake();
    };
    const start = () => {
      if (disposed || !img.naturalWidth) return;
      setup();
      shown = targetProgress();
      io = new IntersectionObserver(([en]) => {
        inView = en.isIntersecting;
        // upload the texture a little before it scrolls in (not mid-scroll); free it after it leaves
        if (inView) getWaveGL()?.prepare(img);
        else getWaveGL()?.release(img);
        wake();
      }, { rootMargin: "50% 0px 50% 0px" });
      io.observe(img.parentElement);
      window.addEventListener("scroll", wake, { passive: true });
      window.addEventListener("resize", onResize);
      // the frame itself can change size without a window resize (the layout switches
      // between the desktop and compact versions after a rotation)
      ro = new ResizeObserver(onResize);
      ro.observe(img.parentElement);
      tick();
    };

    if (img.complete && img.naturalWidth) start();
    else img.addEventListener("load", start, { once: true });

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      io?.disconnect();
      ro?.disconnect();
      getWaveGL()?.release(img);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", onResize);
      img.parentElement?.classList.remove("is-wave-in");
      img.style.visibility = "";
    };
  }, [src, imgRef]);

  return (
    <>
      <img ref={imgRef} src={src} alt={alt} loading={loading} decoding="async" onError={onError} onLoad={onLoad} />
      <canvas ref={canvasRef} className="wave-in__canvas" aria-hidden="true" />
    </>
  );
}
