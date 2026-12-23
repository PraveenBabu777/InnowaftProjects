/* Theme state shared by CSS (data-theme on <html>) and the WebGL layers.
   Priority: saved choice (localStorage) → light. */
const KEY = "theme";
const listeners = new Set();

const read = () => {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* storage unavailable */
  }
  return "light"; // never follow the device's dark mode: the site always starts light
};

export const theme = {
  current: typeof document !== "undefined" ? document.documentElement.dataset.theme || "light" : "light",
  mix: 0, // 0 = light, 1 = dark (animated for the WebGL layers)
};
theme.mix = theme.current === "dark" ? 1 : 0;

/* =============================================================================
 * Click-origin SMOKE reveal — tuning
 * The new theme is applied underneath (real page, incl. WebGL layers) and eats
 * through the old one in irregular smoky patches, spreading out from the
 * top-right corner until the whole viewport has changed — the same visual
 * language as the headline's smoke dissolve. Hovering the toggle previews it
 * (the same smoke stops at ~15% of the screen); clicking carries it on.
 * ========================================================================== */
export const THEME_TRANSITION_DURATION = 2100; // ms
const SMOKE_BAND = 0.45; // width of the patchy front (0 = clean edge, higher = more scattered patches)
const SMOKE_SOFT = 0.08; // softness of each patch edge
const SMOKE_PATCH = 11; // patch size: higher = smaller, more numerous patches
const MASK_W = 320; // mask resolution on a 16:9 screen (low = softer, cheaper; stretched to the viewport)
const MASK_H = 180;
// The mask keeps the same pixel budget on every screen shape (a tall phone would otherwise get
// ~4× the pixels → a heavy per-frame noise pass + PNG encode → a stuttering switch) and the same
// smoke grain relative to the screen's diagonal, so the smoke looks like the desktop's.
function maskSize(vw, vh) {
  const budget = MASK_W * MASK_H;
  const w = Math.max(2, Math.round(Math.sqrt((budget * vw) / vh)));
  const h = Math.max(2, Math.round(budget / w));
  return { w, h, grain: Math.hypot(MASK_W, MASK_H) / Math.hypot(w, h) };
}
const SMOKE_VEIL = 0.55; // 0..1, the thinner outer smoke layer that runs slightly ahead of the front
const SMOKE_DRIFT = 0.5; // how fast the smoke's shape slowly churns (0 = still)

/* Hover preview on the toggle: the other theme seeps in from the top-right corner
   as smoke and stops at about PREVIEW_COVERAGE of the screen; leaving dissolves it,
   clicking carries the very same smoke on across the whole screen. */
const PREVIEW_COVERAGE = 0.15; // share of the viewport the preview covers at most
const PREVIEW_IN = 0.55; // s, time constant of the spread (≈ 3× this to fully spread)
const PREVIEW_OUT = 0.3; // s, time constant of the dissolve when the cursor leaves
// The preview is the REAL other theme, drawn by the layers themselves under the smoke:
// the WebGL layers (background + reveal, headline, paragraph, rotating word) read the
// smoke map below per pixel, and header controls the smoke reaches switch their tokens
// (data-theme-preview). Nothing is inverted or faked.
const PREVIEW_FOLLOW =
  ".projects__header .projects__artboard > *:not(.projects__theme-toggle), .showcase__caption, .project-index, .back-to-top, .home-screen__headline, .home-screen__tagline, .worlds__panel > *, .worlds__rail, .worlds__versions, .section__inner :is(h1, h2, h3, p, dt, dd, li, .button, .link, .project__media), .route-bar, .nav-shade, .scroll-hint"; // (last group: the Expedition page)

/** Shared smoke map of the hover preview (read by the WebGL layers). */
export const themePreview = {
  canvas: null, // MASK_W-wide canvas, alpha = smoke (top-left origin, stretched to the viewport)
  version: 0, // bumps whenever the map changes
  on: false,
  target: "light", // the theme being previewed
  mix: 0, // its theme.mix value (0 light, 1 dark)
};

/** A band of the screen drawn in the INVERSE theme by the WebGL background (the footer):
    its smoke map covers viewport rows top … top + height. */
