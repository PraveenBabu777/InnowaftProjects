import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./ProjectsSection.css";
import { LOGO_VIEWBOX, LOGO_PATH } from "./innowaftLogo";
import MenuButton from "./MenuButton";
import MenuPanel from "./MenuPanel";
import ThemeToggle from "../../theme/ThemeToggle";
import SoundToggle from "../../audio/SoundToggle";
import { currentPage, goToPage } from "../../router/useRoute";
import { useViewport, headerScale } from "../../layout/viewport";

/* The site header (Innowaft logo · sound · theme · Menu), shared by every page: the home
   page renders it inside the hero section, project pages render it on their own.
   Moved here unchanged from ProjectsSection.jsx (same classes, so the same styles,
   theme switch and entrance apply). `scale` follows the 1440px artboard; when not
   given (project pages) it is measured from the header's own width. */

const ARTBOARD_W = 1440;
const HEADER_H = 86; // header row height on the 1440px artboard (toggles at top 29 + 28 tall + 29)
const HEADER_SHOW_ZONE = 80; // px from the top where the header is always shown
const HEADER_DELTA = 6; // px of scroll movement before it reacts (ignores jitter)

/* Header logo. On hover the EXPERIENCE gradient shows ONLY around the cursor: a soft
   spotlight (SVG mask) that follows the pointer across the letters. */
const LOGO_SPOT_RADIUS = 55; // in logo units (the logo is ~60 units tall) ≈ 22px on screen

// Logo click: on Home, smooth scroll back to the top (instant with reduced motion);
// on any other page, go to Home through the loading screen (pageLoader.js).
function goHome(e) {
  e.preventDefault();
  if (currentPage() !== "home") {
    goToPage("home");
    return;
  }
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, left: 0, behavior: reduce ? "auto" : "smooth" });
}

/* The logo's visible letters: pure black over a light background, pure white over a dark
   one, per pixel (so it flips mid-word where the page under it changes). Same trick as
   the footer text: four stacked copies, each blending with everything under it
   (saturation → grey, burn + dodge → black/white, difference with white → flipped).
   They're fixed layers portalled to <body>, because blending can't see past the
   .projects stacking context the header lives in. They sit just under .projects, so
   the header's own logo (letters transparent; link, focus ring and hover gradient kept)
   stays on top, and the open menu still covers them. */
const INK_LAYERS = ["sat", "burn", "dodge", "top"];

function LogoInk({ hidden, atTop, height, artboardStyle }) {
  return createPortal(
    INK_LAYERS.map((kind) => (
      <header
        key={kind}
        className={`projects__header projects__header--ink projects__header--ink-${kind}${hidden ? " is-hidden" : ""}${atTop ? " is-at-top" : ""}`}
        style={{ height }}
        aria-hidden="true"
        inert
      >
        <div className="projects__artboard" style={artboardStyle}>
          <p className="projects__brand">
            <svg className="projects__brand-logo" viewBox={LOGO_VIEWBOX} focusable="false">
              <path d={LOGO_PATH} fillRule="evenodd" />
            </svg>
          </p>
        </div>
      </header>
    )),
    document.body,
  );
}

function InnowaftLogo() {
  const svgRef = useRef(null);
  const spotRef = useRef(null);
  const move = (e) => {
    const svg = svgRef.current, spot = spotRef.current;
    const m = svg?.getScreenCTM();
    if (!m || !spot) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); // screen → logo units
    spot.setAttribute("cx", p.x.toFixed(1));
    spot.setAttribute("cy", p.y.toFixed(1));
  };
  return (
    <p className="projects__brand" onPointerEnter={move} onPointerMove={move}>
      <a href="#top" className="projects__brand-link" aria-label="Innowaft, back to the top" onClick={goHome}>
      <svg ref={svgRef} className="projects__brand-logo" viewBox={LOGO_VIEWBOX} aria-hidden="true" focusable="false">
        <defs>
          {/* the EXPERIENCE colours, across the whole word */}
          <linearGradient id="innowaft-logo-gradient" gradientUnits="objectBoundingBox" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#A00000" />
            <stop offset="0.28" stopColor="#AA0272" />
            <stop offset="0.61" stopColor="#B64000" />
            <stop offset="0.9" stopColor="#0E005B" />
          </linearGradient>
          {/* soft-edged spotlight */}
          <radialGradient id="innowaft-spot-fade">
            <stop offset="0" stopColor="#fff" />
            <stop offset="0.5" stopColor="#fff" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <mask id="innowaft-spot" maskUnits="userSpaceOnUse" x="-500" y="-500" width="1500" height="1100">
            <circle ref={spotRef} cx="-999" cy="-999" r={LOGO_SPOT_RADIUS} fill="url(#innowaft-spot-fade)" />
          </mask>
        </defs>
        <path className="projects__brand-solid" d={LOGO_PATH} fillRule="evenodd" />
        <path
          className="projects__brand-grad"
          d={LOGO_PATH}
          fillRule="evenodd"
          fill="url(#innowaft-logo-gradient)"
          mask="url(#innowaft-spot)"
        />
      </svg>
      </a>
    </p>
  );
}

