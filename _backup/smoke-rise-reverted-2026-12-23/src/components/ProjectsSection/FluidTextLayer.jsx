import { useEffect, useRef, useState } from "react";
import { trackCritical } from "../../loading/readiness";
import { DISPLACEMENT, fluidState, createFluidSim, createProgram } from "../fluid/fluidSim";
import { SMOKE_GLSL, smokeAmount, heroPin } from "../fluid/heroSmoke";
import { onThemeChange, theme, themePreview, previewColorOf } from "../../theme/theme";
import { PREVIEW_GLSL, createPreviewSampler } from "../fluid/themePreviewGL";
import { whenPageShown } from "../../loading/pageShown";
import { revealShare } from "../fluid/revealShare";
import { knockout, KNOCKOUT_GLSL, createKnockoutSampler, publishKnockout, clearKnockout } from "../fluid/knockout";

/**
 * Makes HTML text lines warp with the background fluid.
 *
 * The real text stays in the page (layout, selection, screen readers). Once
 * WebGL is ready, this layer draws an exact copy of the given text elements
 * (same font, colour, outline and position, measured from the DOM) into a
 * canvas, warps it with a mirror of the shared fluid simulation, and hides the
 * originals visually. Without WebGL nothing changes.
 *
 * Props:
 *   containerRef  element the canvas covers (positioned, e.g. the headline box)
 *   targets       array of refs to the text elements to copy (painted in order)
 *   smokeDelay    0..0.6, when this text starts dissolving on scroll (0 = first)
 *   knockoutSource  this text's outline is transparent and cuts the layers below (ON THE)
 *   knockedOut      this text is cut by the knockout source above it (WE WORK)
 *   introDelay      s after the visitor enters the site before this text's entrance starts
 *   introDuration   s the entrance takes
 *   introStyle      "smoke" (default): the whole text forms out of smoke from its bottom edge up;
 *                   "letters": one letter after another out of a blur (the four props below)
 *   introSpan       0..1, one letter's share of the entrance (default 0.4; the rest is the stagger)
 *   introBlur       px: how soft a letter is when it starts (default 0.09 × font size)
 *   introDrift      × font size: upward drift into place (default 0.045)
 *   introScale      how much bigger a letter starts, scaling down onto its place (0 = none; the
 *                   per-letter centre needs a short text: at most 12 letters)
 *   hold            ref; while hold.current is true the copy stays invisible (something else, e.g. the
 *                   handwriting on the home screen, draws the text) and appears when it turns false
 *   letters         optional sequence object for text that changes (the rotating word):
 *                   { version, inAt, outAt } (performance.now() ms). Each letter fades in
 *                   left → right with a small upward drift from inAt, and fades out the same
 *                   way from outAt. Bumping version repaints the text (new word).
 *                   Replaces the one-time entrance.
 *   onReady         called once the warped copy is showing
 *   outro           optional () => 0..1: the entrance played backwards (1 = gone; last letter leaves
 *                   first). The home screen closes this way on scroll; it replaces the smoke dissolve.
 *   mask            optional (ctx, now) => 'hide' | 'mask' | 'full'. Called every frame with a 2D
 *                   context for the mask canvas (already cleared, in this layer's CSS px). 'mask':
 *                   the copy shows only where the mask paints (the handwriting, drawn as it goes);
 *                   'hide': nothing shows; 'full': the copy shows as it is. The mask is warped with
 *                   the copy, so a stroke moves with the fluid as it is drawn.
 *
 * Entrance (each time its page is shown): the text rises out of smoke, bottom to top
 * (riseAlpha in the shader). With introStyle "letters", like the rotating word's change: the
 * letters fade in out of a soft blur one after another (reading order), drifting
 * slightly into place. A hidden "order map" (each letter's box painted with its
 * position in the text) tells the shader when each letter's turn is.
 */

