import { useEffect, useRef, useState } from "react";
import "./SiteFooter.css";
import { createSmokeField, themeInverse } from "../../theme/theme";
import TextPressure from "./TextPressure";
import BlurLetters from "./BlurLetters";
import { useViewport } from "../../layout/viewport";

/* Site footer — Figma "Frame 130" (1440 × 722): four centred columns (Location,
   Contact, Links, Socials), 54px apart, then a 1440 × 514 image.
   It is the inverse of the page theme (dark on the light site, light on the dark
   one) and is uncovered from underneath, surface and all, as the page is scrolled
   to the bottom: the theme toggle's own smoke (theme.js →
   createSmokeField) rises from the bottom edge of the screen, in step with the scroll. */

const ARTBOARD_W = 1440;
const TOP_SPACE = 220; // px above the columns (artboard px): room for the smoky top edge
const DATA_H = 186; // Figma: the columns' row (measured at run time: it wraps on small screens)
const FRAME_GAP = 22; // columns → wordmark
const IMAGE_H = 514; // wordmark area as designed …
const IMAGE_MIN_H = 240; // … squeezed down to this on short screens, so the whole footer fits
const NUDGE_DOWN = 40; // columns sit this much lower (artboard px), taken from the wordmark area

const COLUMNS = [
  { label: "LOCATION", items: [{ text: "Door Number 78-11-31, Second-floor, Revenue Ward Number 31, Syamala Nagar, Rajahmundry, 533101, Andhra Pradesh, India.", block: true }] },
  { label: "CONTACT", items: [{ text: "contact@innowaft.com", href: "mailto:contact@innowaft.com" }, { text: "+91 98488 97776", href: "tel:+919848897776" }] },
  { label: "LINKS", items: [{ text: "About", href: "https://innowaft.com/about" }, { text: "Careers", href: "https://innowaft.com/careers" }, { text: "Contact", href: "mailto:contact@innowaft.com" }] },
  { label: "SOCIALS", items: [{ text: "Linkedin", href: "https://www.linkedin.com/company/innowaft" }, { text: "Instagram", href: "https://www.instagram.com/innowaft" }, { text: "Facebook", href: "https://www.facebook.com/innowaft" }, { text: "X", href: "https://x.com/innowaft" }] },
];

/* Footer layout in real pixels, from the Figma frame at 1440px: on wider screens it is
   exactly the design; narrower, the type stays at its designed size while the spacing,
   the columns' width and the wordmark area shrink with the screen. Phones get the four
   columns stacked one under another. Everything must fit on one screen (the footer is fixed to the
   bottom), so on short screens the wordmark area gives up height first. */
/* The screen's height with the phone browser's toolbar hidden (as it is once the page
   is scrolled to the end): CSS 100lvh. Falls back to the given height. */
function screenH(h) {
  if (typeof document === "undefined" || !document.body) return h;
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:100lvh;visibility:hidden;pointer-events:none";
  document.body.appendChild(probe);
  const lvh = probe.offsetHeight;
  probe.remove();
  return Math.max(h, lvh || 0);
}

function footerLayout(vp, dataH) {
  const k = Math.min(1, vp.w / ARTBOARD_W);
  const dataW = Math.min(1272, vp.w - 2 * Math.max(20, Math.min(84, vp.w * 0.058)));
  const twoRows = vp.w < 600 || (vp.portrait && vp.w < 900);
  const topSpace = Math.round(Math.min(TOP_SPACE * Math.max(k, 0.33), vp.h * 0.18));
  const imageFull = Math.round(IMAGE_H * Math.max(k, 0.3));
  const imageMin = Math.round(Math.min(IMAGE_MIN_H * Math.max(k, 0.3), vp.h * 0.2));
  const fullH = topSpace + dataH + FRAME_GAP + imageFull;
  let imageH = Math.round(Math.max(imageMin, imageFull - Math.max(0, fullH - vp.h)));
  // Never shorter than the screen: once scrolled to the end, the inverse band must cover
  // the whole wall (as on desktop), not sit on the page as a strip at the bottom with the
  // last project still showing above it (phones / tall portrait screens). The spare
  // height goes half to the smoky top, half to the wordmark area.
  let top = topSpace;
  const spare = screenH(vp.h) - (top + dataH + FRAME_GAP + imageH);
  if (spare > 0) {
    top += Math.round(spare / 2);
    imageH += spare - Math.round(spare / 2);
  }
  // move the columns a little further down; the wordmark area below gives up the same height
  const nudge = Math.min(Math.round(NUDGE_DOWN * Math.max(k, 0.5)), Math.max(0, imageH - imageMin));
  top += nudge;
  imageH -= nudge;
  return {
    w: vp.w,
    dataW,
    twoRows,
    colGap: Math.round(Math.max(twoRows ? 20 : 24, 54 * k)),
    topSpace: top,
    imageH,
    totalH: top + dataH + FRAME_GAP + imageH,
  };
}

