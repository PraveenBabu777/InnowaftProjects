import { useLayoutEffect } from "react";
import { createSmokeField } from "../../theme/theme";
import { transitionSettled } from "../../transitions/liquidGlassTransition";

/* The project title appears out of the site's smoke — the same noise field that carries
 * the theme switch and the footer, the hero heading's dissolve run backwards: the letters
 * condense out of patchy smoke in scattered places all over the title at once (no wipe
 * direction), sharpening as it clears. Starts once the page is actually on screen (after the entry screen, and once
 * the project transition has revealed most of the page). Reduced motion: shown at once.
 *
 * Smoothness (2026-12-11, mobile lag fix): all smoke frames are drawn into ONE tall strip
 * (a sprite sheet) that is set as the mask once; the animation only slides the strip
 * (mask-position), so no new image is swapped in, decoded or uploaded per frame. The strip
 * is built in small chunks between frames so the page transition does not stall, and encoded
 * with toBlob (off the main thread where supported). The animated blur is desktop only: on
 * touch / narrow screens a changing blur over the full-width hero image was the main cost. */

const DURATION = 2600; // ms
const MASK_W = 220; // mask resolution (soft, stretched over the element)
const MAX_H = 180; // cap on a frame's height (tall titles on phones)
const FRAMES = 96; // smoke frames in the strip (~37 per second: no visible stepping)
const PAD = 1; // duplicated edge rows around each frame, so neighbours never bleed in
const CHUNK = 12; // frames drawn per task while building the strip
const BLUR = 6; // px at the start, desktop only
const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2;

const isLite = () =>
  !!(window.matchMedia?.("(pointer: coarse)").matches || window.innerWidth < 900);

// waits for the page to be visible: the entry screen, then the project transition
function whenVisible(go) {
  const offs = [];
  const waitFor = (ev) => {
    window.addEventListener(ev, check, { once: true });
    offs.push(() => window.removeEventListener(ev, check));
  };
  function check() {
    if (!window.__innowaftEntered) return waitFor("innowaft:entered");
    if (!transitionSettled()) return waitFor("innowaft:transition-settled");
    go();
  }
  check();
  return () => offs.forEach((f) => f());
}

const nextTask = (fn) => setTimeout(fn, 0);

export function useSmokeReveal(ref, key) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const lite = isLite();

    // frame size: the element's shape at mask resolution (a little soft; stretched to fit)
    const r = el.getBoundingClientRect();
    const w = MASK_W;
    const h = Math.min(MAX_H, Math.max(12, Math.round((MASK_W * Math.max(1, r.height)) / Math.max(1, r.width))));
    const cell = h + PAD * 2; // one frame plus its padding rows
    const stripH = cell * (FRAMES + 1);
    // mask-position (%) that puts frame f's first real row at the element's top edge:
    // offset = p% × (box − strip), with the strip stretched so h rows = box height
    const sizeY = `${((stripH / h) * 100).toFixed(4)}%`;
    const posY = (f) => `${(((f * cell + PAD) / (stripH - h)) * 100).toFixed(4)}%`;

    let cancelled = false, raf = 0, start = 0, off = () => {}, url = "";
    el.style.opacity = "0"; // hidden until the smoke is ready (no flash of the finished title)

    const clear = () => {
      el.style.webkitMaskImage = el.style.maskImage = "";
      el.style.webkitMaskSize = el.style.maskSize = "";
      el.style.webkitMaskRepeat = el.style.maskRepeat = "";
      el.style.webkitMaskPosition = el.style.maskPosition = "";
      el.style.filter = "";
      el.style.opacity = "";
    };
    const showFrame = (f) => {
      el.style.webkitMaskPosition = el.style.maskPosition = `0% ${posY(f)}`;
    };

    const step = (now) => {
      if (!start) start = now;
      const t = Math.min(1, (now - start) / DURATION);
      showFrame(Math.round(t * FRAMES));
      if (!lite) {
        const b = (1 - ease(t)) * BLUR;
        el.style.filter = b > 0.05 ? `blur(${b.toFixed(2)}px)` : "";
      }
      if (t < 1) raf = requestAnimationFrame(step);
      else clear();
    };

    const begin = () => {
      if (cancelled) return;
      el.style.webkitMaskImage = el.style.maskImage = `url(${url})`;
      el.style.webkitMaskSize = el.style.maskSize = `100% ${sizeY}`;
      el.style.webkitMaskRepeat = el.style.maskRepeat = "no-repeat";
      showFrame(0);
      if (!lite) el.style.filter = `blur(${BLUR}px)`;
      el.style.opacity = "";
      off = whenVisible(() => {
        if (!cancelled && !raf) raf = requestAnimationFrame(step);
      });
    };

    // build the strip a few frames per task, so the transition keeps its frame rate
    const c = document.createElement("canvas");
    c.width = w;
    c.height = stripH;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(w, h);
    const field = createSmokeField(w, h);
    // no direction: every part waits only on the smoke's own patchy noise, so it condenses
    // in scattered places at once (some clear early, some late), not as a wipe
    const FRONT_END = 0.62; // the noise threshold range (+ edge softness) of the smoke field
    const d = img.data;
    const drawFrame = (f) => {
      const t = f / FRAMES;
      const front = ease(t) * FRONT_END, k = field.churn((t * DURATION) / 1000);
      for (let i = 0; i < w * h; i++) {
        const q = i * 4;
        d[q] = d[q + 1] = d[q + 2] = 255;
        d[q + 3] = (field.alpha(i, front, k, 0) * 255) | 0;
      }
      const y0 = f * cell + PAD;
      ctx.putImageData(img, 0, y0);
      // padding: repeat the first and last rows just outside the frame
      ctx.drawImage(c, 0, y0, w, 1, 0, y0 - PAD, w, PAD);
      ctx.drawImage(c, 0, y0 + h - 1, w, 1, 0, y0 + h, w, PAD);
    };
    const finish = () => {
      const done = (blob) => {
        if (cancelled) return;
        url = blob ? URL.createObjectURL(blob) : c.toDataURL();
        const im = new Image();
        im.src = url;
        (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(begin);
      };
      if (c.toBlob) c.toBlob(done, "image/png");
      else done(null);
    };
    let f = 0;
    const build = () => {
      if (cancelled) return;
      const end = Math.min(FRAMES, f + CHUNK - 1);
      for (; f <= end; f++) drawFrame(f);
      if (f <= FRAMES) nextTask(build);
      else finish();
    };
    build(); // the first chunk now (frame 0 is ready early), the rest between frames

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      off();
      clear();
      if (url.startsWith("blob:")) URL.revokeObjectURL(url);
    };
  }, [ref, key]);
}