export const themeInverse = {
  canvas: null, // alpha = how much of the inverse theme shows (top-left origin)
  version: 0,
  on: false,
  top: 0, // viewport px
  height: 0, // viewport px
};

/** An element's colour as it would be in the previewed theme (for the WebGL text layers). */
export function previewColorOf(el, target) {
  const prev = el.style.transition;
  el.style.transition = "none";
  el.setAttribute("data-theme-preview", target);
  const c = getComputedStyle(el).color;
  el.removeAttribute("data-theme-preview");
  void el.offsetWidth;
  el.style.transition = prev;
  return c;
}
const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2; // smooth in-out (sine)

const KEY_SAVE = (next) => {
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* storage unavailable */
  }
};

/** Apply a theme immediately (no animation): CSS tokens + WebGL layers redraw synchronously. */
function applyTheme(next) {
  document.documentElement.dataset.theme = next;
  theme.current = next;
  theme.mix = next === "dark" ? 1 : 0;
  listeners.forEach((fn) => fn(theme));
}

/* ---- smoke mask: value noise (fbm), thresholded by distance from the toggle ---- */
function makeNoise(w, h, grain = 1) {
  const g = 64, grid = new Float32Array(g * g);
  for (let i = 0; i < grid.length; i++) grid[i] = Math.random();
  const vn = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const at = (a, b) => grid[((b & 63) * g) + (a & 63)];
    return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
  };
  const out = new Float32Array(w * h);
  const f = (SMOKE_PATCH / w) * grain;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      out[y * w + x] = vn(x * f, y * f) * 0.5 + vn(x * f * 2.1 + 7, y * f * 2.1 + 3) * 0.27 + vn(x * f * 4.3 + 1, y * f * 4.3 + 9) * 0.15 + vn(x * f * 8.7 + 5, y * f * 8.7 + 2) * 0.08;
  return out;
}

/**
 * The site's smoke: two noise fields, a dense layer and a thinner veil running just
 * ahead of it, slowly churning. Shared by the theme switch / toggle preview and the
 * footer's scroll reveal (one look everywhere). alpha(i, front, k, dist) → 0..1 where
 * dist (0 = where the smoke starts … 1 = farthest) is set by each user.
 */
export function createSmokeField(w, h, { soft = 1, grain = 1 } = {}) {
  // soft < 1 = crisper patch edges (the footer); the theme switch uses the default
  const SOFT = SMOKE_SOFT * soft;
  const nA = makeNoise(w, h, grain), nB = makeNoise(w, h, grain);
  const sm = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));
  return {
    span: 1 + SMOKE_BAND + SOFT, // front travel for progress 0 → 1
    churn: (t) => 0.5 - 0.5 * Math.cos(t * SMOKE_DRIFT),
    alpha(i, front, k, dist) {
      const n1 = nA[i] * (1 - k) + nB[i] * k, n2 = nB[i] * (1 - k) + nA[i] * k;
      const core = sm((front - dist - n1 * SMOKE_BAND) / SOFT);
      // thinner veil: a slightly different shape, a little ahead, much softer
      const veil = sm((front * 0.94 + 0.03 - dist - n2 * SMOKE_BAND * 1.15) / (SOFT * 2.2));
      return Math.max(core, veil * SMOKE_VEIL);
    },
  };
}