const PAD = 28; // px of room around the text for the fluid warp
// Outlined text (ON THE): letters made a little bolder, then a transparent gap around them
const OUTLINE_BOLD = 1.0; // px each letter edge grows outward (0 = Anton SC's normal weight)
const OUTLINE_GAP = 0.6; // transparent gap = this × the CSS -webkit-text-stroke width (5px → 3px)
const TEXT_FLUID = 1.0; // how strongly the text follows the background fluid (1 = same as background)
const INTRO_SPAN = 0.4; // default: one letter's share of the entrance (the rest is the left → right stagger)
const MAX_CENTRES = 12; // letters whose centre the shader knows (for the entrance's scale)
const INTRO_BLUR = 0.09; // × font size: how soft a letter is when it starts to appear
const INTRO_DRIFT = 0.045; // × font size: how far a letter drifts up into place
// Per-letter sequence (the rotating word, `letters` prop) — shared with RotatingWord's timing
export const LETTER_STAGGER = 0.05; // s between one letter and the next (left → right)
export const LETTER_IN = 0.55; // s one letter takes to fade in
export const LETTER_OUT = 0.4; // s one letter takes to fade out
const LETTER_DRIFT_IN = 0.04; // × font size: how far a letter rises into place
const LETTER_DRIFT_OUT = 0.025; // × font size: how far it lifts as it leaves

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5); // y down
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG = `
precision highp float;
uniform sampler2D u_tex;
uniform sampler2D u_disp;
uniform vec2 u_size;      // canvas size, CSS px (unscaled)
uniform float u_dispPx;   // displacement → CSS px
uniform sampler2D u_order; // entrance: each letter's turn (0 first … 1 last)
uniform float u_intro;     // entrance progress 0 → 1 (1 = done)
uniform float u_blur, u_drift; // px
uniform float u_span;      // entrance: one letter's share of the progress
uniform float u_scaleAmt;  // entrance: extra size a letter starts with (0.05 = 105 %)
uniform float u_count;     // entrance: number of letters in the order map - 1
uniform vec2 u_ctr[${MAX_CENTRES}];  // entrance: letter centres, 0..1 of the canvas
uniform sampler2D u_reveal;  // the background's reveal map (Dark mode), screen space, rows bottom-up
uniform vec4 u_rect;         // this canvas on screen: left, top, width, height (CSS px)
uniform vec2 u_view;         // viewport size (CSS px)
uniform float u_adapt;       // 0..1: how much the letters darken over the revealed artwork
uniform vec3 u_prevColor;    // the text's colour in the previewed theme (theme-toggle hover)
uniform sampler2D u_mask;    // the copy's visibility mask (the handwriting), same space as u_tex
uniform float u_masked;      // 1 = the copy is cut by u_mask (0 = the whole copy shows)
uniform float u_letters;     // 1 = per-letter in/out sequence (the rotating word)
uniform float u_inT, u_outT; // s since this word's reveal / departure started (< 0 = not yet)
uniform float u_stagger, u_durIn, u_durOut, u_driftOut;
${PREVIEW_GLSL}
uniform float u_rise;        // smoke entrance 0 -> 1 (1 = done)
uniform vec2 u_riseY;        // the text's top and height, px (the smoke climbs over the ink only)
varying vec2 v_uv;
${SMOKE_GLSL}
// how much of the smoke has turned into text here: it starts at the bottom edge and climbs in
// patches, a thin veil just ahead of it (the same recipe as theme.js createSmokeField)
float riseAlpha(vec2 p) {
  if (u_rise >= 1.0) return 1.0;
  float dist = clamp(1.0 - (p.y - u_riseY.x) / u_riseY.y, 0.0, 1.0);
  float f = clamp(6.0 / u_riseY.y, 0.01, 0.035);
  float n1 = clamp((s_fbm(p * f + 40.0) - 0.2) / 0.6, 0.0, 1.0);
  float n2 = clamp((s_fbm(p * f + 71.0) - 0.2) / 0.6, 0.0, 1.0);
  float front = u_rise * 1.62;
  float core = smoothstep(0.0, 0.14, front - dist - n1 * 0.45);
  float veil = smoothstep(0.0, 0.32, front - dist - n2 * 0.5) * 0.5;
  return max(core, veil);
}
${KNOCKOUT_GLSL}
void main() {
  vec2 px = v_uv * u_size;
  vec2 d = texture2D(u_disp, vec2(v_uv.x, 1.0 - v_uv.y)).rg * 2.0 - 1.0;
  d = sign(d) * max(abs(d) - 0.01, 0.0);
  vec2 uv = v_uv + vec2(-d.x, d.y) * u_dispPx / u_size;
  uv += smokeOffset(px) / u_size;                 // smoke wisps on scroll
  float rise = riseAlpha(px);
  if (rise <= 0.0) { gl_FragColor = vec4(0.0); return; }
  if (rise < 1.0) {                               // still smoke: it swirls and lifts into place
    vec2 q = px * 0.012;
    vec2 swirl = vec2(s_noise(q + 3.1) - 0.5, s_noise(q + 9.7) - 0.5) * 22.0;
    uv += (swirl - vec2(0.0, min(22.0, u_riseY.y * 0.12))) * (1.0 - rise) / u_size;
  }
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(0.0); return; }
  vec4 col;
  if (u_letters > 0.5) {
    // the order map holds each letter's index: letter i starts i × stagger after the others
    float idx = floor(texture2D(u_order, uv).r * 255.0 + 0.5);
    if (idx > 250.0) { gl_FragColor = vec4(0.0); return; }
    float ti = clamp((u_inT - idx * u_stagger) / u_durIn, 0.0, 1.0);
    ti = ti * ti * (3.0 - 2.0 * ti);
    float to = u_outT < 0.0 ? 0.0 : clamp((u_outT - idx * u_stagger) / u_durOut, 0.0, 1.0);
    to = to * to * (3.0 - 2.0 * to);
    float a = ti * (1.0 - to);
    if (a <= 0.0) { gl_FragColor = vec4(0.0); return; }
    // arriving: rises a little into place; leaving: lifts a little further as it fades
    vec2 suv = uv - vec2(0.0, (1.0 - ti) * u_drift - to * u_driftOut) / u_size;
    col = texture2D(u_tex, suv) * a;
  } else if (u_intro < 1.0) {
    // entrance: this letter's turn → it fades in out of a soft blur, drifting up into place
    vec4 ov = texture2D(u_order, uv);
    // (letters painted as shapes + a wide halo: outside the halo nothing can show, skip the blur)
    if (u_scaleAmt > 0.0 && ov.a < 0.004) { gl_FragColor = vec4(0.0); return; }
    float o = ov.r;
    float lt = clamp((u_intro - o * (1.0 - u_span)) / u_span, 0.0, 1.0);
    if (lt <= 0.0) { gl_FragColor = vec4(0.0); return; }
    float t = lt * lt * (3.0 - 2.0 * lt);           // opacity: soft in, soft out
    float k = 1.0 - lt;
    float m = 1.0 - k * k * k;                       // motion, size and focus: ease-out, a long gentle settle
    vec2 suv = uv - vec2(0.0, (1.0 - m) * u_drift) / u_size;
    if (u_scaleAmt > 0.0) {
      // starts a little larger, scaling down onto its place around its own centre
      float idx = floor(o * u_count + 0.5);
      vec2 c = vec2(0.5);
      for (int i = 0; i < ${MAX_CENTRES}; i++) if (float(i) == idx) c = u_ctr[i];
      suv = c + (suv - c) / (1.0 + u_scaleAmt * (1.0 - m));
    }
    float r = (1.0 - m) * u_blur;
    if (r < 0.35) col = texture2D(u_tex, suv);
    else {
      vec4 acc = vec4(0.0); float ws = 0.0;
      // the spiral is turned by a fixed per-pixel angle: no visible tap pattern that crawls as the
      // radius shrinks (it read as shimmer); stable per pixel, so it never flickers between frames
      float rot = fract(sin(dot(floor(px * 2.0), vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853;
      for (int i = 0; i < 24; i++) {
        float fi = float(i);
        float rr = r * sqrt((fi + 0.5) / 24.0);
        float a = fi * 2.3999632 + rot;
        float wt = 1.0 - 0.55 * rr / r;
        acc += texture2D(u_tex, suv + vec2(cos(a), sin(a)) * rr / u_size) * wt;
        ws += wt;
      }
      col = acc / ws;
    }
    col *= t;
  } else {
    col = texture2D(u_tex, uv);
  }
  // the handwriting: sampled at the same warped uv, so the written strokes move with the fluid too
  if (u_masked > 0.5) col *= texture2D(u_mask, uv).a;
  // over the revealed (light) artwork the light letters turn dark, so they stay readable
  if (u_adapt > 0.0) {
    vec2 sp = u_rect.xy + v_uv * u_rect.zw;
    float rv = texture2D(u_reveal, vec2(sp.x / u_view.x, 1.0 - sp.y / u_view.y)).r;
    float k = smoothstep(0.08, 0.55, rv) * u_adapt;
    col.rgb = mix(col.rgb, vec3(0.08, 0.075, 0.075) * col.a, k);
  }
  // theme-toggle hover preview: under its smoke the letters take the other theme's colour
  if (u_prevOn > 0.5) {
    vec2 sp2 = u_rect.xy + v_uv * u_rect.zw;
    float pm = previewAt(sp2 / u_view);
    col.rgb = mix(col.rgb, u_prevColor * col.a, pm);
  }
  gl_FragColor = col * rise * smokeMask(px)           // dissolve in patches
               * (1.0 - knockout(px, d));      // cut by ON THE's transparent outline
}`;

