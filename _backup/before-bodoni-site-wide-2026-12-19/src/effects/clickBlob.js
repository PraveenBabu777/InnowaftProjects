/* =============================================================================
 * Click effect for every button: small soft particles burst out from BEHIND the
 * clicked button, travel past its edges, then dissolve (~820ms).
 *
 *  - The blob is inserted right before the button inside the same parent, at the
 *    button's position, so the button (background, text, icon) always stays on top.
 *  - Its shape is irregular (morphing border radii, uneven stretch, slight turn) —
 *    never a perfect Material-style circle — and it leans toward the click point.
 *  - transform / opacity / border-radius only; removed when finished.
 *  - Mouse/pen: on press (instant). Touch + keyboard: on tap / Enter (no blobs while
 *    scrolling a phone). Max 3 blobs per button at once.
 * ========================================================================== */
const SELECTOR = "button, a.theme-toggle, a.liquid-btn"; // every button, plus links styled as the site's pill buttons
const DURATION = 820; // ms
const MAX_PER_BUTTON = 3;
const LEAN = 0.6; // how strongly particles lean away from the click point (0 = even burst)

const rnd = (a, b) => a + Math.random() * (b - a);
const reduce = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const COLORS = ["#d30e0e", "#aa0272", "#b64000", "#6a2bd8", "#1fb6ff", "#ff4fa3"];
const COUNT = 14; // particles per click

function spawn(btn, clientX, clientY) {
  const parent = btn.parentNode;
  if (!parent || btn.disabled) return;
  const now = performance.now();
  if (btn.__blobAt && now - btn.__blobAt < 70) return; // ignore accidental double triggers
  btn.__blobAt = now;

  // geometry in the button's own (untransformed) layout space
  const w = btn.offsetWidth, h = btn.offsetHeight;
  const r = btn.getBoundingClientRect();
  const toLocal = r.width ? w / r.width : 1; // undoes any scale on ancestors (scaled header)
  // click point inside the button (local px); keyboard = centre
  let px = w / 2, py = h / 2;
  if (clientX != null) {
    px = Math.min(w, Math.max(0, (clientX - r.left) * toLocal));
    py = Math.min(h, Math.max(0, (clientY - r.top) * toLocal));
  }

  // a box exactly behind the button; particles live inside it and fly out past its edges
  const box = document.createElement("span");
  box.className = "click-burst";
  box.setAttribute("aria-hidden", "true");
  box.style.left = `${btn.offsetLeft}px`;
  box.style.top = `${btn.offsetTop}px`;
  box.style.width = `${w}px`;
  box.style.height = `${h}px`;
  parent.insertBefore(box, btn); // earlier in the DOM = painted under the button

  const list = (btn.__blobs ||= []);
  list.push(box);
  while (list.length > MAX_PER_BUTTON) list.shift().remove();

  const calm = reduce();
  const n = calm ? 6 : COUNT;
  const reach = Math.min(46, 18 + Math.min(w, h) * 0.6); // how far past the edge they travel
  let left = n;
  const done = () => {
    if (--left > 0) return;
    box.remove();
    const i = list.indexOf(box);
    if (i >= 0) list.splice(i, 1);
  };

  for (let i = 0; i < n; i++) {
    // start: somewhere inside the button, pulled toward the click point (hidden behind it)
    const sx0 = px + (rnd(0, w) - px) * 0.75;
    const sy0 = py + (rnd(0, h) - py) * 0.75;
    // direction: evenly spread around, jittered, slightly biased away from the click
    const a = (i / n) * Math.PI * 2 + rnd(-0.35, 0.35);
    let ux = Math.cos(a), uy = Math.sin(a);
    ux += ((w / 2 - px) / w) * -LEAN; uy += ((h / 2 - py) / h) * -LEAN;
    // distance to leave the button rectangle along that direction, plus a bit more
    const tx = ux > 0 ? (w - sx0) / ux : ux < 0 ? -sx0 / ux : Infinity;
    const ty = uy > 0 ? (h - sy0) / uy : uy < 0 ? -sy0 / uy : Infinity;
    const exit = Math.min(tx, ty);
    const d = (Number.isFinite(exit) ? exit : 0) + rnd(0.45, 1) * reach;
    const ex = ux * d, ey = uy * d;
    const size = rnd(3, 7);
    const drift = rnd(-6, 6); // slight curve so paths aren't ruler-straight

    const dot = document.createElement("i");
    dot.className = "click-particle";
    dot.style.left = `${sx0 - size / 2}px`;
    dot.style.top = `${sy0 - size / 2}px`;
    dot.style.width = dot.style.height = `${size}px`;
    dot.style.background = COLORS[(Math.random() * COLORS.length) | 0];
    box.appendChild(dot);

    const T = (f, s, o) => ({ transform: `translate(${ex * f + drift * Math.sin(f * Math.PI)}px, ${ey * f}px) scale(${s})`, opacity: o });
    const frames = calm
      ? [T(0, 1, 0), { opacity: 0.8, offset: 0.3 }, T(0.25, 0.8, 0)]
      : [
          { ...T(0, 0.6, 0), offset: 0, easing: "cubic-bezier(0.2, 0.8, 0.4, 1)" },
          { ...T(0.3, 1, 0.95), offset: 0.12, easing: "cubic-bezier(0.25, 0.6, 0.4, 1)" }, // ~100ms: visible, leaving the button edge
          { ...T(0.85, 0.9, 0.9), offset: 0.5, easing: "ease-out" }, // ~400ms: near full spread
          { ...T(0.93, 0.75, 0.7), offset: 0.63, easing: "ease-in-out" },
          { ...T(1, 0.3, 0), offset: 1 }, // ~820ms: dissolved
        ];
    const anim = dot.animate(frames, {
      duration: (calm ? 420 : DURATION) * rnd(0.88, 1.08),
      delay: calm ? 0 : rnd(0, 40),
      easing: "linear", // real-time offsets; easing is per keyframe
      fill: "both",
    });
    anim.onfinish = done;
    anim.oncancel = done;
  }
}

export function initClickBlobs() {
  if (typeof window === "undefined") return;
  let lastPointer = "";
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType === "touch" || e.button !== 0) return; // touch → on tap (click)
      const b = e.target?.closest?.(SELECTOR);
      if (b) spawn(b, e.clientX, e.clientY);
    },
    true
  );
  window.addEventListener("pointerup", (e) => (lastPointer = e.pointerType), true);
  window.addEventListener(
    "click",
    (e) => {
      const b = e.target?.closest?.(SELECTOR);
      if (!b) return;
      const byMouse = e.detail > 0 && lastPointer && lastPointer !== "touch";
      if (byMouse) return; // already played on press
      const fromPoint = e.detail > 0; // tap: lean toward the finger; keyboard: centred
      spawn(b, fromPoint ? e.clientX : null, fromPoint ? e.clientY : null);
    },
    true
  );
}
