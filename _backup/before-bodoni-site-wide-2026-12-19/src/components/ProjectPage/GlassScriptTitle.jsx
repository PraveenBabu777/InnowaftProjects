import { useEffect, useRef, useState } from "react";
import "@fontsource/mrs-saint-delafield/latin-400.css"; // thin connected signature script (kept by request)
import "./GlassScriptTitle.css";

/**
 * The project name at the bottom of a project page, as clear liquid-glass script.
 *
 * - The name is rasterised once in a connected script font and turned into a height field
 *   (distance transform → round "tube" cross-section), so the shader can light it as a
 *   sculpted glass tube: fresnel rim, soft-box reflections, polished specular, soft shadow.
 *   Default state is colourless — no red anywhere.
 * - A deep red liquid fills the tube along the writing direction. Its front position is a
 *   pure function of scroll progress (0..1, from the sticky section it lives in), so it
 *   follows slow and fast scrolling exactly and reverses when scrolling up. The front is a
 *   curved meniscus, lower side of the tube first, with Beer-Lambert style depth colour,
 *   a drifting flow shimmer and a refracted caustic line — not a colour overlay.
 * - When the fill has been complete for a moment, `onComplete` fires once (open next project).
 */

const FONT = '"Mrs Saint Delafield"';
const HOLD_MS = 650; // fully filled for this long → onComplete
const MAX_FONT_PX = 210;

/* ---- height field ------------------------------------------------------------------ */
const INF = 1e20;
/* yield to the browser when the current slice has used ~7ms, so building the field never
   blocks scrolling (one long task = a visible hitch) */
let sliceStart = 0;
const yieldNow = () => new Promise((r) => setTimeout(r, 0));
async function slice() {
  if (performance.now() - sliceStart > 7) {
    await yieldNow();
    sliceStart = performance.now();
  }
}
function edt1d(f, d, v, z, n) {
  let k = 0;
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const dx = q - v[k];
    d[q] = dx * dx + f[v[k]];
  }
}

/** squared distance from every inside pixel to the nearest outside pixel */
async function distanceField(inside, w, h) {
  const g = new Float64Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = inside[i] ? INF : 0;
  const n = Math.max(w, h);
  const f = new Float64Array(n), d = new Float64Array(n), z = new Float64Array(n + 1), v = new Int32Array(n);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = g[y * w + x];
    edt1d(f, d, v, z, h);
    for (let y = 0; y < h; y++) g[y * w + x] = d[y];
    if ((x & 15) === 0) await slice();
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = g[y * w + x];
    edt1d(f, d, v, z, w);
    for (let x = 0; x < w; x++) g[y * w + x] = d[x];
    if ((y & 15) === 0) await slice();
  }
  return g;
}

/** rasterise the text and build the RGBA texture: R = tube height, G = coverage */
/* Long names on narrow screens: one line would make the script tiny, so the name is
   split into 2–3 balanced lines (between words). The red fill still runs in reading
   order: along line 1, then line 2… */
const MIN_ONE_LINE_PX = 72; // below this single-line size, try more lines
const MAX_LINES = 3;

function splitLines(words, n, widthOf) {
  if (n <= 1 || words.length < n) return [words.join(" ")];
  // every way to break the words into n lines (names are short): keep the one whose
  // widest line is narrowest
  let best = null, bestW = Infinity;
  const walk = (from, left, acc) => {
    if (left === 1) {
      const lines = [...acc, words.slice(from).join(" ")];
      const w = Math.max(...lines.map(widthOf));
      if (w < bestW) {
        bestW = w;
        best = lines;
      }
      return;
    }
    for (let i = from + 1; i <= words.length - left + 1; i++) walk(i, left - 1, [...acc, words.slice(from, i).join(" ")]);
  };
  walk(0, n, []);
  return best;
}

