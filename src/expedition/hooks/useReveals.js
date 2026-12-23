import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { reducedMotion } from "../utils/quality";

gsap.registerPlugin(ScrollTrigger);
export const CINEMATIC = "(min-width: 1000px) and (min-height: 600px)"; // keep in step with FLOW_QUERY and the CSS

/* Each section's own timeline, tied to the scroll in both directions.
 * [data-r]  fades and rises;  [data-line] slides up from behind a mask. */
export function useReveals(ref, { enabled, intro = true }) {
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || reducedMotion()) return undefined;
    const mm = gsap.matchMedia(el);
    const lines = "[data-line] > span", items = "[data-r]";
    const has = (s) => el.querySelector(s);
    mm.add(CINEMATIC, () => {
      // pinned: arrive, stay for the whole drift, leave
      const inner = el.querySelector(".section__inner"), vh = () => window.innerHeight;
      const tl = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: el, start: intro ? "top 48%" : "top top", end: "bottom 58%", scrub: true, invalidateOnRefresh: true } });
      const hold = () => Math.max(0.2, (el.offsetHeight - vh()) / vh());
      const at = intro ? 0.48 : 0;
      if (intro) {
        if (has(lines)) tl.from(lines, { yPercent: 115, duration: 0.34, stagger: 0.05, ease: "power2.out" }, 0.08);
        if (has(items)) tl.from(items, { opacity: 0, y: 46, duration: 0.24, stagger: { amount: 0.16 }, ease: "power1.out" }, 0.1);
      }
      tl.to(inner, { opacity: 0, y: -70, duration: 0.36, ease: "power1.in" }, at + hold());
      tl.to({}, { duration: 0.06 });
    });
    mm.add(`not all and ${CINEMATIC}`, () => {
      if (!intro) return;
      el.querySelectorAll(lines).forEach((n) => gsap.from(n, { yPercent: 115, ease: "power2.out", scrollTrigger: { trigger: n.parentElement, start: "top 94%", end: "top 74%", scrub: true } }));
      el.querySelectorAll(items).forEach((n) => gsap.from(n, { opacity: 0, y: 28, ease: "none", scrollTrigger: { trigger: n, start: "top 97%", end: "top 80%", scrub: true } }));
    });
    return () => mm.revert();
  }, [ref, enabled, intro]);
}
