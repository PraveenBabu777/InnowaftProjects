/* Preloader controller: drives the #preloader markup that index.html paints on the
 * very first frame (so nothing of the site is ever seen half-loaded).
 *
 * LOAD CRITICAL EXPERIENCE → REVEAL WEBSITE → LOAD REST IN BACKGROUND
 */
import { trackCritical, essentialsDone, onReadinessChange, markRevealed } from "./readiness";
import { audioManager } from "../audio/audioManager";
import { preloadAll } from "./preloadAll";
import { captureLoaderTemplate } from "./pageLoader";

// ---- tuning ----------------------------------------------------------------
const LOAD_DURATION = 3000; // ms since navigation: the counter runs 0 → 100 in exactly 3 s (owner, 2026-12-17)
const SAFETY_TIMEOUT = 10000; // ms: open anyway if an essential download stalls (counter waits at 99% until then)
const EXIT_DURATION = 600; // ms for the dissolve into the site (keep in sync with index.html CSS)

const ENTRY_KEY = "innowaft-entry"; // sessionStorage: the sound choice was made in this session
const ENTRY_IN = 700; // ms for the entry screen to settle in (keep in sync with index.html CSS)

const CRITICAL_FONTS = ['400 64px "Anton SC"', 'italic 500 16px "Poppins"'];
const LOADER_FONT = '400 150px "Anton SC Loader"'; // preloaded in index.html

// The first-load liquid-chrome intro (public/chrome-intro.js) is showing / has finished.
const introShowing = () => document.documentElement.classList.contains("is-intro");
const introDone = () => !introShowing() || !!window.__plIntroDone;
// the intro steps back: the normal loading-screen background and elements return
const endIntro = () => document.documentElement.classList.remove("is-intro");

// Fired once, when the website is actually open (loading + sound choice + entry dissolve done).
function announceEntered() {
  if (window.__innowaftEntered) return;
  window.__innowaftEntered = true;
  window.dispatchEvent(new Event("innowaft:entered"));
}

/** The LOADING… word fill + rolling 0–100 counter of a preloader element; returns render(v), v in 0..1.
    Shared by the first load and the page-change loader (pageLoader.js). */
export function createCounter(el) {
  // rolling counter: three 0–9 reels (hundreds, tens, ones); a reel rolls only when its digit changes
  const reels = [...el.querySelectorAll(".pl__reel")];
  const strips = reels.map((r) => r.querySelector(".pl__strip"));
  const shownDigits = [-1, -1, -1];
  let lastN = -1;
  const render = (v) => {
    el.style.setProperty("--p", v.toFixed(4)); // the word's gradient fill follows real progress
    window.__plProgress = v; // the centred wordmark's texture patches grow with it
    const n = Math.round(v * 100);
    if (n === lastN) return;
    lastN = n;
    el.setAttribute("aria-valuenow", String(n));
    const digits = [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10];
    digits.forEach((d, i) => {
      if (!strips[i]) return;
      reels[i].hidden = (i === 0 && n < 100) || (i === 1 && n < 10); // no leading zeros
      const prev = shownDigits[i];
      if (d === prev) return;
      shownDigits[i] = d;
      const strip = strips[i];
      if (prev === 9 && d === 0) {
        // roll forward onto the extra "0" cell, then jump back to the first one unseen
        strip.style.transform = "translateY(calc(-10 * var(--cell)))";
        strip.addEventListener(
          "transitionend",
          () => {
            if (shownDigits[i] !== 0) return;
            strip.style.transition = "none";
            strip.style.transform = "translateY(0)";
            void strip.offsetHeight;
            strip.style.transition = "";
          },
          { once: true }
        );
      } else {
        strip.style.transform = `translateY(calc(${-d} * var(--cell)))`;
      }
    });
  };

  return render;
}

