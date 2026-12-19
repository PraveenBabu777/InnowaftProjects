import { themePreview, themeInverse } from "../../theme/theme";

/* Theme-toggle hover preview, WebGL side: every layer that draws part of the hero reads
   the same smoke map (theme.js → themePreview) and renders the previewed theme under it,
   so the preview is the real other theme (reveal, texture, text), not an inversion. */

export const PREVIEW_GLSL = `
uniform sampler2D u_prev;   // smoke map of the theme preview (alpha), viewport, top-left origin
uniform float u_prevOn;     // 1 while a preview is showing
uniform float u_prevMix;    // the previewed theme (0 = light, 1 = dark)
// how much of the previewed theme shows at a viewport point (0..1 of the viewport, top-left)
float previewAt(vec2 v) { return u_prevOn > 0.5 ? texture2D(u_prev, v).a : 0.0; }
`;

/** Keeps the smoke-map texture (on `unit`) in sync and sets the uniforms; call per frame. */
export function createPreviewSampler(gl, prog, unit) {
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);
  let seen = -1;
  const loc = (n) => gl.getUniformLocation(prog, n);
  const uTex = loc("u_prev"), uOn = loc("u_prevOn"), uMix = loc("u_prevMix");
  return {
    /** binds the map to `unit` (leaves TEXTURE0 active) and updates the uniforms */
    update() {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (themePreview.on && themePreview.canvas && themePreview.version !== seen) {
        seen = themePreview.version;
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, themePreview.canvas);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(uTex, unit);
      gl.uniform1f(uOn, themePreview.on ? 1 : 0);
      gl.uniform1f(uMix, themePreview.mix);
    },
    get on() {
      return themePreview.on;
    },
  };
}

/* The footer's band in the inverse theme (theme.js → themeInverse), for the background. */
export const INVERSE_GLSL = `
uniform sampler2D u_inv;    // smoke map of the inverse-theme band (alpha), top-left origin
uniform float u_invOn;      // 1 while the band shows
uniform vec2 u_invBand;     // band: top, height (fractions of the viewport height)
// how much of the inverse theme shows at a viewport point (0..1, top-left origin)
float inverseAt(vec2 v) {
  if (u_invOn < 0.5) return 0.0;
  float y = (v.y - u_invBand.x) / max(u_invBand.y, 1e-4);
  if (y < 0.0 || y > 1.0) return 0.0;
  return texture2D(u_inv, vec2(v.x, y)).a;
}
`;

export function createInverseSampler(gl, prog, unit) {
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);
  let seen = -1;
  const loc = (n) => gl.getUniformLocation(prog, n);
  const uTex = loc("u_inv"), uOn = loc("u_invOn"), uBand = loc("u_invBand");
  return {
    update() {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (themeInverse.on && themeInverse.canvas && themeInverse.version !== seen) {
        seen = themeInverse.version;
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, themeInverse.canvas);
      }
      gl.activeTexture(gl.TEXTURE0);
      const vh = window.innerHeight || 1;
      gl.uniform1i(uTex, unit);
      gl.uniform1f(uOn, themeInverse.on ? 1 : 0);
      gl.uniform2f(uBand, themeInverse.top / vh, themeInverse.height / vh);
    },
    get on() {
      return themeInverse.on;
    },
  };
}
