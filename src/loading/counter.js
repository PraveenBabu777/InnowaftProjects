/* The loading screen's counter and its length: one definition for every page and page change.
 * Kept free of other imports, so /expedition/ can use it without the rest of the site. */
export const LOAD_DURATION = 3000; // ms: the counter runs 0 → 100 in exactly 3 s (owner, 2026-12-17)

/** The LOADING… word fill + rolling 0–100 counter of a preloader element; returns render(v), v in 0..1.
    Shared by the first load (preloader.js), page changes (pageLoader.js) and /expedition/ (loadingScreen.js). */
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