export default function SiteHeader() {
  const headerRef = useRef(null);
  // follows the 1440px artboard on desktop, but stays readable and tappable on small
  // screens: below the artboard scale the row is widened to the screen, so the logo and
  // the toggles keep to the edges at a comfortable size
  const vp = useViewport();
  const scale = headerScale(vp);
  const rowW = vp.scale >= 1 ? ARTBOARD_W : vp.w / scale;

  // Sound toggle sits directly beside the theme toggle (which stays exactly where it is):
  // its right edge follows the theme toggle's width (Light/Dark labels differ in width).
  const artboardRef = useRef(null);
  // Right to left: Menu (at the edge) · theme toggle · sound toggle, 8px apart.
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const [soundRight, setSoundRight] = useState(null);
  const [themeRight, setThemeRight] = useState(null);
  useEffect(() => {
    const t = artboardRef.current?.querySelector(".projects__theme-toggle");
    const m = artboardRef.current?.querySelector(".projects__menu-button");
    const s = artboardRef.current?.querySelector(".projects__sound-toggle");
    if (!t || !m || !s) return;
    const update = () => {
      const tr = 20 + m.offsetWidth + 8;
      setThemeRight(tr);
      const sr = tr + t.offsetWidth + 8;
      setSoundRight(sr);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(t);
    ro.observe(m);
    ro.observe(s);
    return () => ro.disconnect();
  }, []);

  // Header: fixed to the top; slides away while scrolling down, comes back when scrolling up
  const [headerHidden, setHeaderHidden] = useState(false);
  const [headerAtTop, setHeaderAtTop] = useState(true);
  useEffect(() => {
    let lastY = window.scrollY, raf = 0;
    const update = () => {
      raf = 0;
      const y = Math.max(0, window.scrollY);
      const dy = y - lastY;
      if (y <= HEADER_SHOW_ZONE) setHeaderHidden(false); // always visible near the top
      else if (dy > HEADER_DELTA) setHeaderHidden(true); // scrolling down
      else if (dy < -HEADER_DELTA) setHeaderHidden(false); // scrolling up
      if (Math.abs(dy) > HEADER_DELTA || y <= HEADER_SHOW_ZONE) lastY = y;
      setHeaderAtTop(y <= 2);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const artboardStyle = { width: rowW, transform: `translateX(-50%) scale(${scale})` };

  return (
    <>
      <LogoInk hidden={headerHidden} atTop={headerAtTop} height={HEADER_H * scale} artboardStyle={artboardStyle} />
      <header
        ref={headerRef}
        className={`projects__header${headerHidden ? " is-hidden" : ""}${headerAtTop ? " is-at-top" : ""}`}
        style={{ height: HEADER_H * scale }}
      >
      <div
        ref={artboardRef}
        className="projects__artboard"
        style={artboardStyle}
      >
        <InnowaftLogo />
        <MenuButton className="projects__menu-button" open={menuOpen} onClick={() => setMenuOpen((v) => !v)} />
        <ThemeToggle
          className="projects__theme-toggle"
          style={themeRight == null ? { visibility: "hidden" } : { right: themeRight }}
        />
        <SoundToggle
          className="projects__sound-toggle"
          style={soundRight == null ? { visibility: "hidden" } : { right: soundRight }}
        />
      </div>
      </header>
      {/* page blur behind the open menu (under the header, so it stays sharp and clickable) */}
      <div className={`site-menu-backdrop${menuOpen ? " is-open" : ""}`} aria-hidden="true" />
      <MenuPanel open={menuOpen} onClose={closeMenu} buttonSelector=".projects__menu-button" />

    </>
  );
}
