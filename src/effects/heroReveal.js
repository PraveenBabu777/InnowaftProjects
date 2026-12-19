/* =============================================================================
 * Hero entrance — plays ONCE per page load, only after:
 *   critical assets loaded → loading screen done → sound choice made → the entry
 *   screen has dissolved (preloader removed) → hero ready.
 * The preloader announces that moment with the "innowaft:entered" event.
 *
 * The headline and the paragraph enter like the rotating word changes: letters fade in
 * out of a soft blur one after another. That runs inside their WebGL layers
 * (FluidTextLayer, timed from the same event); this file only lifts
 * the "hidden until entered" state and, where those layers can't run (no WebGL /
 * reduced motion), fades the plain text in instead. The header follows, quieter.
 * Never replays: not on scroll, theme change, sound toggle or interaction.
 * ========================================================================== */
const LINES = [".home-screen__headline", ".projects__line--we-work", ".projects__line--on-the", ".projects__experience", ".projects__intro > .projects__copy"];
const SECONDARY = [
  { sel: ".projects__header .projects__artboard", delay: 460, noMove: true }, // header has its own transforms
];
const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const STAGGER = 70; // ms between lines (reduced-motion fade)

let played = false;

export function initHeroReveal() {
  if (typeof window === "undefined") return;
  const root = document.documentElement;
  if (window.__innowaftEntered) return; // already in (no loading screen): nothing to hide
  root.classList.add("hero-pending");
  window.addEventListener("innowaft:entered", () => requestAnimationFrame(() => requestAnimationFrame(play)), { once: true });
}

function play() {
  if (played) return;
  played = true;
  const root = document.documentElement;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const anims = [];
  const cleanups = [];
  // text whose WebGL layer runs does its own letter-by-letter entrance; the rest fades in
  const glRunning = (el) => el.querySelector(":scope > canvas.fluid-text-layer")?.style.visibility === "visible";
  const lines = LINES.flatMap((sel) => [...document.querySelectorAll(sel)]).filter((el) => !glRunning(el));
  lines.forEach((el, i) => anims.push(el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduce ? 400 : 700, delay: i * STAGGER, easing: "linear", fill: "both" })));

  // (all matches: the header logo's blended ink copies share the header's classes)
  SECONDARY.flatMap((o) => [...document.querySelectorAll(o.sel)].map((el) => ({ ...o, el }))).forEach(({ el, delay, noMove }) => {
    const frames = reduce || noMove
      ? [{ opacity: 0, filter: "blur(3px)" }, { opacity: 1, filter: "blur(0px)" }]
      : [
          { opacity: 0, transform: "translate3d(0, 12px, 0)", filter: "blur(4px)" },
          { opacity: 1, transform: "translate3d(0, 0, 0)", filter: "blur(0px)" },
        ];
    // the header artboard carries its own inline transform: compose with it, never replace it
    if (!reduce && !noMove && el.style.transform) {
      const base = el.style.transform;
      frames[0].transform = `${base} translate3d(0, 12px, 0)`;
      frames[1].transform = base;
    }
    anims.push(el.animate(frames, { duration: reduce ? 300 : 400, delay: reduce ? 120 : delay, easing: EASE, fill: "both" }));
  });

  // the animations (fill: both) now hold the hidden start state, so the static hide can go
  root.classList.remove("hero-pending");
  root.classList.add("hero-revealing");

  Promise.all(anims.map((a) => a.finished.catch(() => {}))).then(() => {
    anims.forEach((a) => a.cancel()); // their end state equals the normal styles: no jump
    cleanups.forEach((f) => f());
    root.classList.remove("hero-revealing");
  });
}