async function buildField(text, cssW, dpr, maxCssH) {
  sliceStart = performance.now();
  const probe = document.createElement("canvas").getContext("2d");
  probe.font = `100px ${FONT}`;
  const widthOf = (t) => {
    const mm = probe.measureText(t);
    return mm.actualBoundingBoxLeft + mm.actualBoundingBoxRight || mm.width;
  };
  const m = probe.measureText(text);
  const words = text.split(/\s+/).filter(Boolean);
  const PITCH = 0.78; // line spacing, × (ascent + descent): the script's loops may overlap a little
  const lineBox = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent; // at 100px
  let lines = [text], fs = 0;
  for (let n = 1; n <= Math.min(MAX_LINES, words.length); n++) {
    const cand = splitLines(words, n, widthOf);
    const wMax = Math.max(...cand.map(widthOf));
    let f = Math.min(MAX_FONT_PX, (cssW * 0.86 * 100) / Math.max(1, wMax));
    const hAt100 = lineBox * (1 + (cand.length - 1) * PITCH) * 1.32; // incl. padding
    if (maxCssH) f = Math.min(f, (maxCssH * 100) / hAt100);
    if (f > fs + 4) {
      fs = f;
      lines = cand;
    }
    if (fs >= MIN_ONE_LINE_PX) break;
  }
  const px = fs * dpr;
  const k = px / 100;
  const asc = m.actualBoundingBoxAscent * k, desc = m.actualBoundingBoxDescent * k;
  const lefts = lines.map((t) => probe.measureText(t).actualBoundingBoxLeft * k);
  const widths = lines.map((t) => widthOf(t) * k);
  const pitch = (asc + desc) * PITCH;
  const pad = Math.ceil(px * 0.16);
  const W = Math.ceil(Math.max(...widths) + pad * 2), H = Math.ceil(asc + desc + pitch * (lines.length - 1) + pad * 2);

  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.font = `${px}px ${FONT}`;
  ctx.textBaseline = "alphabetic";
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.fillStyle = ctx.strokeStyle = "#fff";
  ctx.lineWidth = px * 0.036; // a little body for the tube
  // each line centred; its horizontal span and its share of the fill (reading order)
  const totalW = widths.reduce((a, b) => a + b, 0) || 1;
  const info = [];
  let done = 0;
  lines.forEach((t, i) => {
    const lx = (W - widths[i]) / 2;
    const oy = pad + asc + pitch * i;
    ctx.strokeText(t, lx + lefts[i], oy);
    ctx.fillText(t, lx + lefts[i], oy);
    // band boundary: a little under this line's baseline (its descenders above it, the
    // next line's loops below it)
    const yEnd = i === lines.length - 1 ? 1 : (oy + pitch * 0.4) / H;
    info.push({ x0: lx / W, x1: (lx + widths[i]) / W, yEnd, start: done / totalW, len: widths[i] / totalW });
    done += widths[i];
  });
  const img = ctx.getImageData(0, 0, W, H).data;

  // which line owns each pixel (the lines' loops overlap vertically, so a horizontal band
  // can't tell them apart): rasterise each line alone, the strongest coverage wins
  const owner = new Uint8Array(W * H);
  if (lines.length > 1) {
    const best = new Uint8Array(W * H);
    const lc = document.createElement("canvas");
    lc.width = W;
    lc.height = H;
    const lctx = lc.getContext("2d", { willReadFrequently: true });
    lines.forEach((t, i) => {
      lctx.clearRect(0, 0, W, H);
      lctx.font = `${px}px ${FONT}`;
      lctx.textBaseline = "alphabetic";
      lctx.lineJoin = lctx.lineCap = "round";
      lctx.fillStyle = lctx.strokeStyle = "#fff";
      lctx.lineWidth = px * 0.036;
      const lx = (W - widths[i]) / 2, oy = pad + asc + pitch * i;
      lctx.strokeText(t, lx + lefts[i], oy);
      lctx.fillText(t, lx + lefts[i], oy);
      const a = lctx.getImageData(0, 0, W, H).data;
      for (let j = 0; j < best.length; j++) {
        const v = a[j * 4 + 3];
        if (v > best[j]) {
          best[j] = v;
          owner[j] = i;
        }
      }
    });
  }

  const inside = new Uint8Array(W * H);
  for (let i = 0; i < inside.length; i++) inside[i] = img[i * 4 + 3] > 110 ? 1 : 0;
  const d2 = await distanceField(inside, W, H);
  await slice();
  let maxD = 0;
  for (let i = 0; i < d2.length; i++) if (d2[i] < INF && d2[i] > maxD) maxD = d2[i];
  const R = Math.max(1.5, Math.sqrt(maxD) * 0.92);

  // round tube cross-section
  const hf = new Float32Array(W * H);
  for (let i = 0; i < hf.length; i++) {
    if (!inside[i]) continue;
    const t = Math.min(1, (Math.sqrt(d2[i]) - 0.5) / R);
    const u = 1 - Math.max(0, t);
    hf[i] = Math.sqrt(Math.max(0, 1 - u * u));
  }
  // light separable blur (two passes) to remove stair-stepping in the normals
  const tmp = new Float32Array(W * H);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        tmp[i] = (hf[x > 0 ? i - 1 : i] + hf[i] * 2 + hf[x < W - 1 ? i + 1 : i]) / 4;
      }
      if ((y & 31) === 0) await slice();
    }
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        hf[i] = (tmp[y > 0 ? i - W : i] + tmp[i] * 2 + tmp[y < H - 1 ? i + W : i]) / 4;
      }
      if ((y & 31) === 0) await slice();
    }
  }

  // R = height, G = coverage, B/A = surface slope (computed in float so the normals are smooth)
  const SLOPE = 3; // slopes clamped to ±SLOPE (physical px/px)
  const data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    if ((y & 31) === 0) await slice();
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const gx = (hf[x < W - 1 ? i + 1 : i] - hf[x > 0 ? i - 1 : i]) * 0.5 * R;
      const gy = (hf[y < H - 1 ? i + W : i] - hf[y > 0 ? i - W : i]) * 0.5 * R;
      data[i * 4] = Math.round(hf[i] * 255);
      data[i * 4 + 1] = img[i * 4 + 3];
      data[i * 4 + 2] = Math.round((Math.max(-SLOPE, Math.min(SLOPE, gx)) / (2 * SLOPE) + 0.5) * 255);
      data[i * 4 + 3] = Math.round((Math.max(-SLOPE, Math.min(SLOPE, gy)) / (2 * SLOPE) + 0.5) * 255);
    }
  }
  return { data, owner, W, H, R, lines: info, fs };
}

