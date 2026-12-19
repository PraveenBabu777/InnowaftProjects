import { useLayoutEffect } from "react";
import { createSmokeField } from "../../theme/theme";
import { transitionSettled } from "../../transitions/liquidGlassTransition";

/* The project title appears out of the site's smoke — the same noise field that carries
 * the theme switch and the footer, the hero heading's dissolve run backwards: the letters
 * condense out of patchy smoke in scattered places all over the title at once (no wipe
 * direction), sharpening as it clears. Starts once the page is actually on screen (after the entry screen, and once
 * the project transition has revealed most of the page). Reduced motion: shown at once. */

const DURATION = 2600; // ms
const MASK_W = 220; // mask resolution (soft, stretched over the title)
const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2;

// Every screen size gets the same smoke. The mask frames are rendered up front and decoded
// before the reveal starts (iOS Safari decodes data-URL masks asynchronously, so masks
// made on the fly never showed there and the title just popped in).
const FRAMES = 64;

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

export function useSmokeReveal(ref, key) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;

    const set = (url, blur) => {
      el.style.webkitMaskImage = el.style.maskImage = url;
      el.style.webkitMaskSize = el.style.maskSize = "100% 100%";
      el.style.webkitMaskRepeat = el.style.maskRepeat = "no-repeat";
      el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "";
    };
    const clear = () => {
      el.style.webkitMaskImage = el.style.maskImage = "";
      el.style.filter = "";
      el.style.opacity = "";
    };

    // mask over the box (a little taller than the text so descenders are covered)
    const r = el.getBoundingClientRect();
    const w = MASK_W, h = Math.max(12, Math.round((MASK_W * Math.max(1, r.height)) / Math.max(1, r.width)));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(w, h);
    const field = createSmokeField(w, h);
    // no direction: every part waits only on the smoke's own patchy noise, so it condenses
    // in scattered places at once (some clear early, some late), not as a wipe
    const FRONT_END = 0.62; // the noise threshold range (+ edge softness) of the smoke field
    const render = (p, t) => {
      const front = p * FRONT_END, k = field.churn(t);
      const d = img.data;
      for (let i = 0; i < w * h; i++) {
        d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255;
        d[i * 4 + 3] = (field.alpha(i, front, k, 0) * 255) | 0;
      }
      ctx.putImageData(img, 0, 0);
      return c.toDataURL();
    };
    const urls = [];
    for (let f = 0; f <= FRAMES; f++) {
      const t = f / FRAMES;
      urls.push(render(ease(t), (t * DURATION) / 1000));
    }
    el.style.opacity = "0"; // hidden until the smoke is ready (no flash of the finished title)

    let cancelled = false, raf = 0, start = 0, off = () => {};
    const ready = Promise.all(
      urls.map((u) => {
        const im = new Image();
        im.src = u;
        return (im.decode ? im.decode() : Promise.resolve()).catch(() => {});
      })
    );
    const step = (now) => {
      if (!start) start = now;
      const t = Math.min(1, (now - start) / DURATION);
      set(`url(${urls[Math.round(t * FRAMES)]})`, (1 - ease(t)) * 6);
      if (t < 1) raf = requestAnimationFrame(step);
      else clear();
    };
    ready.then(() => {
      if (cancelled) return;
      set(`url(${urls[0]})`, 6);
      el.style.opacity = "";
      off = whenVisible(() => {
        if (!cancelled && !raf) raf = requestAnimationFrame(step);
      });
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      off();
      clear();
    };
  }, [ref, key]);
}
