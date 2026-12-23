import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { projects } from "../../data/portfolioData";
import { clearSmoke } from "../../../effects/smokeRise";
import { CINEMATIC, smokeTween, useReveals } from "../../hooks/useReveals";
import { reducedMotion } from "../../utils/quality";
import { Heading } from "./Section";

const N = projects.items.length, PER = 0.95; // screens of scroll per project

/* Large screens: one project at a time, each rising out of smoke over the last with the scroll while the
   camera circles the summit. Small screens and reduced motion: a plain list. */
export default function Projects({ enabled, goTo, index }) {
  const ref = useRef(null), [current, setCurrent] = useState(0);
  useReveals(ref, { enabled });

  useEffect(() => {
    const el = ref.current;
    if (!enabled || reducedMotion()) return undefined;
    const mm = gsap.matchMedia(el);
    mm.add(CINEMATIC, () => {
      const panels = gsap.utils.toArray(".project", el);
      let shown = 0;
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: el, start: "top top", end: "bottom bottom", scrub: true, onUpdate: ({ progress }) => { const i = Math.min(N - 1, Math.floor(progress * N)); if (i !== shown) setCurrent((shown = i)); } },
      });
      panels.forEach((p, i) => {
        const media = p.querySelector(".project__media"), img = p.querySelector("img"), text = p.querySelectorAll(".project__text > *");
        if (i) {
          tl.set(p, { visibility: "visible" }, i - 0.22);
          tl.add(smokeTween(media, { duration: 0.42 }), i - 0.22);
          tl.fromTo(img, { yPercent: 14, scale: 1.12 }, { yPercent: 0, scale: 1, duration: 0.5, ease: "power1.out" }, i - 0.22);
          tl.add(smokeTween(p.querySelector(".project__text"), { duration: 0.24 }), i - 0.02);
        } else gsap.set(p, { visibility: "visible" });
        if (i < N - 1) {
          tl.to(text, { opacity: 0, y: -26, duration: 0.14, stagger: 0.012, ease: "power1.in" }, i + 0.76);
          tl.to(img, { yPercent: -8, duration: 0.4, ease: "power1.in" }, i + 0.78);
          tl.set(p, { visibility: "hidden" }, i + 1.19);
        }
      });
      tl.to({}, { duration: 0.001 }, N);
      return () => { panels.forEach((p) => p.querySelectorAll(".project__media, .project__text").forEach(clearSmoke)); setCurrent(0); };
    });
    return () => mm.revert();
  }, [enabled]);

  const jump = (i) => goTo(index, { offset: ((ref.current.offsetHeight - innerHeight) * (i + 0.45)) / N });
  return (
    <section ref={ref} id="achievements" className="section section--achievements" aria-label="Our work" style={{ "--screens": 1 + N * PER }}>
      <div className="section__inner">
        <div className="projects-head">
          <Heading title={projects.title}>{projects.label}</Heading>
          <ol className="projects-index" data-r>
            {projects.items.map((p, i) => <li key={p.id}><button type="button" aria-current={i === current || undefined} onClick={() => jump(i)}>{p.title}</button></li>)}
          </ol>
        </div>
        <div className="projects-stage" data-r>
          {projects.items.map((p) => (
            <article key={p.id} className="project">
              <div className="project__media"><img src={p.image} alt={p.alt} width="2200" height="1467" loading="lazy" decoding="async" /></div>
              <div className="project__text">
                <h3>{p.title}</h3>
                <p className="project__meta">{p.category}<span>{p.platforms}</span></p>
                <p>{p.description}</p>
                <a className="link" href={p.href} aria-label={`${projects.cta}: ${p.title}`}>{projects.cta}</a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
