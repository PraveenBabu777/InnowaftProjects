import { useEffect, useRef, useState } from "react";
import { trackCritical, isLoading, whenRevealed, loadImageWithProgress } from "../../loading/readiness";
import "./FluidBackground.css";
import { revealShare } from "../fluid/revealShare";
import { backgroundCover } from "../fluid/backgroundCover";
import { PREVIEW_GLSL, createPreviewSampler, INVERSE_GLSL, createInverseSampler } from "../fluid/themePreviewGL";
import { theme, onThemeChange } from "../../theme/theme";
import {
  DISPLACEMENT,
  FORCE,
  MAX_SPLATS,
  fluidState,
  createFluidSim,
  createProgram,
  makeTarget,
  freeTargets,
} from "../fluid/fluidSim";
import { createRippleSim, RIPPLE_RADIUS, MAX_DROPS } from "../fluid/rippleSim";

/* =============================================================================
 * FLUID BACKGROUND — tuning
 *
 * White page. Moving the cursor paints a soft, temporary reveal trail (an
 * accumulated mask texture on the GPU) that shows the artwork underneath in
 * soft monochrome. Every spot of the trail fades out on its own and is gone
 * TRAIL_FADE_TIME after the cursor last touched it; the area under a resting
 * cursor stays revealed. Inside the reveal a small fluid simulation warps the
 * relief in the direction of movement and relaxes back.
 *
 * Positions:
 *  mouseX / mouseY   the real browser cursor. Written ONLY by mouse/touch events.
 *  revealX / revealY a separate visual position the reveal is drawn at.
 *
 * Modes:
 *  ACTIVE (mouse moving): target = mouse; reveal lerps towards it (0.12/frame);
 *    the stroke from the previous to the current reveal position is painted into
 *    the persistent reveal mask, so the path stays visible and fades.
 *  IDLE (mouse still ≥ IDLE_DELAY): target = mouse + a tiny sine drift; reveal
 *    lerps slowly (0.04/frame). Nothing new is painted into the mask (no trail);
 *    only the live reveal at revealX/Y drifts and breathes. The old trail keeps
 *    fading. The real cursor never moves.
 * ========================================================================== */

/* Reveal trail */
const REVEAL_RADIUS = 145; // px, radius of the reveal at the cursor (≈ 290px across)
const REVEAL_RADIUS_MOBILE = 95; // px
const REVEAL_STRENGTH = 1.0; // 0..1, visibility right at the cursor
const TRAIL_FADE_TIME = 1200; // ms until a revealed spot is completely white again
const TRAIL_OPACITY = 1.0; // 0..1, visibility of the trail behind the cursor
const REVEAL_SOFTNESS = 0.55; // 0..1, feather of the edge (higher = softer)
const TRAIL_BLUR = 0.18; // 0..1, how much the trail blurs/merges as it fades
const ORGANIC = 0.22; // 0..0.4, how irregular (non-circular) the edge is
const VELOCITY_RESPONSE = 1.0; // 0 = speed has no effect; 1 = fast moves give wider, longer trails
const FOLLOW_ACTIVE = 0.38; // reveal → mouse lerp per frame (60fps) while moving (high = glued to the cursor)
const FOLLOW_IDLE = 0.04; // reveal → drift target lerp per frame (60fps) while idle (only once caught up)
const CATCH_UP_PX = 6; // idle drift only starts once the reveal is this close to the resting cursor

/* Idle "alive" behaviour (mouse resting) */
const IDLE_DELAY = 200; // ms without mouse movement before idle mode starts
const IDLE_DRIFT_X = 8; // px, idle drift: sin(idleTime * 0.8) * 8
const IDLE_DRIFT_Y = 6; // px, idle drift: cos(idleTime * 0.65) * 6
const IDLE_BREATH = 0.02; // idle radius breathing, fraction (0.02 ≈ ±3px on 145px)
const IDLE_FLUID = 0.25; // how much the drift gently stirs the artwork (0 = not at all)

/* Ambient "ghost" reveals (like the reference recording): while the mouse is
   still, invisible brushes wander across the page (or replay pieces of the
   user's own recent mouse path), reveal the artwork, smear it with the fluid,
   and fade away. */
const AMBIENT_REVEAL = true; // false = off
const AMBIENT_DELAY = 3000; // ms of mouse stillness before ghosts start
const AMBIENT_MAX = 1; // ghosts at the same time (1 = one after another, max 2)
const AMBIENT_RADIUS = [75, 145]; // px, ghost brush radius range
const AMBIENT_SPEED = [90, 220]; // px/s, ghost travel speed range (slower = calmer)
const AMBIENT_DURATION = [2.6, 4.2]; // s, how long one ghost movement lasts
const AMBIENT_GAP = [1.4, 2.8]; // s, pause after one ghost finishes before the next starts
const AMBIENT_STRENGTH = 0.95; // 0..1, visibility of ghost reveals
const AMBIENT_FLUID = 1.0; // how strongly ghosts smear the artwork
const AMBIENT_REPLAY = 0.45; // 0..1, chance a ghost replays a piece of the user's recent path
const AMBIENT_AVOID_CURSOR = 180; // px, ghosts don't start this close to the cursor
const AMBIENT_AREA = [0.06, 0.08, 0.94, 0.72]; // where ghosts roam: [left, top, right, bottom] as screen fractions (bottom kept above the project cards)
const EDGE_EROSION = 0.5; // 0..1, torn/eroded edges as reveals fade (0 = smooth)

/* Debug: true = show the reveal mask itself (black = revealed), the real mouse
   position (red dot) and the reveal position (blue ring). */
const DEBUG_REVEAL = false;
const TOUCH_CLOSE_DELAY = 500; // ms after the finger lifts

/* Fluid distortion: the main settings live in ../fluid/fluidSim.js (shared with the wordmark) */
const SHADING = 0.035; // subtle light/shade on the moving surface (liquid feel)
const EDGE_FLOW = 0.8; // how much the fluid also bends the reveal's edge

/* Artwork look */
const RELIEF = 1.15; // contrast of the plaster relief (1 = original): keeps the artwork details softly grey
const TONE = [1.0, 0.99, 0.99]; // overall tone (1 = brightest)
const WHITENESS = 0.58; // 0..1, lifts the artwork towards white (higher = whiter, softer greys)
const CHROMA = 0.0; // 0..1, how much of the artwork's own colour comes through (low: white plaster, not biscuit)
const DARK_CHROMA = 0.04; // the same in Dark mode (a faint trace only: cool charcoal, not warm)

/* Red borders in a few places: only the edges of the relief turn red, in broken,
   scattered patches that keep wandering and changing shape over time (so the
   red appears in different random places); surfaces and the rest stay grey. */
