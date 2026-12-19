/* =============================================================================
 * Project page transition: a clear, amorphous liquid-glass stream (after Apple's Liquid
 * Glass: clear flat top, the light bending only in a thick rounded rim, a thin specular
 * edge, a faint colour split at the rim) that sweeps across the screen in one continuous
 * motion from the bottom-right to the top-left. Its leading edge sets off first; its
 * trailing edge follows from the same corner. Ahead of the stream: the projects page;
 * under it: the same page, refracted; behind it: the project page.
 *
 * Both pages exist at once via the View Transitions API (as the theme switch does):
 * ::view-transition-old(root) = the frozen projects page, ::view-transition-new(root)
 * = the live project page. ONE timeline t (0 → 1) and ONE procedural membrane field
 * (organic edge + thickness, several noise layers moving at different speeds) drive:
 *   1. refraction: the field's slopes, rendered as a small displacement map, bend the
 *      old page through an SVG feDisplacementMap filter (real content, really refracted);
 *   2. the glass itself: a transparent WebGL layer (its own view-transition layer, above
 *      both pages) with Fresnel rim, soft specular highlights and thickness shading —
 *      colourless, chromatic variation only a trace at the rim;
 *   3. the reveal: a mask from the same field — the new page shows only behind the
 *      trailing edge.
 * The supplied lava-flow sound plays with it: it starts as the glass sets off and has faded
 * out 0.5 s before the project title starts to appear (stopped early if cut short).
 * Instant switch without View Transitions or with reduced motion (no sound then).
 * ========================================================================== */
import { flushSync } from "react-dom";
import { themeSwitching } from "../theme/theme";
import { audioManager } from "../audio/audioManager";

// ---- tuning ----
const DURATION_FULL = 5000; // ms: fill the whole screen (bottom-right → top-left), hold, then clear the same way
const LEAD_END = 0.46; // t when the leading edge has passed the farthest (top-left) corner: the screen is completely filled
const TAIL_START = 0.27; // t when the trailing edge sets off: with its soft ease-in it reaches the screen right as the fill completes (LEAD_END), so clearing starts immediately — no hold
const EDGE_MIN = -0.3; // edge value safely before the bottom-right corner, edge noise included
const FRONT_MAX = 1.32; // edge value safely past the top-left corner, edge noise included
const REFRACT_PX = 34; // max refraction shift at the rim, px (the flat top does not bend)
const MAP_W = 480; // displacement / mask map resolution (soft, stretched)
const MAP_LITE = 260; // phones: the map's longer side, px (cheap to read back every frame)
const SETTLE_AT = 0.66; // t when the project page is largely visible (its title / hero image reveal may start)
const SOUND_GAP = 500; // ms: the flow sound has faded out this long before the title reveal starts

let busy = false;
let settled = true;
export const transitionBusy = () => busy;
export const transitionSettled = () => settled;
const settle = () => {
  if (settled) return;
  settled = true;
  window.dispatchEvent(new Event("innowaft:transition-settled"));
};

