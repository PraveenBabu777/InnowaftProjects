/* =============================================================================
 * Project-image cursor: over any project image the pointer becomes a liquid-glass
 * lens (magnifies + refracts what is under it, with a faint chromatic rim) with an
 * arrow inside. Mouse / trackpad only — touch
 * devices keep their normal behaviour.
 *
 * Refraction: Chromium renders a real lens via `backdrop-filter: url(#svg-filter)`
 * (displacement map + slight RGB split). Other browsers get a frosted glass fallback.
 * ========================================================================== */
const TARGET = ".showcase__image";
const SIZE = 80; // px, lens diameter
const FOLLOW = 0.22; // smoothing per frame (1 = glued to the pointer)
const FILTER_ID = "glass-cursor-lens";

// Orbiting dot: a small gradient dot runs along the lens's rim stroke, trailing a soft
// blurred arc on the same stroke that fades out behind it.
const ORBIT_PAD = 12; // px of room around the lens for the dot's glow
const ORBIT_RADIUS = SIZE / 2 - 0.5; // px, on the glass rim stroke
const ORBIT_PERIOD = 3.6; // s per revolution (slow, calm glide)
const DOT_R = 3; // px, dot radius
const TRAIL_SWEEP = Math.PI * 0.9; // how much of the rim the fading trail covers behind the dot
const TRAIL_WIDTH = 3; // px
// brand gradient (the EXPERIENCE colours), brightened so it reads on dark and light photos
const DOT_STOPS = [[255, 54, 96], [214, 40, 170], [255, 122, 26], [124, 58, 255]];
function gradAt(t) {
  const n = DOT_STOPS.length - 1, f = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(f), k = f - i;
  const a = DOT_STOPS[i], b = DOT_STOPS[i + 1];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

// Displacement map for a convex lens: content near the centre is magnified, and the
// bending gets much stronger toward the rim (like the edge of a glass ball).
function lensMap(d) {
  const c = document.createElement("canvas");
  c.width = c.height = d;
  const g = c.getContext("2d");
  const img = g.createImageData(d, d);
  const r0 = d / 2;
  for (let y = 0; y < d; y++) {
    for (let x = 0; x < d; x++) {
      const nx = (x + 0.5 - r0) / r0, ny = (y + 0.5 - r0) / r0;
      const r = Math.min(1, Math.hypot(nx, ny));
      const k = 0.3 + 0.62 * Math.pow(r, 4); // pull toward the centre, stronger at the rim
      const i = (y * d + x) * 4;
      img.data[i] = 128 - nx * k * 127; // R → x offset
      img.data[i + 1] = 128 - ny * k * 127; // G → y offset
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL();
}

function buildFilter(d) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
  const S = d * 0.46; // max displacement (px)
  const ch = (scale, row, name) => `
      <feDisplacementMap in="SourceGraphic" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="d${name}"/>
      <feColorMatrix in="d${name}" type="matrix" values="${row} 0 0 0 1 0" result="${name}"/>`;
  svg.innerHTML = `<filter id="${FILTER_ID}" x="0" y="0" width="${d}" height="${d}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
      <feImage href="${lensMap(d)}" x="0" y="0" width="${d}" height="${d}" preserveAspectRatio="none" result="map"/>
      ${ch(S, "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0 ", "r")}
      ${ch(S * 0.975, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0 ", "g")}
      ${ch(S * 0.95, "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0 ", "b")}
      <feBlend in="r" in2="g" mode="screen" result="rg"/>
      <feBlend in="rg" in2="b" mode="screen"/>
    </filter>`;
  document.body.appendChild(svg);
}

const isChromium = () => !!(navigator.userAgentData?.brands?.some((b) => /Chromium|Google Chrome|Microsoft Edge/.test(b.brand)));

export function initGlassCursor() {
  if (typeof window === "undefined" || !window.matchMedia) return;
  const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
  let started = false;
  const start = () => {
    if (started || !mq.matches) return;
    started = true;
    setup();
  };
  if (document.body) start();
  else window.addEventListener("DOMContentLoaded", start, { once: true });
  mq.addEventListener?.("change", start);
}

function setup() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const real = isChromium();
  if (real) buildFilter(SIZE);
  document.documentElement.classList.add("has-glass-cursor");

  const el = document.createElement("div");
  el.className = `glass-cursor${real ? " glass-cursor--lens" : ""}`;
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `
    <span class="glass-cursor__lens" style="width:${SIZE}px;height:${SIZE}px">
      <svg class="glass-cursor__arrow" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7"/><path d="M8.5 7H17v8.5"/></svg>
      ${reduce ? "" : `<canvas class="glass-cursor__orbit glass-cursor__orbit--trail"></canvas><canvas class="glass-cursor__orbit"></canvas>`}
    </span>`;
  document.body.appendChild(el);

  // dot + blurred trail on the rim (skipped for reduced motion)
  const D = SIZE + ORBIT_PAD * 2;
  const [tcv, dcv] = reduce ? [null, null] : el.querySelectorAll(".glass-cursor__orbit");
  const tcx = tcv?.getContext("2d"), dcx = dcv?.getContext("2d");
  let dpr = 1;
  const sizeOrbit = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [tcv, dcv]) { c.width = c.height = Math.round(D * dpr); c.style.width = c.style.height = `${D}px`; }
  };
  if (tcv) { sizeOrbit(); window.addEventListener("resize", sizeOrbit); }
  let angle = -Math.PI / 2, last = 0, offAt = 0;

  const drawOrbit = () => {
    const c0 = D / 2, R = ORBIT_RADIUS;
    for (const c of [tcx, dcx]) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, D * dpr, D * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0); }
    // trail: short arcs along the rim behind the dot, fading and thinning toward the tail
    const N = 48;
    tcx.lineCap = "butt";
    for (let i = 0; i < N; i++) {
      const f = (i + 1) / N; // 0 tail → 1 head
      const a0 = angle - TRAIL_SWEEP * (1 - i / N), a1 = angle - TRAIL_SWEEP * (1 - (i + 1) / N) + 0.01;
      const col = gradAt(1 - f);
      tcx.strokeStyle = `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${(Math.pow(f, 1.6) * 0.95).toFixed(3)})`;
      tcx.lineWidth = TRAIL_WIDTH * (0.35 + 0.65 * f);
      tcx.beginPath(); tcx.arc(c0, c0, R, a0, a1); tcx.stroke();
    }
    // the dot, sitting on the stroke
    const hx = c0 + Math.cos(angle) * R, hy = c0 + Math.sin(angle) * R;
    const g = dcx.createLinearGradient(hx - DOT_R, hy - DOT_R, hx + DOT_R, hy + DOT_R);
    g.addColorStop(0, "rgb(255,54,96)"); g.addColorStop(0.5, "rgb(214,40,170)"); g.addColorStop(1, "rgb(124,58,255)");
    dcx.shadowColor = "rgba(255,80,160,0.8)"; dcx.shadowBlur = 7;
    dcx.fillStyle = g;
    dcx.beginPath(); dcx.arc(hx, hy, DOT_R, 0, Math.PI * 2); dcx.fill();
    dcx.shadowBlur = 0;
  };

  let x = -999, y = -999, tx = x, ty = y, raf = 0, on = false, px = null, py = null;

  const tick = (now) => {
    raf = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
    const k = reduce ? 1 : FOLLOW;
    x += (tx - x) * k;
    y += (ty - y) * k;
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    let busy = Math.abs(tx - x) > 0.1 || Math.abs(ty - y) > 0.1;
    if (tcv && (on || now - offAt < 600)) { // keeps turning while the lens scales out
      angle += dt * (Math.PI * 2) / ORBIT_PERIOD;
      drawOrbit();
      busy = true;
    }
    if (busy) raf = requestAnimationFrame(tick);
    else {
      last = 0;
      if (tcx) for (const c of [tcx, dcx]) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, D * dpr, D * dpr); } // nothing left once hidden
    }
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

  const setOn = (v) => {
    if (v === on) return;
    on = v;
    if (v) { x = tx; y = ty; el.style.transform = `translate3d(${x}px, ${y}px, 0)`; } // appear right at the pointer
    el.classList.toggle("is-on", v);
    if (!v) offAt = performance.now();
    kick(); // keep the orbit running / let it fade out
  };

  // hit-test at the pointer (also after scrolling, when the page moves under a still pointer)
  const check = () => {
    if (px == null) return;
    const hit = document.elementFromPoint(px, py);
    setOn(!!hit?.closest?.(TARGET));
  };

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    px = e.clientX; py = e.clientY; tx = px; ty = py;
    check();
    kick();
  }, { passive: true });
  let sc = 0;
  window.addEventListener("scroll", () => { if (!sc) sc = setTimeout(() => { sc = 0; check(); }, 140); }, { passive: true }); // hit-test only when scrolling settles a beat: elementFromPoint every scroll frame costs a hit-test each time
  document.documentElement.addEventListener("pointerleave", () => setOn(false));
  window.addEventListener("blur", () => setOn(false));
}