/** Split a text node into its rendered lines (text + screen position of each line). */
function renderedLines(node) {
  const text = node.textContent;
  const range = document.createRange();
  const lines = [];
  let cur = null;
  for (let i = 0; i < text.length; i++) {
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    const r = range.getClientRects()[0];
    if (!r) continue;
    if (!cur || Math.abs(r.top - cur.top) > r.height * 0.5) {
      if (/\s/.test(text[i]) && cur) continue; // wrap-point space belongs to no line
      cur = { start: i, end: i + 1, left: r.left, top: r.top };
      lines.push(cur);
    } else {
      cur.end = i + 1;
    }
  }
  return lines.map((l) => ({ ...l, text: text.slice(l.start, l.end).replace(/\s+$/, "") }));
}

/** Draw vector lettering (an inline <svg data-glyph> with one path) at its exact page position. */
function paintGlyph(ctx, svg, box, scale, mask) {
  const r = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  const sx = r.width / scale / (vb.width || 1);
  const sy = r.height / scale / (vb.height || 1);
  const path = new Path2D(svg.querySelector("path").getAttribute("d"));
  ctx.save();
  ctx.translate((r.left - box.left) / scale + PAD, (r.top - box.top) / scale + PAD);
  ctx.scale(sx, sy);
  if (mask) {
    // mask: letters + the transparent band around them (cut out of the words below)
    const gap = parseFloat(svg.dataset.gap) || 0;
    ctx.fillStyle = ctx.strokeStyle = "#fff";
    ctx.fill(path);
    if (gap > 0) {
      ctx.lineWidth = (2 * gap) / sx;
      ctx.lineJoin = "round";
      ctx.stroke(path);
    }
  } else {
    ctx.fillStyle = getComputedStyle(svg).color;
    ctx.fill(path);
  }
  ctx.restore();
}

