/* =============================================================================
 * River geometry (RiverJourney.jsx). One continuous centre line for the whole projects
 * screen, in PAGE pixels (the same coordinate system as the boat), built from the real
 * positions of the hero, every project image/caption and the footer:
 *
 *   hero (thin "distant" source above the page) → S-bend → the channel beside project 01
 *   → S-bend across the gap under its caption → the channel beside project 02 → … → footer.
 *
 * Every joint is vertical, so the cubic pieces join smoothly; a slow noise then meanders
 * the line sideways and varies the width, and a last pass narrows the water wherever it
 * would come closer than `gutter` to an image or caption (the river never covers content).
 * The result is resampled every STEP px: points, normals, widths, cumulative length,
 * curvature. The boat reads the very same samples (pointAt), so it always sits on the water.
 * ========================================================================== */

export const STEP = 4; // px between samples along the river

/* ---- seeded noise (fixed seed: the river looks the same on every visit) ---- */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function makeNoise(seed) {
  const r = rng(seed);
  const T = Array.from({ length: 1024 }, () => r() * 2 - 1);
  return (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return T[i & 1023] * (1 - u) + T[(i + 1) & 1023] * u;
  };
}
export { rng };

const smooth = (t) => t * t * (3 - 2 * t);

/* ---- read the page ---- */
export function measurePage() {
  const sy = window.scrollY;
  const vw = document.documentElement.clientWidth || window.innerWidth;
  const vh = window.innerHeight;
  const hero = document.querySelector(".projects");
  const footer = document.querySelector(".site-footer");
  const blocks = [...document.querySelectorAll(".showcase")];
  if (!hero || !footer || !blocks.length) return null;
  const pageRect = (el) => {
    const r = el.getBoundingClientRect();
    return { l: r.left, r: r.right, t: r.top + sy, b: r.bottom + sy };
  };
  const compact = blocks[0].classList.contains("showcase--compact");
  // the thumbnail index (fixed, left edge) is shown on roomy desktops only
  const indexR = !compact && vw > 899 && vh > 559 ? 112 : 0;
  return {
    vw,
    vh,
    compact,
    scale: Math.min(1, vw / 1440),
    indexR,
    heroBottom: pageRect(hero).b,
    footerTop: pageRect(footer).t,
    blocks: blocks.map((el) => {
      const img = el.querySelector(".showcase__image");
      const cap = el.querySelector(".showcase__caption");
      return { side: el.dataset.side || "left", img: pageRect(img), cap: pageRect(cap) };
    }),
  };
}

/* ---- the centre line as cubic pieces with vertical joints ---- */
function sCurve(a, b, pull = 0.86) {
  const k = (b.y - a.y) * pull;
  return [a, { x: a.x, y: a.y + k }, { x: b.x, y: b.y - k }, b];
}
function bez(p, t) {
  const m = 1 - t;
  const a = m * m * m, b = 3 * m * m * t, c = 3 * m * t * t, d = t * t * t;
  return { x: a * p[0].x + b * p[1].x + c * p[2].x + d * p[3].x, y: a * p[0].y + b * p[1].y + c * p[2].y + d * p[3].y };
}

