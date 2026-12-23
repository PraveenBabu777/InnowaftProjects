import { useEffect, useMemo, useRef } from "react";
import FluidTextLayer from "../ProjectsSection/FluidTextLayer";
import WorkEarth, { cutO } from "./WorkEarth";
import { onOutroChange, workReveal } from "./homeOutro";

/* Second section of the Home screen (Figma "Projects Section" frame, 1440 x 845): the word WORK,
   centred. It lies in the hero's pinned screen and opens letter by letter with the scroll once
   the hero has closed (homeOutro.js); scrolling back up plays it backwards.
   Then its O alone turns into the Earth (WorkEarth.jsx); W, R and K never change. */
const workOutro = () => 1 - workReveal();

export default function HomeWork() {
  const sectionRef = useRef(null);
  const titleRef = useRef(null);
  const wordRef = useRef(null);
  const targets = useMemo(() => [wordRef], []);
  useEffect(() => {
    const update = () => {
      const p = workReveal();
      // parked below the screen until its turn: its WebGL layer then pauses
      sectionRef.current?.classList.toggle("is-open", p > 0);
      // the plain word (reduced motion / no WebGL) fades instead; hidden while the layer draws it
      if (wordRef.current) wordRef.current.style.opacity = p;
    };
    update();
    return onOutroChange(update);
  }, []);
  return (
    <section ref={sectionRef} className="home-work" aria-labelledby="home-work-title">
      <h2 ref={titleRef} id="home-work-title" className="home-work__title" aria-label="Work">
        <span ref={wordRef} className="home-work__word" aria-hidden="true">WORK</span>
        <FluidTextLayer containerRef={titleRef} targets={targets} introDuration={0.01} introSpan={0.55} introBlur={26} introDrift={0} introScale={0.05} outro={workOutro} mask={cutO} />
      </h2>
      <WorkEarth wordRef={wordRef} />
    </section>
  );
}
