/* =============================================================================
 * River drawing (RiverJourney.jsx): turns the river samples (riverGeometry.js) into SVG.
 * Vector only, no images of a river: a body polygon with slightly ragged banks, deep-blue
 * shading that gathers on the OUTER bank of every bend (where the current digs in), a pale
 * sheen on the inner bank, dry-brush streaks that follow the current, broken rims, and a
 * fine paper/brush grain. Colours come from CSS classes (RiverJourney.css), so both themes work.
 *
 * The page-long drawing is cut into horizontal TILES (separate <svg>s sharing the page
 * coordinate system through their viewBox). Only the tile where the river is currently
 * being drawn needs its reveal mask updated; tiles fully above are static, tiles below are
 * hidden, and the browser skips off-screen tiles entirely.
 * ========================================================================== */
import { STEP, makeNoise, rng } from "./riverGeometry";

export const TILE_H = 1400;

const f1 = (v) => Math.round(v * 10) / 10;

/** A sub-range of samples [a, b] (inclusive) as an open polyline "M … L …", every `every` samples. */
function line(pts, a, b, every, map) {
  let d = "";
  for (let i = a; i <= b; i += every) {
    const p = map(i);
    d += (d ? "L" : "M") + f1(p.x) + " " + f1(p.y);
  }
  if ((b - a) % every) {
    const p = map(b);
    d += "L" + f1(p.x) + " " + f1(p.y);
  }
  return d;
}
/** A band between two offset curves: (from a to b along `outer`) then back along `inner`. */
function band(a, b, every, outer, inner) {
  let d = "";
  for (let i = a; i <= b; i += every) {
    const p = outer(i);
    d += (d ? "L" : "M") + f1(p.x) + " " + f1(p.y);
  }
  const last = b - ((b - a) % every);
  if (last !== b) {
    const p = outer(b);
    d += "L" + f1(p.x) + " " + f1(p.y);
    const q = inner(b);
    d += "L" + f1(q.x) + " " + f1(q.y);
  }
  for (let i = last; i >= a; i -= every) {
    const p = inner(i);
    d += "L" + f1(p.x) + " " + f1(p.y);
  }
  return d + "Z";
}

let grainUrl = null;
/** A small painterly grain texture (generated once): fine speckle + short horizontal strokes. */
function grain() {
  if (grainUrl) return grainUrl;
  const c = document.createElement("canvas");
  c.width = c.height = 180;
  const g = c.getContext("2d");
  const r = rng(3);
  for (let i = 0; i < 2600; i++) {
    const v = r();
    g.fillStyle = v > 0.5 ? `rgba(255,255,255,${0.25 + r() * 0.35})` : `rgba(10,40,80,${0.18 + r() * 0.3})`;
    g.fillRect(r() * 180, r() * 180, 1 + r() * 1.2, 1 + r() * 1.2);
  }
  g.lineCap = "round";
  for (let i = 0; i < 140; i++) {
    const v = r();
    g.strokeStyle = v > 0.45 ? `rgba(255,255,255,${0.15 + r() * 0.25})` : `rgba(15,50,95,${0.12 + r() * 0.2})`;
    g.lineWidth = 0.6 + r() * 1.4;
    const x = r() * 180, y = r() * 180, l = 6 + r() * 26;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + l / 2, y + (r() - 0.5) * 3, x + l, y + (r() - 0.5) * 2);
    g.stroke();
  }
  grainUrl = c.toDataURL("image/png");
  return grainUrl;
}