export function initPreloader() {
  const el = document.getElementById("preloader");
  const root = document.documentElement;
  if (el) captureLoaderTemplate(el); // page changes replay this same screen (pageLoader.js)
  if (!el) {
    markRevealed();
    announceEntered();
    return { appMounted() {} };
  }

  // fonts are critical: the hero WebGL text layers are painted from them
  const fonts = trackCritical("fonts", 42); // KB: two woff2 files
  let fontsDone = 0;
  CRITICAL_FONTS.forEach((f) =>
    document.fonts
      .load(f)
      .catch(() => {})
      .finally(() => {
        fontsDone++;
        fonts.progress(fontsDone / CRITICAL_FONTS.length);
      })
  );
  // the LOADING... word appears as soon as its own (preloaded) font is ready
  document.fonts.load(LOADER_FONT).catch(() => {}).finally(() => el.classList.add("pl--type-ready"));
  setTimeout(() => el.classList.add("pl--type-ready"), 700); // never hide the word for long

  // the whole site (images, fonts, music, sounds, narration) downloads now, counted by real size
  preloadAll();

  // the React tree must have mounted (so every component has registered its assets)
  const app = trackCritical("app", 4);
  let mounted = false; // until then not every asset has registered, so the total isn't known yet

  let shown = 0, raf = 0, leaving = false;
  const render = createCounter(el);

  const appRoot = document.getElementById("root");
  const leave = () => {
    if (leaving) return;
    leaving = true;
    cancelAnimationFrame(raf);
    off();
    clearTimeout(safety);
    render(1);
    markRevealed(); // hero animations, ambient reveal, cursor + scroll interaction start now
    root.classList.remove("is-loading");
    appRoot?.removeAttribute("aria-busy");
    if (appRoot) appRoot.inert = false;
    el.classList.add("pl--exit");
    setTimeout(() => {
      el.remove();
      endIntro();
      announceEntered(); // the entry transition is over: the hero typography may emerge
    }, EXIT_DURATION + 50);
  };

  // ---- entry screen: "How would you like to experience it?" (once per session)
  const chosen = () => {
    try {
      return !!sessionStorage.getItem(ENTRY_KEY);
    } catch {
      return false;
    }
  };
  let entryShown = false;
  const showEntry = () => {
    const entry = el.querySelector(".pl__entry");
    if (!entry) return leave();
    entryShown = true;
    if (introShowing()) el.classList.add("pl--no-load"); // straight from the intro: LOADING… never shows
    endIntro(); // the chrome logo fades out as the choice fades in
    // the progress screen becomes a choice screen
    el.removeAttribute("role");
    ["aria-label", "aria-valuemin", "aria-valuemax", "aria-valuenow"].forEach((a) => el.removeAttribute(a));
    if (appRoot) appRoot.inert = true; // keyboard stays on the choice until it is made
    entry.hidden = false;
    void entry.offsetHeight; // start the fade-in from the hidden state
    el.classList.add("pl--entry");
    setTimeout(() => entry.querySelector(".pl__entry-title")?.focus({ preventScroll: true }), 400);
    entry.querySelectorAll("[data-sound]").forEach((btn) =>
      btn.addEventListener("click", () => {
        if (leaving) return;
        const withSound = btn.dataset.sound === "on";
        try {
          sessionStorage.setItem(ENTRY_KEY, withSound ? "sound" : "silent");
        } catch {
          /* storage unavailable */
        }
        audioManager.setEnabled(withSound); // saved; starts the track now (this click allows it)
        leave();
      })
    );
  };
  const finish = () => {
    if (leaving || entryShown) return;
    cancelAnimationFrame(raf);
    clearTimeout(safety);
    render(1);
    if (chosen()) {
      audioManager.resumeSaved(); // chose earlier this session: sound resumes on the first interaction
      leave();
    } else {
      showEntry();
    }
  };

  const tick = (now) => {
    // the counter is timed: 0 → 100 over LOAD_DURATION. It waits at 99% only if the
    // first-screen essentials are not ready yet; the rest of the site keeps loading after.
    const ready = mounted && essentialsDone();
    const t = Math.min(1, now / LOAD_DURATION);
    shown = Math.max(shown, ready ? t : Math.min(t, 0.99));
    render(shown);
    // first load: also wait for the liquid-chrome intro (public/chrome-intro.js) to finish forming
    if (shown >= 1 && introDone()) return finish();
    raf = requestAnimationFrame(tick);
  };
  const off = onReadinessChange(() => {
    if (!raf && !leaving && !entryShown) raf = requestAnimationFrame(tick);
  });
  raf = requestAnimationFrame(tick);
  const safety = setTimeout(finish, SAFETY_TIMEOUT);

  return {
    appMounted: () => {
      mounted = true;
      app.done();
    },
  };
}
