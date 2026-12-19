/* Fog forest: an original, procedurally painted misty-forest "photograph" for the home
   opening screen. Nothing is loaded: every tree, fog bank and grain speck is drawn here
   with a fixed seed, so the composition is the same on every visit and every screen.

   Far → near, each layer of trees is a little darker and sharper; fog is washed in between
   the layers and pooled at their feet, so depth comes from atmosphere, not from outlines.
   Two palettes share the same composition: "light" (muted off-white fog, charcoal trees)
   and "dark" (charcoal fog, near-black trees). */

// ---------------------------------------------------------------------------- tuning
export const PALETTES = {
  light: {
    skyTop: 0.7, // luminance (0..1) of the sky at the top edge
    skyMid: 0.87, // …where the light is brightest
    skyLow: 0.8, // …at the ground
    fog: 0.89, // the fog colour washed between layers
    ink: 0.12, // the nearest trees
    glow: 0.97, // the diffused light behind the trees
    vignette: 0.3,
    tint: [3, 1, -4], // a faint warm "old print" tint, in 0..255 steps (r, g, b)
  },
  dark: {
    skyTop: 0.14,
    skyMid: 0.3,
    skyLow: 0.2,
    fog: 0.31,
    ink: 0.035,
    glow: 0.42,
    vignette: 0.5,
    tint: [2, 1, -2],
  },
};

// Where the diffused light sits (fraction of width / height). The trees thin out around it.
const LIGHT_X = 0.64;
const LIGHT_Y = 0.32;
const SEED = 20261219;

// One entry per layer, far → near. depth 0..1 sets colour and fog; blur is in units of
// H/1000; base = where the trees stand (fraction of H); h = tree height range (fraction of H).
const LAYERS = [
  { depth: 0.04, blur: 16, base: 0.62, h: [0.18, 0.34], pines: 16, bare: 3 },
  { depth: 0.2, blur: 11, base: 0.7, h: [0.28, 0.48], pines: 13, bare: 4 },
  { depth: 0.38, blur: 7, base: 0.8, h: [0.4, 0.62], pines: 10, bare: 3 },
  { depth: 0.56, blur: 4.5, base: 0.92, h: [0.55, 0.82], pines: 6, bare: 3 },
  { depth: 0.74, blur: 3, base: 1.02, h: [0.75, 1.05], pines: 3, bare: 2 },
  { depth: 0.92, blur: 1.6, base: 1.08, h: [1.0, 1.3], pines: 0, bare: 0, hero: true },
  { depth: 1.0, blur: 3.2, base: 1.04, h: [0, 0], pines: 0, bare: 0, undergrowth: true },
];

// ---------------------------------------------------------------------------- helpers
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lerp = (a, b, t) => a + (b - a) * t;
const grey = (l, tint, a = 1) => {
  const v = Math.round(Math.max(0, Math.min(1, l)) * 255);
  return `rgba(${v + tint[0]},${v + tint[1]},${v + tint[2]},${a})`;
};
function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
let filterOK = null;
function canvasFilterSupported() {
  if (filterOK !== null) return filterOK;
  const ctx = makeCanvas(2, 2).getContext("2d");
  ctx.filter = "blur(2px)";
  filterOK = ctx.filter === "blur(2px)";
  return filterOK;
}

// ---------------------------------------------------------------------------- trees
/* A Japanese-garden style pine: a thin, slightly crooked trunk carrying flat, layered pads of
   needles with soft drooping edges; the lower trunk is mostly bare. */
