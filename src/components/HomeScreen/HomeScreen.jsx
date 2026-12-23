import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useViewport } from "../../layout/viewport";
import FluidTextLayer from "../ProjectsSection/FluidTextLayer";
import { WRITE_END, WRITE_START, useScriptInk } from "./ScriptWriting";
import { OUTRO_SCROLL, SERVICES_GAP, onOutroChange, outroOf, setOutroViewport } from "./homeOutro";
import ServiceWorlds, { canShowWorlds } from "../ServiceWorlds/ServiceWorlds";
import ServicesBook, { BOOK_ENTER, canShowBook } from "../ServicesBook/ServicesBook";
import "./HomeScreen.css";

/* Home screen (Figma "Projects Section" frame, 1440 x 845): the screen that opens after the
   loading and sound-choice screens. A huge grey "UN COMMON." with the red script "Design's"
   laid over it, and the tagline at the bottom left. The shared header (logo, music, theme,
   menu) is rendered by App. The project list is a separate screen (#projects), opened from
   the menu. Every size below is the Figma pixel value times --s (viewport width / 1440).
   Each text has a warped copy (FluidTextLayer) that moves with the cursor's liquid, like the
   headline on the projects screen.
   Scrolling closes the screen: the hero stays pinned while the page scrolls OUTRO_SCROLL screens, and
   the opening plays backwards (homeOutro.js) — handwriting, tagline, then UNCOMMON.
   Then the services rise into view: four full-screen 3D worlds, one per service (ServiceWorlds).
   Last, the services book fades in over the final world and opens with the scroll (ServicesBook). */
const headOutro = () => outroOf(0, 1.8);
const scriptOutro = () => outroOf(WRITE_START, WRITE_END);
const taglineOutro = () => outroOf(0.9, 2.1);
export default function HomeScreen() {
  const vp = useViewport();
  const s = Math.min(vp.w / 1440, vp.h / 760); // fits any viewport, wide or short
  const headRef = useRef(null);
  const unRef = useRef(null);
  const commonRef = useRef(null);
  const dotRef = useRef(null);
  const scriptRef = useRef(null);
  const headTargets = useMemo(() => [unRef, commonRef, dotRef], []);
  const scriptTargets = useMemo(() => [scriptRef], []);
  const scriptInk = useScriptInk(scriptRef, s); // the handwriting: the warped copy shows only what is written
  const taglineRef = useRef(null);
  const taglineTargets = useMemo(() => [taglineRef], []);
  useEffect(() => setOutroViewport(vp.h), [vp.h]);
  // Without the WebGL copies (reduced motion / no WebGL) the plain texts fade out instead,
  // or they would stay under the second section.
  useEffect(() => {
    const parts = [[headRef, headOutro], [scriptRef, scriptOutro], [taglineRef, taglineOutro]];
    const update = () =>
      parts.forEach(([ref, closed]) => {
        const el = ref.current;
        if (!el) return;
        const drawn = el.querySelector(":scope > canvas.fluid-text-layer")?.style.visibility === "visible";
        const p = drawn ? 0 : closed();
        el.style.opacity = p > 0 ? 1 - p : "";
      });
    update();
    return onOutroChange(update);
  }, []);
  // false: no WebGL, the words are shown plainly
  const [worldsLive, setWorldsLive] = useState(canShowWorlds), [bookLive, setBookLive] = useState(canShowBook);
  const worldsFailed = useCallback(() => setWorldsLive(false), []), bookFailed = useCallback(() => setBookLive(false), []);
  const over = worldsLive && bookLive; // the book comes in on top of the last world
  return (
    <>
    <div className="home-scroll" style={{ height: vp.h * (1 + OUTRO_SCROLL + SERVICES_GAP) }}>
    <main className="home-screen" style={{ height: vp.h, "--s": s }}>
      <div className="home-screen__stage">
        <h1 ref={headRef} className="home-screen__headline" aria-label="Uncommon Design’s.">
          <span ref={unRef} className="home-screen__un" aria-hidden="true">UN</span>
          <span className="home-screen__common" aria-hidden="true">
            <span ref={commonRef}>COMMON</span>
            <span ref={dotRef} className="home-screen__dot">.</span>
          </span>
          {/* UNCOMMON: letter by letter (U N C O M M O N .), 0.125 s apart, each 0.8 s out of an 18px-ish
              blur, 105 % → 100 %, no drift; the whole word takes 1.8 s */}
          <FluidTextLayer containerRef={headRef} targets={headTargets} introDelay={0} introDuration={1.8} introSpan={0.444} introBlur={26} introDrift={0} introScale={0.05} outro={headOutro} />
        </h1>
        <span ref={scriptRef} className="home-screen__script" aria-hidden="true">
          Design’s
          <FluidTextLayer containerRef={scriptRef} targets={scriptTargets} introDelay={0} introDuration={0.01} mask={scriptInk} />
        </span>
      </div>
      <p ref={taglineRef} className="home-screen__tagline">
        We imagine, design and engineer digital experiences that move businesses beyond the ordinary.
        <FluidTextLayer containerRef={taglineRef} targets={taglineTargets} introDelay={0.9} introDuration={1.2} outro={taglineOutro} />
      </p>
    </main>
    </div>
    <ServiceWorlds vp={vp} live={worldsLive} onFail={worldsFailed} hold={over ? BOOK_ENTER : 0} />
    <ServicesBook vp={vp} live={bookLive} onFail={bookFailed} over={over} />
    </>
  );
}
