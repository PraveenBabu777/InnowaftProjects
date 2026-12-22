/* The loading screen is plain HTML in expedition/index.html, painted before any script runs.
   Its ridge line is the real skyline of the first view, so the mountain appears exactly under it. */
const el = () => document.getElementById("loader");
let shown = 0, goal = 0, raf = 0;
function tick() {
  shown += (goal - shown) * 0.12;
  if (goal - shown < 0.002) shown = goal;
  const e = el();
  if (e) { e.style.setProperty("--p", shown.toFixed(4)); e.querySelector("output").textContent = `${Math.round(shown * 100)}%`; }
  raf = shown < goal ? requestAnimationFrame(tick) : 0;
}
export const loadingScreen = {
  progress(p) { goal = Math.max(goal, p); if (!raf) raf = requestAnimationFrame(tick); },
  /** resolves when the bar is full; the line then dissolves over the mountain */
  async finish() {
    this.progress(1);
    const t0 = performance.now();
    while (shown < 1 && performance.now() - t0 < 1500) await new Promise((r) => setTimeout(r, 30));
    const e = el();
    if (!e) return;
    e.classList.add("is-done");
    setTimeout(() => e.remove(), 2600);
  },
  remove() { el()?.remove(); },
};