export function buildRiver(M) {
  const { vw, vh, compact, scale: s, blocks } = M;
  const k = compact ? 1 : s;
  const hwCap = compact ? Math.round(29 + vw * 0.02) : 66 * s;
  const gutter = compact ? 7 : 16 * s;

  // channel beside each image: the river's centre x and its usual half-width
  const ch = blocks.map((b) => {
    let lo, hi, cx;
    if (b.side === "left") {
      lo = b.img.r;
      hi = vw;
      cx = Math.min((lo + hi) / 2, lo + 200 * k);
    } else {
      lo = M.indexR;
      hi = b.img.l;
      cx = Math.max((lo + hi) / 2, hi - 200 * k);
    }
    const hw = Math.max(compact ? 16 : 20, Math.min(hwCap, (hi - lo) / 2 - gutter));
    return { cx, hw };
  });

  // key points (x, y) joined by S-curves; width keys at each point
  const P = [];
  const W = [];
  const add = (x, y, hw) => {
    P.push({ x, y });
    W.push(hw);
  };
  const hw0 = ch[0].hw;
  // the source: thin and "far away", above the top of the page (the boat waits up there)
  add(vw * 0.64, -0.5 * vh, 1.5);
  add(vw * (compact ? 0.7 : 0.5), 0.12 * vh, hw0 * 0.28);
  add(vw * (compact ? 0.3 : 0.27), 0.46 * vh, hw0 * 0.6);
  const crossings = []; // index of key points that sit mid-gap (narrower water)
  blocks.forEach((b, i) => {
    const c = ch[i];
    const h = b.img.b - b.img.t;
    const above = i === 0 ? b.img.t - M.heroBottom : b.img.t - blocks[i - 1].cap.b;
    add(c.cx, b.img.t - Math.min(above * 0.18, 40 * k), c.hw);
    add(c.cx, b.img.t + h * 0.5, c.hw);
    add(c.cx, Math.max(b.img.b, b.cap.b) + 6 * k, c.hw);
  });
  // the mouth: widens as it pours into the footer
  const last = ch[ch.length - 1];
  add(vw * 0.5, M.footerTop + 30, last.hw * 1.35);

  // segments: vertical runs inside a channel are straight (noise meanders them later);
  // everything else is an S-curve
  const segs = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1];
    if (Math.abs(a.x - b.x) < 1) segs.push({ p: [a, { x: a.x, y: a.y + (b.y - a.y) / 3 }, { x: b.x, y: b.y - (b.y - a.y) / 3 }, b], w0: W[i], w1: W[i + 1], cross: false });
    else {
      segs.push({ p: sCurve(a, b), w0: W[i], w1: W[i + 1], cross: true, gap: b.y - a.y });
      crossings.push(segs.length - 1);
    }
  }

  // dense sampling → uniform resample every STEP px
  const raw = [];
  const rawW = [];
  segs.forEach((sg, si) => {
    const n = Math.max(8, Math.ceil(Math.hypot(sg.p[3].x - sg.p[0].x, sg.p[3].y - sg.p[0].y) / 1.5));
    for (let j = si ? 1 : 0; j <= n; j++) {
      const t = j / n;
      raw.push(bez(sg.p, t));
      let w = sg.w0 + (sg.w1 - sg.w0) * smooth(t);
      // narrower where it crosses between projects (keeps the S-bend clear of the content)
      if (sg.cross && si > 2) w = Math.min(w, Math.max(14 * k, sg.gap * 0.3) + (w - sg.gap * 0.3) * Math.abs(2 * t - 1) ** 3);
      rawW.push(w);
    }
  });
  let { pts, ws } = resample(raw, rawW, STEP);

  // organic meander: a slow sideways drift, strongest mid-run, kept on screen
  const nz = makeNoise(7);
  const nzW = makeNoise(19);
  let tan = tangents(pts);
  pts = pts.map((p, i) => {
    const n = { x: -tan[i].y, y: tan[i].x };
    const amp = ws[i] * 0.95;
    const d = amp * (nz(i * STEP / 620) * 0.8 + nz(i * STEP / 210 + 40) * 0.2);
    const x = Math.max(ws[i] + 4, Math.min(vw - ws[i] - 4, p.x + n.x * d));
    return { x, y: p.y + n.y * d };
  });
  ({ pts, ws } = resample(pts, ws, STEP));
  // width: a slow swell, and the water spreads a little on the bends (like a real river)
  {
    const t2 = tangents(pts);
    const a2 = blur(unwrap(t2.map((t) => Math.atan2(t.y, t.x))), 12);
    const bend = blur(a2.map((a, i) => Math.abs(a2[Math.min(a2.length - 1, i + 1)] - a2[Math.max(0, i - 1)]) / (2 * STEP)), 20);
    ws = ws.map((w, i) => w * (1 + 0.28 * nzW(i * STEP / 420)) * (1 + Math.min(0.45, bend[i] * 55)));
  }

  // keep clear of every image and caption: limit the half-width by the distance to them
  const rects = blocks.flatMap((b) => [b.img, b.cap]);
  const maxW = pts.map((p) => {
    let d = Infinity;
    for (const r of rects) {
      if (r.t - p.y > 400 || p.y - r.b > 400) continue;
      const dx = Math.max(r.l - p.x, 0, p.x - r.r);
      const dy = Math.max(r.t - p.y, 0, p.y - r.b);
      d = Math.min(d, Math.hypot(dx, dy));
    }
    return d - gutter;
  });
  ws = ws.map((w, i) => Math.min(w, maxW[i]));
  ws = blur(erode(ws, 10), 12).map((w, i) => Math.max(compact ? 10 : 12, Math.min(w, maxW[i])));
  // the very start stays a hair-thin source
  ws = ws.map((w, i) => (i < 40 ? w * smooth(Math.min(1, (i + 1) / 40)) : w));

  tan = tangents(pts);
  const norms = tan.map((t) => ({ x: -t.y, y: t.x }));
  // signed curvature (smoothed): >0 turning right (clockwise on screen)
  const ang = [];
  let prev = 0;
  tan.forEach((t, i) => {
    let a = Math.atan2(t.y, t.x);
    if (i) while (a - prev > Math.PI) a -= 2 * Math.PI;
    if (i) while (a - prev < -Math.PI) a += 2 * Math.PI;
    ang.push(a);
    prev = a;
  });
  const sa = blur(unwrap(ang), 10);
  const curv = blur(sa.map((a, i) => (sa[Math.min(sa.length - 1, i + 1)] - sa[Math.max(0, i - 1)]) / (2 * STEP)), 14);
  const len = pts.map((_, i) => i * STEP);
  // y → length lookup: running max of y (the line goes down the page)
  const ymax = [];
  let m = -Infinity;
  pts.forEach((p) => ymax.push((m = Math.max(m, p.y))));
  return { pts, ws, norms, tan, curv, len, ymax, total: len[len.length - 1], footerTop: M.footerTop, compact, k, vw };
}