function pine(ctx, rng, x, baseY, height, u, detail) {
  const topY = baseY - height;
  const lean = (rng() - 0.5) * 0.08 * height;
  const tw = Math.max(0.8 * u, height * (0.009 + rng() * 0.005));
  const xAt = (t) => x + lean * (1 - t) * (1 - t) * 0.6 + lean * (1 - t) * 0.4 + Math.sin(t * 9 + x) * height * 0.006;

  // trunk: tapered, slightly wavering
  ctx.beginPath();
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = base, 1 = top
    ctx.lineTo(xAt(t) - tw * (1 - t * 0.85), baseY - t * height);
  }
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    ctx.lineTo(xAt(t) + tw * (1 - t * 0.85), baseY - t * height);
  }
  ctx.fill();

  // pads of needles: either tiered from the top down to ~70% of the height, or an
  // umbrella crown on a long bare trunk
  const crown = rng() < 0.35;
  const tiers = crown ? 3 + Math.floor(rng() * 3) : 5 + Math.floor(rng() * 6);
  const reach = crown ? 0.18 + rng() * 0.1 : 0.55 + rng() * 0.2;
  const needleLen = Math.max(1.2 * u, height * 0.009);
  for (let i = 0; i < tiers; i++) {
    const f = (i + rng() * 0.6) / tiers; // 0 = top
    if (rng() < 0.12 && i > 1) continue; // a gap now and then
    const t = 1 - f * reach; // height fraction
    const ty = baseY - t * height;
    const tx = xAt(t);
    const w = height * (crown ? 0.12 + 0.12 * f : 0.05 + 0.3 * Math.pow(f, 0.85)) * (0.55 + rng() * 0.8);
    const left = rng() < 0.15 ? w * 0.08 : w * (0.3 + rng() * 0.8);
    const right = rng() < 0.15 ? w * 0.08 : w * (0.3 + rng() * 0.8);
    const thick = height * (0.018 + rng() * 0.02) + w * 0.07;

    // the branch that carries the pad
    ctx.lineWidth = Math.max(0.6 * u, tw * 0.45);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(tx, ty + thick * 0.8);
    ctx.quadraticCurveTo(tx - left * 0.5, ty + thick * 0.2, tx - left * 0.85, ty + thick * 0.1);
    ctx.moveTo(tx, ty + thick * 0.8);
    ctx.quadraticCurveTo(tx + right * 0.5, ty + thick * 0.2, tx + right * 0.85, ty + thick * 0.1);
    ctx.stroke();

    // the pad: a row of overlapping irregular, flattened clumps (ends lift slightly)
    const clumps = 3 + Math.floor((left + right) / (thick * 1.6));
    for (let k = 0; k < clumps; k++) {
      const s = clumps === 1 ? 0.5 : k / (clumps - 1);
      const cx = lerp(tx - left, tx + right, s) + (rng() - 0.5) * thick;
      const edge = Math.abs(s - 0.5) * 2;
      const cy = ty - edge * edge * thick * 0.5 + (rng() - 0.5) * thick * 0.35;
      const rx = thick * (0.9 + rng() * 0.9) * (1 - edge * 0.35);
      const ry = thick * (0.38 + rng() * 0.3) * (1 - edge * 0.3);
      pad(ctx, rng, cx, cy, rx, ry, needleLen, u, detail);
    }
  }
  // a small crown on top
  blob(ctx, rng, xAt(1), topY + height * 0.01, height * 0.02, height * 0.03, 0.3);
}

function blob(ctx, rng, cx, cy, rx, ry, jitter) {
  const n = 16;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 1 + (rng() - 0.5) * jitter * 2;
    const px = cx + Math.cos(a) * rx * r;
    const py = cy + Math.sin(a) * ry * r * (Math.sin(a) > 0 ? 1.1 : 0.85); // flatter on top
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

/* One pad of pine needles: a small dense core, then many tufts of short needles radiating
   out of it, so the edge is ragged and fibrous instead of a cut-out shape. */
function pad(ctx, rng, cx, cy, rx, ry, len, u, detail) {
  blob(ctx, rng, cx, cy + ry * 0.1, rx * 0.72, ry * 0.62, 0.45);
  const area = (rx * ry) / (len * len);
  const tufts = Math.min(detail ? 90 : 40, Math.max(6, Math.round(area * (detail ? 1.6 : 0.9))));
  ctx.lineWidth = Math.max(0.5 * u, len * 0.16);
  ctx.beginPath();
  for (let i = 0; i < tufts; i++) {
    // gaussian-ish spread inside the pad's ellipse
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 0.95;
    const tx = cx + Math.cos(a) * rx * r;
    const ty = cy + Math.sin(a) * ry * r;
    const spokes = detail ? 7 : 4;
    for (let k = 0; k < spokes; k++) {
      // needles fan sideways and droop; few point up
      const ang = (rng() - 0.5) * Math.PI * 1.6 + (rng() < 0.5 ? 0 : Math.PI) + 0.25;
      const l = len * (0.5 + rng() * 0.9);
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + Math.cos(ang) * l, ty + Math.abs(Math.sin(ang)) * l * 0.8 - l * 0.15);
    }
  }
  ctx.stroke();
}

