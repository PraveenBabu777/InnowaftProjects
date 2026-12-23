/* Page-change loader (owner, 2026-12-19): switching pages from the menu (Home ↔ Projects,
 * or the header logo back to Home) replays the SAME loading screen as the first visit —
 * LOADING… with its gradient fill, the rolling 0 → 100 counter, the plaster "Innowaft"
 * wordmark (index.html's window.__plWordmark) — then the same smoke dissolve (smokeExit.js).
 *
 * The screen fades in over the current page, the page is switched underneath it, the counter
 * runs, and the smoke reveals the new page. Opening a project keeps the liquid-glass
 * transition (router/useRoute.js); only menu page changes come here. */
import { smokeExit } from "./smokeExit";
import { setPageCovered } from "./pageShown";
import { createCounter, LOAD_DURATION as DURATION } from "./counter";

const IN_MS = 380; // ms for the screen to cover the page before it is switched (CSS pl-in)
const EXIT_DURATION = 470; // same smoke dissolve as the first visit

let template = null;
let running = false;

/** Keeps a clean copy of index.html's #preloader markup (called once, before it changes). */
export function captureLoaderTemplate(el) {
  if (template) return;
  const t = el.cloneNode(true);
  t.removeAttribute("class");
  t.removeAttribute("style");
  // the sound choice and the first-visit chrome intro are not part of a page change
  t.querySelectorAll(".pl__entry, .pl__chrome, script").forEach((n) => n.remove());
  t.querySelectorAll(".pl__strip").forEach((s) => s.removeAttribute("style"));
  t.setAttribute("role", "progressbar");
  t.setAttribute("aria-label", "Loading");
  t.setAttribute("aria-valuenow", "0");
  template = t;
}

/** Covers the screen with the loading screen, runs `navigate` underneath it, then dissolves.
    Returns false (and navigates at once) if it can't run. */
export function pageLoader(navigate) {
  if (running) return false; // a change is already playing: ignore extra clicks
  if (!template || document.getElementById("preloader")) {
    navigate();
    return false;
  }
  running = true;
  setPageCovered(true); // the new page's entrance waits until this screen leaves
  const root = document.documentElement;
  const app = document.getElementById("root");
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const el = template.cloneNode(true);
  el.classList.add("pl--replay", "pl--type-ready"); // fonts are loaded by now: show the word at once
  document.body.insertBefore(el, document.body.firstChild);
  window.__plWordmark?.(el); // the plaster wordmark with its drifting reveal (index.html)
  root.classList.add("is-loading");
  app?.setAttribute("aria-busy", "true");
  if (app) app.inert = true;

  const render = createCounter(el);
  render(0);

  let switched = false;
  let finished = false;
  const done = () => {
    if (!el.isConnected) return;
    el.remove();
    running = false;
  };
  const leave = () => {
    if (finished) return;
    finished = true;
    render(1);
    root.classList.remove("is-loading");
    app?.removeAttribute("aria-busy");
    if (app) app.inert = false;
    setPageCovered(false);
    if (reduce) {
      el.classList.add("pl--exit");
      setTimeout(done, 450);
      return;
    }
    el.style.pointerEvents = "none";
    smokeExit(el, { duration: EXIT_DURATION }).then((ok) => {
      if (ok) return done();
      el.classList.add("pl--exit");
      setTimeout(done, 650);
    });
    setTimeout(done, EXIT_DURATION + 1200); // never stuck if frames stall
  };

  const t0 = performance.now();
  const frame = (now) => {
    const t = now - t0;
    if (!switched && t >= IN_MS) {
      switched = true;
      try {
        navigate();
      } catch (err) {
        console.error(err);
      }
    }
    const p = Math.min(1, t / DURATION);
    render(p);
    if (p < 1) requestAnimationFrame(frame);
    else leave();
  };
  requestAnimationFrame(frame);
  return true;
}
