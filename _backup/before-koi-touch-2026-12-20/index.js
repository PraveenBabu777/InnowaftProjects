import "./koiCursor.css";

/* =============================================================================
 * Koi cursor entry point. The koi lives only on the project details pages
 * (#project/<id>); Home and the projects list keep the normal cursor.
 * three.js and the fish load only on mouse/trackpad devices, the first time a
 * project page is shown, and never with reduced motion. Until the stage is ready
 * (and whenever the fish is under water) the normal cursor shows.
 * Turn off for a visit with ?koi=off.
 * ========================================================================== */
const onProjectPage = () => /^#project\//.test(window.location.hash || "");

export function initKoiCursor() {
  if (typeof window === "undefined") return;
  if (new URLSearchParams(location.search).get("koi") === "off") return;
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let stage = null;
  let loading = false;
  const load = () => {
    if (loading) return;
    loading = true;
    import("./koiStage.js")
      .then(({ startKoiStage }) => {
        stage = startKoiStage();
        if (!stage) return;
        window.__koi = stage;
        stage.setEnabled(onProjectPage());
      })
      .catch(() => {
        /* fish failed to load: keep the normal cursor */
      });
  };
  const sync = () => {
    if (!onProjectPage()) return stage?.setEnabled(false);
    if (stage) stage.setEnabled(true);
    else load();
  };
  window.addEventListener("hashchange", sync);
  const later = () => ("requestIdleCallback" in window ? requestIdleCallback(sync, { timeout: 1500 }) : setTimeout(sync, 300));
  if (document.readyState === "complete") later();
  else window.addEventListener("load", later, { once: true });
}
