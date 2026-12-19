import { useEffect, useRef } from "react";
import { cachedUrl } from "../../loading/readiness";
import montserratUrl from "@fontsource-variable/montserrat/files/montserrat-latin-wght-normal.woff2?url";

/* Text Pressure — in the spirit of React Bits' TextPressure (ported from
   codepen.io/JuanFuentes/full/rgXKGQ), rebuilt for this site.
   Each letter swells (weight + width, optional slant / opacity) the closer the cursor
   is; with no cursor nearby a slow wave runs through the word ("idle"), and a click
   sends a ripple out from where you clicked.
   Font: Montserrat (variable wght 100–900; SIL Open Font License), bundled.
   React Bits' demo uses Compressa VF, a commercial font, so it is not shipped here. */

const FAMILY = "Montserrat Pressure";
let fontReady = null;
function loadFont() {
  if (!fontReady) {
    const face = new FontFace(FAMILY, `url(${cachedUrl(montserratUrl)}) format("woff2")`, { weight: "100 900", stretch: "50% 150%" });
    fontReady = face.load().then((f) => {
      document.fonts.add(f);
      return f;
    }).catch(() => null);
  }
  return fontReady;
}

const AXES = { wghtMin: 600, wghtMax: 900, wdthMin: 70, wdthMax: 150, slant: 12 }; // resting letters already bold