/** Entrance order map: every letter's box painted with its position in the reading order
    (0 = first … 1 = last; white = anything outside the letters, which appears last). */
function paintOrder(ctx, container, elements, scale, res, byIndex = false, halo = 0) {
  const box = container.getBoundingClientRect();
  ctx.setTransform(res, 0, 0, res, 0, 0);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, ctx.canvas.width / res, ctx.canvas.height / res);
  const boxes = [];
  const glyphs = []; // each letter's outline position (for the halo mode)
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  for (const el of elements) {
    const node = el.firstChild;
    if (!node || node.nodeType !== 3) continue;
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize) || 16;
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const m = ctx.measureText("Hg");
    const asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
    const lines = renderedLines(node);
    let items;
    if (lines.length <= 1) {
      const range = document.createRange();
      range.selectNodeContents(node);
      const run = range.getBoundingClientRect();
      const probe = document.createElement("i");
      probe.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      el.insertBefore(probe, node.nextSibling);
      const baseline = probe.getBoundingClientRect().top;
      el.removeChild(probe);
      items = [{ text: node.textContent, left: run.left, baseline }];
    } else {
      items = lines.map((l) => ({ text: l.text, left: l.left, baseline: l.top + asc * scale }));
    }
    const padY = fs * 0.12; // room for the blur above / below the letters
    for (const it of items) {
      const x = (it.left - box.left) / scale + PAD;
      const y = (it.baseline - box.top) / scale + PAD;
      let prev = 0;
      for (let k = 0; k < it.text.length; k++) {
        const next = ctx.measureText(it.text.slice(0, k + 1)).width;
        boxes.push([x + prev, y - asc - padY, next - prev, asc + desc + 2 * padY]);
        glyphs.push([it.text[k], x + prev, y, ctx.font]);
        prev = next;
      }
    }
  }
  const n = Math.max(1, boxes.length - 1);
  const grey = (i) => (byIndex ? Math.min(250, i) : Math.round((i / n) * 254)); // index mode: 0, 1, 2 … per letter
  if (halo > 0) {
    // Big letters that overlap each other's boxes (UN over COMMON): paint the letters' own shapes.
    // First a thick margin around every letter (the soft edge of its blur reaches past it, and
    // anti-aliased edges must blend with the letter's own turn, not the white), then the exact
    // shapes on top, so a neighbour's margin never takes over a letter.
    ctx.lineJoin = "round";
    glyphs.forEach(([ch, gx, gy, font], i) => {
      ctx.font = font;
      ctx.fillStyle = ctx.strokeStyle = `rgb(${grey(i)},${grey(i)},${grey(i)})`;
      ctx.lineWidth = 2 * halo;
      ctx.strokeText(ch, gx, gy);
      ctx.fillText(ch, gx, gy);
    });
    glyphs.forEach(([ch, gx, gy, font], i) => {
      ctx.font = font;
      ctx.fillStyle = `rgb(${grey(i)},${grey(i)},${grey(i)})`;
      ctx.fillText(ch, gx, gy);
    });
    return boxes.map(([bx, by, bw, bh]) => [bx + bw / 2, by + bh / 2]);
  }
  boxes.forEach(([bx, by, bw, bh], i) => {
    ctx.fillStyle = `rgb(${grey(i)},${grey(i)},${grey(i)})`;
    // a touch wider so neighbouring letters meet (no gaps); later letters paint over earlier ones
    ctx.fillRect(bx - 0.5, by, bw + 1, bh);
  });
  return boxes.map(([bx, by, bw, bh]) => [bx + bw / 2, by + bh / 2]); // letter centres (canvas CSS px)
}

