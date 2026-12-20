import "./koiCursor.css";

/* =============================================================================
 * Koi cursor entry point. Loads three.js and the fish only on mouse/trackpad
 * devices, after the page has loaded, and never with reduced motion. Until the
 * stage is ready (and whenever the fish is under water) the normal cursor shows.
 * Turn off for a visit with ?koi=off.
 * ========================================================================== */
export function initKoiCursor() {
  if (typeof window === "undefined") return;
  if (new URLSearchParams(location.search).get("koi") === "off") return;
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    import("./koiStage.js")
      .then(({ startKoiStage }) => {
        const stage = startKoiStage();
        if (stage) window.__koi = stage;
      })
      .catch(() => {
        /* fish failed to load: keep the normal cursor */
      });
  };
  const later = () => ("requestIdleCallback" in window ? requestIdleCallback(start, { timeout: 1500 }) : setTimeout(start, 300));
  if (document.readyState === "complete") later();
  else window.addEventListener("load", later, { once: true });
}