const VERT = `attribute vec2 a_pos; void main(){ gl_Position = vec4(a_pos, 0.0, 1.0); }`;
const FRAG = `
precision highp float;
uniform vec2 u_res;      // this canvas, px
uniform float u_asp;     // viewport aspect
uniform float u_front;   // leading edge (glass ahead of it is not there yet)
uniform float u_tail;    // trailing edge (behind it the glass has passed: the new page)
uniform float u_time;
uniform float u_amt;     // overall presence of the glass (fades at the very end)
uniform float u_dark;
uniform int u_mode;      // 0 = glass layer, 1 = displacement map, 2 = reveal mask

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * noise(p); p = p * 2.07 + vec2(3.1, 7.7); a *= 0.5; }
  return v / 0.875;
}
const float W = 0.075;   // bevel width (fraction of the viewport height): where the light bends
// distance inside the glass, in viewport-height units (< 0 outside). The outline is the
// flowing membrane edge; the pane also ends a little inside the screen edges, so at full
// coverage its rounded rim still runs around the viewport (a thick slab over the page).
// distance ahead of the trailing edge (< 0 behind it: where the glass has passed)
float tailDist(vec2 uv, float w2){
  vec2 p = uv * vec2(u_asp, 1.0);
  float t = u_time;
  float v1 = fbm(p * 1.3 + vec2(5.2 - t * 0.09, 1.7 + t * 0.12));
  float diag = length(vec2(u_asp, 1.0));
  float e2 = length(vec2((1.0 - uv.x) * u_asp, uv.y)) / diag + (v1 - 0.5) * 0.4 + (w2 - 0.5) * 0.12;
  return (e2 - u_tail) * diag;
}
float inner(vec2 uv){
  vec2 p = uv * vec2(u_asp, 1.0);
  float t = u_time;
  float w1 = fbm(p * 1.1 + vec2(t * 0.11, -t * 0.07));
  float w2 = fbm(p * 2.6 - vec2(t * 0.27, t * 0.19) + w1 * 1.5);  // regions at different speeds
  float diag = length(vec2(u_asp, 1.0));
  vec2 q = vec2((1.0 - uv.x) * u_asp, uv.y);                     // from the bottom-right corner
  float r0 = length(q) / diag;
  float e = r0 + (w1 - 0.5) * 0.42 + (w2 - 0.5) * 0.14;
  // the trailing edge has its own, differently moving shape
  float sLead = (u_front - e) * diag, sTail = tailDist(uv, w2);
  float km = 0.04, hm = clamp(0.5 + 0.5 * (sTail - sLead) / km, 0.0, 1.0);
  float sMem = mix(sTail, sLead, hm) - km * hm * (1.0 - hm);     // the band between both edges
  // the pane's own outline: a rounded rectangle just outside the screen (no corner creases)
  vec2 c = (uv - 0.5) * vec2(u_asp, 1.0);
  vec2 hb = vec2(u_asp * 0.5, 0.5) + 0.03;   // margin > r*(1-1/sqrt2) = 0.0205, so the rounded corners still enclose the screen corners
  float r = 0.07;
  vec2 qb = abs(c) - hb + r;
  float b = -(length(max(qb, 0.0)) + min(max(qb.x, qb.y), 0.0) - r);
  // smooth minimum: the membrane edge and the screen-edge rim blend into one soft outline
  float k = 0.05, hk = clamp(0.5 + 0.5 * (b - sMem) / k, 0.0, 1.0);
  return mix(b, sMem, hk) - k * hk * (1.0 - hk);
}
// glass height: a rounded (quarter-circle) bevel rising from the rim to a flat, clear top,
// with only the faintest liquid undulation inside
float height(float D, vec2 uv){
  float x = clamp(D / W, 0.0, 1.0);
  float h = sqrt(max(0.0, 1.0 - (1.0 - x) * (1.0 - x)));
  return h + 0.02 * fbm(uv * vec2(u_asp, 1.0) * 2.0 + u_time * 0.08) * x;
}
void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  float fw = u_mode == 0 ? 0.0015 : 2.2 / u_res.y;           // edge feather: ~2 texels on the small maps, so stretched edges stay smooth
  if (u_mode == 2) {                                         // reveal mask: new page behind the trailing edge
    vec2 p = uv * vec2(u_asp, 1.0);
    float w1 = fbm(p * 1.1 + vec2(u_time * 0.11, -u_time * 0.07));
    float w2 = fbm(p * 2.6 - vec2(u_time * 0.27, u_time * 0.19) + w1 * 1.5);
    gl_FragColor = vec4(1.0, 1.0, 1.0, 1.0 - smoothstep(-fw, fw, tailDist(uv, w2)));
    return;
  }
  float D = inner(uv);
  float inside = smoothstep(-fw, fw, D);
  vec2 px = 1.5 / u_res;
  float Dx1 = inner(uv + vec2(px.x, 0.0)), Dy1 = inner(uv + vec2(0.0, px.y));
  vec2 gD = vec2(Dx1 - D, Dy1 - D) / (px * vec2(u_asp, 1.0)); // inward direction
  vec2 inward = length(gD) > 1e-5 ? normalize(gD) : vec2(0.0);
  float h = height(D, uv);
  float dh = (height(D + 0.002, uv) - height(max(D - 0.002, 0.0), uv)) / (D > 0.002 ? 0.004 : 0.002 + D);
  vec2 g = inward * dh * 0.06;                               // surface slope (steep at the rim, 0 on top)
  vec3 n = normalize(vec3(-g, 1.0));
  if (u_mode == 1) {                                         // refraction: lensing in the rim band
    vec2 shift = -n.xy * inside * u_amt;
    shift.y = -shift.y;                                      // the map image is y-down
    gl_FragColor = vec4(clamp(0.5 + shift * 0.5, 0.0, 1.0), 0.5, 1.0);
    return;
  }
  // ---- the glass itself: clear on top, optics at the rim ----
  vec2 Lp = normalize(vec2(-0.6, 0.8));                      // light from the top left
  float facing = dot(-inward, Lp);                           // the rim's outward side vs the light
  float line = smoothstep(0.0, 0.0012, D) * (1.0 - smoothstep(0.0022, 0.0055, D)); // thin specular rim
  float rimLight = line * (0.3 + 0.7 * max(facing, 0.0) + 0.45 * max(-facing, 0.0)); // both sides catch light
  float fres = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.0);
  float bevelSheen = fres * (0.18 + 0.32 * max(facing, 0.0)) * inside;
  vec3 V = vec3(0.0, 0.0, 1.0), L = normalize(vec3(Lp, 0.9));
  float spec = pow(max(dot(reflect(-L, n), V), 0.0), 60.0) * 0.5 * inside;
  float topTint = inside * (1.0 - fres) * mix(0.02, 0.035, u_dark); // a breath of milkiness on the flat top
  float light = clamp(rimLight * mix(0.75, 0.95, u_dark) + bevelSheen + spec + topTint, 0.0, 1.0);
  // depth: the bevel's inner side dims slightly; a soft shadow lifts the pane off the page
  float innerShade = inside * (1.0 - clamp(D / W, 0.0, 1.0)) * max(facing * -1.0, 0.0) * mix(0.16, 0.1, u_dark);
  float drop = (1.0 - inside) * exp(min(D, 0.0) / 0.018) * mix(0.1, 0.22, u_dark);
  float a = clamp(light + innerShade + drop, 0.0, 0.9) * u_amt;
  vec3 tint = vec3(1.0) + vec3(-0.06, 0.0, 0.08) * line * facing;   // the faintest colour split at the rim
  gl_FragColor = vec4(tint * light * u_amt, a);         // premultiplied: light adds, dark only covers
}`;

