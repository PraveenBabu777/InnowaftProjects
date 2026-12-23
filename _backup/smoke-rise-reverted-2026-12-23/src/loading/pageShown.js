import { calmMotion, clearSmoke, setSmoke, smokeOnEnter } from "../effects/smokeRise";
import { transitionSettled } from "../transitions/liquidGlassTransition";

/* "The visitor can see this page now": the one moment every page's entrance waits for.
 * Something may still cover a page that is already mounted: the first loading + sound screens,
 * the LOADING… screen of a menu page change (pageLoader.js), or the liquid-glass transition. */
let covered = false; // the page-change loading screen is up

export function setPageCovered(on) {
  covered = on;
  if (!on) window.dispatchEvent(new Event("innowaft:page-uncovered"));
}

/** Runs `go` once the page is visible (now, if it already is); returns a cancel function. */
export function whenPageShown(go) {
  let ev = "";
  const wait = (name) => window.addEventListener((ev = name), check, { once: true });
  function check() {
    if (!window.__innowaftEntered) return wait("innowaft:entered");
    if (covered) return wait("innowaft:page-uncovered");
    if (!transitionSettled()) return wait("innowaft:transition-settled");
    return go();
  }
  check();
  return () => ev && window.removeEventListener(ev, check);
}

/** smokeOnEnter, but nothing starts while the page is still covered. Returns a stop function. */
export function smokeWhenShown(els) {
  const list = [...els];
  if (calmMotion()) return () => {};
  list.forEach((el) => setSmoke(el, 0));
  let stop = () => list.forEach(clearSmoke);
  const off = whenPageShown(() => { stop = smokeOnEnter(list); });
  return () => { off(); stop(); };
}
