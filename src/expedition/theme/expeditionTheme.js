import { onThemeChange, setTheme, theme, themeSwitching } from "../../theme/theme";
import { journey } from "../hooks/journey";
import { night } from "../components/Experience/uniforms";
import { reducedMotion } from "../utils/quality";

/* Light and dark on this page are the site's own: same button (theme/ThemeToggle.jsx), same smoke
   (theme/theme.js), same saved choice ("theme" key). This file lights the 3D scene to match
   (night.mix, uniforms.js). Until the visitor has chosen, this page follows the device.
   expedition/index.html repeats the first read inline, so the loader is right from the first paint. */
const KEY = "theme";
const device = matchMedia("(prefers-color-scheme: dark)");
const read = () => { try { const v = localStorage.getItem(KEY); return v === "light" || v === "dark" ? v : "system"; } catch { return "system"; } };
const resolve = (c) => (c === "system" ? (device.matches ? "dark" : "light") : c);
let choice = read();

/** The theme is now `theme.current`: scene and browser bar follow in the same frame. */
function commit() {
  if (resolve(choice) !== theme.current) choice = theme.current; // the button was used
  night.mix = theme.mix;
  journey.lastActive = performance.now(); // draw the next frame, whatever the idle frame rate
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme.mix ? "#090B0F" : "#0c1f36");
}
function apply({ animate = true } = {}) {
  const next = resolve(choice);
  if (themeSwitching()) return;
  if (next === theme.current) commit();
  else setTheme(next, { save: false, origin: animate && !document.hidden && !reducedMotion() ? { x: innerWidth, y: 0 } : null });
}

export function initExpeditionTheme() {
  onThemeChange((_, kind) => { if (kind !== "preview") commit(); }); // (the preview smoke is drawn by RenderPipeline.jsx)
  apply({ animate: false });
  device.addEventListener("change", () => choice === "system" && apply());
  addEventListener("storage", (e) => { if (e.key === KEY || e.key === null) { choice = read(); apply(); } }); // changed in another tab
}
