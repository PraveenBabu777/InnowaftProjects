/* "ON THE" knockout: ON THE's outline is transparent and cuts through the words
 * underneath it (WE WORK, EXPERIENCE), so the background shows through the gap
 * instead of a band painted in the page colour.
 *
 * The ON THE text layer publishes a mask (its letters + the outline) here; the
 * layers below sample it in screen space, warped by the same shared fluid field,
 * and erase their pixels where it is set. The cut fades out as ON THE dissolves.
 */
export const knockout = {
  canvas: null, // 2D canvas: alpha = ON THE letters + outline
  el: null, // the ON THE WebGL canvas (gives the mask's position on screen)
  cssW: 0, // mask size in artboard CSS px (unscaled)
  cssH: 0,
  delay: 0, // ON THE's smoke delay (the cut fades as it dissolves)
  version: 0,
};

export function publishKnockout(fields) {
  Object.assign(knockout, fields);
  knockout.version++;
}

export function clearKnockout(el) {
  if (knockout.el === el) {
    knockout.canvas = null;
    knockout.el = null;
    knockout.version++;
  }
}

export const KNOCKOUT_GLSL = `
uniform sampler2D u_ko;
uniform vec4  u_koRect;   // mask rect in THIS canvas's CSS px: x, y, w, h
uniform float u_koOn;     // 0 = no mask yet
uniform float u_koDispPx; // fluid displacement used by ON THE (CSS px)
uniform float u_koFade;   // 0..1: ON THE has dissolved
// 1 where ON THE (or its outline) covers this pixel
float knockout(vec2 px, vec2 fd) {
  if (u_koOn < 0.5) return 0.0;
  vec2 q = (px - u_koRect.xy + vec2(-fd.x, fd.y) * u_koDispPx) / u_koRect.zw;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 0.0;
  return texture2D(u_ko, q).a * (1.0 - u_koFade);
}`;

/** Per-layer helper: keeps the mask texture (unit 2) in sync and sets the uniforms. */
export function createKnockoutSampler(gl, prog, unit = 2) {
  const u = (n) => gl.getUniformLocation(prog, n);
  const loc = { tex: u("u_ko"), rect: u("u_koRect"), on: u("u_koOn"), disp: u("u_koDispPx"), fade: u("u_koFade") };
  let tex = null, ver = -1;
  return {
    /** call each frame after useProgram; rect = this canvas's screen rect, toCss = CSS px per screen px */
    update(rect, toCss, dispPx, fade) {
      if (!knockout.canvas || !knockout.el) {
        gl.uniform1f(loc.on, 0);
        return;
      }
      if (ver !== knockout.version) {
        ver = knockout.version;
        if (!tex) tex = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, knockout.canvas);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      }
      const k = knockout.el.getBoundingClientRect();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(loc.tex, unit);
      gl.uniform4f(loc.rect, (k.left - rect.left) * toCss, (k.top - rect.top) * toCss, knockout.cssW, knockout.cssH);
      gl.uniform1f(loc.on, 1);
      gl.uniform1f(loc.disp, dispPx);
      gl.uniform1f(loc.fade, fade);
    },
    dispose() {
      if (tex) gl.deleteTexture(tex);
    },
  };
}