/* The text is solid black or solid white — whichever is the opposite of what is behind
   each pixel (the band, or the relief the cursor uncovers). CSS has no "threshold"
   blend, so the content is drawn four times, stacked, each copy blending with what is
   under it: 1) grey + saturation → the backdrop under the glyphs turns grey;
   2) grey + color-burn and 3) light grey + color-dodge → that grey snaps to pure
   black (under 34%) or pure white (over 38%); 4) white + difference → flipped. Only the top copy
   is interactive / read out; the others are inert and hidden from assistive tech. */
const LAYERS = ["sat", "burn", "dodge", "top"];

const MASK_W = 400; // smoke mask resolution (stretched to the screen: higher = crisper edge)
const MASK_W_LITE = 200; // phones: the soft smoke looks the same, at a quarter of the work per frame
const SMOKE_EDGE = 1; // patch-edge softness vs the theme switch's smoke (1 = same soft smoke, lower = harder edges)
const FINAL_FRONT = 1.2; // where the smoke front stops: the top edge stays smoky (< span = fully solid)
const MASK_STEPS = 90; // pre-rendered reveal frames (~1.1% of the reveal each)

export default function SiteFooter() {
  const ref = useRef(null);
  // the columns' height, as laid out (the top, interactive copy)
  const [dataH, setDataH] = useState(DATA_H);
  useEffect(() => {
    const el = ref.current?.querySelector(".site-footer__fixed--top .site-footer__data");
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setDataH(Math.ceil(el.offsetHeight) || DATA_H));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const vp = useViewport();
  const F = footerLayout(vp, dataH);
  const totalH = F.totalH;
  const imageH = F.imageH;
  // Phones / touch tablets: one copy of the content instead of four. The three helper
  // copies only snap the text to pure black / white over the cursor-revealed relief
  // (there is no cursor on touch); on the plain band the top copy's difference blend
  // already gives white on dark and black on light. Four masked, blended, screen-sized
  // layers re-composited on every scroll frame were what made the reveal hang on phones.
  const lite = vp.compact && typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;
  const layerKinds = [...(lite ? ["top"] : LAYERS), "word"]; // "word": the INNOWAFT wordmark alone, un-blended, above everything

  // The footer stays put (fixed to the bottom of the screen) and is uncovered by the
  // theme toggle's smoke rising from the screen's bottom edge, in step with the scroll:
  // progress 0 when its place in the page reaches the bottom of the screen, 1 once that
  // place is fully on screen (then it sits exactly there). Scrolling back reverses it.
  // Even fully revealed, its top edge stays smoky.
  useEffect(() => {
    const el = ref.current, layers = el ? [...el.querySelectorAll(".site-footer__fixed")] : [];
    const layer = el?.querySelector(".site-footer__fixed--top"); // the top, interactive copy
    if (!el || !layer) return undefined;
    const setVis = (v) => layers.forEach((l) => (l.style.visibility = v));
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const w = lite ? MASK_W_LITE : MASK_W, h = Math.max(8, Math.round((w * totalH) / Math.max(1, F.w)));
    // The reveal's scroll distance, fixed for this layout. It used to be re-read from
    // innerHeight every frame, but on phones that changes while scrolling (the browser
    // toolbar hides / shows): each change threw away the pre-rendered frames, so the mask
    // was generated live (and PNG-encoded) on every frame — the reveal hung mid-scroll.
    const stableVh = screenH(vp.h);
    const field = createSmokeField(w, h, { soft: SMOKE_EDGE }); // the theme toggle's smoke, same soft look
    const c = document.createElement("canvas"); // the band's map for the background (WebGL)
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(w, h);
    const setMask = (url) => el.style.setProperty("--footer-mask", url); // shared by every copy

    // The reveal is pre-rendered once as MASK_STEPS frames (in small slices, as soon as the
    // footer exists): while scrolling, a frame is only PICKED, never generated. Making a
    // fresh mask image every frame for the four stacked copies of the content was what
    // made the reveal stutter. The background's band uses the very same frames, so the
    // text and the band it is printed on always match.
    const alphaAt = (out, front, H, reach) => {
      for (let y = 0, i = 0; y < h; y++) {
        const dist = Math.min(1, ((1 - (y + 0.5) / h) * H) / reach); // 0 at the screen's bottom edge
        for (let x = 0; x < w; x++, i++) out[i] = (field.alpha(i, front, 0, dist) * 255) | 0;
      }
    };
    let frames = null, framesKey = "", building = null, disposed = false;
    const build = (H, reach) => {
      const key = `${H}|${reach}`;
      if (framesKey === key || building === key) return;
      building = key;
      const list = [];
      const tmp = document.createElement("canvas");
      tmp.width = w;
      tmp.height = h;
      const tctx = tmp.getContext("2d");
      const timg = tctx.createImageData(w, h);
      let s = 0;
      // small slices (≤ ~8 ms each) between frames, so scrolling never waits for it
      // (idle callbacks would rarely come: the animated WebGL layers keep the page busy)
      const later = (fn) => setTimeout(fn, 16);
      const work = () => {
        if (disposed || building !== key) return;
        const t0 = performance.now();
        do {
          const a = new Uint8Array(w * h);
          alphaAt(a, (s / MASK_STEPS) * FINAL_FRONT, H, reach);
          const d = timg.data;
          for (let i = 0, q = 0; i < a.length; i++, q += 4) {
            d[q] = d[q + 1] = d[q + 2] = 255;
            d[q + 3] = a[i];
          }
          tctx.putImageData(timg, 0, 0);
          const url = tmp.toDataURL();
          const im = new Image(); // decode once now (warms the cache; not kept, to save memory)
          im.src = url;
          im.decode?.().catch(() => {});
          list.push({ a, url });
          s++;
        } while (s <= MASK_STEPS && performance.now() - t0 < 8);
        if (s <= MASK_STEPS) later(work);
        else {
          frames = list;
          framesKey = key;
          building = null;
          last = -1; // re-apply with the finished frames
          kick();
        }
      };
      later(work);
    };

    let raf = 0, visible = false, last = -1;
    const show = (stepOrFront, H, reach) => {
      // frame ready: pick it; not yet (first moments only): draw this one live
      let a, url;
      if (frames) {
        if (stepOrFront === last) return false;
        last = stepOrFront;
        ({ a, url } = frames[stepOrFront]);
      } else {
        a = new Uint8Array(w * h);
        alphaAt(a, stepOrFront, H, reach);
      }
      const d = img.data;
      for (let i = 0, q = 0; i < a.length; i++, q += 4) {
        d[q] = d[q + 1] = d[q + 2] = 255;
        d[q + 3] = a[i];
      }
      ctx.putImageData(img, 0, 0);
      setMask(`url(${url || c.toDataURL()})`); // the footer's text / links
      return true;
    };
    // the fixed footer is the bottom H px of the screen; `reach` = scroll distance of the reveal
    const dims = () => {
      const r = el.getBoundingClientRect(), vh = window.innerHeight, H = Math.round(r.height);
      return { r, vh, H, reach: Math.max(1, Math.min(H, stableVh)) };
    };
    const frame = () => {
      raf = 0;
      const { r, vh, H, reach } = dims();
      const p = reduce ? 1 : Math.min(1, Math.max(0, (vh - r.top) / reach));
      if (framesKey !== `${H}|${reach}`) {
        frames = null; // size changed: old frames no longer fit
        build(H, reach);
      }
      const changed = frames ? show(Math.round(p * MASK_STEPS), H, reach) : show(p * FINAL_FRONT, H, reach);
      // …and the same smoke tells the background to draw this band in the inverse theme
      // (page colour + cursor reveal), so the footer is part of the wall, not a layer on it
      const wasOn = themeInverse.on, top = vh - H;
      if (changed || themeInverse.top !== top || themeInverse.height !== H || wasOn !== p > 0) {
        themeInverse.canvas = c;
        themeInverse.top = top;
        themeInverse.height = H;
        themeInverse.on = p > 0;
        themeInverse.version++;
        if (themeInverse.on && !wasOn) window.dispatchEvent(new Event("innowaft:redraw"));
      }
      setVis(p > 0 ? "visible" : "hidden");
      // the content's letter-by-letter reveal (like the hero heading) once most of the
      // footer is up; it hides again when scrolled well back (a little hysteresis)
      if (p >= 0.55) layers.forEach((l) => l.classList.add("is-in"));
      else if (p < 0.3) layers.forEach((l) => l.classList.remove("is-in"));
      layer.style.pointerEvents = p > 0.95 ? "auto" : "none"; // links usable once it is in
    };
    // only when something moved (scroll / resize): at rest nothing is redrawn
    const kick = () => {
      if (visible && !raf) raf = requestAnimationFrame(frame);
    };
    setVis("hidden"); // concealed until its place scrolls in
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      kick();
      if (!visible) {
        setVis("hidden");
        themeInverse.on = false;
        themeInverse.version++;
      }
    });
    io.observe(el);
    // pre-render the frames right away, so they are ready long before the footer is reached
    if (!reduce) {
      const { H, reach } = dims();
      if (H > 0) build(H, reach);
    }
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    return () => {
      disposed = true;
      themeInverse.on = false;
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalH, F.w, vp.h, lite]);

  return (
    <footer
      ref={ref}
      className={`site-footer${F.twoRows ? " site-footer--two-rows" : ""}`}
      style={{ height: totalH, "--footer-data-w": `${F.dataW}px`, "--footer-col-gap": `${F.colGap}px` }}
    >
      {/* fixed to the bottom of the screen; the page above scrolls, the footer stays put */}
      {layerKinds.map((kind) => {
        const top = kind === "top";
        const word = kind === "word";
        return (
      <div key={kind} className={`site-footer__fixed site-footer__fixed--${kind}`} style={{ height: totalH }} aria-hidden={top || word ? undefined : true} inert={top || word ? undefined : true}>
        <div className="site-footer__artboard" style={{ width: F.w, height: totalH, transform: "translateX(-50%)" }}>
          <div className="site-footer__frame" style={{ top: F.topSpace, width: F.w }}>
            <div className="site-footer__data">
              {COLUMNS.map((col, ci) => (
                <section key={col.label} className="site-footer__col" aria-label={col.label.toLowerCase()}>
                  {/* letter-by-letter blur reveal, column by column, label first */}
                  <h3 className="site-footer__label"><BlurLetters text={col.label} delay={ci * 0.12} /></h3>
                  {col.items.length === 1 && col.items[0].block ? (
                    <p className="site-footer__text"><BlurLetters text={col.items[0].text} delay={ci * 0.12 + 0.18} step={0.006} /></p>
                  ) : (
                    <ul className="site-footer__list">
                      {col.items.map((it, ii) => (
                        <li key={it.text}>
                          <a className="site-footer__link" href={it.href} {...(it.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}><BlurLetters text={it.text} delay={ci * 0.12 + 0.18 + ii * 0.08} /></a>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>
            {/* the 1440 × 514 image slot: the INNOWAFT wordmark as pressure-sensitive type */}
            <div className="site-footer__image" style={{ height: imageH, width: F.w, padding: `0 ${(F.w - F.dataW) / 2}px` }}>
              <TextPressure
                text="INNOWAFT"
                flex
                alpha={false}
                stroke={false}
                width
                weight
                textColor="var(--footer-text)"
                minFontSize={24}
              />
            </div>
          </div>
        </div>
      </div>
        );
      })}
    </footer>
  );
}