function glProgram(gl) {
  const sh = (t, src) => {
    const o = gl.createShader(t);
    gl.shaderSource(o, src);
    gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) || "shader");
    return o;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.bindAttribLocation(prog, 0, "a_pos");
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(prog);
  return { prog, buf, U: (k) => gl.getUniformLocation(prog, k) };
}

function makeSurfaces(vw, vh, dark, lite) {
  // 1) the visible glass layer
  const canvas = document.createElement("canvas");
  canvas.className = "liquid-glass-transition";
  canvas.setAttribute("aria-hidden", "true");
  const dpr = Math.min(1.25, window.devicePixelRatio || 1);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: "high-performance" });
  // 2) small maps (displacement + reveal mask), read back as images
  const maps = document.createElement("canvas");
  if (lite) {
    // phones: a small map (its longer side MAP_LITE), so reading it back each frame stays cheap
    const k = MAP_LITE / Math.max(vw, vh);
    maps.width = Math.max(2, Math.round(vw * k));
    maps.height = Math.max(2, Math.round(vh * k));
  } else {
    maps.width = MAP_W;
    maps.height = Math.max(2, Math.round((MAP_W * vh) / vw));
  }
  const gm = maps.getContext("webgl", { premultipliedAlpha: false, alpha: true, preserveDrawingBuffer: true, antialias: false, powerPreference: "high-performance" });
  if (!gl || !gm) return null;
  let a, b;
  try {
    a = glProgram(gl);
    b = glProgram(gm);
  } catch {
    return null;
  }
  for (const [ctx, p, w, h] of [[gl, a, canvas.width, canvas.height], [gm, b, maps.width, maps.height]]) {
    ctx.uniform2f(p.U("u_res"), w, h);
    ctx.uniform1f(p.U("u_asp"), vw / vh);
    ctx.uniform1f(p.U("u_dark"), dark ? 1 : 0);
  }
  const px = new Uint8Array(maps.width * maps.height * 4);
  // ray angles for revealClip (0 = along the bottom edge, PI/2 = up the right edge), the exact top-left corner included
  const RAYS = 96, cornerA = Math.atan2(maps.height - 1, maps.width - 1);
  const rays = Array.from({ length: RAYS + 1 }, (_, i) => (i / RAYS) * (Math.PI / 2)).concat(cornerA).sort((p, q) => p - q);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const set = (ctx, p, [front, tail], time, amt, mode) => {
    ctx.uniform1f(p.U("u_front"), front);
    ctx.uniform1f(p.U("u_tail"), tail);
    ctx.uniform1f(p.U("u_time"), time);
    ctx.uniform1f(p.U("u_amt"), amt);
    ctx.uniform1i(p.U("u_mode"), mode);
  };
  return {
    canvas,
    drawGlass(edges, time, amt) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      set(gl, a, edges, time, amt, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    map(edges, time, amt, mode) {
      gm.viewport(0, 0, maps.width, maps.height);
      gm.clearColor(0, 0, 0, 0);
      gm.clear(gm.COLOR_BUFFER_BIT);
      set(gm, b, edges, time, amt, mode);
      gm.drawArrays(gm.TRIANGLE_STRIP, 0, 4);
      return maps.toDataURL();
    },
    /** the reveal region (behind the trailing edge) as a CSS clip-path polygon, traced from the
     *  same GPU mask the desktop uses: rays from the bottom-right corner, each stopping where the
     *  mask ends. A vector clip is cheap and reliable on mobile view-transition layers. */
    revealClip(edges, time, amt) {
      const mw = maps.width, mh = maps.height;
      gm.viewport(0, 0, mw, mh);
      gm.clearColor(0, 0, 0, 0);
      gm.clear(gm.COLOR_BUFFER_BIT);
      set(gm, b, edges, time, amt, 2);
      gm.drawArrays(gm.TRIANGLE_STRIP, 0, 4);
      gm.readPixels(0, 0, mw, mh, gm.RGBA, gm.UNSIGNED_BYTE, px);
      // mask alpha at map position (x right, y up), bilinear
      const at = (x, y) => {
        x = Math.min(mw - 1, Math.max(0, x)); y = Math.min(mh - 1, Math.max(0, y));
        const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(mw - 1, x0 + 1), y1 = Math.min(mh - 1, y0 + 1);
        const fx = x - x0, fy = y - y0, A = (xx, yy) => px[(yy * mw + xx) * 4 + 3];
        return (A(x0, y0) * (1 - fx) + A(x1, y0) * fx) * (1 - fy) + (A(x0, y1) * (1 - fx) + A(x1, y1) * fx) * fy;
      };
      const pts = ["100% 100%"];
      for (const a of rays) {
        const dx = -Math.cos(a), dy = Math.sin(a); // map space: from the bottom-right corner, left and up
        const len = Math.min(dx ? (mw - 1) / -dx : Infinity, dy ? (mh - 1) / dy : Infinity);
        let prev = at(mw - 1, 0), r = 0;
        if (prev < 128) { pts.push("100% 100%"); continue; }
        for (let s = 0.75; ; s += 0.75) {
          const ss = Math.min(s, len), v = at(mw - 1 + dx * ss, dy * ss);
          if (v < 128) { r = ss - 0.75 + (0.75 * (prev - 128)) / Math.max(1, prev - v); break; }
          if (ss >= len) { r = len + 2; break; } // revealed to the screen edge (pushed just past it)
          prev = v;
        }
        const X = 100 * (1 + (dx * r) / (mw - 1)), Y = 100 * (1 - (dy * r) / (mh - 1));
        pts.push(`${X.toFixed(2)}% ${Y.toFixed(2)}%`);
      }
      return `polygon(${pts.join(",")})`;
    },
    dispose() {
      for (const [ctx, p] of [[gl, a], [gm, b]]) {
        ctx.deleteBuffer(p.buf);
        ctx.deleteProgram(p.prog);
        ctx.getExtension("WEBGL_lose_context")?.loseContext();
      }
      canvas.remove();
    },
  };
}

