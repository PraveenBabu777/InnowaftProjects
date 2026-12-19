import { useEffect, useRef, useState } from "react";
import "@fontsource/bodoni-moda/latin-400.css"; // editorial serif (uppercase lines)
import "@fontsource/pinyon-script/latin-400.css"; // flowing italic script (middle word)
import "./FoggedGlass.css";

/* Fogged glass over the Home screen.
   A cold, misty, condensation-covered pane covers the page; the visitor drags on it.
   Dragging leaves no visible mark. On release, the fog, the droplets AND the engraved
   typography (they share one mask) clear as a soft, irregular vapour front spreading out
   from where the visitor dragged until the whole pane is clear; then the layer is removed
   and the real Home screen stays. Enter/Space/Esc fades it away for keyboard users.
   Typography follows the reference composition only (centred, serif caps / overlapping
   script / serif caps); the words are Innowaft's own. */
const WORDS = { top: "WE", script: "Craft", bottom: "TOMORROW" };

const MASK_SCALE = 0.25; // mask canvas resolution vs. CSS px (soft edges for free)
const REVEAL_MS = 2400; // how long the clearing takes to spread from a released wipe
const FEATHER = 2.4; // softness of the advancing fog front, in mask px (x4 in CSS px)
let shownThisLoad = false; // once per page load (not again on Home ↔ Projects menu changes)

