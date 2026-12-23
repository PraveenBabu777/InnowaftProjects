import { useLayoutEffect } from "react";
import { calmMotion, playSmoke, setSmoke, clearSmoke } from "../../effects/smokeRise";
import { whenPageShown } from "../../loading/pageShown";

/* The top of a project page (title, live-site button, hero image) forms out of the site's smoke,
 * from the bottom up, once the page is on screen: after the entry screen, and once the
 * liquid-glass transition has shown most of the page. The smoke itself is effects/smokeRise.js.
 * The soft focus at the start is desktop only: a changing blur over the full-width hero image
 * was the main cost on phones. Reduced motion: shown at once. */
const DURATION = 2600; // ms
const BLUR = 6; // px at the start, desktop only

export function useSmokeReveal(ref, key) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || calmMotion()) return undefined;
    const lite = window.matchMedia?.("(pointer: coarse)").matches || window.innerWidth < 900;
    setSmoke(el, 0); // hidden until then (no flash of the finished title)
    let stop = () => clearSmoke(el);
    const off = whenPageShown(() => { stop = playSmoke(el, { duration: DURATION, blur: lite ? 0 : BLUR }); });
    return () => { off(); stop(); };
  }, [ref, key]);
}