/* ---- shaders ----------------------------------------------------------------------- */
const VERT = `
attribute vec2 p;
varying vec2 vUv;
void main(){ vUv = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform sampler2D uOwn; // line index of each pixel (0, 127, 255 = line 0, 1, 2)
uniform vec2 uTexel;
uniform vec4 uL[3]; // per line: x0, x1 (uv), yEnd (uv), unused
uniform vec2 uS[3]; // per line: where its part of the fill starts, its share
uniform float uR, uP, uTime, uDark;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y);
}
// colourless studio environment: big soft box upper-left, strip light, dim fill lower-right
float env(vec3 r){
  float top = smoothstep(-.3, .9, r.y);
  float b1 = smoothstep(.62, 0., length((r.xy - vec2(-.45,.55)) * vec2(1., 1.7)));
  float b2 = smoothstep(.5, 0., length((r.xy - vec2(.55,-.4)) * vec2(1.5, 1.))) * .55;
  float strip = smoothstep(.07, 0., abs(r.y - .12 + .3*r.x)) * .45;
  return .22 + .3*top + b1 + b2 + strip;
}

void main(){
  vec4 t = texture2D(uTex, vUv);
  float h = t.r, cov = t.g;

  // soft contact shadow from blurred, offset coverage
  float sh = 0.;
  for (int i = 0; i < 4; i++) {
    float a = float(i) * 1.5707963;
    vec2 o = vec2(cos(a), sin(a)) * uTexel * uR * 1.1;
    sh += texture2D(uTex, vUv - vec2(0., uTexel.y*uR*1.0) + o).g;
  }
  sh /= 4.;
  float shA = sh * mix(.10, .0, uDark) * (1. - cov);

  // surface normal from the tube height field (y up)
  vec3 n = normalize(vec3(-(t.b - .5)*6., (t.a - .5)*6., 1.));
  vec3 V = vec3(0.,0.,1.);
  float edge = 1. - n.z;
  float fres = pow(edge, 1.5);
  float e = env(reflect(-V, n));

  // polished speculars
  vec3 H1 = normalize(normalize(vec3(-.5,.75,.6)) + V);
  vec3 H2 = normalize(normalize(vec3(.65,-.55,.5)) + V);
  float spec = pow(max(dot(n,H1),0.), 150.)*1.5 + pow(max(dot(n,H1),0.), 22.)*.10 + pow(max(dot(n,H2),0.), 80.)*.45;

  // ---- clear glass (no tint): thin body, dark/bright refractive rim, reflections
  vec3 rimCol = mix(vec3(.09,.10,.12), vec3(.97,.98,1.), uDark);
  vec3 bodyCol = mix(vec3(.30,.31,.33), vec3(.82,.84,.88), uDark);
  float gA = cov * (.06 + .30*smoothstep(.0,1.,edge) + .22*fres + .16*e*e*fres) * (1. + uDark*.7 + (1. - uDark)*.55);
  vec3 gRGB = mix(bodyCol, rimCol, smoothstep(.25,.85,edge));
  gRGB += vec3(e) * .22 * fres;
  gA = clamp(gA + cov*spec, 0., 1.);
  gRGB = gRGB + vec3(spec);
  vec3 G = gRGB * gA;                       // premultiplied glass layer

  // ---- red liquid: fill front driven by scroll progress
  // writing direction 0..1, in reading order across the lines
  float ov = texture2D(uOwn, vUv).r;
  int li = ov < .25 ? 0 : (ov < .75 ? 1 : 2);
  vec4 L0 = li == 0 ? uL[0] : li == 1 ? uL[1] : uL[2];
  vec2 S0 = li == 0 ? uS[0] : li == 1 ? uS[1] : uS[2];
  float xk = S0.x + S0.y * clamp((vUv.x - L0.x) / max(1e-4, L0.y - L0.x), -0.2, 1.2);
  float wob = .003*sin(xk*14. + uTime*.9) + .004*(vnoise(vec2(xk*16. - uTime*.4, vUv.y*12.)) - .5);
  float k = xk + wob + .012*n.y;                           // lower side of the tube fills first
  float front = mix(-.16, 1.14, uP);
  float fillM = smoothstep(.014, -.014, k - front);
  float men = exp(-pow((k - front)/.014, 2.));
  float la = cov * fillM;

  vec3 deep = vec3(.26,.0,.02), mid = vec3(.68,.015,.045), hi = vec3(.98,.2,.15);
  vec3 lc = mix(deep, mid, smoothstep(.0,.65,h));
  lc = mix(lc, hi, smoothstep(.55,1.,h)*.5);
  lc *= .62 + .55*e;                                       // refracted environment
  lc *= .9 + .2*vnoise(vec2(xk*64. - uTime*.9, vUv.y*20. + h*3.));  // slow flow shimmer
  lc += vec3(1.,.38,.3) * smoothstep(.4,.0,abs(n.y + .42)) * smoothstep(.2,.8,h) * .26; // caustic line
  lc += vec3(1.,.55,.5) * men * .3 * cov;                   // meniscus glint
  vec3 L = lc * (la * .97);
  float lA = la * .97;

  vec3 S = vec3(0.) ;
  float sA = shA * (1. - lA);
  // order: shadow, liquid inside, glass on top
  vec3 under = L + S * 0. + vec3(0.) ;
  float underA = lA + sA;
  vec3 col = G + (1. - gA) * under;
  float a = gA + (1. - gA) * underA;
  gl_FragColor = vec4(col, a);
}`;

