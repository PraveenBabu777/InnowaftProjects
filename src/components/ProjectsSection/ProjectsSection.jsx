import { useEffect, useMemo, useRef } from "react";
import { useViewport, headerScale } from "../../layout/viewport";
import "./ProjectsSection.css";
// WE CRAFT [word]: the rotating words, in order (loops forever). Shown as plain Montserrat
// ExtraBold text (RotatingWord.jsx); the box is as wide as the widest word (EXPERIENCES, 1374px).
const HERO_WORDS_V3 = [
  { text: "EXPERIENCES" },
  { text: "INTERFACES" },
  { text: "SYSTEMS" },
  { text: "SOLUTIONS" },
  { text: "PRODUCTS" },
];
const WORD_BOX_W_V3 = 1374;
const WORD_H_V3 = 138;

import RotatingWord from "./RotatingWord";
import SiteHeader from "./SiteHeader";
import FluidTextLayer from "./FluidTextLayer";
import { heroPin, SMOKE_END, smokeAmount } from "../fluid/heroSmoke";


// Hero height. Was 1206 (Figma, incl. the old carousel); reduced so the projects
// section starts higher. Lower = projects closer to the headline.
const ARTBOARD_H = 965; // stacked headline bottom-left, paragraph top-right (845 frame + 120px more room before the projects)
// (the V1 and V2 hero layouts were removed; V3 is the only one. Its CSS keeps the
// .projects--v3 class so the styles are unchanged.)

/* Headline block on the artboard: WE CRAFT (cap 116px) + the rotating word (top 141, 138 tall) */
const HEADLINE_H = 279;
const HEADLINE_INK_L = 22; // where WE CRAFT's ink starts inside the block (artboard px)
const HEADLINE_INK_W = 1377; // ink width: x 22 → the end of EXPERIENCES (25 + 1374)

/* Hero layout. Desktop: the 1440 × 965 artboard, scaled (unchanged design), with the
   paragraph kept at a readable size when scaled down a lot. Compact (phones, small tablets,
   short screens): the hero fills the screen — the paragraph under the header, WE CRAFT +
   the word at the bottom-left — with the headline as wide as the screen's margins allow. */
function heroLayout(vp) {
  const hs = headerScale(vp);
  const margin = Math.round(20 * hs); // the header's own side margin, so everything lines up
  if (!vp.compact) {
    const s = vp.scale;
    const copy = 16 * s < 14 ? { fontSize: 14 / s, lineHeight: `${(14 / s) * 1.32}px`, width: Math.max(500, 360 / s) } : null;
    // WE CRAFT + the word sit at the bottom of the first screen (bottom-aligned to the
    // viewport, whatever its height), never above the paragraph's bottom.
    const copyF = copy ? copy.fontSize : 16;
    const copyW = copy ? copy.width : 500;
    const copyLines = Math.ceil((205 * copyF * 0.5) / copyW) + 0.5;
    const minTop = 160 + copyLines * copyF * 1.32 + 40; // paragraph bottom + 40 (artboard px)
    const bottomPad = Math.max(32, vp.h * 0.07) / s; // breathing room above the fold
    const top = Math.max(minTop, vp.h / s - bottomPad - HEADLINE_H);
    // keep the original 285px of room between the headline and the projects
    const height = (top + HEADLINE_H + (ARTBOARD_H - 401 - HEADLINE_H)) * s;
    return { compact: false, s, height, artboard: { height: height / s }, headline: { top }, copy };
  }
  const headerH = 86 * hs;
  const landscape = !vp.portrait;
  const fontPx = landscape ? 14 : vp.w < 400 ? 15 : 16;
  const copyW = landscape ? Math.min(420, vp.w * 0.46) : Math.min(560, vp.w - 2 * margin);
  const lines = Math.ceil(205 / (copyW / (fontPx * 0.5))) + 0.5; // ~205 characters of copy
  const copyTop = headerH + (landscape ? 8 : 24);
  const copyBottom = copyTop + lines * fontPx * 1.5;
  const gap = landscape ? 16 : 32;
  const bottomPad = landscape ? 24 : Math.max(32, vp.h * 0.06);
  // as wide as the margins allow; on short (landscape) screens a little smaller, so the
  // paragraph, WE CRAFT and the word all fit on the first screen
  const sWide = Math.min(1, (vp.w - 2 * margin) / HEADLINE_INK_W);
  const sFit = (vp.h - copyBottom - gap - bottomPad) / HEADLINE_H;
  const s = Math.max(sWide * 0.72, Math.min(sWide, sFit));
  const headlineH = HEADLINE_H * s;
  // fill the screen, but never squeeze the headline into the paragraph
  const height = Math.round(Math.max(vp.h, copyBottom + gap + headlineH + bottomPad));
  return {
    compact: true,
    s,
    height,
    artboard: { width: vp.w / s, height: height / s },
    headline: { left: margin / s - HEADLINE_INK_L, top: (height - bottomPad - headlineH) / s },
    copy: {
      top: copyTop / s,
      width: copyW / s,
      fontSize: fontPx / s,
      lineHeight: `${(fontPx * 1.5) / s}px`,
      ...(landscape
        ? { left: "auto", right: margin / s, textAlign: "right" }
        : { left: margin / s, right: "auto", textAlign: "left" }),
    },
  };
}