const RED_TINT_STRENGTH = 0.45; // (was 0.6; lighter 2026-12-11) // 0 = off, 1 = full red on the patchy edges
const RED_TINT_COVERAGE = 0.42; // 0..1, roughly how much of the artwork has rainbow edges (was 0.3, then 0.55 was too much; 2026-12-11)
const RED_TINT_SCALE = 6.0; // patch size: lower = bigger patches (was 5.0; higher = more, smaller patches spread across the page)
const RED_EDGE_BREAKUP = 0.1; // 0..1, how broken the red edges are (0 = continuous lines)
const RED_EDGE_WIDTH = 2.0; // px (in the image), how thick the red edge is
const RED_EDGE_THRESHOLD = [0.08, 0.15]; // (was [0.09, 0.16]; 2026-12-11) // edge strength that starts / fully turns red (higher = only the strongest edges)
const RED_TINT_COLOR = [0.78, 0.16, 0.14]; // (unused: the edges now take an iridescent rainbow, see the shader)
const RED_TINT_SPEED = 0.12; // how fast the red patches move/change (0 = fixed places)
const WHITE = [1.0, 0.98, 0.98]; // the page white (#fffafa)

/* Dark mode: the same artwork as dim, low-lit plaster on the dark page (no inversion) */
const DARK_BG = [0.071, 0.063, 0.063]; // the dark page (#121010, = --bg-primary in dark)
// Dark mode: the relief as dark charcoal stone lit low (like the reference), not light plaster
const DARK_SHADOW = [0.012, 0.011, 0.011]; // deepest relief shadow: near black
const DARK_LIGHT = [0.26, 0.255, 0.255]; // brightest highlight: soft grey, never white
const DARK_WHITENESS = 0.0; // (no lift towards the page: the stone stays dark)
const DARK_CONTRAST = 2.1; // relief curve in dark mode (higher = deeper shadows, highlights only on the ridges)
// The light text used to darken over the light plaster revealed in dark mode (revealShare);
// over dark stone it stays light, so the shared reveal map is no longer needed.
const REVEAL_TEXT_ADAPT = false;

// ---- fluid-only mode (project pages): no artwork, just the fluid as a liquid reflection ----
const REFLECT_GAIN = 1.25; // how steep the ripples' slopes read (higher = stronger relief)
const REFLECT_SHADE = 0.24; // light / shade across the ripples
const REFLECT_SPEC = 0.16; // glints where the surface catches the light
const REFLECT_SHEEN = 0.04; // iridescent thin-film colour on the ripples (kept faint)

/* Performance */
const MASK_SCALE = 0.5; // reveal-mask resolution vs. screen (it is soft, so half is plenty)
const SETTLE_SECONDS = 3.5; // fluid keeps animating this long after the cursor stops

// Reveal mask: fade → blur → add a soft organic stroke from the previous to the current position
const MASK_FRAG = `
precision highp float;
uniform sampler2D u_prev;
uniform vec2 u_texel;
uniform vec2 u_view;      // px
uniform vec2 u_a[3];       // stroke start, px (top-left origin) — [0] = cursor, [1..2] = ghosts
uniform vec2 u_b[3];       // stroke end, px
uniform float u_radius[3]; // px
uniform float u_strength[3]; // 0..1 (0 = not painting)
uniform float u_soft;      // 0..1
uniform float u_fade;     // amount removed this frame
uniform float u_blur;
uniform float u_organic;
uniform float u_time;
varying vec2 v_uv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

void main() {
  float m = texture2D(u_prev, v_uv).r;
  float n = texture2D(u_prev, v_uv + vec2(u_texel.x, 0.0)).r
          + texture2D(u_prev, v_uv - vec2(u_texel.x, 0.0)).r
          + texture2D(u_prev, v_uv + vec2(0.0, u_texel.y)).r
          + texture2D(u_prev, v_uv - vec2(0.0, u_texel.y)).r;
  m = mix(m, n * 0.25, u_blur);           // soft merge
  m = max(0.0, m - u_fade);               // fade: gone exactly after the fade time

  vec2 p = vec2(v_uv.x, 1.0 - v_uv.y) * u_view;
  // organic, slowly shifting edge instead of a perfect circle
  float wob = noise(p * 0.011 + u_time * 0.35) * 0.65 + noise(p * 0.027 - u_time * 0.5) * 0.35;
  for (int i = 0; i < 3; i++) {
    if (u_strength[i] > 0.0) {
      // distance to the stroke segment (connects fast movements: no gaps)
      vec2 ab = u_b[i] - u_a[i];
      float h = clamp(dot(p - u_a[i], ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
      float d = length(p - (u_a[i] + ab * h));
      float r = u_radius[i] * (1.0 + (wob - 0.5) * 2.0 * u_organic);
      float s = 1.0 - smoothstep(r * (1.0 - u_soft), r, d);
      s = s * s * (3.0 - 2.0 * s);         // extra-smooth profile: edges fade first
      m = max(m, s * u_strength[i]);       // overlapping strokes merge, never stack up
    }
  }
  gl_FragColor = vec4(m, m, m, 1.0);
}`;