function resample(raw, rawW, step) {
  const pts = [raw[0]];
  const ws = [rawW[0]];
  let need = step;
  for (let i = 1; i < raw.length; i++) {
    let a = raw[i - 1];
    const b = raw[i];
    let seg = Math.hypot(b.x - a.x, b.y - a.y);
    let wa = rawW[i - 1];
    while (seg >= need) {
      const t = need / seg;
      const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      const w = wa + (rawW[i] - wa) * t;
      pts.push(p);
      ws.push(w);
      a = p;
      wa = w;
      seg -= need;
      need = step;
    }
    need -= seg;
  }
  return { pts, ws };
}
function unwrap(a) {
  const out = [a[0]];
  for (let i = 1; i < a.length; i++) {
    let v = a[i];
    while (v - out[i - 1] > Math.PI) v -= 2 * Math.PI;
    while (v - out[i - 1] < -Math.PI) v += 2 * Math.PI;
    out.push(v);
  }
  return out;
}
function tangents(pts) {
  return pts.map((_, i) => {
    const a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 2)];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  });
}
function blur(arr, r) {
  const out = new Array(arr.length);
  let sum = 0;
  const n = arr.length;
  const at = (i) => arr[Math.max(0, Math.min(n - 1, i))];
  for (let i = -r; i <= r; i++) sum += at(i);
  for (let i = 0; i < n; i++) {
    out[i] = sum / (2 * r + 1);
    sum += at(i + r + 1) - at(i - r);
  }
  return out;
}
function erode(arr, r) {
  return arr.map((_, i) => {
    let m = Infinity;
    for (let j = i - r; j <= i + r; j++) m = Math.min(m, arr[Math.max(0, Math.min(arr.length - 1, j))]);
    return m;
  });
}

/** The point, direction and half-width at `l` px along the river (interpolated samples). */
export function pointAt(R, l) {
  const f = Math.max(0, Math.min(R.pts.length - 1.001, l / STEP));
  const i = Math.floor(f);
  const t = f - i;
  const a = R.pts[i], b = R.pts[i + 1];
  // heading from a wider window, so the boat turns smoothly
  const ta = R.pts[Math.max(0, i - 6)], tb = R.pts[Math.min(R.pts.length - 1, i + 7)];
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: Math.atan2(tb.y - ta.y, tb.x - ta.x),
    hw: R.ws[i],
  };
}

/** The length along the river where it first reaches page height `y`. */
export function lengthAtY(R, y) {
  const Y = R.ymax;
  if (y <= Y[0]) return 0;
  if (y >= Y[Y.length - 1]) return R.total;
  let lo = 0, hi = Y.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (Y[mid] < y) lo = mid;
    else hi = mid;
  }
  const t = (y - Y[lo]) / Math.max(1e-6, Y[hi] - Y[lo]);
  return (lo + t) * STEP;
}