/* A tall, thin bare tree (or a dead pole): a long trunk with a few spindly forking branches. */
function bareTree(ctx, rng, x, baseY, height, u) {
  const lean = (rng() - 0.5) * 0.06 * height;
  const tw = Math.max(0.7 * u, height * (0.005 + rng() * 0.004));
  const topX = x + lean;
  const topY = baseY - height;
  ctx.beginPath();
  ctx.moveTo(x - tw, baseY);
  ctx.quadraticCurveTo(lerp(x, topX, 0.5) + (rng() - 0.5) * height * 0.02, baseY - height * 0.5, topX, topY);
  ctx.quadraticCurveTo(lerp(x, topX, 0.5) + (rng() - 0.5) * height * 0.02, baseY - height * 0.5, x + tw, baseY);
  ctx.fill();
  ctx.lineCap = "round";
  const limbs = rng() < 0.25 ? 0 : 3 + Math.floor(rng() * 5);
  for (let i = 0; i < limbs; i++) {
    const t = 0.35 + rng() * 0.6;
    const bx = lerp(x, topX, t);
    const by = baseY - height * t;
    const side = rng() < 0.5 ? -1 : 1;
    const ang = -Math.PI / 2 + side * (0.35 + rng() * 0.7);
    branch(ctx, rng, bx, by, ang, height * (0.05 + rng() * 0.07), tw * 0.7, 3, u);
  }
}
function branch(ctx, rng, x, y, ang, len, w, depth, u) {
  const x2 = x + Math.cos(ang) * len;
  const y2 = y + Math.sin(ang) * len;
  ctx.lineWidth = Math.max(0.45 * u, w);
  ctx.beginPath();
  ctx.moveTo(x, y);
  const bend = (rng() - 0.5) * 0.25;
  ctx.quadraticCurveTo(x + Math.cos(ang + bend) * len * 0.5, y + Math.sin(ang + bend) * len * 0.5, x2, y2);
  ctx.stroke();
  if (depth <= 0) return;
  const kids = 1 + Math.floor(rng() * 2);
  for (let k = 0; k < kids; k++) {
    branch(ctx, rng, x2, y2, ang + (rng() - 0.5) * 0.9, len * (0.45 + rng() * 0.3), w * 0.6, depth - 1, u);
  }
}

// low bushes and grass along the bottom edge
function undergrowth(ctx, rng, W, H, u) {
  for (let i = 0; i < 46; i++) {
    const x = rng() * W;
    const y = H * (0.96 + rng() * 0.08);
    const r = (20 + rng() * 55) * u;
    pad(ctx, rng, x, y, r, r * (0.3 + rng() * 0.2), 9 * u, u, true);
  }
  ctx.lineWidth = 0.7 * u;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < 520; i++) {
    const x = rng() * W;
    const y = H * (0.95 + rng() * 0.06);
    const len = (10 + rng() * 34) * u;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (rng() - 0.5) * len * 0.3, y - len * 0.6, x + (rng() - 0.5) * len * 0.7, y - len);
  }
  ctx.stroke();
}

// trees spread across the width, thinning out around the light
function spreadX(rng, n, W, avoid) {
  const xs = [];
  for (let i = 0; i < n; i++) {
    let x;
    for (let tries = 0; tries < 6; tries++) {
      x = ((i + 0.15 + rng() * 0.7) / n) * W * 1.1 - W * 0.05;
      const d = Math.abs(x / W - LIGHT_X);
      if (d > avoid || rng() < d / avoid) break;
    }
    xs.push(x);
  }
  return xs;
}

