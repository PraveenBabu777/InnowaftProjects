import { useEffect, useRef } from "react";
import { cachedUrl } from "../../loading/readiness";
import robotoFlexUrl from "@fontsource-variable/roboto-flex/files/roboto-flex-latin-standard-normal.woff2?url";

/* Text Pressure — the same word style and cursor effect as the footer wordmark on
   innowaft.dev (React Bits' TextPressure, ported from codepen.io/JuanFuentes/full/rgXKGQ).
   Font: Roboto Flex (variable: wght 100–1000, wdth 25–151; SIL Open Font License), bundled.
   At rest every letter is hairline-thin and narrow; the closer the cursor, the heavier and
   wider a letter gets (linear falloff over half the word's width). The cursor position is
   eased (1/15 of the way per frame), so the swell trails the pointer softly.
   Previous Montserrat version (bold at rest, slant, idle wave, click ripple):
   _backup/TextPressure.before-innowaft-dev-style-2026-12-18.jsx */

const FAMILY = "Roboto Flex Pressure";
let fontReady = null;
function loadFont() {
  if (!fontReady) {
    const face = new FontFace(FAMILY, `url(${cachedUrl(robotoFlexUrl)}) format("woff2")`, { weight: "100 1000", stretch: "25% 151%" });
    fontReady = face.load().then((f) => {
      document.fonts.add(f);
      return f;
    }).catch(() => null);
  }
  return fontReady;
}

// the same axis ranges innowaft.dev uses (Roboto Flex clamps wdth to its own 25–151)
const AXES = { wghtMin: 100, wghtMax: 900, wdthMin: 5, wdthMax: 200 };
const EASE = 15; // cursor easing: 1/EASE of the remaining distance per frame (at 60 fps)
const SIZE_PER_CHAR = 1.61; // font size = box width × this ÷ letters (innowaft.dev's proportions)

export default function TextPressure({
  text = "INNOWAFT",
  flex = true,
  alpha = false,
  stroke = false,
  width = true,
  weight = true,
  textColor = "currentColor",
  strokeColor = "#ff5a1f",
  strokeWidth = 3,
  minFontSize = 24,
  scale = false, // true = stretch the word vertically to fill `fill` of the box's height
  fill = 0.8,
  className = "",
}) {
  const boxRef = useRef(null);
  const titleRef = useRef(null);
  const spansRef = useRef([]);
  const chars = text.split("");

  useEffect(() => {
    const box = boxRef.current, title = titleRef.current;
    if (!box || !title) return undefined;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, visible = false, disposed = false, last = performance.now();
    // no cursor yet: far away, so the word starts at rest (all letters thin)
    const target = { x: -1e5, y: -1e5 }, cur = { x: -1e5, y: -1e5 };
    const lastStyle = []; // what each letter last got: unchanged values are never re-written

    const fit = () => {
      const w = box.clientWidth, h = box.clientHeight;
      if (!w) return;
      const size = Math.max(minFontSize, (w * SIZE_PER_CHAR) / chars.length);
      title.style.transform = "";
      title.style.fontSize = size + "px";
      title.style.lineHeight = "1";
      if (scale) {
        const th = title.offsetHeight || 1;
        title.style.transform = `scale(1, ${(h * fill) / th})`;
        title.style.transformOrigin = "center center";
      }
    };

    const onMove = (e) => {
      target.x = e.clientX;
      target.y = e.clientY;
      if (cur.x < -1e4) (cur.x = target.x), (cur.y = target.y);
      wakeUp();
    };
    const wakeUp = () => {
      if (visible && !raf && !reduce && !disposed) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    // React Bits' falloff: full value on top of the cursor, down to the minimum at maxDist
    const attr = (d, maxDist, min, max) => Math.max(min, max - Math.abs((max * d) / maxDist) + min);

    const frame = (now) => {
      raf = 0;
      if (disposed) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const k = 1 - Math.pow(1 - 1 / EASE, dt * 60); // same easing at any frame rate
      cur.x += (target.x - cur.x) * k;
      cur.y += (target.y - cur.y) * k;
      const maxDist = Math.max(1, title.getBoundingClientRect().width / 2);
      let wrote = false;
      spansRef.current.forEach((s, i) => {
        if (!s) return;
        const r = s.getBoundingClientRect();
        const d = Math.hypot(cur.x - (r.left + r.width / 2), cur.y - (r.top + r.height / 2));
        const wg = weight ? Math.min(AXES.wghtMax, attr(d, maxDist, AXES.wghtMin, AXES.wghtMax)) : 400;
        const wd = width ? Math.min(AXES.wdthMax, attr(d, maxDist, AXES.wdthMin, AXES.wdthMax)) : 100;
        const vs = `'wght' ${Math.floor(wg)}, 'wdth' ${Math.floor(wd)}`;
        const op = alpha ? Math.max(0, Math.min(1, attr(d, maxDist, 0, 1))).toFixed(2) : "";
        const was = lastStyle[i] || (lastStyle[i] = {});
        if (was.vs !== vs) {
          s.style.fontVariationSettings = was.vs = vs;
          wrote = true;
        }
        if (was.op !== op) {
          s.style.opacity = was.op = op;
          wrote = true;
        }
      });
      // asleep once the eased cursor has caught up and nothing changed; a move wakes it
      const settled = !wrote && Math.abs(target.x - cur.x) < 0.5 && Math.abs(target.y - cur.y) < 0.5;
      if (visible && !reduce && !settled) raf = requestAnimationFrame(frame);
    };

    loadFont().then(() => {
      if (disposed) return;
      fit();
      if (reduce) requestAnimationFrame(frame); // one static frame
      else wakeUp();
    });
    const ro = new ResizeObserver(() => {
      fit();
      wakeUp();
    });
    ro.observe(box);
    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      wakeUp();
    });
    io.observe(box);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
  }, [text, flex, alpha, width, weight, minFontSize, scale, fill]);

  return (
    <div ref={boxRef} className={`text-pressure ${className}`} style={{ position: "relative", width: "100%", height: "100%", display: "flex", alignItems: "center" }}>
      <h2
        ref={titleRef}
        aria-label={text}
        style={{
          margin: 0,
          width: "100%",
          display: flex ? "flex" : "block",
          justifyContent: "space-between",
          textAlign: "center",
          fontFamily: `"${FAMILY}", sans-serif`,
          fontWeight: 100,
          textTransform: "uppercase",
          whiteSpace: "nowrap",
          userSelect: "none",
          color: stroke ? "transparent" : textColor,
          WebkitTextStroke: stroke ? `${strokeWidth}px ${strokeColor}` : undefined,
        }}
      >
        {chars.map((ch, i) => (
          <span
            key={i}
            ref={(el) => (spansRef.current[i] = el)}
            aria-hidden="true"
            style={{ display: "inline-block", fontVariationSettings: `'wght' ${AXES.wghtMin}, 'wdth' ${AXES.wdthMin}`, willChange: "font-variation-settings" }}
          >
            {ch === " " ? "\u00A0" : ch}
          </span>
        ))}
      </h2>
    </div>
  );
}
