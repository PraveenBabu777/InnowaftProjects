import { createSmokeField } from "../../theme/theme";

/* The words of a service condense out of the site's smoke (theme.js createSmokeField, the look of
 * useSmokeReveal on the project page): patches all over at once, the heading first, the line under
 * it a moment later. All smoke frames are drawn once into one tall strip per shape, shared by the
 * four services; an animation frame only slides the strip (mask-position). */

const FORM = 1.7; // s, the quickest the words of one service form
const FRAMES = 80, W = 220, PAD = 1, CHUNK = 6;
const FRONT = [0.03, 0.5]; // the smoke field from its first wisps to practically solid: every frame is one in which patches move
const SHAPES = { title: 84, text: 40 }; // strip frame heights, roughly the shape of each block at width W
const PARTS = [ // in the order of the panel's children: heading, sub-heading
  { shape: "title", from: 0, to: 0.76, blur: 7 },
  { shape: "text", from: 0.36, to: 1, blur: 4 },
];
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2;

async function makeStrip(h, alive) {
  const cell = h + PAD * 2, c = document.createElement("canvas"); c.width = W; c.height = cell * (FRAMES + 1);
  const ctx = c.getContext("2d"), img = ctx.createImageData(W, h), d = img.data.fill(255), field = createSmokeField(W, h);
  for (let f = 0; f <= FRAMES; f++) {
    if (f % CHUNK === 0) { await new Promise((r) => setTimeout(r)); if (!alive()) return null; } // the page stays responsive
    const t = f / FRAMES, k = field.churn(t * 2.6), y = f * cell + PAD;
    for (let i = 0; i < W * h; i++) d[i * 4 + 3] = field.alpha(i, FRONT[0] + t * (FRONT[1] - FRONT[0]), k, 0) * 255;
    ctx.putImageData(img, 0, y);
    ctx.drawImage(c, 0, y, W, 1, 0, y - PAD, W, PAD); ctx.drawImage(c, 0, y + h - 1, W, 1, 0, y + h, W, PAD); // neighbours never bleed in
  }
  const blob = await new Promise((r) => c.toBlob(r)); if (!blob || !alive()) return null;
  const url = URL.createObjectURL(blob), im = new Image(); im.src = url; await im.decode().catch(() => {});
  if (!alive()) { URL.revokeObjectURL(url); return null; }
  return { url, im, size: `100% ${((c.height / h) * 100).toFixed(4)}%`, at: (f) => `0% ${(((f * cell + PAD) / (c.height - h)) * 100).toFixed(4)}%` };
}

/** panels(): the four elements. set(i, amount) says how far the scroll lets service i form (0..1);
 *  the words get there no faster than FORM, and dissolve again together with the scroll. */
export function createWordSmoke(panels) {
  const goal = [], shown = [], drawn = [], lite = matchMedia("(pointer: coarse)").matches || innerWidth < 900; // a changing blur is dear on phones
  let strips = null, dead = false, raf = 0, last = 0;

  const dress = (el, part, t) => {
    const s = el.style, strip = strips?.[part.shape];
    if (t >= 1) { s.maskImage = s.webkitMaskImage = s.filter = s.opacity = ""; return; }
    if (!strip) { s.opacity = ease(t).toFixed(3); return; } // not drawn yet: a plain fade
    s.opacity = "";
    const url = `url("${strip.url}")`;
    if (s.maskImage !== url) { s.maskImage = s.webkitMaskImage = url; s.maskSize = s.webkitMaskSize = strip.size; s.maskRepeat = s.webkitMaskRepeat = "no-repeat"; }
    s.maskPosition = s.webkitMaskPosition = strip.at(Math.round(t * FRAMES));
    const b = lite ? 0 : (1 - ease(t)) * part.blur; s.filter = b > 0.05 ? `blur(${b.toFixed(2)}px)` : "";
  };
  const draw = (i) => {
    const el = panels()[i], v = shown[i]; if (!el || drawn[i] === v) return; drawn[i] = v;
    el.style.visibility = v > 0 ? "visible" : "hidden"; el.style.setProperty("--formed", ease(v).toFixed(3)); // the glow behind the words
    if (v > 0) PARTS.forEach((p, n) => el.children[n] && dress(el.children[n], p, clamp((v - p.from) / (p.to - p.from))));
  };
  const tick = (now) => {
    raf = 0; const dt = Math.min(0.05, (now - last) / 1000); last = now; let busy = false;
    goal.forEach((g, i) => { if (g > shown[i]) { shown[i] = Math.min(g, shown[i] + dt / FORM); busy ||= shown[i] < g; draw(i); } });
    if (busy) raf = requestAnimationFrame(tick);
  };

  (async () => {
    const made = {}; for (const [k, h] of Object.entries(SHAPES)) { made[k] = await makeStrip(h, () => !dead); if (!made[k]) { if (made.title) URL.revokeObjectURL(made.title.url); return; } }
    strips = made; drawn.length = 0; shown.forEach((_, i) => draw(i));
  })();

  return {
    set(i, amount) {
      goal[i] = amount; shown[i] = Math.min(shown[i] ?? 0, amount); draw(i);
      if (amount > shown[i] && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    },
    dispose() {
      dead = true; cancelAnimationFrame(raf); if (strips) Object.values(strips).forEach((s) => URL.revokeObjectURL(s.url));
      panels().forEach((el) => { if (el) for (const c of el.children) c.style.maskImage = c.style.webkitMaskImage = c.style.filter = c.style.opacity = ""; });
    },
  };
}