/** Banks, shading weights and streak recipes for a river (computed once per geometry). */
export function prepare(R) {
  const n = R.pts.length;
  const nA = makeNoise(31), nB = makeNoise(53), nC = makeNoise(71), nD = makeNoise(89);
  // ragged banks: slow swell + fine brush jitter, independent on each side
  const wR = new Float32Array(n), wL = new Float32Array(n);
  const deepR = new Float32Array(n), deepL = new Float32Array(n);
  const K = R.compact ? 70 : 150;
  for (let i = 0; i < n; i++) {
    const s = i * STEP;
    const w = R.ws[i];
    wR[i] = w * (1 + 0.1 * nA(s / 95) + 0.045 * nB(s / 17) + 0.02 * nD(s / 6));
    wL[i] = w * (1 + 0.1 * nC(s / 105) + 0.045 * nD(s / 15) + 0.02 * nB(s / 5));
    const c = R.curv[i] * K;
    // turning right (c > 0) → the current presses on the LEFT bank, and vice versa
    deepL[i] = Math.min(1, 0.26 + Math.max(0, c) * 1.2 + 0.16 * nA(s / 300));
    deepR[i] = Math.min(1, 0.26 + Math.max(0, -c) * 1.2 + 0.16 * nC(s / 300));
  }
  const at = (i, off) => {
    const p = R.pts[i], m = R.norms[i];
    return { x: p.x + m.x * off, y: p.y + m.y * off };
  };
  // streaks: position across the water (-1 left bank … 1 right bank), wander, colour, dashes
  const r = rng(11);
  const streaks = [];
  const COUNT = R.compact ? 16 : 28;
  for (let j = 0; j < COUNT; j++) {
    const f = -0.9 + (1.8 * (j + r())) / COUNT;
    const v = r();
    const kind = v < 0.3 ? "light" : v < 0.62 ? "deep" : "mid";
    const dash = [];
    for (let q = 0; q < 6; q++) dash.push(Math.round(20 + r() * (kind === "light" ? 120 : 280)), Math.round(20 + r() * 220));
    streaks.push({ f, kind, width: f1((0.5 + r() * r() * (R.compact ? 2.2 : 4)) * Math.max(0.7, R.k)), dash: dash.join(" "), phase: Math.round(r() * 400), wob: 0.06 + r() * 0.12, seed: j });
  }
  const wobN = makeNoise(97);
  const sides = { wR, wL, deepR, deepL };
  const P = {
    R,
    n,
    edgeR: (i, extra = 0) => at(i, wR[i] + extra),
    edgeL: (i, extra = 0) => at(i, -wL[i] - extra),
    // a point `t` of the way from the bank inward (t = 0 bank, 1 = the other bank)
    inR: (i, t) => at(i, wR[i] - t * (wR[i] + wL[i])),
    inL: (i, t) => at(i, -wL[i] + t * (wR[i] + wL[i])),
    streak: (st) => (i) => {
      const w = st.f > 0 ? wR[i] : wL[i];
      return at(i, (st.f + st.wob * wobN(i * STEP / 230 + st.seed * 13)) * w);
    },
    streaks,
    wob: wobN,
    ...sides,
  };
  return P;
}

