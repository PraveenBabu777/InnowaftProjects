/* Lightweight smooth wheel scrolling.
 *
 * The site scrolls natively (CSS sticky pin; all scroll effects read window.scrollY /
 * getBoundingClientRect every frame). This keeps that model: it only smooths WHEEL
 * input by animating the real window scroll position with window.scrollTo — there is
 * no fake/transformed scroll container, so every existing scroll animation, the sticky
 * pin and the scroll listeners keep working unchanged.
 *
 * - Mouse wheel: slightly slower + a long, soft eased glide (responds on the very next frame).
 * - Trackpad:    smoothed but still direct (OS momentum is kept), de-jittered.
 * - Keyboard:    arrows / Page Up·Down / Space / Home·End glide the same way (not while typing).
 * - Touch, scrollbar dragging, links: untouched native scrolling.
 * - prefers-reduced-motion: not installed (fully native scrolling).
 */

// ---- tuning ----------------------------------------------------------------
const WHEEL_SPEED = 0.8; // mouse-wheel distance multiplier (1 = native distance)
const WHEEL_EASE = 0.085; // per-60fps-frame catch-up for mouse wheel (lower = longer, softer glide)
const TRACKPAD_SPEED = 0.9; // trackpad distance multiplier
const TRACKPAD_EASE = 0.22; // trackpad catch-up (higher = more direct)
const KEY_EASE = 0.1; // keyboard glide
const KEY_STEP = 120; // px per arrow-key press
const STOP_EPSILON = 0.3; // px: snap to target and stop the loop when this close

/* Programmatic glides (the guided tour): an eased, timed move of the same window scroll
   position, driven by this engine so it never fights the wheel smoothing. Any wheel or
   scroll key from the visitor cancels a running glide at once. Without the engine
   (prefers-reduced-motion) a glide is an instant jump. */
let glideApi = null;
let cancelApi = null;

/** Glide the page to `y` (px). Resolves true when it arrived, false when it was cancelled. */
export function glideTo(y, opts = {}) {
  if (glideApi && !opts.instant) return glideApi(y, opts);
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  window.scrollTo(0, Math.max(0, Math.min(max, y)));
  return Promise.resolve(true);
}

/** Stop a running glide where it is. */
export function cancelGlide() {
  cancelApi?.();
}