// ---------------------------------------------------------------------------- fog
function fogWash(ctx, rng, W, H, P, alpha, baseY, u) {
  // an even veil of air between this layer and the next
  ctx.fillStyle = grey(P.fog, P.tint, alpha);
  ctx.fillRect(0, 0, W, H);
  // fog pooled at the feet of the trees, rising in a soft band
  const band = H * 0.32;
  const g = ctx.createLinearGradient(0, baseY - band, 0, baseY + band * 0.2);
  g.addColorStop(0, grey(P.fog, P.tint, 0));
  g.addColorStop(0.7, grey(P.fog, P.tint, Math.min(0.9, alpha * 4)));
  g.addColorStop(1, grey(P.fog, P.tint, Math.min(0.95, alpha * 5)));
  ctx.fillStyle = g;
  ctx.fillRect(0, baseY - band, W, band * 1.2 + H);
  // drifting banks: big soft patches
  for (let i = 0; i < 5; i++) {
    const cx = rng() * W;
    const cy = baseY - rng() * H * 0.45;
    const r = (160 + rng() * 360) * u;
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, grey(P.fog, P.tint, alpha * (1.1 + rng() * 1.1)));
    rg.addColorStop(1, grey(P.fog, P.tint, 0));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(2.2, 0.55); // banks lie flat
    ctx.translate(-cx, -cy);
    ctx.fillStyle = rg;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------- paint
/**
 * Paints the whole scene into `canvas` (device pixels W×H) with the given palette.
 * Returns the time it took (ms), for tuning.
 */
export function paintFogForest(canvas, W, H, paletteName = "light") {
  const t0 = performance.now();
  const P = PALETTES[paletteName] || PALETTES.light;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const u = H / 1000; // drawing unit: everything scales with the height
  const rng = mulberry32(SEED);

  // sky: dim at the top, brightest where the light hangs, hazy at the ground
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, grey(P.skyTop, P.tint));
  sky.addColorStop(LIGHT_Y + 0.08, grey(P.skyMid, P.tint));
  sky.addColorStop(1, grey(P.skyLow, P.tint));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  const lx = LIGHT_X * W;
  const ly = LIGHT_Y * H;
  const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, Math.max(W, H) * 0.55);
  glow.addColorStop(0, grey(P.glow, P.tint, 0.9));
  glow.addColorStop(0.45, grey(P.glow, P.tint, 0.35));
  glow.addColorStop(1, grey(P.glow, P.tint, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const useFilter = canvasFilterSupported();
  // tree layers are drawn on their own canvas, then blurred onto the scene
  const layerCanvas = makeCanvas(W, H);
  const lctx = layerCanvas.getContext("2d");

  for (const L of LAYERS) {
    const tone = lerp(P.fog, P.ink, 0.12 + 0.88 * Math.pow(L.depth, 1.4));
    const baseY = L.base * H;
    const blurPx = L.blur * u;
    // without ctx.filter (old Safari), draw the layer small and scale it up: a soft blur too
    const sc = useFilter ? 1 : Math.max(0.08, Math.min(1, 1.4 / Math.max(1, blurPx)));
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, W, H);
    lctx.setTransform(sc, 0, 0, sc, 0, 0);
    lctx.fillStyle = grey(tone, P.tint);
    lctx.strokeStyle = grey(tone, P.tint);

    const detail = L.depth > 0.6;
    if (L.undergrowth) {
      undergrowth(lctx, rng, W, H, u);
    } else if (L.hero) {
      // the closest trees: a group on the left, one tall bare trunk on the right edge
      pine(lctx, rng, W * 0.13, baseY, H * 1.18, u, true);
      pine(lctx, rng, W * 0.3, baseY + H * 0.02, H * 0.96, u, true);
      bareTree(lctx, rng, W * 0.955, baseY, H * 1.25, u);
      pine(lctx, rng, W * 1.02, baseY + H * 0.04, H * 0.82, u, true);
    } else {
      const avoid = 0.1 * (0.4 + L.depth);
      // narrow (portrait) screens get fewer trees: sizes follow the height, so they'd crowd
      const fit = Math.max(0.35, Math.min(1.2, W / H / 1.6));
      for (const x of spreadX(rng, Math.max(1, Math.round(L.pines * fit)), W, avoid)) {
        pine(lctx, rng, x, baseY + (rng() - 0.5) * H * 0.04, H * lerp(L.h[0], L.h[1], rng()), u, detail);
      }
      for (const x of spreadX(rng, Math.max(1, Math.round(L.bare * fit)), W, avoid)) {
        bareTree(lctx, rng, x, baseY, H * lerp(L.h[0], L.h[1], rng()) * 1.15, u);
      }
    }

    // fog eats the lower trunks and a few pockets of each layer
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = "destination-out";
    const fade = lctx.createLinearGradient(0, baseY - H * 0.3, 0, baseY);
    fade.addColorStop(0, "rgba(0,0,0,0)");
    fade.addColorStop(1, `rgba(0,0,0,${L.hero || L.undergrowth ? 0.55 : 0.92})`);
    lctx.fillStyle = fade;
    lctx.fillRect(0, baseY - H * 0.3, W, H * 1.4);
    if (L.hero) {
      // the nearest trees thin out into the haze at the top, so the header stays readable
      const top = lctx.createLinearGradient(0, 0, 0, H * 0.26);
      top.addColorStop(0, "rgba(0,0,0,0.62)");
      top.addColorStop(1, "rgba(0,0,0,0)");
      lctx.fillStyle = top;
      lctx.fillRect(0, 0, W, H * 0.26);
    }
    for (let i = 0; i < (L.hero ? 2 : 4); i++) {
      const cx = rng() * W;
      const cy = baseY - rng() * H * 0.6;
      const r = (120 + rng() * 260) * u;
      const rg = lctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      rg.addColorStop(0, `rgba(0,0,0,${0.35 + rng() * 0.4})`);
      rg.addColorStop(1, "rgba(0,0,0,0)");
      lctx.fillStyle = rg;
      lctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    lctx.globalCompositeOperation = "source-over";

    // onto the scene, softened by distance
    ctx.save();
    if (useFilter && blurPx > 0.3) ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
    ctx.imageSmoothingQuality = "high";
    if (sc === 1) ctx.drawImage(layerCanvas, 0, 0);
    else ctx.drawImage(layerCanvas, 0, 0, W * sc, H * sc, 0, 0, W, H);
    ctx.restore();

    // air between this layer and the next one
    if (!L.undergrowth) fogWash(ctx, rng, W, H, P, L.hero ? 0.04 : 0.1 + (1 - L.depth) * 0.06, baseY, u);
  }

  // diffused light blooming over everything near it (trees in front of it wash out)
  ctx.globalCompositeOperation = "screen";
  const bloom = ctx.createRadialGradient(lx, ly, 0, lx, ly, Math.max(W, H) * 0.42);
  bloom.addColorStop(0, grey(P.glow * 0.42, [0, 0, 0], 1));
  bloom.addColorStop(1, "rgba(0,0,0,1)");
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "source-over";

  paperAndVignette(ctx, rng, W, H, P, u);
  return performance.now() - t0;
}

// old-print finish: blotchy paper tone, static fine grain, and a soft lens vignette
function paperAndVignette(ctx, rng, W, H, P, u) {
  // blotches: a tiny random image stretched over the screen = soft mottling
  const m = makeCanvas(48, 27);
  const mctx = m.getContext("2d");
  const img = mctx.createImageData(m.width, m.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 110 + rng() * 60;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  mctx.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalAlpha = 0.09;
  ctx.globalCompositeOperation = "overlay";
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(m, 0, 0, W, H);
  ctx.restore();

  // fine grain baked into the "print" (the moving film grain is a separate CSS layer)
  const g = makeCanvas(256, 256);
  const gctx = g.getContext("2d");
  const gi = gctx.createImageData(256, 256);
  for (let i = 0; i < gi.data.length; i += 4) {
    const v = rng() * 255;
    gi.data[i] = gi.data[i + 1] = gi.data[i + 2] = v;
    gi.data[i + 3] = 255;
  }
  gctx.putImageData(gi, 0, 0);
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.globalCompositeOperation = "overlay";
  const pat = ctx.createPattern(g, "repeat");
  const k = Math.max(1, u * 1.1); // grain size follows the screen's pixel density
  ctx.scale(k, k);
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, W / k, H / k);
  ctx.restore();

  // vignette
  const v = ctx.createRadialGradient(W * 0.55, H * 0.45, Math.min(W, H) * 0.3, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.62);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, `rgba(0,0,0,${P.vignette})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

/**
 * A horizontally tileable band of soft fog (white, transparent around it) for the slow
 * drifting layers over the picture. Drawn small; the browser scales it up smoothly.
 */
export function paintFogBand(canvas, seed) {
  const W = 512;
  const H = 160;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const rng = mulberry32(seed);
  for (let i = 0; i < 26; i++) {
    const cx = rng() * W;
    const cy = H * (0.35 + rng() * 0.4);
    const r = 30 + rng() * 70;
    for (const ox of [-W, 0, W]) {
      const g = ctx.createRadialGradient(cx + ox, cy, 0, cx + ox, cy, r);
      g.addColorStop(0, `rgba(255,255,255,${0.16 + rng() * 0.18})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.save();
      ctx.translate(cx + ox, cy);
      ctx.scale(1.9, 0.6);
      ctx.translate(-(cx + ox), -cy);
      ctx.fillStyle = g;
      ctx.fillRect(cx + ox - r, cy - r, r * 2, r * 2);
      ctx.restore();
    }
  }
}

/** A small tile of moving film grain (data URL), used as a CSS background. */
export function grainTile() {
  const c = makeCanvas(160, 160);
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(160, 160);
  const rng = mulberry32(7);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = rng() < 0.5 ? 0 : 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = Math.round(rng() * 34);
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL("image/png");
}