// SVG refraction filter (applied to the old page while the membrane is over it)
function makeFilter(vw, vh) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  const S = REFRACT_PX * 2;
  svg.innerHTML = `<filter id="innowaft-liquid-glass" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="0" y="0" width="${vw}" height="${vh}" color-interpolation-filters="sRGB">
    <feImage x="0" y="0" width="${vw}" height="${vh}" preserveAspectRatio="none" result="map"/>
    <feDisplacementMap in="SourceGraphic" in2="map" scale="${S}" xChannelSelector="R" yChannelSelector="G"/>
  </filter>`;
  document.body.appendChild(svg);
  const img = svg.querySelector("feImage");
  return {
    set(url) {
      img.setAttribute("href", url);
    },
    remove() {
      svg.remove();
    },
  };
}

let styleEl = null;
const setStyle = (css) => {
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = "liquid-glass-transition-style";
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = css;
};
const sine = (x) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, x))) / 2;

// gentle ease: soft start and end, but mostly a steady flow (no stop-and-go, no idle ends)
const ease = (x) => {
  x = Math.min(1, Math.max(0, x));
  return x * 0.45 + sine(x) * 0.55;
};
const lerp = (a, b, k) => a + (b - a) * k;
const smooth01 = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

/** membrane state for timeline t: one stream sweeping from the bottom-right to the top-left —
 *  the leading edge sets off first, the trailing edge follows from the same corner */