/** The SVG for one tile: page band [top, top + TILE_H]. Returns null when the river doesn't pass. */
export function tileSvg(P, tileIndex, vw, endFadeFrom) {
  const { R } = P;
  const top = tileIndex * TILE_H;
  const bottom = top + TILE_H;
  const pad = 150;
  // the samples that matter for this band (+ pad so pieces overlap the tile edges)
  let a = -1, b = -1;
  for (let i = 0; i < P.n; i++) {
    const y = R.pts[i].y;
    if (y >= top - pad && y <= bottom + pad) {
      if (a < 0) a = i;
      b = i;
    }
  }
  if (a < 0 || b - a < 2) return null;
  const id = `rv${tileIndex}`;
  const ev = R.compact ? 2 : 2; // bank detail every 8px
  const body = band(a, b, ev, (i) => P.edgeR(i), (i) => P.edgeL(i));
  const deep = (side, t, cls) => {
    const outer = side === "R" ? (i) => P.edgeR(i) : (i) => P.edgeL(i);
    const inner = side === "R" ? (i) => P.inR(i, t * P.deepR[i]) : (i) => P.inL(i, t * P.deepL[i]);
    return `<path class="${cls}" d="${band(a, b, 3, outer, inner)}"/>`;
  };
  const sheen = (side) => {
    // a pale wash on the inner bank (opposite the deep side)
    const o = (i) => 0.1 + 0.08 * P.wob(i * STEP / 140 + (side === "R" ? 0 : 50));
    const t = (i) => o(i) + Math.max(0.02, 0.3 * (1 - (side === "R" ? P.deepR[i] : P.deepL[i])) + 0.1 * P.wob(i * STEP / 90 + 9));
    const outer = side === "R" ? (i) => P.inR(i, o(i)) : (i) => P.inL(i, o(i));
    const inner = side === "R" ? (i) => P.inR(i, t(i)) : (i) => P.inL(i, t(i));
    return `<path class="rv-sheen" d="${band(a, b, 4, outer, inner)}"/>`;
  };
  const streaks = P.streaks
    .map(
      (st) =>
        `<path class="rv-streak rv-streak--${st.kind}" stroke-width="${st.width}" stroke-dasharray="${st.dash}" stroke-dashoffset="${st.phase}" d="${line(R.pts, a, b, 3, P.streak(st))}"/>`
    )
    .join("");
  const rims =
    `<path class="rv-rim" d="${line(R.pts, a, b, 2, (i) => P.edgeR(i, -0.6))}"/>` +
    `<path class="rv-rim" d="${line(R.pts, a, b, 2, (i) => P.edgeL(i, -0.6))}"/>` +
    `<path class="rv-fleck" d="${line(R.pts, a, b, 2, (i) => P.edgeR(i, 1.6))}"/>` +
    `<path class="rv-fleck rv-fleck--b" d="${line(R.pts, a, b, 2, (i) => P.edgeL(i, 1.6))}"/>`;
  const centre = line(R.pts, a, b, 2, (i) => R.pts[i]);
  const maxW = Math.max(...R.ws.slice(a, b + 1)) * 1.25 + 24;
  const fade =
    endFadeFrom < bottom + pad
      ? `<linearGradient id="${id}-fg" gradientUnits="userSpaceOnUse" x1="0" y1="${f1(endFadeFrom)}" x2="0" y2="${f1(R.footerTop)}"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>` +
        `<mask id="${id}-fade" maskUnits="userSpaceOnUse" x="0" y="${top}" width="${vw}" height="${TILE_H}"><rect x="0" y="${top}" width="${vw}" height="${TILE_H}" fill="url(#${id}-fg)"/></mask>`
      : "";
  return {
    a,
    b,
    top,
    html:
      `<svg class="rv-tile" data-tile="${tileIndex}" style="top:${top}px;height:${TILE_H}px" width="${vw}" height="${TILE_H}" viewBox="0 ${top} ${vw} ${TILE_H}" aria-hidden="true" focusable="false">` +
      `<defs>` +
      `<clipPath id="${id}-clip"><path d="${body}"/></clipPath>` +
      `<pattern id="${id}-grain" patternUnits="userSpaceOnUse" width="180" height="180"><image href="${grain()}" width="180" height="180"/></pattern>` +
      `<mask id="${id}-reveal" maskUnits="userSpaceOnUse" x="0" y="${top}" width="${vw}" height="${TILE_H}">` +
      // the drawn part: a fat stroke along the centre line, cut by its dash; three softer
      // strokes just behind the head feather the front of the water
      `<path class="rv-mask" pathLength="1" stroke-width="${f1(maxW * 2)}" d="${centre}"/>` +
      `<path class="rv-mask rv-mask--soft" pathLength="1" stroke-width="${f1(maxW * 2)}" d="${centre}"/>` +
      `<path class="rv-mask rv-mask--soft" pathLength="1" stroke-width="${f1(maxW * 2)}" d="${centre}"/>` +
      `</mask>` +
      fade +
      `</defs>` +
      `<g ${fade ? `mask="url(#${id}-fade)"` : ""}><g class="rv-water" mask="url(#${id}-reveal)">` +
      `<path class="rv-body" d="${body}"/>` +
      `<g clip-path="url(#${id}-clip)">` +
      deep("R", 0.62, "rv-deep rv-deep--1") +
      deep("L", 0.62, "rv-deep rv-deep--1") +
      deep("R", 0.36, "rv-deep rv-deep--2") +
      deep("L", 0.36, "rv-deep rv-deep--2") +
      deep("R", 0.15, "rv-deep rv-deep--3") +
      deep("L", 0.15, "rv-deep rv-deep--3") +
      sheen("R") +
      sheen("L") +
      streaks +
      `<rect class="rv-grain" x="0" y="${top - pad}" width="${vw}" height="${TILE_H + 2 * pad}" fill="url(#${id}-grain)"/>` +
      `</g>` +
      rims +
      `</g></g></svg>`,
  };
}