export default function TextPressure({
  text = "INNOWAFT",
  flex = true,
  alpha = false,
  stroke = false,
  width = true,
  weight = true,
  italic = true,
  radius = 0.5, // influence radius, as a share of the component's width
  smoothing = 0.5, // 0 = the effect follows the cursor instantly … 1 = very soft
  idle = "wave", // "wave" | "none": motion while the cursor is away
  idleSpeed = 1,
  clickRipple = true,
  textColor = "currentColor",
  strokeColor = "#ff5a1f",
  strokeWidth = 3,
  minFontSize = 36,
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
    let raf = 0, visible = false, disposed = false;
    const target = { x: -1e5, y: -1e5 }, cur = { x: -1e5, y: -1e5 };
    let lastMove = -1e9, idleAmt = idle === "wave" ? 1 : 0, size = 0, last = performance.now();
    const ripples = [];
    const lastStyle = []; // what each letter last got: unchanged values are never re-written
    let settled = false; // nothing left to animate: the loop sleeps until the cursor moves / a click

    const fit = () => {
      // font size: the word at its resting proportions fills the box's width
      const w = box.clientWidth, h = box.clientHeight;
      if (!w) return;
      const probe = 100;
      title.style.transform = ""; // measure unstretched
      title.style.fontSize = probe + "px";
      spansRef.current.forEach((s) => {
        if (s) s.style.fontVariationSettings = `'wght' ${(AXES.wghtMin + AXES.wghtMax) / 2}, 'wdth' ${(AXES.wdthMin + AXES.wdthMax) / 2}`;
      });
      title.style.display = "inline-flex";
      title.style.width = "auto";
      const natural = title.getBoundingClientRect().width / (title.getBoundingClientRect().width / title.offsetWidth || 1) || 1;
      title.style.width = "100%";
      title.style.display = flex ? "flex" : "block";
      size = Math.max(minFontSize, (probe * w * 0.86) / natural); // headroom: swollen letters must still fit
      title.style.fontSize = size + "px";
      title.style.lineHeight = "1";
      if (scale) {
        const th = title.offsetHeight || 1; // layout height (ignores the page's own scaling)
        title.style.transform = `scaleY(${(h * fill) / th})`;
        title.style.transformOrigin = "center center";
      } else title.style.transform = "";
    };

    const onMove = (e) => {
      target.x = e.clientX;
      target.y = e.clientY;
      lastMove = performance.now();
      if (cur.x < -1e4) (cur.x = target.x), (cur.y = target.y);
      wakeUp();
    };
    const onDown = (e) => {
      if (!clickRipple) return;
      // listened for on the window (not the box) so stacked copies of the word all ripple together
      const b = box.getBoundingClientRect();
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) return;
      ripples.push({ x: e.clientX, y: e.clientY, t0: performance.now() });
      if (ripples.length > 4) ripples.shift();
      wakeUp();
    };
    const wakeUp = () => {
      settled = false;
      if (visible && !raf && !reduce && !disposed) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    const frame = (now) => {
      raf = 0;
      if (disposed) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const k = 1 - Math.pow(Math.max(0.02, Math.min(0.98, smoothing * 0.95)), dt * 60 * 0.35);
      cur.x += (target.x - cur.x) * k;
      cur.y += (target.y - cur.y) * k;
      const br = box.getBoundingClientRect();
      const maxDist = Math.max(1, br.width * radius);
      // idle: the wave takes over when the cursor has been still / away for a moment
      const near = target.x > br.left - maxDist && target.x < br.right + maxDist && target.y > br.top - maxDist && target.y < br.bottom + maxDist;
      const wantIdle = idle === "wave" && (!near || now - lastMove > 2500) ? 1 : 0;
      idleAmt += (wantIdle - idleAmt) * Math.min(1, dt * 1.5);
      const t = now / 1000;
      let wrote = false;
      spansRef.current.forEach((s, i) => {
        if (!s) return;
        const r = s.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const d = Math.hypot(cur.x - cx, cur.y - cy);
        let p = Math.max(0, 1 - d / maxDist);
        p = p * p * (3 - 2 * p);
        p *= 1 - idleAmt * 0.85;
        if (idleAmt > 0.001) {
          const wv = 0.5 + 0.5 * Math.sin(t * 1.6 * idleSpeed - i * 0.75);
          p = Math.max(p, wv * wv * 0.75 * idleAmt);
        }
        for (const rp of ripples) {
          const age = (now - rp.t0) / 1000;
          if (age > 1.4) continue;
          const ring = age * br.width * 0.9;
          const dd = Math.hypot(rp.x - cx, rp.y - cy) - ring;
          p = Math.max(p, Math.exp(-(dd * dd) / (2 * (br.width * 0.06) ** 2)) * (1 - age / 1.4));
        }
        const wg = weight ? AXES.wghtMin + (AXES.wghtMax - AXES.wghtMin) * p : 400;
        const wd = width ? AXES.wdthMin + (AXES.wdthMax - AXES.wdthMin) * p : 100;
        const vs = `'wght' ${wg.toFixed(0)}, 'wdth' ${wd.toFixed(1)}`;
        const tr = italic ? `skewX(${(-AXES.slant * p).toFixed(2)}deg)` : "";
        const op = alpha ? (0.15 + 0.85 * p).toFixed(3) : "";
        // only real changes are written: each write re-lays the text out
        const was = lastStyle[i] || (lastStyle[i] = {});
        if (was.vs !== vs) {
          s.style.fontVariationSettings = was.vs = vs;
          wrote = true;
        }
        if (was.tr !== tr) {
          s.style.transform = was.tr = tr;
          wrote = true;
        }
        if (was.op !== op) {
          s.style.opacity = was.op = op;
          wrote = true;
        }
      });
      while (ripples.length && now - ripples[0].t0 > 1400) ripples.shift();
      // asleep once the cursor has caught up, no ripple is running and no idle wave is wanted
      settled = !wrote && !ripples.length && idleAmt < 0.001 && wantIdle === 0 && Math.abs(target.x - cur.x) < 0.5 && Math.abs(target.y - cur.y) < 0.5;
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
      wakeUp(); // letters moved: let them settle again
    });
    ro.observe(box);
    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible && !raf && !reduce) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(box);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [text, flex, alpha, width, weight, italic, radius, smoothing, idle, idleSpeed, clickRipple, minFontSize, scale, fill]);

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
          fontFamily: `"${FAMILY}", sans-serif`,
          fontWeight: 400,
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
            style={{ display: "inline-block", fontVariationSettings: `'wght' ${AXES.wghtMin}, 'wdth' ${AXES.wdthMin}`, willChange: "font-variation-settings, transform" }}
          >
            {ch === " " ? "\u00A0" : ch}
          </span>
        ))}
      </h2>
    </div>
  );
}