export function initSmoothScroll() {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");

  let target = window.scrollY;
  let current = window.scrollY;
  let ease = WHEEL_EASE;
  let raf = 0;
  let last = 0;
  let maxScroll = 0;
  let selfScroll = false; // true while the scroll event was caused by us

  const measure = () => {
    maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  };

  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };

  const sync = () => {
    target = current = window.scrollY;
  };

  // ---- programmatic glide (see glideTo) ----
  let glide = null; // { from, to, start, dur, resolve, raf }
  const endGlide = (arrived) => {
    if (!glide) return;
    const g = glide;
    glide = null;
    cancelAnimationFrame(g.raf);
    sync();
    g.resolve(arrived);
  };
  const glideTick = (now) => {
    const g = glide;
    if (!g) return;
    const t = Math.min(1, (now - g.start) / g.dur);
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; // ease in-out (cubic)
    selfScroll = true;
    window.scrollTo(0, g.from + (g.to - g.from) * e);
    if (t >= 1) return endGlide(true);
    g.raf = requestAnimationFrame(glideTick);
  };
  const startGlide = (y, { duration } = {}) => {
    endGlide(false);
    stop();
    measure();
    const to = Math.max(0, Math.min(maxScroll, y));
    const from = window.scrollY;
    const dist = Math.abs(to - from);
    if (dist < 1) return Promise.resolve(true);
    // longer distances take longer, within a calm range
    const dur = duration ?? Math.min(2600, Math.max(1000, 700 + dist * 0.5));
    return new Promise((resolve) => {
      glide = { from, to, start: performance.now(), dur, resolve, raf: 0 };
      glide.raf = requestAnimationFrame(glideTick);
    });
  };

  const tick = (now) => {
    const dt = Math.min(64, now - last || 16.7);
    last = now;
    const k = 1 - Math.pow(1 - ease, dt / 16.667); // frame-rate independent
    current += (target - current) * k;
    if (Math.abs(target - current) < STOP_EPSILON) current = target;
    selfScroll = true;
    window.scrollTo(0, current);
    if (current === target) {
      raf = 0;
      return;
    }
    raf = requestAnimationFrame(tick);
  };

  // does an element between the target and the page want this wheel event itself?
  const innerScrollable = (el, dy) => {
    for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      const s = getComputedStyle(el);
      if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight) {
        if ((dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight) || (dy < 0 && el.scrollTop > 0)) return true;
      }
    }
    return false;
  };

  const isMouseWheel = (e) => {
    if (e.deltaMode !== 0) return true; // line/page units: a wheel (Firefox)
    if (e.wheelDeltaY && Math.abs(e.wheelDeltaY) % 120 === 0 && Math.abs(e.deltaY) >= 50) return true;
    return Math.abs(e.deltaY) >= 50 && e.deltaX === 0 && Number.isInteger(e.deltaY);
  };

  const onWheel = (e) => {
    if (e.ctrlKey || e.defaultPrevented) return; // pinch / browser zoom
    if (document.documentElement.classList.contains("is-loading")) {
      e.preventDefault(); // preloader up: page stays put until it is revealed
      return;
    }
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // horizontal gestures stay native
    if (innerScrollable(e.target, e.deltaY)) return;
    e.preventDefault();
    endGlide(false); // the visitor takes over

    const wheel = isMouseWheel(e);
    const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1;
    const dy = e.deltaY * unit * (wheel ? WHEEL_SPEED : TRACKPAD_SPEED);
    ease = wheel ? WHEEL_EASE : TRACKPAD_EASE;

    if (!raf) {
      sync(); // start from wherever native scrolling left the page
      measure();
      last = performance.now();
    }
    target = Math.max(0, Math.min(maxScroll, target + dy));
    if (!raf) raf = requestAnimationFrame(tick);
  };

  // any native scroll we didn't cause (keys, scrollbar, touch, anchors) takes over
  const onScroll = () => {
    if (selfScroll) {
      selfScroll = false;
      return;
    }
    if (!raf) sync();
  };
  const interrupt = (e) => {
    // touch on the page (not on the tour's own controls) is the visitor taking over
    if (e?.type === "touchstart" && glide && !e.target?.closest?.("[data-scroll-keep]")) endGlide(false);
    if (raf) {
      stop();
      sync();
    }
  };

  // keyboard: glide instead of jumping (typing / buttons / modified keys stay native)
  const onKey = (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return interrupt();
    const a = document.activeElement;
    const typing = a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
    if (typing) return interrupt();
    if (document.documentElement.classList.contains("is-loading")) return;
    const page = window.innerHeight * 0.85;
    let dy = null;
    switch (e.key) {
      case "ArrowDown": dy = KEY_STEP; break;
      case "ArrowUp": dy = -KEY_STEP; break;
      case "PageDown": dy = page; break;
      case "PageUp": dy = -page; break;
      case " ":
        if (a && /^(BUTTON|A|SUMMARY)$/.test(a.tagName)) return interrupt(); // Space activates it
        dy = e.shiftKey ? -page : page;
        break;
      case "Home": dy = -Infinity; break;
      case "End": dy = Infinity; break;
      default: return interrupt();
    }
    e.preventDefault();
    endGlide(false); // the visitor takes over
    if (!raf) {
      sync();
      measure();
      last = performance.now();
    }
    ease = KEY_EASE;
    target = Math.max(0, Math.min(maxScroll, target + dy));
    if (!raf) raf = requestAnimationFrame(tick);
  };

  let installed = false;
  const install = () => {
    if (installed) return;
    installed = true;
    measure();
    sync();
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", interrupt);
    window.addEventListener("touchstart", interrupt, { passive: true });
    glideApi = startGlide;
    cancelApi = () => endGlide(false);
  };
  const uninstall = () => {
    if (!installed) return;
    installed = false;
    endGlide(false);
    glideApi = cancelApi = null;
    stop();
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", measure);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("pointerdown", interrupt);
    window.removeEventListener("touchstart", interrupt);
  };

  const apply = () => (mq?.matches ? uninstall() : install());
  apply();
  mq?.addEventListener?.("change", apply);
  return () => {
    mq?.removeEventListener?.("change", apply);
    uninstall();
  };
}