export default function FoggedGlass() {
  const [state, setState] = useState(() => (shownThisLoad ? "gone" : "fogged"));
  const rootRef = useRef(null);
  const fogRef = useRef(null);
  const dropsRef = useRef(null);
  const typeRef = useRef(null);

  useEffect(() => {
    if (state !== "fogged") return;
    shownThisLoad = true;
    const root = rootRef.current;
    const layers = [fogRef.current, dropsRef.current, typeRef.current];
    const mask = document.createElement("canvas");
    const mctx = mask.getContext("2d", { willReadFrequently: true });
    let w = 0, h = 0, raf = 0, dirty = false, down = false, done = false;

    const applyMask = () => {
      raf = 0;
      if (!dirty) return;
      dirty = false;
      const url = `url(${mask.toDataURL()})`;
      for (const el of layers) {
        el.style.maskImage = url;
        el.style.webkitMaskImage = url;
      }
    };
    const schedule = () => {
      dirty = true;
      if (!raf) raf = requestAnimationFrame(applyMask);
    };

    // ---- reveal on release: the wiped shape spreads outward until the glass is clear ----
    // The fog retreats from the edge of the drag path, following its shape (a noisy
    // distance field, so the front stays soft and irregular), and the layer is removed
    // once the whole pane is clear, leaving the Home screen.
    let closeRaf = 0;
    const stopClosing = () => {
      if (closeRaf) cancelAnimationFrame(closeRaf);
      closeRaf = 0;
    };
    const startReveal = (cx, cy) => {
      stopClosing();
      const W = mask.width, H = mask.height, N = W * H;
      const img = mctx.getImageData(0, 0, W, H), d = img.data;
      const fogged = new Uint8Array(N).fill(1), a0 = new Uint8Array(N); // a0: alpha at release
      for (let i = 0; i < N; i++) a0[i] = d[i * 4 + 3];
      // The drag leaves no mark: the clearing grows as a soft, irregular blob from the
      // centre of where the visitor dragged, not from the shape of the drag path.
      const mx = cx * MASK_SCALE, my = cy * MASK_SCALE;
      const dist = new Float32Array(N);
      let maxD = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const v = Math.hypot(x - mx, y - my);
        dist[y * W + x] = v;
        if (v > maxD) maxD = v;
      }
      // noise bends the front so the fog retreats as soft, uneven vapour, not a ring
      const big = Math.max(7, maxD * 0.16);
      const n1 = smoothNoise(W, H, 7, 101), n2 = smoothNoise(W, H, 21, 202), n3 = smoothNoise(W, H, 12, 303);
      const edge = new Float32Array(N), phase = new Float32Array(N);
      let maxE = 0;
      for (let i = 0; i < N; i++) {
        if (!fogged[i]) continue;
        const e = Math.max(0, dist[i] + (n1[i] - 0.5) * big + (n2[i] - 0.5) * 2.6);
        edge[i] = e;
        phase[i] = n3[i] * 12.57;
        if (e > maxE) maxE = e;
      }
      done = true; // no more wiping: the glass is on its way out
      root.style.pointerEvents = "none";
      const t0 = performance.now();
      const frame = (now) => {
        const k = Math.min(1, (now - t0) / REVEAL_MS);
        const ease = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; // gather, then sweep
        const R = -(FEATHER + 1) + ease * (maxE + 2 * FEATHER + 3);
        for (let i = 0; i < N; i++) {
          // (wiped pixels have edge 0, so their leftover haze clears first)
          // condensation shimmer along the retreating boundary
          const E = edge[i] + 0.8 * Math.sin(now * 0.004 + phase[i]);
          d[i * 4 + 3] = Math.min(a0[i], 255 * smoothstep(R - FEATHER, R + FEATHER, E));
        }
        mctx.putImageData(img, 0, 0);
        schedule();
        if (k < 1) closeRaf = requestAnimationFrame(frame);
        else { closeRaf = 0; setState("gone"); }
      };
      closeRaf = requestAnimationFrame(frame);
      return true;
    };

    const resize = () => {
      stopClosing();
      const nw = window.innerWidth, nh = window.innerHeight;
      const old = w ? mctx.getImageData(0, 0, mask.width, mask.height) : null;
      const ow = mask.width, oh = mask.height;
      w = nw; h = nh;
      mask.width = Math.max(1, Math.round(w * MASK_SCALE));
      mask.height = Math.max(1, Math.round(h * MASK_SCALE));
      mctx.fillStyle = "#fff";
      mctx.fillRect(0, 0, mask.width, mask.height);
      if (old) { // keep what was already wiped, stretched to the new size
        const tmp = document.createElement("canvas");
        tmp.width = ow; tmp.height = oh;
        tmp.getContext("2d").putImageData(old, 0, 0);
        mctx.clearRect(0, 0, mask.width, mask.height);
        mctx.drawImage(tmp, 0, 0, mask.width, mask.height);
      }
      paintDrops(dropsRef.current, w, h);
      schedule();
    };

    // dragging draws nothing on the glass (no visible trail): it only records where the
    // visitor dragged, so the reveal on release can start from there
    let sx = 0, sy = 0, sn = 0;
    const wipe = (x, y) => { sx += x; sy += y; sn++; };
    const finish = () => {
      if (done) return;
      done = true;
      setState("clearing");
    };

    const onDown = (e) => {
      down = true; sx = sy = sn = 0;
      root.setPointerCapture?.(e.pointerId);
      wipe(e.clientX, e.clientY);
    };
    const onMove = (e) => {
      if (!down) return;
      const evs = e.getCoalescedEvents?.() || [e];
      for (const ev of evs) wipe(ev.clientX, ev.clientY);
    };
    const onUp = () => {
      if (!down) return;
      down = false;
      if (!done && sn) startReveal(sx / sn, sy / sn);
    };
    const onKey = (e) => { if (e.key === "Enter" || e.key === " " || e.key === "Escape") { e.preventDefault(); finish(); } };

    resize();
    window.addEventListener("resize", resize);
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);
    root.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      stopClosing();
      window.removeEventListener("resize", resize);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      root.removeEventListener("keydown", onKey);
    };
  }, [state]);

  useEffect(() => {
    if (state !== "clearing") return;
    const t = setTimeout(() => setState("gone"), 1400);
    return () => clearTimeout(t);
  }, [state]);

  if (state === "gone") return null;
  return (
    <div
      ref={rootRef}
      className={`fogged-glass${state === "clearing" ? " is-clearing" : ""}`}
      role="button"
      tabIndex={0}
      aria-label="Fogged glass. Drag to wipe it clear, or press Enter to clear it."
    >
      <div ref={fogRef} className="fogged-glass__fog" />
      <canvas ref={dropsRef} className="fogged-glass__drops" aria-hidden="true" />
      <div ref={typeRef} className="fogged-glass__type" aria-hidden="true">
        <span className="fogged-glass__caps fogged-glass__caps--top">{WORDS.top}</span>
        <span className="fogged-glass__script">{WORDS.script}</span>
        <span className="fogged-glass__caps fogged-glass__caps--bottom">{WORDS.bottom}</span>
      </div>
    </div>
  );
}

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/* Smooth value noise in [0, 1] over a W x H grid, `cells` lattice cells across. */
function smoothNoise(W, H, cells, seed) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const G = cells + 1, grid = Array.from({ length: G * G }, () => rnd());
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const gy = (y / H) * cells, iy = Math.min(cells - 1, gy | 0), fy = gy - iy, sy = fy * fy * (3 - 2 * fy);
    for (let x = 0; x < W; x++) {
      const gx = (x / W) * cells, ix = Math.min(cells - 1, gx | 0), fx = gx - ix, sx = fx * fx * (3 - 2 * fx);
      const a = grid[iy * G + ix], b = grid[iy * G + ix + 1], c = grid[(iy + 1) * G + ix], e = grid[(iy + 1) * G + ix + 1];
      const top = a + (b - a) * sx;
      out[y * W + x] = top + (c + (e - c) * sx - top) * sy;
    }
  }
  return out;
}

