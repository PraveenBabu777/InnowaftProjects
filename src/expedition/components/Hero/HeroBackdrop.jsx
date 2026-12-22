import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { company } from "../../data/portfolioData";
import { reducedMotion } from "../../utils/quality";
import SmokedWord from "./SmokedWord";

/* The hero's far layer: the page colour and the huge grey headline, BEHIND the 3D canvas. While
   the camera is at the first stop the canvas is see-through wherever there is sky (`paper` in
   data/mountainWaypoints.js), so the mountain really stands in front of these letters. Once the
   flight begins the sky closes over this layer. Every letter has its own clipped box for the
   entrance (App.jsx). The words are read out by the <h1> in PortfolioSections.jsx. */
export default function HeroBackdrop({ still }) {
  const word = useRef(null);
  useEffect(() => {
    if (still || reducedMotion()) return undefined;
    // leaves together with the script word (the section's own timeline, useReveals.js)
    const t = gsap.to(word.current, { opacity: 0, y: -70, ease: "power1.in", scrollTrigger: { trigger: "#summit", start: "bottom bottom", end: () => `+=${window.innerHeight * 0.36}`, scrub: true, invalidateOnRefresh: true } });
    return () => { t.scrollTrigger?.kill(); t.kill(); };
  }, [still]);
  useEffect(() => { // without the 3D scene nothing else says when the light hero has gone (CameraRig does otherwise)
    if (!still) return undefined;
    const root = document.documentElement, set = (on) => root.toggleAttribute("data-paper", on);
    const t = ScrollTrigger.create({ start: 0, end: () => window.innerHeight * 0.8, onToggle: (s) => set(s.isActive), onRefresh: (s) => set(s.progress < 1) });
    return () => t.kill();
  }, [still]);
  return (
    <div className={`hero-backdrop${still ? " is-still" : ""}`} aria-hidden="true">
      <p className="hero-word" ref={word}>
        {[...company.headline].map((ch, i) => <span key={i} className="hero-word__box"><span className="hero-word__letter">{ch}</span></span>)}
      </p>
      <SmokedWord />
      {still && <div className="hero-backdrop__mountain" />}
    </div>
  );
}
