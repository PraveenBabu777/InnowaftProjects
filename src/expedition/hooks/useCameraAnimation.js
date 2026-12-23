import { useCallback, useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { journey } from "./journey";
import { reducedMotion } from "../utils/quality";
import { sections } from "../data/portfolioData";

gsap.registerPlugin(ScrollTrigger);

const sectionEls = () => sections.map((s) => document.getElementById(s.id));
const topOf = (el) => el.getBoundingClientRect().top + window.scrollY;

/* The one scroll controller.
 * Lenis smooths the real page scroll and runs on GSAP's clock (one loop, not two).
 * A single ScrollTrigger timeline spans the page and maps scroll → journey.c, section by
 * section, so direct jumps, scrolling back and resizing all land on the same camera. */
export function useCameraAnimation({ enabled, onSection }) {
  const lenis = useRef(null), jump = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    const calm = reducedMotion();
    if (!calm) {
      const l = (lenis.current = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9, anchors: false }));
      l.on("scroll", ScrollTrigger.update);
      const raf = (t) => l.raf(t * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
      l.cleanup = () => { gsap.ticker.remove(raf); l.destroy(); };
    }

    let tl, active = -1;
    const update = () => {
      const i = Math.min(sections.length - 1, Math.max(0, Math.floor((journey.c + 0.5) / 2)));
      if (i !== active) onSection((active = i));
      journey.lastActive = performance.now();
    };
    const build = () => {
      tl?.scrollTrigger?.kill(); tl?.kill();
      const vh = window.innerHeight, els = sectionEls(), end = document.documentElement.scrollHeight - vh;
      tl = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { start: 0, end: Math.max(1, end), scrub: true }, onUpdate: update });
      els.forEach((el, i) => {
        const top = i ? topOf(el) : 0, leave = Math.max(top + 1, top + el.offsetHeight - vh);
        const next = els[i + 1] && topOf(els[i + 1]);
        if (calm) { // no flying: one still view per section, changed at its edge
          tl.set(journey, { c: 2 * i + 0.5 }, i ? top - vh * 0.5 : 0);
          return;
        }
        const stop = next ? leave : Math.max(top + 1, end);
        tl.fromTo(journey, { c: 2 * i }, { c: 2 * i + 1, duration: stop - top, immediateRender: false }, top);
        if (next) tl.fromTo(journey, { c: 2 * i + 1 }, { c: 2 * i + 2, duration: next - leave, immediateRender: false }, leave);
      });
      ScrollTrigger.refresh();
      update();
    };
    build();
    journey.cut = true;

    let timer, seen = "";
    const ro = new ResizeObserver(() => {
      const key = `${document.documentElement.clientWidth}:${document.body.scrollHeight}`;
      if (key === seen) return;
      seen = key; clearTimeout(timer); timer = setTimeout(build, 150);
    });
    ro.observe(document.body);
    return () => { clearTimeout(timer); ro.disconnect(); tl?.scrollTrigger?.kill(); tl?.kill(); jump.current?.kill(); lenis.current?.cleanup(); lenis.current = null; };
  }, [enabled, onSection]);

  /** Go to a section (index), or to a point inside it (`offset`, px). */
  return useCallback((i, { offset = 0, instant = false } = {}) => {
    const el = sectionEls()[i];
    if (!el) return;
    const y = (i ? topOf(el) : 0) + offset, l = lenis.current;
    const land = () => { if (l) l.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y); ScrollTrigger.update(); journey.cut = true; };
    if (!offset) { history.replaceState(null, "", `#${sections[i].id}`); el.querySelector("h1, h2")?.focus({ preventScroll: true }); }
    if (instant) { land(); return; }
    jump.current?.kill(); journey.veil = 0;
    const here = Math.floor((journey.c + 0.5) / 2);
    if (l && Math.abs(i - here) <= 1) { // next door: really fly there
      const far = Math.abs(y - window.scrollY) / window.innerHeight;
      l.scrollTo(y, { duration: Math.min(4.2, 1.2 + far * 0.75), easing: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2) });
    } else { // further away: into a cloud, out at the other mountain
      jump.current = gsap.timeline().to(journey, { veil: 1, duration: 0.5, ease: "power2.in" }).add(land).to(journey, { veil: 0, duration: 1.3, ease: "power2.out" }, "+=0.1");
    }
  }, []);
}