const RENDER_FRAG = `
precision highp float;
uniform sampler2D u_img;
uniform sampler2D u_disp;
uniform sampler2D u_mask;
uniform vec2 u_view;
uniform vec2 u_imgSize;
uniform float u_dispPx;
uniform float u_shading;
uniform float u_relief;
uniform vec3 u_tone;
uniform vec3 u_white;
uniform float u_dark;      // 0 = light, 1 = dark (animated)
uniform float u_alphaOnly; // 1 = output only the reveal amount (shared with the hero text)
uniform float u_fluidOnly; // 1 = no artwork reveal: the fluid shows only as a liquid reflection on the page
uniform vec3 u_reflect;    // reflection strengths: shade, highlight, iridescent sheen
uniform float u_reflectGain; // how steep the ripples' slopes read
uniform sampler2D u_ripple;  // ripple slope field (rg = slope x, y; 0.5 = flat)
uniform float u_chroma;
uniform float u_darkChroma;
uniform vec3 u_darkShadow;
uniform vec3 u_darkLight;
uniform float u_darkWhiteness;
uniform float u_whiteness;
uniform float u_redStrength;
uniform float u_redCoverage;
uniform float u_redScale;
uniform vec3 u_redColor;
uniform float u_redBreakup;
uniform float u_redWidth;
uniform float u_redLo, u_redHi; // edge strength range that turns red (below = none, above = full)
uniform float u_redSpeed;
uniform vec2 u_live;        // live reveal centre = revealX / revealY, px (top-left origin)
uniform float u_liveR;      // live reveal radius (breathes when idle), px; 0 = none
uniform float u_liveStrength;
uniform float u_soft;
uniform float u_organic;
uniform float u_time;
uniform float u_trailOpacity;
uniform float u_edgeFlow;
uniform float u_debug;      // 1 = show the mask + markers
uniform float u_erosion;    // torn edges as reveals fade
uniform vec2 u_mousePx;     // real mouse, px (debug marker only)
uniform vec3 u_pageL, u_pageD; // the two page colours (for the theme-toggle preview)
${PREVIEW_GLSL}
${INVERSE_GLSL}
varying vec2 v_uv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

void main() {
  vec2 d = texture2D(u_disp, v_uv).rg * 2.0 - 1.0;
  d = sign(d) * max(abs(d) - 0.01, 0.0);

  // fading trail (edge bent by the fluid)
  vec2 flowUv = v_uv - d * u_dispPx * u_edgeFlow / u_view;
  float m = texture2D(u_mask, flowUv).r;
  float alpha = m * u_trailOpacity;
  // live reveal around the cursor (same organic edge as the trail strokes)
  if (u_liveR > 0.5) {
    vec2 p = vec2(flowUv.x, 1.0 - flowUv.y) * u_view;
    float wob = noise(p * 0.011 + u_time * 0.35) * 0.65 + noise(p * 0.027 - u_time * 0.5) * 0.35;
    float r = u_liveR * (1.0 + (wob - 0.5) * 2.0 * u_organic);
    float s = 1.0 - smoothstep(r * (1.0 - u_soft), r, length(p - u_live));
    s = s * s * (3.0 - 2.0 * s);
    alpha = max(alpha, s * u_liveStrength);
  }
  // torn / eroded edges: fading areas dissolve irregularly, fixed in place on the artwork
  if (u_erosion > 0.0 && alpha > 0.0) {
    vec2 q = vec2(v_uv.x, 1.0 - v_uv.y) * u_view;
    float en = noise(q * 0.035 + 7.0) * 0.6 + noise(q * 0.11 + 3.0) * 0.4;
    float lo = en * u_erosion * 0.7;
    alpha = smoothstep(lo, min(1.0, lo + 0.22 + (1.0 - u_erosion) * 0.5), alpha);
  }
  alpha = alpha < 0.012 ? 0.0 : alpha;    // spotless white where there is no reveal
  if (u_alphaOnly > 0.5) { gl_FragColor = vec4(alpha, alpha, alpha, 1.0); return; }

  if (u_debug > 0.5) {
    // DEBUG: the mask itself (black = revealed), trail tinted, markers on top
    vec2 q = vec2(v_uv.x, 1.0 - v_uv.y) * u_view;
    vec3 dbg = vec3(1.0 - alpha);
    dbg = mix(dbg, vec3(1.0 - m * u_trailOpacity, 1.0 - m * u_trailOpacity * 0.6, 1.0), step(0.012, m) * 0.35);
    float dm = length(q - u_mousePx), dr = length(q - u_live);
    dbg = mix(dbg, vec3(0.9, 0.1, 0.1), 1.0 - smoothstep(4.0, 5.5, dm));                 // real mouse
    dbg = mix(dbg, vec3(0.1, 0.4, 1.0), 1.0 - smoothstep(1.0, 2.0, abs(dr - 9.0)));      // reveal centre
    gl_FragColor = vec4(dbg, 1.0);
    return;
  }
  vec3 pg = u_white;  // page colour
  float dk = u_dark; // 0 = light, 1 = dark
  // theme-toggle hover preview: under its smoke, render the other theme (page + reveal)
  float pm = previewAt(vec2(v_uv.x, 1.0 - v_uv.y));
  // the footer's band: the inverse theme (page + reveal), under its smoke
  float im = inverseAt(vec2(v_uv.x, 1.0 - v_uv.y));
  if (pm > 0.0 || im > 0.0) {
    dk = mix(u_dark, u_prevMix, pm);
    dk = mix(dk, 1.0 - u_dark, im);
    pg = mix(u_pageL, u_pageD, dk);
  }
  if (u_fluidOnly > 0.5) {
    // ripple reflection: the water surface's slope (rippleSim.js) tilts a glossy layer laid
    // over the page, lit from the top left. Still water reflects nothing.
    vec2 g = (texture2D(u_ripple, v_uv).rg * 2.0 - 1.0) * u_reflectGain;
    float slope = length(g);
    if (slope < 0.004) { gl_FragColor = vec4(pg, 1.0); return; }
    vec3 n = normalize(vec3(-g, 1.0));
    vec3 L = normalize(vec3(-0.5, 0.55, 0.67));
    float shade = dot(n, L) - L.z;                                    // 0 when flat, ± on the slopes
    float spec = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 24.0);
    vec2 q = vec2(v_uv.x, 1.0 - v_uv.y) * u_view;
    float hue = atan(g.y, g.x) / 6.2831853 + noise(q * 0.004 + u_time * 0.05) * 0.6 + u_time * 0.03;
    vec3 film = 0.5 + 0.5 * cos(6.2831853 * (hue + vec3(0.0, 0.33, 0.67)));
    film = mix(vec3(dot(film, vec3(0.333))), film, 0.55);            // soft, pearly — not neon
    float sheen = smoothstep(0.03, 0.5, slope);
    vec3 col = pg + vec3(shade) * u_reflect.x * mix(1.0, 0.45, dk);   // light / shade across the ripples
    col += vec3(spec) * u_reflect.y * mix(0.6, 1.0, dk);              // glints where it catches the light
    col = mix(col, mix(col * (0.62 + film * 0.55), col + film * 0.35, dk), sheen * u_reflect.z); // thin-film colour
    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    return;
  }
  if (alpha <= 0.0) { gl_FragColor = vec4(pg, 1.0); return; }

  vec2 uv = v_uv - d * u_dispPx / u_view;
  float sA = u_view.x / u_view.y;
  float iA = u_imgSize.x / u_imgSize.y;
  vec2 scale = sA > iA ? vec2(1.0, iA / sA) : vec2(sA / iA, 1.0);
  vec2 iuv = (uv - 0.5) * scale + 0.5;

  vec3 c = texture2D(u_img, iuv).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  vec3 chroma = c - vec3(l); // the artwork's own colour (gold seams) on top of its grey relief
  l = pow(l, u_relief);
  vec3 col = vec3(l) * u_tone;
  col = mix(col, pg, u_whiteness);                // whiter surface, details stay softly grey
  if (dk > 0.0) {
    // dark translation: same relief, lit low — highlights become soft grey, shadows deep
    vec3 dcol = mix(u_darkShadow, u_darkLight, pow(l, ${DARK_CONTRAST.toFixed(2)}));
    dcol = mix(dcol, pg, u_darkWhiteness);
    col = mix(col, dcol, dk);
  }
  col = clamp(col + chroma * mix(u_chroma, u_darkChroma, dk), 0.0, 1.0);

  // iridescent borders: edges of the relief only, in broken patches fixed to the artwork
  if (u_redStrength > 0.0) {
    // Sobel over a 3×3 neighbourhood: follows the relief's real edges and ignores
    // the fine paper grain (which made the red look scratchy)
    vec2 tx = u_redWidth / u_imgSize;
    vec3 LW = vec3(0.2126, 0.7152, 0.0722);
    float a00 = dot(texture2D(u_img, iuv + tx * vec2(-1.0, -1.0)).rgb, LW);
    float a10 = dot(texture2D(u_img, iuv + tx * vec2( 0.0, -1.0)).rgb, LW);
    float a20 = dot(texture2D(u_img, iuv + tx * vec2( 1.0, -1.0)).rgb, LW);
    float a01 = dot(texture2D(u_img, iuv + tx * vec2(-1.0,  0.0)).rgb, LW);
    float a21 = dot(texture2D(u_img, iuv + tx * vec2( 1.0,  0.0)).rgb, LW);
    float a02 = dot(texture2D(u_img, iuv + tx * vec2(-1.0,  1.0)).rgb, LW);
    float a12 = dot(texture2D(u_img, iuv + tx * vec2( 0.0,  1.0)).rgb, LW);
    float a22 = dot(texture2D(u_img, iuv + tx * vec2( 1.0,  1.0)).rgb, LW);
    float gx = (a20 + 2.0 * a21 + a22) - (a00 + 2.0 * a01 + a02);
    float gy = (a02 + 2.0 * a12 + a22) - (a00 + 2.0 * a10 + a20);
    float edge = smoothstep(u_redLo, u_redHi, length(vec2(gx, gy)) * 0.25);
    vec2 rq = iuv * u_redScale * vec2(iA, 1.0);
    float rt = u_time * u_redSpeed;
    // two layers drifting in different directions → patches wander, grow, shrink, vanish
    float rn = noise(rq + vec2(11.0 + rt * 1.3, rt * 0.9)) * 0.6
             + noise(rq * 2.3 + vec2(4.0 - rt * 1.7, 2.0 + rt * 1.1)) * 0.4;
    float patchAmt = smoothstep(1.0 - u_redCoverage, 1.0 - u_redCoverage + 0.12, rn);
    float fine = noise(iuv * vec2(iA, 1.0) * 70.0 + vec2(3.0 + rt * 6.0, rt * 4.0)); // breaks the lines into pieces
    float broken = mix(1.0, smoothstep(0.35, 0.6, fine), u_redBreakup);
    // iridescent sheen (like light on oil / thin film): the hue runs through the rainbow along
    // the edges — set by the edge's direction, the relief's height, a slow drift over the
    // artwork and time — so neighbouring edges catch different colours
    float hue = atan(gy, gx) / 6.2831853 + l * 0.9
              + noise(rq * 0.7 + vec2(rt * 0.6, 7.0 - rt * 0.4)) * 0.8 + u_time * 0.03;
    vec3 rainbow = 0.5 + 0.5 * cos(6.2831853 * (hue + vec3(0.0, 0.33, 0.67)));
    rainbow = mix(vec3(dot(rainbow, vec3(0.333))), rainbow, 0.9) * 0.9; // a sheen, not neon
    vec3 red = clamp(rainbow, 0.0, 1.0) * mix(0.75 + 0.35 * l, 0.9 + 0.4 * l, dk); // a touch brighter on dark
    col = mix(col, red, edge * patchAmt * broken * u_redStrength);
  }
  col += (d.x * 0.6 - d.y * 0.8) * u_shading;
  gl_FragColor = vec4(mix(pg, col, alpha), 1.0);
}`;

