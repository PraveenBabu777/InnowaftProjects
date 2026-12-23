import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { reducedMotion } from "../utils/quality";
import { clearSmoke, setSmoke } from "../../effects/smokeRise";

gsap.registerPlugin(ScrollTrigger);
export const CINEMATIC = "(min-width: 1000px) and (min-height: 600px)"; // keep in step with FLOW_QUERY and the CSS

/** A tween that lets `el` rise out of the site's smoke, bottom to top. GSAP does not know about the
 *  mask, so whoever creates these calls clearSmoke on the same elements when cleaning up. */
export function smokeTween(el, vars) {
  const s = { p: 0 };
  setSmoke(el, 0);
  return gsap.to(s, { p: 1, ease: "none", ...vars, onUpdate: () => setSmoke(el, s.p) });
}

/* Each section's own timeline, tied to the scroll in both directions: its headings ([data-line])
 * and blocks ([data-r]) rise out of smoke as it arrives. */
export function useReveals(ref, { enabled, intro = true }) {
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || reducedMotion()) return undefined;
    const mm = gsap.matchMedia(el);
    const parts = () => [...el.querySelectorAll("[data-line], [data-r]")]; // in reading order
    const clean = () => parts().forEach(clearSmoke);
    mm.add(CINEMATIC, () => {
      // pinned: arrive, stay for the whole drift, leave
      const inner = el.querySelector(".section__inner"), vh = () => window.innerHeight;
      const tl = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: el, start: intro ? "top 48%" : "top top", end: "bottom 58%", scrub: true, invalidateOnRefresh: true } });
      const hold = () => Math.max(0.2, (el.offsetHeight - vh()) / vh());
      const at = intro ? 0.48 : 0;
      if (intro) {
        const list = parts(), step = Math.min(0.05, 0.14 / Math.max(1, list.length - 1));
        list.forEach((n, i) => tl.add(smokeTween(n, { duration: 0.32 }), 0.06 + i * step));
      }
      tl.to(inner, { opacity: 0, y: -70, duration: 0.36, ease: "power1.in" }, at + hold());
      tl.to({}, { duration: 0.06 });
      return clean;
    });
    mm.add(`not all and ${CINEMATIC}`, () => {
      if (!intro) return undefined;
      parts().forEach((n) => smokeTween(n, { scrollTrigger: { trigger: n, start: "top 97%", end: "top 70%", scrub: true } }));
      return clean;
    });
    return () => mm.revert();
  }, [ref, enabled, intro]);
}