/** Draw copies of the text elements into a 2D canvas, matching the page exactly. */
function paintText(ctx, container, elements, scale, res, mask = false) {
  const box = container.getBoundingClientRect();
  ctx.setTransform(res, 0, 0, res, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (const el of elements) {
    const glyph = el.querySelector?.(":scope > svg[data-glyph]");
    if (glyph) {
      paintGlyph(ctx, glyph, box, scale, mask);
      continue;
    }
    const node = el.firstChild;
    if (!node || node.nodeType !== 3) continue;
    const cs = getComputedStyle(el);
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = cs.color;
    const strokeW = parseFloat(cs.webkitTextStrokeWidth || cs.getPropertyValue("-webkit-text-stroke-width")) || 0;

    const lines = renderedLines(node);
    let items;
    if (lines.length <= 1) {
      // single line: glyph run + exact baseline (a zero-size inline-block sits on it)
      const range = document.createRange();
      range.selectNodeContents(node); // the text only (not the canvas that may sit inside el)
      const run = range.getBoundingClientRect();
      const probe = document.createElement("i");
      probe.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      el.insertBefore(probe, node.nextSibling);
      const baseline = probe.getBoundingClientRect().top;
      el.removeChild(probe);
      items = [{ text: node.textContent, left: run.left, baseline }];
    } else {
      // wrapped text: each line's box top + the font ascent = its baseline
      const ascent = ctx.measureText("Hg").fontBoundingBoxAscent * scale;
      items = lines.map((l) => ({ text: l.text, left: l.left, baseline: l.top + ascent }));
    }

    for (const it of items) {
      const x = (it.left - box.left) / scale + PAD;
      const y = (it.baseline - box.top) / scale + PAD;
      if (mask) ctx.fillStyle = "#fff";
      ctx.fillText(it.text, x, y);
      if (strokeW > 0) {
        ctx.lineJoin = "round";
        if (mask) {
          // mask: the (bolder) letters + the transparent gap around them
          ctx.lineWidth = 2 * (OUTLINE_BOLD + strokeW * OUTLINE_GAP);
          ctx.strokeStyle = "#fff";
          ctx.strokeText(it.text, x, y);
        } else if (OUTLINE_BOLD > 0) {
          // slightly bolder letters (Anton SC has a single weight): grow them in their own colour
          ctx.lineWidth = 2 * OUTLINE_BOLD;
          ctx.strokeStyle = cs.color;
          ctx.strokeText(it.text, x, y);
        }
        // the outline itself is TRANSPARENT: it is cut out of the words below (knockout mask)
      }
    }
  }
}

export default function FluidTextLayer({ containerRef, targets, smokeDelay = 0, knockoutSource = false, knockedOut = false, introDelay = 0, introDuration = 1.2, introStyle = "smoke", introSpan = INTRO_SPAN, introBlur = null, introDrift = INTRO_DRIFT, introScale = 0, hold = null, letters = null, onReady = null, outro = null, mask = null }) {
  const ref = useRef(null);
  const shownAt = useRef(0); // when this page became visible (kept if the canvas is rebuilt)
  const [gen, setGen] = useState(0); // bumped if the browser drops the WebGL context → fresh canvas

  useEffect(() => {
    const canvas = ref.current;
    const container = containerRef.current;
    if (!canvas || !container) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: "high-performance" });
    if (!gl) return undefined;
    const offShown = whenPageShown(() => { shownAt.current ||= performance.now(); });
    const ready = trackCritical("hero-text", 8); // ~KB-equivalent: painting the text texture // fonts → text texture → first warped frame

    let offTheme = null, finalPaint = 0;
    let disposed = false, raf = 0, last = performance.now(), visible = true, io;
    const onLost = (e) => {
      e.preventDefault();
      if (!disposed) setTimeout(() => setGen((g) => g + 1), 50);
    };
    canvas.addEventListener("webglcontextlost", onLost);
    let fluid, prog, tex, uDispPx, uSmoke, uSmokeOrigin, ko = null, koCanvas = null;
    const elements = targets.map((r) => r.current).filter(Boolean);
    let cssW = 0, cssH = 0, ro = null, onWinResize = null, resizeTimer = 0;
    const res = 2; // texture/canvas resolution (sharp on Retina)
    // size the canvas from the container's layout box (re-run whenever that changes)
    const sizeCanvas = () => {
      cssW = container.offsetWidth + PAD * 2;
      cssH = container.offsetHeight + PAD * 2;
      canvas.width = cssW * res;
      canvas.height = cssH * res;
      canvas.style.left = `${-PAD}px`;
      canvas.style.top = `${-PAD}px`;
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
    };
    // The page can start while it is not laid out yet (e.g. inside a hidden frame,
    // where every box measures 0 × 0). Wait until the container really has a size.
    const whenSized = () =>
      new Promise((resolve) => {
        if (container.offsetWidth > 0 && container.offsetHeight > 0) return resolve();
        const wait = new ResizeObserver(() => {
          if (container.offsetWidth > 0 && container.offsetHeight > 0) {
            wait.disconnect();
            resolve();
          }
        });
        wait.observe(container);
      });

    const start = async () => {
      await whenSized();
      if (disposed) return;
      sizeCanvas();
      // the canvas must use the real web font, so wait for it
      await Promise.all(
        elements.map((el) => {
          const cs = getComputedStyle(el);
          return document.fonts.load(`${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`).catch(() => {});
        })
      );
      await document.fonts.ready;
      if (disposed) return;

      const scale = container.getBoundingClientRect().width / container.offsetWidth || 1;
      const text = document.createElement("canvas");
      text.width = cssW * res;
      text.height = cssH * res;
      paintText(text.getContext("2d"), container, elements, scale, res);
      let uSize = null;
      const publishMask = (sc) => {
        if (!knockoutSource) return;
        koCanvas ||= document.createElement("canvas");
        koCanvas.width = text.width;
        koCanvas.height = text.height;
        paintText(koCanvas.getContext("2d"), container, elements, sc, res, true);
        publishKnockout({ canvas: koCanvas, el: canvas, cssW, cssH, delay: smokeDelay });
      };
      publishMask(scale);

      prog = createProgram(gl, FRAG, VERT);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      fluid = createFluidSim(gl);

      tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, text);
      // entrance order map (unit 3)
      const order = document.createElement("canvas");
      order.width = cssW * res;
      order.height = cssH * res;
      const orderTex = gl.createTexture();
      const paintOrderTex = (sc) => {
        const centres = paintOrder(order.getContext("2d"), container, elements, sc, res, !!letters, introScale > 0 ? (introBlur ?? 0) * 1.3 : 0);
        if (introScale > 0 && !letters && centres.length <= MAX_CENTRES) {
          const flat = new Float32Array(MAX_CENTRES * 2);
          centres.forEach(([cx, cy], i) => { flat[i * 2] = cx / cssW; flat[i * 2 + 1] = cy / cssH; });
          gl.useProgram(prog);
          gl.uniform2fv(gl.getUniformLocation(prog, "u_ctr"), flat);
          gl.uniform1f(gl.getUniformLocation(prog, "u_count"), Math.max(1, centres.length - 1));
          gl.uniform1f(gl.getUniformLocation(prog, "u_scaleAmt"), introScale);
        }
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, orderTex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, order);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
      };
      paintOrderTex(scale);
      const fontPx = parseFloat(getComputedStyle(elements[0]).fontSize) || 16;
      // re-paint the text copy when the theme changes (follows the CSS colour transition)
      const repaint = () => {
        if (disposed) return;
        const sc = container.getBoundingClientRect().width / container.offsetWidth || 1;
        paintText(text.getContext("2d"), container, elements, sc, res);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, text);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      };
      offTheme = onThemeChange((t) => {
        repaint();
        clearTimeout(finalPaint);
        finalPaint = setTimeout(repaint, 380); // final colours once the CSS transition ends
      });
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      gl.useProgram(prog);
      const u = (n) => gl.getUniformLocation(prog, n);
      gl.uniform1i(u("u_tex"), 0);
      gl.uniform1i(u("u_disp"), 1);
      gl.uniform1i(u("u_order"), 3);
      // the visibility mask (unit 6), only for a copy that is cut by one (the home screen's handwriting)
      const uMasked = u("u_masked");
      const maskTex = gl.createTexture();
      let maskCv = null, maskCtx = null, maskState = "full";
      if (mask) {
        maskCv = document.createElement("canvas");
        maskCv.width = cssW * res;
        maskCv.height = cssH * res;
        maskCtx = maskCv.getContext("2d");
        gl.uniform1i(u("u_mask"), 6);
        gl.activeTexture(gl.TEXTURE6);
        gl.bindTexture(gl.TEXTURE_2D, maskTex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.activeTexture(gl.TEXTURE0);
      }
      // the background's reveal map (unit 4): a black 1×1 until the background shares one
      gl.uniform1i(u("u_reveal"), 4);
      const revealTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, revealTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.activeTexture(gl.TEXTURE0);
      const uRect = u("u_rect"), uView = u("u_view"), uAdapt = u("u_adapt");
      const prevTex = createPreviewSampler(gl, prog, 5);
      const uPrevColor = u("u_prevColor");
      let prevFor = null;
      let revealSeen = -1;
      gl.uniform1f(u("u_blur"), introBlur ?? fontPx * INTRO_BLUR);
      gl.uniform1f(u("u_drift"), fontPx * (letters ? LETTER_DRIFT_IN : introDrift));
      gl.uniform1f(u("u_span"), introSpan);
      gl.uniform1f(u("u_letters"), letters ? 1 : 0);
      gl.uniform1f(u("u_stagger"), LETTER_STAGGER);
      gl.uniform1f(u("u_durIn"), LETTER_IN);
      gl.uniform1f(u("u_durOut"), LETTER_OUT);
      gl.uniform1f(u("u_driftOut"), fontPx * LETTER_DRIFT_OUT);
      const uInT = u("u_inT"), uOutT = u("u_outT");
      let lettersSeen = letters ? letters.version : 0;
      const uIntro = u("u_intro");
      // The entrance runs on this layer's own clock, advanced frame by frame with each step capped
      // at 1/30 s: a slow frame (the entry screen leaving, a texture upload) delays the letters a
      // little instead of making them jump, so the reveal stays fluid.
      const smoky = introStyle === "smoke";
      const uRise = u("u_rise"), uRiseY = u("u_riseY");
      const measureRise = () => { // the text's own top and bottom inside the canvas
        const b = container.getBoundingClientRect(), k = container.offsetWidth / (b.width || 1);
        const rs = elements.map((el) => el.getBoundingClientRect());
        const top = Math.min(...rs.map((r) => r.top)), bottom = Math.max(...rs.map((r) => r.bottom));
        gl.useProgram(prog);
        gl.uniform2f(uRiseY, (top - b.top) * k + PAD, Math.max(1, (bottom - top) * k));
      };
      measureRise();
      let introClock = -1, clockAt = 0;
      const introAt = () => {
        if (!shownAt.current) return 0; // still behind a loading screen: hidden
        const now = performance.now();
        if (introClock < 0) introClock = Math.max(0, (now - shownAt.current) / 1000);
        else introClock += Math.min(1 / 30, Math.max(0, (now - clockAt) / 1000));
        clockAt = now;
        if (hold?.current) return 0; // drawn by something else for now (the handwriting)
        const t = introClock - introDelay;
        const intro = Math.min(1, Math.max(0, t / introDuration));
        const eased = smoky ? 0.5 - Math.cos(Math.PI * intro) / 2 : intro;
        return outro ? Math.min(eased, 1 - outro()) : eased;
      };
      const outroRef = outro; // read in the frame loop (the effect does not re-run for it)
      uSize = u("u_size");
      gl.uniform2f(uSize, cssW, cssH);
      gl.uniform1f(u("u_koOn"), 0);
      if (knockedOut) ko = createKnockoutSampler(gl, prog);
      uDispPx = u("u_dispPx");
      uSmoke = u("u_smoke");
      uSmokeOrigin = u("u_smokeOrigin");
      gl.clearColor(0, 0, 0, 0);

      const frame = (now) => {
        if (disposed) return;
        const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
        last = now;
        const rect = canvas.getBoundingClientRect();
        const fresh = now - fluidState.at < 120;
        fluid.step(rect, fresh ? fluidState.splats : [], dt, window.innerHeight);

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(prog);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, fluid.texture);
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, orderTex);
        if (maskCv) {
          // the copy shows where the mask paints (the handwriting, as it is drawn; the whole word once written)
          maskCtx.setTransform(1, 0, 0, 1, 0, 0);
          maskCtx.clearRect(0, 0, maskCv.width, maskCv.height);
          maskCtx.setTransform(res, 0, 0, res, PAD * res, PAD * res); // the container's CSS px
          const st = mask(maskCtx, now);
          gl.uniform1f(uMasked, st === "full" ? 0 : 1);
          if (st !== "full" && (st === "mask" || st !== maskState)) {
            gl.activeTexture(gl.TEXTURE6);
            gl.bindTexture(gl.TEXTURE_2D, maskTex);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, maskCv);
            gl.activeTexture(gl.TEXTURE0);
          }
          maskState = st;
        }
        const intro = introAt();
        gl.uniform1f(uIntro, smoky ? 1 : intro);
        gl.uniform1f(uRise, smoky && !(letters && !letters.first) ? intro : 1); // a rotating word: only its first
        if (letters) {
          if (letters.version !== lettersSeen) {
            // a new word is in the DOM: repaint the text and its letter order
            lettersSeen = letters.version;
            const sc = container.getBoundingClientRect().width / container.offsetWidth || 1;
            repaint();
            paintOrderTex(sc);
          }
          gl.uniform1f(uInT, letters.inAt == null ? -1 : smoky && letters.first ? 1e3 : (now - letters.inAt) / 1000);
          gl.uniform1f(uOutT, letters.outAt == null ? -1 : (now - letters.outAt) / 1000);
        }
        // darken over the revealed artwork (Dark mode only)
        gl.activeTexture(gl.TEXTURE4);
        gl.bindTexture(gl.TEXTURE_2D, revealTex);
        if (revealShare.on && revealShare.canvas && revealShare.version !== revealSeen) {
          revealSeen = revealShare.version;
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, revealShare.canvas);
        }
        gl.uniform1f(uAdapt, revealShare.on ? theme.mix : 0);
        prevTex.update();
        if (themePreview.on && themePreview.target !== prevFor) {
          prevFor = themePreview.target;
          const m = previewColorOf(elements[0], prevFor).match(/[\d.]+/g) || [0, 0, 0];
          gl.uniform3f(uPrevColor, m[0] / 255, m[1] / 255, m[2] / 255);
        } else if (!themePreview.on) prevFor = null;
        gl.uniform2f(uView, window.innerWidth, window.innerHeight);
        gl.uniform4f(uRect, rect.left, rect.top, rect.width, rect.height);
        const toCss = cssW / Math.max(1, rect.width);
        gl.uniform1f(uDispPx, DISPLACEMENT * TEXT_FLUID * toCss);
        ko?.update(rect, toCss, DISPLACEMENT * TEXT_FLUID * toCss, smokeAmount(knockout.delay));
        gl.uniform1f(uSmoke, outroRef || mask ? 0 : smokeAmount(smokeDelay)); // the home screen's copies close by their own outro / handwriting, not by smoke
        const pinTop = heroPin.el ? heroPin.el.getBoundingClientRect().top : -window.scrollY;
          gl.uniform2f(uSmokeOrigin, rect.left * toCss, (rect.top - pinTop) * toCss); // locked to the letters
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        raf = visible ? requestAnimationFrame(frame) : 0;
      };

      io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !raf) {
          last = performance.now();
          raf = requestAnimationFrame(frame);
        }
      });
      io.observe(canvas);

      // Re-measure + repaint if the layout changes later (frame shown/resized, fonts, zoom…)
      const relayout = () => {
        if (disposed || !container.offsetWidth || !container.offsetHeight) return;
        const w = container.offsetWidth + PAD * 2, h = container.offsetHeight + PAD * 2;
        if (w !== cssW || h !== cssH) {
          sizeCanvas();
          text.width = cssW * res;
          text.height = cssH * res;
          gl.useProgram(prog);
          gl.uniform2f(uSize, cssW, cssH);
        }
        repaint();
        const sc = container.getBoundingClientRect().width / container.offsetWidth || 1;
        measureRise();
        publishMask(sc);
        order.width = cssW * res;
        order.height = cssH * res;
        paintOrderTex(sc);
        if (maskCv) {
          maskCv.width = cssW * res;
          maskCv.height = cssH * res;
        }
      };
      ro = new ResizeObserver(() => relayout());
      ro.observe(container);
      onWinResize = () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(relayout, 120);
      };
      window.addEventListener("resize", onWinResize);

      // swap: show the warped copy, hide the originals visually (they stay in the page)
      canvas.style.visibility = "visible";
      elements.forEach((el) => (el.style.visibility = "hidden"));
      raf = requestAnimationFrame(frame);
      requestAnimationFrame(() => ready.done());
      onReady?.();
    };

    start().catch(() => {
      ready.done(); // keep the normal HTML text
    });

    return () => {
      disposed = true;
      offShown();
      canvas.removeEventListener("webglcontextlost", onLost);
      ready.cancel();
      cancelAnimationFrame(raf);
      io?.disconnect();
      offTheme?.();
      ro?.disconnect();
      if (onWinResize) window.removeEventListener("resize", onWinResize);
      clearTimeout(resizeTimer);
      ko?.dispose();
      if (knockoutSource) clearKnockout(canvas);
      clearTimeout(finalPaint);
      elements.forEach((el) => (el.style.visibility = ""));
      fluid?.dispose();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [containerRef, targets, smokeDelay, knockoutSource, knockedOut, gen]);

  return <canvas key={gen} ref={ref} className="fluid-text-layer" aria-hidden="true" />;
}