export default function FluidBackground({ src, fluidOnly = false, reveal = true, ambient = true }) {
  const ref = useRef(null);
  // read live by the render loop (the canvas is kept when switching pages, not rebuilt)
  const fluidOnlyRef = useRef(fluidOnly);
  fluidOnlyRef.current = fluidOnly;
  // reveal={false}: the artwork is never revealed (no trail, no live reveal, no ghosts). The cursor
  // still drives the fluid, because the hero words (FluidTextLayer) warp with it
  const revealOffRef = useRef(!reveal);
  revealOffRef.current = !reveal;
  // ambient={false}: no ghost reveals while the mouse is still (the cursor reveal still works)
  const ambientOffRef = useRef(!reveal || !ambient);
  ambientOffRef.current = !reveal || !ambient;
  const [fallback, setFallback] = useState(false);
  const [gen, setGen] = useState(0); // bumped if the browser drops the WebGL context → fresh canvas

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) {
      setFallback(true);
      return undefined;
    }
    // critical asset: the preloader waits for the artwork texture (byte progress, ~2 MB)
    const ready = trackCritical("background", 2048); // KB (estimate until the real size arrives)

    let disposed = false;
    const onLost = (e) => {
      e.preventDefault();
      if (!disposed) setTimeout(() => setGen((g) => g + 1), 50); // rebuild instead of freezing
    };
    canvas.addEventListener("webglcontextlost", onLost);
    let raf = 0, last = 0, activeUntil = 0, time = 0, dtFrame = 1 / 60;
    // Work left, measured in what has actually been DONE (not wall-clock time), so the
    // loop never stops early on slow frames and leaves a half-faded reveal frozen:
    let maskLeft = 0; // mask fade still to apply (1 = a fully revealed spot)
    let fluidLeft = 0; // seconds of fluid simulation still to run so the warp settles
    let vw = 0, vh = 0, dpr = 1, maskW = 0, maskH = 0;
    let imgW = 1, imgH = 1;
    // The real cursor — ONLY written by mouse/touch events, never animated:
    let mouseX = 0, mouseY = 0;
    // The visual reveal position (separate from the cursor) + where it was last frame:
    let revealX = 0, revealY = 0, previousRevealX = 0, previousRevealY = 0;
    let lastMoveAt = 0, idleTime = 0, isIdle = false, breath = 0, speed = 0;
    let painting = false, hasPointer = false, closeTimer = 0;
    const RIPPLE_LIFE = 4500; // ms the ripple loop keeps running after the last cursor move (project pages)
    let rippleUntil = performance.now() + RIPPLE_LIFE, lastScrollAt = 0, skipFrame = false;
    const coarse = !!window.matchMedia?.("(pointer: coarse)").matches; // touch screen
    const onScrollMark = () => { lastScrollAt = performance.now(); };
    window.addEventListener("scroll", onScrollMark, { passive: true });
    // ambient ghosts + a short history of the user's own path (for replays)
    const ghosts = [];
    let ghostWait = 0.4;
    const pathHistory = []; // {x, y, t} while the user moves
    let fluid, maskProg, renderProg, imgTex, previewTex, inverseTex;
    let ripple = null, dropX = 0, dropY = 0, hasDrop = false, dripIn = 0; // project pages: water ripples
    let mask = [], maskCur = 0;

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const resize = () => {
      // phones: the browser toolbar shows/hides while scrolling and changes innerHeight a
      // little; re-allocating (and resetting) everything then makes the scroll stutter.
      // The canvas is stretched to the screen by CSS, so keep the size until a real change.
      if (coarse && vw && window.innerWidth === vw && Math.abs(window.innerHeight - vh) < 160) return;
      vw = window.innerWidth;
      vh = window.innerHeight;
      dpr = fluidOnlyRef.current || coarse ? 1 : Math.min(2, window.devicePixelRatio || 1); // touch: 1× keeps the full-screen GL layer light so native scroll stays on the GPU compositor; // full Retina sharpness on the list page; project pages draw soft ripples at 1× so scrolling stays smooth
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      maskW = Math.max(16, Math.round(vw * MASK_SCALE));
      maskH = Math.max(16, Math.round(vh * MASK_SCALE));
      freeTargets(gl, mask);
      mask = [makeTarget(gl, maskW, maskH, 0), makeTarget(gl, maskW, maskH, 0)]; // 0 = fully white
      maskCur = 0;
      fluid?.reset();
      ripple?.resize(vw, vh);
      if (imgTex) renderFrame();
    };

    const radiusPx = () => (vw < 768 ? REVEAL_RADIUS_MOBILE : REVEAL_RADIUS);

    const sA = new Float32Array(6), sB = new Float32Array(6), sR = new Float32Array(3), sS = new Float32Array(3);
    const rand = (a, b) => a + Math.random() * (b - a);

    /* ---- ambient ghosts: spawn, move (wander or replay), retire ---- */
    const spawnGhost = () => {
      const replayable = pathHistory.length > 20 && pathHistory[pathHistory.length - 1].t - pathHistory[0].t > 0.8;
      const g = { t: 0, dur: rand(AMBIENT_DURATION[0], AMBIENT_DURATION[1]), r0: rand(AMBIENT_RADIUS[0], AMBIENT_RADIUS[1]) };
      if (replayable && Math.random() < AMBIENT_REPLAY) {
        // replay a piece of the user's own recent path ("delayed / repeating")
        const t0 = pathHistory[0].t, t1 = pathHistory[pathHistory.length - 1].t;
        g.replay = true;
        g.dur = Math.min(g.dur, t1 - t0);
        g.start = t0 + Math.random() * Math.max(0, t1 - t0 - g.dur);
        const p0 = samplePath(g.start);
        g.x = g.px = p0.x;
        g.y = g.py = p0.y;
      } else {
        // wander from a random spot (not right next to the cursor)
        let x = 0, y = 0;
        for (let tries = 0; tries < 12; tries++) {
          x = rand(vw * (AMBIENT_AREA[0] + 0.04), vw * (AMBIENT_AREA[2] - 0.04));
          y = rand(vh * (AMBIENT_AREA[1] + 0.04), vh * (AMBIENT_AREA[3] - 0.04));
          if (!hasPointer || Math.hypot(x - mouseX, y - mouseY) > AMBIENT_AVOID_CURSOR + g.r0) break;
        }
        g.x = g.px = x;
        g.y = g.py = y;
        g.heading = Math.random() * Math.PI * 2;
        g.speed = rand(AMBIENT_SPEED[0], AMBIENT_SPEED[1]);
        g.seed = Math.random() * 100;
      }
      g.vx = g.vy = 0;
      g.r = 0;
      g.strength = 0;
      ghosts.push(g);
    };
    const samplePath = (t) => {
      // the history can hold a single point (the pointer rested for longer than its 6 s window): nothing to interpolate
      if (pathHistory.length < 2) return pathHistory[0] ? { x: pathHistory[0].x, y: pathHistory[0].y } : { x: mouseX, y: mouseY };
      let i = 1;
      while (i < pathHistory.length - 1 && pathHistory[i].t < t) i++;
      const a = pathHistory[i - 1], b = pathHistory[i];
      const k = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    };
    const stepGhosts = (dt, allowNew) => {
      for (let i = ghosts.length - 1; i >= 0; i--) {
        const g = ghosts[i];
        g.t += dt;
        const life = Math.min(1, g.t / g.dur);
        const env = Math.sin(Math.PI * life); // ease in → full → ease out
        g.px = g.x;
        g.py = g.y;
        if (g.replay) {
          const p = samplePath(g.start + g.t);
          g.x = p.x;
          g.y = p.y;
        } else {
          // smooth, organic curving path
          g.heading += (Math.sin(g.t * 1.7 + g.seed) * 1.6 + Math.sin(g.t * 0.6 + g.seed * 2.3) * 1.1) * dt;
          // stay on the page: near an edge, curve gently back towards the middle
          const mxN = g.x / vw, myN = g.y / vh;
          if (mxN < AMBIENT_AREA[0] + 0.06 || mxN > AMBIENT_AREA[2] - 0.06 || myN < AMBIENT_AREA[1] + 0.06 || myN > AMBIENT_AREA[3] - 0.06) {
            const cxA = vw * (AMBIENT_AREA[0] + AMBIENT_AREA[2]) / 2, cyA = vh * (AMBIENT_AREA[1] + AMBIENT_AREA[3]) / 2;
            const toCentre = Math.atan2(cyA - g.y, cxA - g.x);
            const diff = Math.atan2(Math.sin(toCentre - g.heading), Math.cos(toCentre - g.heading));
            g.heading += diff * Math.min(1, 2.2 * dt);
          }
          const sp = g.speed * (0.35 + 0.65 * env);
          g.x += Math.cos(g.heading) * sp * dt;
          g.y += Math.sin(g.heading) * sp * dt;
        }
        g.vx = (g.x - g.px) / dt;
        g.vy = (g.y - g.py) / dt;
        g.r = g.r0 * (0.55 + 0.45 * env);
        g.strength = AMBIENT_STRENGTH * Math.min(1, env * 2.2);
        if (life >= 1) ghosts.splice(i, 1);
      }
      if (!allowNew) return;
      if (ghosts.length < Math.min(2, AMBIENT_MAX)) ghostWait -= dt; // the pause only runs while a slot is free
      if (ghostWait <= 0 && ghosts.length < Math.min(2, AMBIENT_MAX)) {
        spawnGhost();
        ghostWait = rand(AMBIENT_GAP[0], AMBIENT_GAP[1]);
      }
    };

    const maskStep = () => {
      const s = mask[maskCur], d = mask[1 - maskCur];
      gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb);
      gl.viewport(0, 0, maskW, maskH);
      gl.useProgram(maskProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      const u = (n) => gl.getUniformLocation(maskProg, n);
      // velocity response: fast = wider + longer-lasting trail, slow = tighter + shorter
      const v = Math.min(1, speed / 1500) * VELOCITY_RESPONSE;
      const fadeMs = TRAIL_FADE_TIME * (painting && !isIdle ? 0.8 + 0.7 * v : 1);
      const fade = Math.max(0.6 / 255, (dtFrame * 1000) / Math.max(50, fadeMs));
      maskLeft -= fade;
      gl.uniform1i(u("u_prev"), 0);
      gl.uniform2f(u("u_texel"), 1 / maskW, 1 / maskH);
      gl.uniform2f(u("u_view"), vw, vh);
      // paintSoftReveal along the whole segment previous → current (no gaps when fast):
      // [0] = the cursor's reveal (nothing while idle), [1..2] = ambient ghosts
      sA[0] = previousRevealX; sA[1] = previousRevealY;
      sB[0] = revealX; sB[1] = revealY;
      sR[0] = radiusPx() * (0.85 + 0.25 * v);
      sS[0] = painting && !isIdle && !revealOffRef.current ? REVEAL_STRENGTH : 0;
      for (let i = 1; i < 3; i++) {
        const g = ghosts[i - 1];
        sA[i * 2] = g ? g.px : 0; sA[i * 2 + 1] = g ? g.py : 0;
        sB[i * 2] = g ? g.x : 0; sB[i * 2 + 1] = g ? g.y : 0;
        sR[i] = g ? g.r : 0;
        sS[i] = g ? g.strength : 0;
      }
      gl.uniform2fv(u("u_a"), sA);
      gl.uniform2fv(u("u_b"), sB);
      gl.uniform1fv(u("u_radius"), sR);
      gl.uniform1fv(u("u_strength"), sS);
      if (sS[0] > 0 || sS[1] > 0 || sS[2] > 0) maskLeft = 1.1; // something was painted: fade it fully
      gl.uniform1f(u("u_soft"), REVEAL_SOFTNESS * (1 - 0.2 * v) + 0.2 * v);
      gl.uniform1f(u("u_fade"), fade);
      gl.uniform1f(u("u_blur"), TRAIL_BLUR * Math.min(1, dtFrame * 60));
      gl.uniform1f(u("u_organic"), ORGANIC);
      gl.uniform1f(u("u_time"), time);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      maskCur = 1 - maskCur;
    };

    const renderFrame = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(renderProg);
      if (!previewTex) previewTex = createPreviewSampler(gl, renderProg, 3);
      previewTex.update();
      if (!inverseTex) inverseTex = createInverseSampler(gl, renderProg, 4);
      inverseTex.update();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, imgTex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, fluid.texture);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, mask[maskCur].tex);
      const u = (n) => gl.getUniformLocation(renderProg, n);
      gl.uniform1i(u("u_img"), 0);
      gl.uniform1i(u("u_disp"), 1);
      gl.uniform1i(u("u_mask"), 2);
      gl.uniform2f(u("u_view"), vw, vh);
      gl.uniform2f(u("u_imgSize"), imgW, imgH);
      gl.uniform1f(u("u_dispPx"), DISPLACEMENT);
      gl.uniform1f(u("u_shading"), SHADING);
      gl.uniform1f(u("u_relief"), RELIEF);
      gl.uniform3f(u("u_tone"), TONE[0], TONE[1], TONE[2]);
      const m = theme.mix; // page colour animates with the theme switch
      gl.uniform3f(u("u_white"), WHITE[0] + (DARK_BG[0] - WHITE[0]) * m, WHITE[1] + (DARK_BG[1] - WHITE[1]) * m, WHITE[2] + (DARK_BG[2] - WHITE[2]) * m);
      gl.uniform1f(u("u_dark"), m);
      gl.uniform3f(u("u_pageL"), WHITE[0], WHITE[1], WHITE[2]);
      gl.uniform3f(u("u_pageD"), DARK_BG[0], DARK_BG[1], DARK_BG[2]);
      gl.uniform1f(u("u_chroma"), CHROMA);
      gl.uniform1f(u("u_darkChroma"), DARK_CHROMA);
      gl.uniform3f(u("u_darkShadow"), DARK_SHADOW[0], DARK_SHADOW[1], DARK_SHADOW[2]);
      gl.uniform3f(u("u_darkLight"), DARK_LIGHT[0], DARK_LIGHT[1], DARK_LIGHT[2]);
      gl.uniform1f(u("u_darkWhiteness"), DARK_WHITENESS);
      gl.uniform1f(u("u_whiteness"), WHITENESS);
      gl.uniform1f(u("u_redStrength"), RED_TINT_STRENGTH);
      gl.uniform1f(u("u_redCoverage"), RED_TINT_COVERAGE);
      gl.uniform1f(u("u_redScale"), RED_TINT_SCALE);
      gl.uniform3f(u("u_redColor"), RED_TINT_COLOR[0], RED_TINT_COLOR[1], RED_TINT_COLOR[2]);
      gl.uniform1f(u("u_redBreakup"), RED_EDGE_BREAKUP);
      gl.uniform1f(u("u_redWidth"), RED_EDGE_WIDTH);
      gl.uniform1f(u("u_redLo"), RED_EDGE_THRESHOLD[0]);
      gl.uniform1f(u("u_redHi"), RED_EDGE_THRESHOLD[1]);
      gl.uniform1f(u("u_redSpeed"), RED_TINT_SPEED);
      const v = Math.min(1, speed / 1500) * VELOCITY_RESPONSE;
      gl.uniform2f(u("u_live"), revealX, revealY); // the live reveal is drawn at revealX / revealY
      gl.uniform1f(u("u_liveR"), painting && !revealOffRef.current ? radiusPx() * (0.85 + 0.25 * v) * (1 + breath) : 0);
      gl.uniform1f(u("u_liveStrength"), REVEAL_STRENGTH);
      gl.uniform1f(u("u_soft"), REVEAL_SOFTNESS * (1 - 0.2 * v) + 0.2 * v);
      gl.uniform1f(u("u_organic"), ORGANIC);
      gl.uniform1f(u("u_time"), time);
      gl.uniform1f(u("u_trailOpacity"), revealOffRef.current ? 0 : TRAIL_OPACITY);
      gl.uniform1f(u("u_edgeFlow"), EDGE_FLOW);
      gl.uniform1f(u("u_debug"), DEBUG_REVEAL ? 1 : 0);
      gl.uniform1f(u("u_erosion"), EDGE_EROSION);
      gl.uniform2f(u("u_mousePx"), hasPointer ? mouseX : -1e5, hasPointer ? mouseY : -1e5);
      gl.uniform1f(u("u_alphaOnly"), 0);
      gl.uniform1f(u("u_fluidOnly"), fluidOnlyRef.current ? 1 : 0);
      if (ripple?.texture) {
        gl.activeTexture(gl.TEXTURE5);
        gl.bindTexture(gl.TEXTURE_2D, ripple.texture);
        gl.uniform1i(u("u_ripple"), 5);
        gl.activeTexture(gl.TEXTURE0);
      }
      gl.uniform3f(u("u_reflect"), REFLECT_SHADE, REFLECT_SPEC, REFLECT_SHEEN);
      gl.uniform1f(u("u_reflectGain"), REFLECT_GAIN);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      shareReveal(u);
    };

    // Publish the reveal amount as a small map for the hero text (revealShare.js): only in
    // Dark mode (where the light artwork would swallow the light text) and while the hero
    // is on screen. 1/8 resolution keeps the read-back tiny (~180 × 113 px).
    let shareTarget = null, shareW = 0, shareH = 0, sharePixels = null, shareCtx = null, shareImg = null;
    const shareReveal = (u) => {
      const want = REVEAL_TEXT_ADAPT && theme.mix > 0.01 && window.scrollY < window.innerHeight * 1.5;
      if (!want) {
        if (revealShare.on) { revealShare.on = false; revealShare.version++; }
        return;
      }
      const w = Math.max(8, Math.ceil(vw / 8)), h = Math.max(8, Math.ceil(vh / 8));
      if (!shareTarget || w !== shareW || h !== shareH) {
        if (shareTarget) { gl.deleteTexture(shareTarget.tex); gl.deleteFramebuffer(shareTarget.fb); }
        shareTarget = makeTarget(gl, w, h, 0);
        shareW = w; shareH = h;
        sharePixels = new Uint8ClampedArray(w * h * 4);
        revealShare.canvas = document.createElement("canvas");
        revealShare.canvas.width = w; revealShare.canvas.height = h;
        shareCtx = revealShare.canvas.getContext("2d");
        shareImg = new ImageData(sharePixels, w, h);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, shareTarget.fb);
      gl.viewport(0, 0, w, h);
      gl.uniform1f(u("u_alphaOnly"), 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, sharePixels);
      gl.uniform1f(u("u_alphaOnly"), 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      shareCtx.putImageData(shareImg, 0, 0);
      revealShare.on = true;
      revealShare.version++;
    };

    let lastTickAt = 0;
    // a frame that throws must never kill the loop for good (that left the reveal frozen)
    const tick = (now) => {
      if (disposed) return;
      if (backgroundCover.on) { // fully hidden behind a full-screen section: rest
        raf = 0;
        return;
      }
      lastTickAt = performance.now();
      try {
        frame(now);
      } catch (err) {
        console.error("[FluidBackground] frame failed", err);
        raf = requestAnimationFrame(tick);
      }
    };
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      dtFrame = dt;
      time += dt;

      // ---- project pages: continuous water ripples, no artwork, no time limit ----
      if (fluidOnlyRef.current && ripple) {
        // mouse wheel scrolling: draw every other frame so the page scroll wins the GPU.
        // Touch screens never skip: the finger is the cursor, so the liquid must keep following it mid-scroll.
        if (!coarse && now - lastScrollAt < 160 && (skipFrame = !skipFrame)) {
          raf = requestAnimationFrame(tick);
          return;
        }
        const drops = [];
        if (hasPointer && !reduce) {
          if (!hasDrop) { dropX = mouseX; dropY = mouseY; hasDrop = true; }
          const dist = Math.hypot(mouseX - dropX, mouseY - dropY);
          if (dist > 2) {
            // a stroke becomes evenly spaced drops (no gaps on fast moves)
            const n = Math.min(MAX_DROPS, Math.max(1, Math.ceil(dist / (RIPPLE_RADIUS * 0.9))));
            const str = Math.min(1, 0.3 + dist / n / 50);
            for (let i = 1; i <= n; i++) drops.push({ x: dropX + ((mouseX - dropX) * i) / n, y: dropY + ((mouseY - dropY) * i) / n, strength: str });
            dropX = mouseX; dropY = mouseY;
            dripIn = 1.4;
            rippleUntil = now + RIPPLE_LIFE;
          } else if (now < rippleUntil && (dripIn -= dt) <= 0) {
            // resting cursor: a slow, gentle drip keeps the surface alive
            drops.push({ x: mouseX, y: mouseY, strength: 0.18 });
            dripIn = 1.6;
          }
        } else {
          hasDrop = false;
        }
        ripple.step(dt, drops);
        renderFrame();
        // runs only while the surface is moving: a few seconds after the last cursor move it settles and the loop stops (a pointer move wakes it)
        raf = reduce || now > rippleUntil ? 0 : requestAnimationFrame(tick);
        return;
      }
      hasDrop = false;

      // ---- reveal position (mouseX / mouseY are only read here, never written)
      previousRevealX = revealX;
      previousRevealY = revealY;
      // idle only once the reveal has actually reached the resting cursor: otherwise a fast move
      // followed by a stop would leave it crawling behind the cursor at the slow idle rate
      if (!isIdle) {
        isIdle = painting && !reduce && now - lastMoveAt > IDLE_DELAY && Math.hypot(mouseX - revealX, mouseY - revealY) < CATCH_UP_PX;
      } else {
        isIdle = painting && !reduce && now - lastMoveAt > IDLE_DELAY;
      }
      let targetRevealX, targetRevealY, follow;
      const k0 = 1 - Math.pow(1 - FOLLOW_IDLE, dt * 60);
      if (isIdle) {
        // IDLE: tiny drift around the stationary cursor
        idleTime += dt;
        const idleOffsetX = Math.sin(idleTime * 0.8) * IDLE_DRIFT_X;
        const idleOffsetY = Math.cos(idleTime * 0.65) * IDLE_DRIFT_Y;
        targetRevealX = mouseX + idleOffsetX;
        targetRevealY = mouseY + idleOffsetY;
        follow = FOLLOW_IDLE;
        const targetBreath = (Math.sin(idleTime * 0.5) * 0.6 + Math.sin(idleTime * 1.13) * 0.4) * IDLE_BREATH;
        breath += (targetBreath - breath) * k0; // bounded: radius stays within ±IDLE_BREATH
      } else {
        // ACTIVE: control goes straight back to the real cursor
        targetRevealX = mouseX;
        targetRevealY = mouseY;
        follow = FOLLOW_ACTIVE;
        breath *= 0.85;
      }
      const k = reduce ? 1 : 1 - Math.pow(1 - follow, dt * 60); // lerp factor, frame-rate independent
      revealX += (targetRevealX - revealX) * k;
      revealY += (targetRevealY - revealY) * k;

      const vx = (revealX - previousRevealX) / dt, vy = (revealY - previousRevealY) / dt;
      speed = speed * 0.8 + Math.hypot(vx, vy) * 0.2;
      if (!isIdle && speed > 2) fluidLeft = Math.max(fluidLeft, SETTLE_SECONDS);
      // while painting the trail, the mask pass must run (it then fades until maskLeft is used up)
      if (painting && !isIdle && !revealOffRef.current) maskLeft = Math.max(maskLeft, 1.1);

      // fluid push: real mouse velocity when active, a faint stir from the drift when idle
      const sp = Math.hypot(vx, vy);
      const norm = sp > 0 ? Math.min(1, sp / 1400) / sp : 0;
      const stir = isIdle ? IDLE_FLUID : 1; // idle drift only stirs faintly (it is slow and tiny)
      const active = fluidLeft > 0 || now < activeUntil;
      // publish this frame's input so other layers (wordmark, headline) warp identically
      // ambient ghosts: only while the mouse has been still for a while (or is off the page)
      // reveal={false} or ambient={false} (home screen): no ghost reveals
      const ambientOn = AMBIENT_REVEAL && !reduce && !ambientOffRef.current && imgTex && !isLoading() && (!hasPointer || now - lastMoveAt > AMBIENT_DELAY);
      stepGhosts(dt, ambientOn);
      if (ghosts.length) {
        maskLeft = Math.max(maskLeft, 1.1);
        fluidLeft = Math.max(fluidLeft, SETTLE_SECONDS);
      }

      const force = FORCE * Math.min(1, dt * 60);
      const splats = [];
      if (hasPointer && !reduce) splats.push({ x: revealX, y: revealY, vx: vx * norm * stir, vy: vy * norm * stir, force, radius: 0 });
      for (const g of ghosts) {
        const gs = Math.hypot(g.vx, g.vy);
        const gn = gs > 0 ? Math.min(1, gs / 1400) / gs : 0;
        splats.push({ x: g.x, y: g.y, vx: g.vx * gn, vy: g.vy * gn, force: force * AMBIENT_FLUID * g.strength, radius: g.r * 0.9 });
      }
      fluidState.splats = splats.slice(0, MAX_SPLATS);
      fluidState.at = now;
      if (active || isIdle) {
        fluid.step({ left: 0, top: 0, width: vw, height: vh }, fluidState.splats, dt, vh);
        fluidLeft -= dt;
      }
      const maskActive = maskLeft > 0;
      if (maskActive) maskStep(); // fadeRevealMask + paintSoftReveal; skipped once fully faded
      renderFrame();

      // never stop while the cursor is on the page (idle drift), ghosts run, the trail is still
      // fading, or the fluid is still settling
      raf = active || maskActive || painting || ambientOn || previewTex?.on || inverseTex?.on ? requestAnimationFrame(tick) : 0;
    };


    const wake = () => {
      // short wall-clock grace so the loop starts; the real stop condition is maskLeft / fluidLeft
      const t = performance.now();
      activeUntil = Math.max(activeUntil, t + 300);
      fluidLeft = Math.max(fluidLeft, 0.5);
      // a scheduled frame that never ran (lost rAF, page was hidden) counts as stopped
      if (raf && t - lastTickAt > 400 && document.visibilityState === "visible") {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (!raf && imgTex && !disposed && !backgroundCover.on) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    // the ONLY place the cursor position is written: real mouse/touch events
    const setPointer = (x, y) => {
      if (!painting) {
        revealX = previousRevealX = x; // start where the pointer is (no streak from the old position)
        revealY = previousRevealY = y;
      }
      mouseX = x;
      mouseY = y;
      lastMoveAt = performance.now();
      idleTime = 0;
      // remember the recent path (last ~6 s) so ghosts can replay it later
      const t = lastMoveAt / 1000;
      pathHistory.push({ x, y, t });
      while (pathHistory.length && t - pathHistory[0].t > 6) pathHistory.shift();
      painting = true;
      hasPointer = true;
      rippleUntil = performance.now() + RIPPLE_LIFE;
      wake();
    };
    const stop = () => {
      painting = false;
      hasPointer = false;
      wake();
    };
    const onPointer = (e) => {
      if (e.pointerType === "touch") return; // handled by touch events
      if (isLoading()) return; // cursor reveal starts once the site is revealed
      lastPointerMoveAt = performance.now();
      setPointer(e.clientX, e.clientY);
    };
    let lastPointerMoveAt = 0;
    // backups for moments when pointermove pauses (native drags, after a pointercancel,
    // wheel scrolling over a still cursor): any event that knows the cursor keeps it live
    const onMouseish = (e) => {
      if (isLoading() || (e.clientX === 0 && e.clientY === 0)) return;
      if (e.pointerType === "touch" || e.sourceCapabilities?.firesTouchEvents) return;
      if (e.type === "mousemove" && performance.now() - lastPointerMoveAt < 50) return; // pointermove already has it
      setPointer(e.clientX, e.clientY);
    };
    const onTouch = (e) => {
      if (isLoading()) return;
      // project pages: the finger keeps drawing ripples even while it scrolls the page.
      // Artwork reveal (list page) still yields to scrolling to keep it smooth.
      if (!fluidOnlyRef.current && e.type === "touchmove" && performance.now() - lastScrollAt < 220) {
        if (painting) stop();
        return;
      }
      const t = e.touches[0];
      if (!t) return;
      clearTimeout(closeTimer);
      setPointer(t.clientX, t.clientY);
    };
    const onTouchEnd = () => {
      clearTimeout(closeTimer);
      closeTimer = setTimeout(stop, TOUCH_CLOSE_DELAY);
    };
    // only a real exit from the window ends the reveal; a null relatedTarget also happens
    // inside the page (view transitions, nodes swapped under the cursor) and must not freeze it
    const onLeave = (e) => {
      if (e.relatedTarget) return;
      const x = e.clientX, y = e.clientY;
      const m = 48; // a fast exit reports its last sample, often a little inside the edge
      if (x <= m || y <= m || x >= window.innerWidth - m || y >= window.innerHeight - m) stop();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") stop();
      else wake();
    };

    try {
      fluid = createFluidSim(gl);
      ripple = createRippleSim(gl);
      maskProg = createProgram(gl, MASK_FRAG);
      renderProg = createProgram(gl, RENDER_FRAG);
    } catch {
      ready.done();
      setFallback(true);
      return undefined;
    }
    resize();
    fluid.step({ left: 0, top: 0, width: vw, height: vh }, [], 1 / 60, vh); // create the field

    loadImageWithProgress(src, (f) => ready.progress(f), (kb) => ready.setWeight(kb))
      .then((img) => {
        if (disposed) return;
        imgW = img.naturalWidth;
        imgH = img.naturalHeight;
        imgTex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, imgTex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        renderFrame();
        // behind the preloader there is nothing to fade from: show it fully so it never pops in after the reveal
        if (isLoading()) canvas.style.transition = "none";
        canvas.classList.add("is-ready");
        ready.done();
        if (AMBIENT_REVEAL && !reduce && !ambientOffRef.current) wake(); // ambient ghosts run even before the mouse moves
      })
      .catch(() => {
        ready.done(); // never block the reveal
        setFallback(true);
      });

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("mousemove", onMouseish, { passive: true });
    window.addEventListener("pointerdown", onMouseish, { passive: true });
    window.addEventListener("pointerover", onMouseish, { passive: true });
    window.addEventListener("wheel", onMouseish, { passive: true });
    window.addEventListener("dragover", onMouseish, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    window.addEventListener("blur", stop);
    document.addEventListener("mouseout", onLeave);
    // the ambient reveal begins together with the site reveal
    whenRevealed().then(() => {
      if (!disposed && imgTex && AMBIENT_REVEAL && !reduce && !ambientOffRef.current) wake();
    });
    // redraw while the theme switch animates (even if nothing else is moving)
    // another layer needs the background redrawn (the footer's inverse-theme band)
    const onWake = () => imgTex && wake();
    window.addEventListener("innowaft:redraw", onWake);
    const offTheme = onThemeChange(() => {
      if (!imgTex) return;
      renderFrame(); // draw the new theme right away (captured by the reveal)
      wake(); // make sure the reveal loop is running after the switch
    });

    return () => {
      disposed = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      ready.cancel();
      cancelAnimationFrame(raf);
      clearTimeout(closeTimer);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", onScrollMark);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("mousemove", onMouseish);
      window.removeEventListener("pointerdown", onMouseish);
      window.removeEventListener("pointerover", onMouseish);
      window.removeEventListener("wheel", onMouseish);
      window.removeEventListener("dragover", onMouseish);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("blur", stop);
      document.removeEventListener("mouseout", onLeave);
      offTheme();
      window.removeEventListener("innowaft:redraw", onWake);
      fluid?.dispose();
      ripple?.dispose();
      // no loseContext() here: in StrictMode (dev) the effect runs twice on the same canvas,
      // and a lost context would make the second run fall back to the static image (no reveal)
    };
  }, [src, gen]);

  // switching pages flips the mode on the same canvas: redraw once so no old reveal lingers
  useEffect(() => {
    window.dispatchEvent(new Event("innowaft:redraw"));
  }, [fluidOnly, reveal]);

  return (
    <div className="fluid-bg" aria-hidden="true">
      {fallback ? <img className="fluid-bg__fallback" src={src} alt="" /> : <canvas key={gen} ref={ref} className="fluid-bg__canvas" />}
    </div>
  );
}
