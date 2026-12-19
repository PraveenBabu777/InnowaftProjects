import { useEffect, useRef } from "react";
import { whenRevealed } from "../../loading/readiness";
import { MACAW_CONFIG } from "./macawConfig";
import "./MacawPerch.css";

/* The 3D macaw that flies onto the Home headline (see macawStage.js).
 * Order of events: loading screen → site revealed (three.js + the model start downloading,
 * nothing before that competes with the loader) → "innowaft:entered" (entry screen gone,
 * the headline fades in, ~0.7 s, heroReveal.js) → startDelay → the bird flies in.
 * No WebGL or a failed download: nothing is shown and the headline is untouched. */
const HEADLINE_FADE = 0.7; // s, heroReveal's fade of .home-screen__headline

let enteredAt = typeof window !== "undefined" && window.__innowaftEntered ? performance.now() - 10000 : null;
if (typeof window !== "undefined" && enteredAt == null)
  window.addEventListener("innowaft:entered", () => (enteredAt = performance.now()), { once: true });

export default function MacawPerch({ headlineRef }) {
  const boxRef = useRef(null);
  useEffect(() => {
    let stage = null, cancelled = false, timer = 0;
    const reduce = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const debug = new URLSearchParams(window.location.search).get("macaw"); // dev: ?macaw=idle|settle|fly
    (async () => {
      await whenRevealed();
      if (cancelled) return;
      const mod = await import("./macawStage.js");
      if (cancelled || !mod.webglAvailable() || !boxRef.current || !headlineRef.current) return;
      await document.fonts?.ready;
      stage = await mod.createMacawStage({ container: boxRef.current, headline: headlineRef.current, reducedMotion: reduce });
      if (cancelled) return stage.dispose();
      if (import.meta.env.DEV) window.__macaw = stage;
      if (debug) return stage.debugPhase(debug);
      const startWhenEntered = () => {
        const due = enteredAt + (HEADLINE_FADE + MACAW_CONFIG.startDelay) * 1000;
        timer = setTimeout(() => stage.start(), Math.max(0, due - performance.now()));
      };
      if (enteredAt != null) startWhenEntered();
      else window.addEventListener("innowaft:entered", startWhenEntered, { once: true });
    })().catch((err) => console.warn("[macaw] not shown:", err));
    return () => {
      cancelled = true;
      clearTimeout(timer);
      stage?.dispose();
    };
  }, [headlineRef]);
  return <div ref={boxRef} className="macaw-stage" aria-hidden="true" />;
}
