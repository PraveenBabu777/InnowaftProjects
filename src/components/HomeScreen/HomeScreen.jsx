import { useMemo, useRef } from "react";
import { useViewport } from "../../layout/viewport";
import FluidTextLayer from "../ProjectsSection/FluidTextLayer";
import "./HomeScreen.css";

/* Home screen (Figma "Projects Section" frame, 1440 x 845): the screen that opens after the
   loading and sound-choice screens. A huge grey "UN COMMON." with the red script "Design's"
   laid over it, and the tagline at the bottom left. The shared header (logo, music, theme,
   menu) is rendered by App. The project list is a separate screen (#projects), opened from
   the menu. Every size below is the Figma pixel value times --s (viewport width / 1440).
   Each text has a warped copy (FluidTextLayer) that moves with the cursor's liquid, like the
   headline on the projects screen. */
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
  return (
    <main className="home-screen" style={{ height: vp.h, "--s": s }}>
      <div className="home-screen__stage">
        <h1 ref={headRef} className="home-screen__headline" aria-label="Uncommon Design’s.">
          <span ref={unRef} className="home-screen__un" aria-hidden="true">UN</span>
          <span className="home-screen__common" aria-hidden="true">
            <span ref={commonRef}>COMMON</span>
            <span ref={dotRef} className="home-screen__dot">.</span>
          </span>
          <FluidTextLayer containerRef={headRef} targets={headTargets} introDelay={0.1} introDuration={1.2} />
        </h1>
        <span ref={scriptRef} className="home-screen__script" aria-hidden="true">
          Design’s
          <FluidTextLayer containerRef={scriptRef} targets={scriptTargets} introDelay={0.5} introDuration={1.4} />
        </span>
      </div>
      <p className="home-screen__tagline">
        We imagine, design and engineer digital experiences that move businesses beyond the ordinary.
      </p>
    </main>
  );
}
