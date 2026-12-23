import { Fragment, useEffect, useMemo, useRef } from "react";

/* Project name that condenses out of smoke while it scrolls into view.
 * Scroll-scrubbed: one CSS variable (--p, 0 → 1) per title; every letter has its own
 * start, drift and swirl, so the letters gather from soft wisps one after another and
 * settle crisp. Scrolling back up lets them drift apart again.
 * Screen readers get the plain text (the letters are aria-hidden).
 * Hover: like the header logo, the EXPERIENCE gradient shows only in a soft spotlight
 * that follows the pointer (a gradient copy of the letters, masked around the cursor). */
const rand = (i, k) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export default function SmokeTitle({ text, className = "", ...rest }) {
  const ref = useRef(null);
  const letters = useMemo(
    () =>
      [...text].map((ch, i) => ({
        ch,
        s: (0.3 * (i / Math.max(1, text.length - 1)) + 0.12 * rand(i, 1)).toFixed(3), // start (left → right, loosely)
        dx: ((rand(i, 2) - 0.5) * 28).toFixed(1), // px of sideways drift
        dy: (6 + rand(i, 3) * 14).toFixed(1), // px: wisps start a little below and rise into place
        r: ((rand(i, 4) - 0.5) * 24).toFixed(1), // deg of swirl
      })),
    [text]
  );

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      el.style.setProperty("--p", "1");
      return undefined;
    }
    // Phones/tablets scroll natively with momentum: a flick crosses the whole scroll range
    // in a frame or two, so a pure scroll-scrub makes the title pop in. There the scroll
    // range is longer AND the drawn progress follows it over time, rising no faster than
    // MIN_FORM seconds for a full formation, so the smoke always plays.
    const touch =
      !!window.matchMedia?.("(pointer: coarse)").matches || window.innerWidth < 900;
    const RANGE = touch ? 0.26 : 0.095; // fraction of the viewport height to fully form
    const MIN_FORM = 1.15; // s, fastest full formation on touch
    let raf = 0, visible = false, last = -1, shown = -1, t0 = 0;
    const target = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // starts as the title enters at the bottom; fully formed once it is RANGE·vh up
      return Math.min(1, Math.max(0, (vh - r.top) / (vh * RANGE)));
    };
    const write = (p) => {
      const q = Math.round(p * 1000) / 1000;
      if (q !== last) {
        last = q;
        el.style.setProperty("--p", String(q));
        el.classList.toggle("is-formed", q >= 1); // settled: drop the per-letter filters/layers
      }
    };
    const update = (now = performance.now()) => {
      raf = 0;
      const t = target();
      if (!touch || shown < 0) {
        shown = t; // desktop (smoothed wheel): scrubbed directly; first frame: no animation
      } else {
        const dt = Math.min(0.05, (now - t0) / 1000 || 0.016);
        const d = t - shown;
        // rising: eased, capped so it always takes ≥ MIN_FORM; falling (scrolling back): quicker
        const step = d > 0 ? Math.min(d * (1 - Math.pow(0.9, dt * 60)) + 0.004, dt / MIN_FORM, d) : Math.max(d, d * (1 - Math.pow(0.8, dt * 60)) - 0.01);
        shown += step;
        if (Math.abs(t - shown) < 0.002) shown = t;
      }
      t0 = now;
      write(shown);
      if (touch && shown !== t) raf = requestAnimationFrame(update);
    };
    const onScroll = () => {
      if (visible && !raf) {
        t0 = performance.now();
        raf = requestAnimationFrame(update);
      }
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      el.classList.toggle("is-live", visible);
      if (!raf) {
        t0 = performance.now();
        raf = requestAnimationFrame(update); // also sets the final state when it leaves
      }
    });
    io.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  // spotlight position (px, relative to the title)
  const spot = (e) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${(e.clientX - r.left).toFixed(1)}px`);
    el.style.setProperty("--my", `${(e.clientY - r.top).toFixed(1)}px`);
  };

  // letters grouped by word, so a long name can wrap between words on narrow screens
  // (never inside one); on wide screens the title stays on one line (white-space: nowrap)
  const words = useMemo(() => {
    const out = [];
    let cur = null;
    letters.forEach((l, i) => {
      if (l.ch === " ") {
        cur = null;
        return;
      }
      if (!cur) out.push((cur = []));
      cur.push({ ...l, i });
    });
    return out;
  }, [letters]);

  return (
    <h3 ref={ref} className={`smoke-title ${className}`} onPointerEnter={spot} onPointerMove={spot} {...rest}>
      <span className="visually-hidden">{text}</span>
      <span className="smoke-title__letters" aria-hidden="true">
        {words.map((w, k) => (
          <Fragment key={k}>
            {k > 0 && " "}
            <span className="smoke-title__word">
            {w.map((l) => (
              <span
                key={l.i}
                className="smoke-title__ch"
                style={{ "--s": l.s, "--dx": `${l.dx}px`, "--dy": `${l.dy}px`, "--r": `${l.r}deg` }}
              >
                {l.ch}
              </span>
            ))}
            </span>
          </Fragment>
        ))}
      </span>
      <span className="smoke-title__grad" aria-hidden="true">
        {words.map((w, k) => (
          <Fragment key={k}>
            {k > 0 && " "}
            <span className="smoke-title__word">
            {w.map((l) => (
              <span key={l.i} className="smoke-title__gch">
                {l.ch}
              </span>
            ))}
            </span>
          </Fragment>
        ))}
      </span>
    </h3>
  );
}
