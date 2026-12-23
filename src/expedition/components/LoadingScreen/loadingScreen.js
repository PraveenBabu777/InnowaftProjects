/* The site's own loading screen (LOADING…, 0 → 100 in 3 s, Innowaft wordmark, smoke exit), the same
   as every other page change. Its markup and CSS come from /index.html (copied in by vite.config.js),
   its counter and exit from src/loading. It waits at 99 until the first picture is ready. */
import { createCounter, LOAD_DURATION } from "../../../loading/counter";
import { prepareSmokeExit, smokeExit } from "../../../loading/smokeExit";
import { reducedMotion } from "../../utils/quality";

const EXIT_DURATION = 470; // as in src/loading/pageLoader.js
const el = document.getElementById("preloader");
let ready = false, open;
const opened = new Promise((r) => (open = r));

function leave() {
  const done = () => el.remove();
  open();
  el.style.animation = ""; // the exit classes bring their own
  const fade = () => { el.classList.add("pl--exit"); setTimeout(done, 650); };
  if (reducedMotion()) return fade();
  el.style.pointerEvents = "none";
  smokeExit(el, { duration: EXIT_DURATION }).then((ok) => (ok ? done() : fade()));
  setTimeout(done, EXIT_DURATION + 1200); // never stuck if frames stall
}

if (el) {
  el.style.animation = "none"; // scripts run: the "never stuck" time limit in the CSS is not needed
  document.fonts.load('400 150px "Anton SC Loader"').catch(() => {}).finally(() => el.classList.add("pl--type-ready"));
  setTimeout(() => el.classList.add("pl--type-ready"), 700);
  if (!reducedMotion()) prepareSmokeExit();
  const render = createCounter(el);
  let shown = 0;
  const tick = (now) => {
    const t = Math.min(1, now / LOAD_DURATION); // ms since navigation, like the first visit
    shown = Math.max(shown, ready ? t : Math.min(t, 0.99));
    render(shown);
    if (shown < 1) requestAnimationFrame(tick);
    else leave();
  };
  requestAnimationFrame(tick);
} else open();

export const loadingScreen = {
  /** The page behind is ready. Resolves when the counter is full and the screen starts to dissolve. */
  finish() { ready = true; return opened; },
};
