import { useEffect, useRef } from "react";
import { onThemeChange, themePreview } from "../../../theme/theme";

/* The theme switch's smoke on the hero's far layer. The 3D canvas paints its own smoke, but the
   page colour and the grey letters are HTML behind it: wherever the smoke is, this canvas shows
   the two as they are in the other theme. Empty (and idle) the rest of the time. */
export default function SmokedWord() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current, box = el.parentElement, ctx = el.getContext("2d");
    let raf = 0;
    const draw = () => {
      raf = 0;
      const w = box.clientWidth, h = box.clientHeight, k = Math.min(2, devicePixelRatio || 1);
      if (!themePreview.on || !themePreview.canvas || !document.documentElement.hasAttribute("data-paper")) { el.width = el.height = 0; return; }
      if (el.width !== Math.round(w * k) || el.height !== Math.round(h * k)) { el.width = Math.round(w * k); el.height = Math.round(h * k); }
      el.setAttribute("data-theme-preview", themePreview.target); // its CSS colours are now the other theme's
      const css = getComputedStyle(el), word = box.querySelector(".hero-word"), type = getComputedStyle(word), size = parseFloat(type.fontSize);
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(themePreview.canvas, 0, 0, w, window.innerHeight);
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = css.getPropertyValue("--paper"); ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = css.color; ctx.globalAlpha = Number(type.opacity);
      ctx.font = `800 ${size}px Montserrat`; ctx.textBaseline = "alphabetic";
      for (const letter of word.querySelectorAll(".hero-word__letter")) {
        const r = letter.getBoundingClientRect();
        ctx.fillText(letter.textContent, r.left, r.top + size * 0.7385); // the baseline of a 0.76em line
      }
      raf = requestAnimationFrame(draw);
    };
    const off = onThemeChange(() => { if (!raf) draw(); });
    return () => { off(); cancelAnimationFrame(raf); };
  }, []);
  return <canvas ref={ref} width="0" height="0" className="hero-backdrop__smoke" />;
}