function makeSmokeMask(origin) {
  const vw = innerWidth, vh = innerHeight;
  const { w, h, grain } = maskSize(vw, vh);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(w, h);
  // two independent smoke fields; the shape slowly morphs between them (gentle churn)
  const field = createSmokeField(w, h, { grain });
  const ox = (origin.x / vw) * w, oy = (origin.y / vh) * h;
  const maxR = Math.hypot(Math.max(ox, w - ox), Math.max(oy, h - oy)); // farthest corner
  const dist = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) dist[y * w + x] = Math.hypot(x + 0.5 - ox, y + 0.5 - oy) / maxR;
  const span = field.span;
  // smoke amount 0..1 at pixel i for progress p and time t (s)
  const at = (i, front, k) => field.alpha(i, front, k, dist[i]);
  const churn = field.churn;
  const draw = (p, t = 0) => {
    const front = p * span, k = churn(t);
    // share of the width / height the smoke can have reached (the Expedition's 3D scene draws only that)
    const r = Math.max(front, front * 0.94 + 0.03) * maxR;
    c.reach = { x: Math.min(1, r / w), y: Math.min(1, r / h) };
    const d = img.data;
    for (let i = 0; i < w * h; i++) {
      const a = (at(i, front, k) * 255) | 0;
      const q = i * 4;
      d[q] = d[q + 1] = d[q + 2] = 255;
      d[q + 3] = a;
    }
    ctx.putImageData(img, 0, 0);
  };
  const frame = (p, t = 0) => {
    draw(p, t);
    return `url(${c.toDataURL()})`;
  };
  frame.draw = draw; // canvas only (no image URL): for the hover preview
  frame.canvas = c;
  // smoke amount 0..1 at a viewport point, from the last drawn frame
  frame.alphaAt = (x, y) => {
    const ix = Math.min(w - 1, Math.max(0, Math.floor((x / vw) * w)));
    const iy = Math.min(h - 1, Math.max(0, Math.floor((y / vh) * h)));
    return img.data[(iy * w + ix) * 4 + 3] / 255;
  };
  // share of the screen covered (≥ half-dense smoke) at progress p
  frame.coverage = (p, t = 0) => {
    const front = p * span, k = churn(t);
    let n = 0;
    for (let i = 0; i < w * h; i++) if (at(i, front, k) >= 0.5) n++;
    return n / (w * h);
  };
  frame.origin = origin;
  return frame;
}

let styleEl = null;
const setRevealStyle = (css) => {
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = "theme-reveal-style";
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = css;
};
const maskCss = (sel, url) =>
  `${sel} { -webkit-mask-image: ${url}; mask-image: ${url}; -webkit-mask-size: 100% 100%; mask-size: 100% 100%; -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; }`;

let busy = false;
/** true while a theme switch is animating */
export const themeSwitching = () => busy;

/* ---- hover preview (also driven by the scroll: scrubTheme) ---- */
let scrubbing = false; // the preview smoke is following the scroll (scrubTheme), not the toggle
const preview = { frame: null, p: 0, target: 0, raf: 0, last: 0, t0: 0, for: null, maxP: 0 };
const cornerOrigin = () => ({ x: innerWidth, y: 0 }); // the exact top-right corner of the viewport
const smokeTime = () => (performance.now() - preview.t0) / 1000;
const followers = () => [...document.querySelectorAll(PREVIEW_FOLLOW)];
function syncFollowers() {
  // header controls switch to the previewed theme once the smoke has reached them
  // (all positions are read first, then only real changes are written: one layout per frame)
  const els = followers();
  const want = els.map((el) => {
    if (!preview.frame) return null;
    const r = el.getBoundingClientRect();
    return preview.frame.alphaAt(r.left + r.width / 2, r.top + r.height / 2) >= 0.5 ? preview.for : null;
  });
  els.forEach((el, i) => {
    if (el.getAttribute("data-theme-preview") === want[i]) return;
    if (want[i]) el.setAttribute("data-theme-preview", want[i]);
    else el.removeAttribute("data-theme-preview");
  });
}
function previewStep(now) {
  const dt = Math.min(0.1, (now - (preview.last || now)) / 1000);
  preview.last = now;
  const tau = preview.target > preview.p ? PREVIEW_IN : PREVIEW_OUT;
  preview.p += (preview.target - preview.p) * (1 - Math.exp(-dt / tau));
  preview.frame.draw(preview.p, smokeTime());
  themePreview.version++;
  syncFollowers();
  if (preview.target === 0 && preview.p < 0.004) {
    endPreview();
    return;
  }
  preview.raf = requestAnimationFrame(previewStep);
}
function endPreview() {
  scrubbing = false;
  cancelAnimationFrame(preview.raf);
  preview.raf = 0;
  preview.frame = null;
  preview.p = 0;
  preview.target = 0;
  preview.for = null;
  syncFollowers(); // (no frame → every follower back to the current theme)
  themePreview.on = false;
  themePreview.version++;
}