/* Condensation, after the photo reference: a dense granular frost of fine grains (bright
   on their lit side, dark on the other), thickest in a soft band across the middle and
   thinning towards the top and the bottom, warmer and brighter near the light source; plus
   a scatter of larger irregular drops and flakes. Painted once per size, fixed seed. */
function paintDrops(cv, w, h) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = Math.round(w * dpr), H = Math.round(h * dpr);
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d");
  let seed = 1337;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // smooth value noise for patchy density
  const G = 9, grid = Array.from({ length: (G + 1) * (G + 1) }, rnd);
  const noise = (x, y) => {
    const gx = x * G, gy = y * G, ix = Math.min(G - 1, gx | 0), iy = Math.min(G - 1, gy | 0);
    const fx = gx - ix, fy = gy - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const v = (a, b) => grid[b * (G + 1) + a];
    const top = v(ix, iy) + (v(ix + 1, iy) - v(ix, iy)) * sx;
    const bot = v(ix, iy + 1) + (v(ix + 1, iy + 1) - v(ix, iy + 1)) * sx;
    return top + (bot - top) * sy;
  };
  const LX = 0.58, LY = 0.3; // light source (matches the CSS glow)
  const density = (u, v) => {
    const band = Math.exp(-((v - 0.46 + (u - 0.5) * 0.12) ** 2) / 0.035); // diagonal middle band
    return Math.min(1, 0.12 + band * 0.75 + (noise(u, v) - 0.5) * 0.55) * (v > 0.8 ? 1 - (v - 0.8) * 4 : 1);
  };
  const glowAt = (u, v) => Math.exp(-(((u - LX) * (w / h)) ** 2 + (v - LY) ** 2) / 0.06);

  // 1) granular frost, straight into pixels (fast for hundreds of thousands of grains)
  const img = c.createImageData(W, H), d = img.data;
  const put = (x, y, r, g, b, a) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    // "over" blend in straight (non-premultiplied) alpha, as ImageData stores it
    const k = (y * W + x) * 4, A = Math.min(1, a / 255), dA = (d[k + 3] / 255) * (1 - A), oA = A + dA;
    d[k] = (r * A + d[k] * dA) / oA; d[k + 1] = (g * A + d[k + 1] * dA) / oA; d[k + 2] = (b * A + d[k + 2] * dA) / oA;
    d[k + 3] = oA * 255;
  };
  const grains = Math.round((W * H) / 2.6);
  for (let i = 0; i < grains; i++) {
    const u = rnd(), v = rnd();
    if (rnd() > density(u, v)) continue;
    const x = (u * W) | 0, y = (v * H) | 0, gl = glowAt(u, v);
    const size = rnd() < 0.08 * dpr ? 2 : 1;
    // lit side (warm near the light), shadow side just below/right
    const br = 205 + gl * 50, bg = 218 + gl * 32, bb = 226 + gl * 2;
    const a = (40 + rnd() * 110) * (0.55 + gl * 0.75);
    for (let oy = 0; oy < size; oy++) for (let ox = 0; ox < size; ox++) put(x + ox, y + oy, Math.min(255, br + 60), Math.min(255, bg + 55), Math.min(255, bb + 50), Math.min(255, a));
    if (rnd() < 0.35) put(x + size, y + size, 40, 56, 66, a * 0.25);
  }
  c.putImageData(img, 0, 0);

  // 2) larger drops and flakes: irregular, elongated, lit edge + dark edge
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const drops = Math.round((w * h) / 2600);
  for (let i = 0; i < drops; i++) {
    const u = rnd(), v = rnd();
    if (rnd() > 0.35 + density(u, v) * 0.5) continue;
    const x = u * w, y = v * h, gl = glowAt(u, v);
    const big = rnd() < 0.05 && v < 0.45; // a few chunky flakes, mostly up top
    const r = big ? 5 + rnd() * 7 : 1.2 + rnd() * 2.6;
    const n = 5 + ((rnd() * 4) | 0), rot = rnd() * Math.PI, stretch = 1 + rnd() * 1.6;
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.beginPath();
    for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2, rr = r * (0.65 + rnd() * 0.5);
      const px = Math.cos(t) * rr * stretch, py = Math.sin(t) * rr;
      k ? c.lineTo(px, py) : c.moveTo(px, py);
    }
    c.closePath();
    c.fillStyle = `rgba(${215 + gl * 40},${226 + gl * 24},${232},${0.32 + gl * 0.3})`; // clear body
    c.fill();
    c.lineWidth = big ? 1 : 0.6;
    c.strokeStyle = `rgba(252,252,248,${0.35 + gl * 0.4})`; // lit rim
    c.stroke();
    c.translate(0.6, 0.9);
    c.strokeStyle = "rgba(30,46,56,0.22)"; // shadow rim
    c.stroke();
    c.restore();
  }
}