function stateAt(t) {
  const front = lerp(EDGE_MIN, FRONT_MAX, ease(t / LEAD_END));
  const tail = lerp(EDGE_MIN, FRONT_MAX, ease((t - TAIL_START) / (1 - TAIL_START)));
  // the glass thins out over the very last stretch, so no sliver of it can linger in the last corner
  return { edges: [front, tail], amt: 1 - smooth01((t - 0.965) / 0.035), reveal: t > TAIL_START };
}

/** Run `update` (must change the page synchronously) inside the liquid-glass transition. */
export function liquidGlassTransition(update) {
  if (busy) return false;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !document.startViewTransition || themeSwitching()) {
    update();
    return true;
  }
  // phones / touch: the same sweep, glass, timing and refraction, but the reveal is a vector clip-path
  // traced from the GPU mask (a per-frame raster mask image on the view-transition layer was slow and
  // unreliable there, which left the old page showing), and on a small map
  const lite = !!window.matchMedia?.("(pointer: coarse), (max-width: 760px)").matches;
  const DURATION = DURATION_FULL;
  const vw = innerWidth, vh = innerHeight;
  const dark = document.documentElement.dataset.theme === "dark";
  const surf = makeSurfaces(vw, vh, dark, lite);
  if (!surf) {
    update();
    return true;
  }
  busy = true;
  settled = false;
  const filter = makeFilter(vw, vh);
  const base =
    "::view-transition-group(root), ::view-transition-old(root), ::view-transition-new(root) { animation: none; mix-blend-mode: normal; }" +
    "::view-transition-group(innowaft-glass), ::view-transition-new(innowaft-glass), ::view-transition-old(innowaft-glass) { animation: none; }" +
    "::view-transition-old(root) { filter: url(#innowaft-liquid-glass); }";
  const baseNoRefract = base.replace("::view-transition-old(root) { filter: url(#innowaft-liquid-glass); }", "");
  let refract = true; // phones: dropped if the device cannot keep up (the sweep itself never slows)
  const maskCss = (url) =>
    `::view-transition-new(root) { -webkit-mask-image: ${url}; mask-image: ${url}; -webkit-mask-size: 100% 100%; mask-size: 100% 100%; -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; }`;
  const hidden = "::view-transition-new(root) { opacity: 0; }";
  const startEdges = [EDGE_MIN, EDGE_MIN];
  filter.set(surf.map(startEdges, 0, 1, 1));
  setStyle(base + hidden);

  const vt = document.startViewTransition(() => {
    update();
    surf.canvas.style.cssText = `position:fixed;left:0;top:0;width:${vw}px;height:${vh}px;pointer-events:none;z-index:2147483646;view-transition-name:innowaft-glass;`;
    document.body.appendChild(surf.canvas);
    surf.drawGlass(startEdges, 0, 1);
  });
  let stopSound = () => {};
  const done = () => {
    stopSound(); // the flow sound never outlives the transition
    busy = false;
    settle();
    setStyle("");
    surf.dispose();
    filter.remove();
  };
  vt.ready
    .then(() => {
      // keep the transition open (no-op animation on the glass layer, not on the pages)
      // (long keep-alive, finished by us right after the last frame, so a slow frame can never cut the sweep short)
      const keep = document.documentElement.animate({ transform: ["translateZ(0)", "translateZ(0)"] }, { duration: DURATION * 3, pseudoElement: "::view-transition-new(innowaft-glass)" });
      const start = performance.now();
      let last = start, slow = 0;
      // starts with the glass; fully faded SOUND_GAP before the title starts to condense
      stopSound = audioManager.playTransition(DURATION * SETTLE_AT - SOUND_GAP);
      let ended = false;
      const finishNow = () => {
        if (ended) return;
        ended = true;
        surf.canvas.style.display = "none"; // glass gone, whatever the last frame drew
        setStyle(base + "::view-transition-old(root) { display: none; }"); // project page fully shown, no mask, no cross-fade
        keep.finish(); // close the transition
      };
      const bail = setTimeout(finishNow, DURATION + 1000); // a stalled frame can never leave the glass hanging
      const step = (now) => {
        if (ended) return;
        try {
          const t = Math.min(1, (now - start) / DURATION);
          const time = (now - start) / 1000;
          const s = stateAt(t);
          surf.drawGlass(s.edges, time, s.amt);
          // the project page appears only behind the trailing edge, as the stream passes
          if (lite) {
            if (refract && now - last > 70 && ++slow > 6) refract = false; // repeatedly too slow: keep the sweep smooth, drop the bending
            last = now;
            if (refract) filter.set(surf.map(s.edges, time, s.amt, 1));
            const b = refract ? base : baseNoRefract;
            const clip = s.reveal ? surf.revealClip(s.edges, time, s.amt) : "";
            setStyle(b + (clip ? `::view-transition-new(root) { -webkit-clip-path: ${clip}; clip-path: ${clip}; }` : hidden));
          } else {
            filter.set(surf.map(s.edges, time, s.amt, 1));
            setStyle(base + (s.reveal ? maskCss(`url(${surf.map(s.edges, time, s.amt, 2)})`) : hidden));
          }
          if (t >= SETTLE_AT) settle();
          if (t < 1) {
            requestAnimationFrame(step);
            return;
          }
        } catch {
          /* fall through: end cleanly */
        }
        clearTimeout(bail);
        finishNow();
      };
      requestAnimationFrame(step);
    })
    .catch(done);
  vt.finished.finally(done);
  return true;
}

/** Navigate to a hash route inside the transition (React renders synchronously). */
export function liquidGlassNavigate(hash) {
  return liquidGlassTransition(() => {
    flushSync(() => {
      history.pushState(null, "", hash);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    window.scrollTo(0, 0);
  });
}