/**
 * Hover preview of the other theme: `true` lets it seep in from the top-right corner
 * as smoke (to about PREVIEW_COVERAGE of the screen), `false` dissolves it. Nothing is
 * switched; clicking the toggle continues this same smoke (see setTheme).
 */
export function previewTheme(on) {
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (reduce || busy || scrubbing) return; // (the scroll owns the smoke while it scrubs a switch)
  if (!on) {
    if (preview.frame) {
      preview.target = 0;
      if (!preview.raf) preview.raf = requestAnimationFrame(previewStep);
    }
    return;
  }
  const next = theme.current === "dark" ? "light" : "dark";
  if (!preview.frame || preview.for !== next) {
    endPreview();
    preview.frame = makeSmokeMask(cornerOrigin());
    preview.t0 = performance.now();
    preview.for = next;
    // the progress at which the smoke covers PREVIEW_COVERAGE of the screen
    let lo = 0, hi = 1;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      if (preview.frame.coverage(mid) < PREVIEW_COVERAGE) lo = mid;
      else hi = mid;
    }
    preview.maxP = (lo + hi) / 2;
    preview.frame.draw(0);
    themePreview.canvas = preview.frame.canvas;
    themePreview.target = next;
    themePreview.mix = next === "dark" ? 1 : 0;
    themePreview.on = true;
    themePreview.version++;
    listeners.forEach((fn) => fn(theme, "preview")); // wake the layers (they render the preview)
  }
  preview.target = preview.maxP;
  preview.last = 0;
  if (!preview.raf) preview.raf = requestAnimationFrame(previewStep);
}

/**
 * A theme switch scrubbed by the scroll (the automatic switch every five projects):
 * the same smoke as the toggle, from the same top-right corner, covering progress `p`
 * (0 … 1) of the way — it follows the scroll both ways and stays put when the scroll
 * does. The background shows `target` per pixel under the smoke; text and controls
 * switch as the smoke reaches them. At p = 1 the theme is committed (nothing visible
 * changes: the smoke already covers everything); p = 0 removes the smoke.
 */
export function scrubTheme(target, p) {
  if (busy) return; // a toggle switch is running
  if (!target || target === theme.current || p <= 0) {
    if (scrubbing) endPreview();
    return;
  }
  if (p >= 1) {
    applyTheme(target); // the layers now draw it themselves…
    endPreview(); // …so the smoke can go (same picture)
    return;
  }
  if (!scrubbing || preview.for !== target) {
    endPreview(); // (a hover preview, or a scrub toward the other theme)
    scrubbing = true;
    preview.frame = makeSmokeMask(cornerOrigin());
    preview.for = target;
    preview.t0 = performance.now();
    themePreview.canvas = preview.frame.canvas;
    themePreview.target = target;
    themePreview.mix = target === "dark" ? 1 : 0;
    themePreview.on = true;
    listeners.forEach((fn) => fn(theme, "preview")); // wake the layers
  }
  preview.p = p;
  preview.frame.draw(p, 0); // shape fixed: only the scroll moves it
  themePreview.version++;
  syncFollowers();
}

/**
 * The scroll that drove a scrubbed switch is gone (the project list was left mid-zone,
 * e.g. a project was opened): settle the smoke instead of leaving it frozen on screen —
 * past half way the new theme is committed, otherwise the smoke is withdrawn.
 */
export function settleScrub() {
  if (!scrubbing) return;
  const target = preview.for;
  const commit = preview.p >= 0.5 && target && target !== theme.current;
  endPreview();
  if (commit) applyTheme(target);
}

/**
 * Switch theme. With an origin {x, y} (viewport px), the new theme spreads out
 * from that point as smoke; without one (e.g. system change) it switches instantly.
 */
