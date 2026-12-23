import { createSmokeField } from "../theme/theme";

/* Content that forms out of smoke, from its bottom edge up to its top — the site's own smoke
 * (theme.js createSmokeField: the theme switch and the footer), used as a mask on one element.
 *
 *   setSmoke(el, p)   show `el` at progress p: 0 = nothing yet, 1 = finished (mask removed).
 *                     For anything driven by the scroll.
 *   playSmoke(el)     the same, once, over time. Returns a stop function.
 *   smokeOnEnter(els) hides the elements and plays each one when it scrolls into view.
 *
 * Speed: every frame of the smoke is drawn once into a tall strip (a sprite sheet); an animation
 * only slides that strip (mask-position). The strips are shared by all elements, one per rough
 * shape (SHAPES), and built in small slices between frames. While a strip is still being built
 * the element simply fades. A finished element carries no mask, so shadows and the scroll wave
 * outside its box are not clipped. Reduced motion: everything is shown at once. */

const FRAMES = 80;
const DURATION = 1900; // ms, a whole rise
const PAD = 1; // repeated edge rows around each frame, so neighbours never bleed in
const SLICE = 7; // ms of work per task while a strip is built
const SPREAD = 1.35; // the strip is this much wider than the element, so each can show another part of it
const SHAPES = [ // mask pixels, from upright to one line of text
  { w: 110, h: 158 },
  { w: 170, h: 128 },
  { w: 230, h: 76 },
  { w: 260, h: 34 },
  { w: 280, h: 14 },
];
const REACH = 1.53; // the smoke front's whole way (theme.js: 1 + band + softness)
const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2;

export const calmMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const strips = new Map(); // shape → { url, waiting }
const states = new WeakMap(); // element → { shape, x, p }

function stripFor(shape) {
  let strip = strips.get(shape);
  if (strip) return strip;
  strip = { url: "", waiting: new Set() };
  strips.set(shape, strip);
  const { w, h } = shape, cell = h + PAD * 2;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = cell * (FRAMES + 1);
  const ctx = c.getContext("2d"), img = ctx.createImageData(w, h), d = img.data;
  const field = createSmokeField(w, h);
  let f = 0;
  const work = () => {
    const t0 = performance.now();
    do {
      const front = (f / FRAMES) * field.span, k = field.churn((f / FRAMES) * 2);
      for (let y = 0, i = 0; y < h; y++) {
        const dist = 1 - (y + 0.5) / h; // 0 at the bottom edge: the smoke starts there
        for (let x = 0; x < w; x++, i++) d[i * 4 + 3] = (field.alpha(i, front, k, dist) * 255) | 0;
      }
      const y0 = f * cell + PAD;
      ctx.putImageData(img, 0, y0);
      ctx.drawImage(c, 0, y0, w, 1, 0, y0 - PAD, w, PAD);
      ctx.drawImage(c, 0, y0 + h - 1, w, 1, 0, y0 + h, w, PAD);
      f++;
    } while (f <= FRAMES && performance.now() - t0 < SLICE);
    if (f <= FRAMES) return void setTimeout(work, 0);
    c.toBlob((blob) => {
      if (!blob) return; // elements keep fading instead
      const im = new Image();
      im.src = URL.createObjectURL(blob);
      im.decode().catch(() => {}).then(() => {
        strip.url = im.src;
        strip.image = im; // keeps the decoded picture alive
        strip.waiting.forEach((el) => { const s = states.get(el); if (s) setSmoke(el, s.p); });
        strip.waiting.clear();
      });
    }, "image/png");
  };
  setTimeout(work, 0);
  return strip;
}

const PROPS = ["Image", "Size", "Repeat", "Position"];
const mask = (el, prop, v) => { el.style[`webkitMask${prop}`] = v; el.style[`mask${prop}`] = v; };

/** Back to normal: no mask, fully visible. */
export function clearSmoke(el) {
  const s = states.get(el);
  if (!s) return;
  strips.get(s.shape)?.waiting.delete(el);
  states.delete(el);
  PROPS.forEach((p) => mask(el, p, ""));
  el.style.opacity = "";
}

export function setSmoke(el, p) {
  if (p >= 1) return clearSmoke(el);
  let s = states.get(el);
  if (!s) {
    const ratio = (el.offsetWidth || 1) / (el.offsetHeight || 1);
    const off = (q) => Math.abs(Math.log(ratio / (q.w / SPREAD / q.h)));
    const shape = SHAPES.reduce((a, b) => (off(b) < off(a) ? b : a));
    states.set(el, (s = { shape, x: Math.random() * 100, p: 0, on: false }));
  }
  s.p = p;
  const strip = stripFor(s.shape);
  if (p <= 0) { el.style.opacity = "0"; if (!strip.url) strip.waiting.add(el); return undefined; }
  if (!strip.url) { strip.waiting.add(el); el.style.opacity = String(p); return undefined; }
  const { h } = s.shape, cell = h + PAD * 2, all = cell * (FRAMES + 1);
  if (!s.on) {
    s.on = true;
    mask(el, "Image", `url(${strip.url})`);
    mask(el, "Size", `${SPREAD * 100}% ${((all / h) * 100).toFixed(4)}%`);
    mask(el, "Repeat", "no-repeat");
  }
  const f = Math.round(p * FRAMES);
  mask(el, "Position", `${s.x.toFixed(1)}% ${(((f * cell + PAD) / (all - h)) * 100).toFixed(4)}%`);
  el.style.opacity = "";
  return undefined;
}

/** Plays the rise once. A box whose lower part is still below the screen starts at the lowest
    part that can be seen, so the visitor never waits in front of an empty space. */
export function playSmoke(el, { duration = DURATION, delay = 0, blur = 0 } = {}) {
  if (calmMotion()) { clearSmoke(el); return () => {}; }
  let raf = 0, start = 0, from = 0;
  const end = () => { cancelAnimationFrame(raf); if (blur) el.style.filter = ""; clearSmoke(el); };
  setSmoke(el, 0);
  const step = (now) => {
    if (!start) {
      start = now + delay;
      const r = el.getBoundingClientRect();
      const below = Math.min(0.85, Math.max(0, (r.bottom - window.innerHeight) / Math.max(1, r.height)));
      from = below / REACH;
    }
    const t = Math.min(1, Math.max(0, (now - start) / (duration * (1 - from * 0.6))));
    if (t >= 1) return end();
    if (now >= start) {
      setSmoke(el, Math.max(0.001, from + (1 - from) * ease(t)));
      if (blur) el.style.filter = `blur(${((1 - ease(t)) * blur).toFixed(2)}px)`;
    }
    raf = requestAnimationFrame(step);
    return undefined;
  };
  raf = requestAnimationFrame(step);
  return end;
}

const STEPS = Array.from({ length: 21 }, (_, i) => i / 20);

/** Hides `els`; each one rises out of the smoke when a good part of it is on screen (once).
    Returns a function that stops everything and shows them. */
export function smokeOnEnter(els, options) {
  const list = [...els];
  if (calmMotion() || !("IntersectionObserver" in window)) return () => {};
  list.forEach((el) => setSmoke(el, 0));
  const stops = [];
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    const seen = en.intersectionRect.height;
    if (!en.isIntersecting || seen < Math.min(en.boundingClientRect.height * 0.5, window.innerHeight * 0.22)) return;
    io.unobserve(en.target);
    stops.push(playSmoke(en.target, options));
  }), { threshold: STEPS });
  list.forEach((el) => io.observe(el));
  return () => { io.disconnect(); stops.forEach((f) => f()); list.forEach(clearSmoke); };
}