export default function ProjectsSection() {
  const sectionRef = useRef(null);
  const vp = useViewport();
  const L = heroLayout(vp);
  const scale = L.s;
  const headlineRef = useRef(null);
  const weWorkRef = useRef(null);
  const weWorkTargets = useMemo(() => [weWorkRef], []);
  const copyRightRef = useRef(null);
  const copyRightTargets = useMemo(() => [copyRightRef], []);
  // The text is held in place with native position: sticky (moves in sync with
  // the browser's scrolling, no lag/jitter) while it dissolves like smoke.
  const pinRef = useRef(null);
  useEffect(() => {
    heroPin.el = pinRef.current; // the WebGL layers lock the smoke pattern to this box
    return () => {
      heroPin.el = null;
    };
  }, []);


  // On phones/compact screens the projects start only after the heading and paragraph have
  // fully dissolved (the sticky pin scrolls SMOKE_END px first), so they never overlap it.
  const sectionH = L.compact ? L.height + SMOKE_END : L.height;

  return (
    <section
      ref={sectionRef}
      className={`projects projects--v3${L.compact ? " projects--compact" : ""}`}
      style={{ height: sectionH }}
      aria-labelledby="projects-heading"
    >
      <SiteHeader />

      {/* Sticky track: the text stays put for SMOKE_END px of scrolling while it dissolves */}
      <div className="projects__pin-track" style={{ height: L.height + SMOKE_END }}>
        <div className="projects__pin" ref={pinRef} data-scale={scale} style={{ height: L.height }}>
          <div
            className="projects__artboard"
            style={{ ...L.artboard, transform: `translateX(-50%) scale(${scale})` }}
          >
        <div className="projects__intro">
          <h2 id="projects-heading" className="projects__headline" ref={headlineRef} style={L.headline || undefined}>
            {/* Read in the right order by screen readers */}
            <span className="visually-hidden">We craft experiences, interfaces, systems, solutions and products</span>

            {/* Visual layers, bottom to top (as in Figma) */}
            <RotatingWord
              className="projects__experience"
              words={HERO_WORDS_V3}
              width={WORD_BOX_W_V3}
              height={WORD_H_V3}
              introDelay={0.25}
            />
            {/* each line has its own warped copy that moves with the background fluid */}
            <span ref={weWorkRef} className="projects__line projects__line--we-work" aria-hidden="true">
              {"WE CRAFT"}
              <FluidTextLayer containerRef={weWorkRef} targets={weWorkTargets} smokeDelay={0} introDelay={0} introDuration={1.1} />
            </span>
          </h2>

          <p className="projects__copy" ref={copyRightRef} style={L.copy || undefined}>
            {"Explore a collection of digital products, platforms, and immersive experiences where thoughtful design and technology come together to solve complex problems and create meaningful impact."}
            <FluidTextLayer containerRef={copyRightRef} targets={copyRightTargets} smokeDelay={0.08} introDelay={0.6} introDuration={1.6} />
          </p>
        </div>
          </div>
        </div>
      </div>
    </section>
  );
}