/* ---- component ---------------------------------------------------------------------- */
export default function GlassScriptTitle({ text, onComplete }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const [fallback, setFallback] = useState(false);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  });

  useEffect(() => {
    const wrap = wrapRef.current, canvas = canvasRef.current;
    const section = wrap.closest(".pp-next");
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" });
    if (!gl || !section) {
      setFallback(true);
      return undefined;
    }

    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn("GlassScriptTitle shader:", gl.getProgramInfoLog(prog));
      setFallback(true);
      return undefined;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (n) => gl.getUniformLocation(prog, n);
    const u = { tex: U("uTex"), own: U("uOwn"), texel: U("uTexel"), l: U("uL"), s: U("uS"), r: U("uR"), p: U("uP"), time: U("uTime"), dark: U("uDark") };
    const tex = gl.createTexture();
    const ownTex = gl.createTexture();

    let target = 0, shown = 0, mid = 0, visible = false, raf = 0, last = 0, time = 0, holdFor = 0, fired = false, dead = false;
    let dirty = true, frameNo = 0, drawnP = -1, drift = -1;
    let dark = document.documentElement.dataset.theme === "dark" ? 1 : 0;

    const readProgress = () => {
      const r = section.getBoundingClientRect();
      const run = (r.height - window.innerHeight) * 0.92; // fully red a little before the very end
      target = run > 0 ? Math.min(1, Math.max(0, -r.top / run)) : 0;
    };

    const draw = () => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(u.p, shown);
      gl.uniform1f(u.time, time);
      gl.uniform1f(u.dark, dark);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const frame = (now) => {
      raf = 0;
      if (dead) return;
      const dt = Math.min(64, now - last || 16.7);
      last = now;
      readProgress();
      // follow the scroll closely (a touch of lag gives the liquid its weight; none when reduced motion)
      if (reduced) shown = mid = target;
      else {
        // two cascaded low-pass stages = ease-in/out, so wheel notches and trackpad jitter
        // melt into one continuous flow (frame-rate independent)
        // filling keeps a little weight; draining (scrolling back up) follows almost at once,
        // so reversing never feels like the page is holding on
        const tau = target < shown ? 70 : 120;
        const k = 1 - Math.exp(-dt / tau);
        mid += (target - mid) * k;
        shown += (mid - shown) * k;
        if (Math.abs(target - shown) < 0.0005) shown = mid = target;
      }
      // scroll-locked drift while pinned (no lag): the name rises and grows a touch as you
      // scroll down and sinks back as you scroll up, so the section always visibly moves
      if (!reduced && target !== drift) {
        drift = target;
        wrap.style.transform = `translate3d(0, ${((0.5 - target) * 10).toFixed(3)}vh, 0) scale(${(0.94 + target * 0.1).toFixed(4)})`;
      }
      if (!reduced) time += dt / 1000;
      // redraw while the fill is moving; when it rests, only the slow shimmer needs ~30fps
      if (shown !== drawnP || (frameNo++ & 1) === 0) {
        drawnP = shown;
        draw();
      }
      // completion: fully red, held for a moment, once
      if (shown >= 0.999 && !fired) {
        holdFor += dt;
        if (holdFor >= HOLD_MS) {
          fired = true;
          onCompleteRef.current?.();
        }
      } else if (shown < 0.995) {
        holdFor = 0;
        fired = false; // scrolling back up re-arms it
      }
      if (visible) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf && !dead) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    };

    let builtFor = 0, buildGen = 0;
    const build = async () => {
      try {
        await document.fonts.load(`100px ${FONT}`, text);
      } catch {
        /* fall through with whatever font is there */
      }
      if (dead) return;
      const cssW = Math.min(1100, wrap.clientWidth || 900);
      if (Math.abs(cssW - builtFor) < 2 && !dirty) return;
      builtFor = cssW;
      dirty = false;
      const dpr = Math.min(1.25, window.devicePixelRatio || 1); // thin script: 1.25× is plenty, and far cheaper
      const gen = ++buildGen;
      // room left above the contact details at the bottom of the pinned screen
      const maxCssH = Math.max(120, window.innerHeight * 0.5);
      const f = await buildField(text, cssW, dpr, maxCssH);
      if (dead || gen !== buildGen) return;
      canvas.width = f.W;
      canvas.height = f.H;
      canvas.style.width = `${f.W / dpr}px`;
      canvas.style.height = `${f.H / dpr}px`;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, f.W, f.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, f.data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(u.tex, 0);
      // line ownership on unit 1 (nearest: ids must never blend)
      const own = new Uint8Array(f.W * f.H);
      for (let i = 0; i < own.length; i++) own[i] = f.owner[i] * 127;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, ownTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, f.W, f.H, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, own);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(u.own, 1);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform2f(u.texel, 1 / f.W, 1 / f.H);
      const Lv = new Float32Array(12), Sv = new Float32Array(6);
      for (let i = 0; i < 3; i++) {
        const l = f.lines[Math.min(i, f.lines.length - 1)];
        Lv.set([l.x0, l.x1, i < f.lines.length - 1 ? l.yEnd : 2, 0], i * 4);
        Sv.set([l.start, l.len], i * 2);
      }
      gl.uniform4fv(u.l, Lv);
      gl.uniform2fv(u.s, Sv);
      gl.uniform1f(u.r, f.R);
      wrap.dataset.ready = "1";
      readProgress();
      shown = mid = target; // never animate in from 0 when arriving mid-section
      draw();
      kick();
    };

    const io = new IntersectionObserver(
      ([en]) => {
        visible = en.isIntersecting;
        if (visible) kick();
      },
      { rootMargin: "120px" }
    );
    io.observe(wrap);

    let rt = 0;
    const onResize = () => {
      clearTimeout(rt);
      rt = setTimeout(build, 160);
    };
    window.addEventListener("resize", onResize);
    const mo = new MutationObserver(() => {
      dark = document.documentElement.dataset.theme === "dark" ? 1 : 0;
      kick();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    build();
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      clearTimeout(rt);
      io.disconnect();
      mo.disconnect();
      window.removeEventListener("resize", onResize);
      // free GPU objects (not loseContext: StrictMode re-runs this effect on the same canvas)
      gl.deleteTexture(tex);
      gl.deleteTexture(ownTex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, [text]);

  return (
    <span className="glass-script" ref={wrapRef}>
      {fallback ? (
        <span className="glass-script__fallback">{text}</span>
      ) : (
        <canvas ref={canvasRef} className="glass-script__canvas" aria-hidden="true" />
      )}
    </span>
  );
}