export function setTheme(next, { save = true, origin = null } = {}) {
  if (next !== "light" && next !== "dark") return;
  if (busy && origin) return; // ignore double-clicks mid-transition (and don't save them)
  if (save) KEY_SAVE(next);
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!origin || reduce || next === theme.current) {
    applyTheme(next);
    return;
  }
  busy = true;

  // a hover preview of this same switch is showing: carry ITS smoke on from where it is
  // (same shape, same corner), so there is no jump between the preview and the switch
  const fromPreview = !!preview.frame && preview.for === next;
  const frame = fromPreview ? preview.frame : makeSmokeMask(origin);
  const p0 = fromPreview ? preview.p : 0;
  if (fromPreview) {
    cancelAnimationFrame(preview.raf);
    preview.raf = 0;
  }
  const t0 = fromPreview ? smokeTime() : 0;
  const duration = THEME_TRANSITION_DURATION * Math.max(0.45, 1 - p0);
  const run = (onFrame, onDone) => {
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      // from p0 (0, or wherever the hover preview had got to) on to the whole screen;
      // the smoke keeps churning on the same clock, so its shape never jumps
      onFrame(frame(p0 + (1 - p0) * ease(t), t0 + (now - start) / 1000));
      if (t < 1) requestAnimationFrame(step);
      else onDone();
    };
    requestAnimationFrame(step);
  };

  // Phones / touch screens: View Transitions + a per-frame mask image are unreliable there
  // (skipped, unsupported or too slow → the theme just snaps). Run the switch through the
  // layers' own smoke map instead — the same machinery as the scroll-scrubbed switch, so the
  // real new theme smokes in from the top-right corner, then is committed underneath.
  const lite = !!window.matchMedia?.("(pointer: coarse), (max-width: 760px)").matches;
  if (lite || !document.startViewTransition) {
    layerSwitch(next, frame, p0, t0, duration, fromPreview);
    return;
  }

  {
    const base = "::view-transition-old(root), ::view-transition-new(root) { animation: none; mix-blend-mode: normal; }";
    setRevealStyle(base + maskCss("::view-transition-new(root)", frame(p0, t0)));
    const vt = document.startViewTransition(() => {
      endPreview(); // the old snapshot already holds the preview; the new one is the real theme
      applyTheme(next);
    });
    vt.ready
      .then(() => {
        // keeps the transition open while the smoke mask animates (the pseudo-elements
        // themselves have no CSS animation, so it would otherwise end immediately)
        document.documentElement.animate({ opacity: [1, 1] }, {
          duration: duration + 50,
          pseudoElement: "::view-transition-new(root)",
        });
        run((url) => setRevealStyle(base + maskCss("::view-transition-new(root)", url)), () => {});
      })
      .catch(() => {
        busy = false;
        endPreview();
      });
    vt.finished.finally(() => {
      busy = false;
      setRevealStyle("");
      // transition fully over: let every layer redraw / resume (nothing stays frozen)
      listeners.forEach((fn) => fn(theme));
    });
    return;
  }
}

/* The switch drawn by the layers themselves (WebGL layers read themePreview per pixel,
   header controls follow via data-theme-preview): no View Transition, no mask images. */
function layerSwitch(next, frame, p0, t0, duration, fromPreview) {
  if (!fromPreview) {
    endPreview();
    preview.frame = frame;
    preview.for = next;
    preview.t0 = performance.now();
    themePreview.canvas = frame.canvas;
    themePreview.target = next;
    themePreview.mix = next === "dark" ? 1 : 0;
    themePreview.on = true;
    listeners.forEach((fn) => fn(theme, "preview")); // wake the layers
  }
  scrubbing = true; // (keeps hover previews out while it runs)
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    preview.p = p0 + (1 - p0) * ease(t);
    frame.draw(preview.p, t0 + (now - start) / 1000);
    themePreview.version++;
    syncFollowers();
    if (t < 1) {
      preview.raf = requestAnimationFrame(step);
      return;
    }
    applyTheme(next); // the smoke covers everything: commit underneath (same picture)…
    endPreview(); // …then drop the smoke
    busy = false;
    listeners.forEach((fn) => fn(theme)); // switch finished: listeners may now judge it (like the View Transition path)
  };
  preview.raf = requestAnimationFrame(step);
}

export const onThemeChange = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** Make sure <html> matches the saved choice (default light). The device's dark mode is ignored. */
export function initTheme() {
  if (document.documentElement.dataset.theme !== read()) setTheme(read(), { save: false });
}
