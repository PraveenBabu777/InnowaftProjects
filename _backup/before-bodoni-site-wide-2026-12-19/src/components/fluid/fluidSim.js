/* =============================================================================
 * Shared fluid distortion — used by the background AND the EXPERIENCE wordmark
 * so both warp identically.
 *
 * The background drives it (from the real cursor) and publishes its input in
 * `fluidState` every frame. Any other WebGL layer can run its own copy of the
 * same simulation over its own area with `createFluidSim` + that input; at the
 * same resolution the two fields match, so the layers move together.
 * ========================================================================== */

/* Tuning (applies to background + wordmark) */
export const DISPLACEMENT = 18; // px, maximum shift
export const RADIUS = 0.09; // size of the disturbance (fraction of screen height)
export const FORCE = 0.55; // how much each movement pushes the surface
export const DISSIPATION = 0.965; // per frame at 60fps: higher = the ripple lingers longer
export const ADVECTION = 5; // how much the flow carries itself (swirls)
export const DIFFUSION = 0.25; // how much the disturbance spreads out (softness)
export const SIM_SCALE = 0.25; // simulation resolution vs. screen px (keep equal for all layers)

export const MAX_SPLATS = 3; // cursor + up to 2 ambient "ghost" brushes

/* Live input published by the background each frame (viewport px).
   splats: [{ x, y, vx, vy, force, radius }] — vx/vy = push direction × strength (-1..1),
   radius in px (0 = default RADIUS × screen height). */
export const fluidState = {
  splats: [],
  at: 0, // performance.now() of the last update
};

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

// Displacement field, stored signed in RGBA8 (0.5 = zero). GL coords (y up).
export const SIM_FRAG = `
precision highp float;
uniform sampler2D u_prev;
uniform vec2 u_texel;
uniform vec2 u_size;      // area covered, px
uniform vec2 u_mouse[3];     // 0..1 within the area (GL coords; may be outside)
uniform vec2 u_vel[3];       // -1..1
uniform float u_radiusPx[3];
uniform float u_force[3];    // 0 = unused
uniform float u_dissipation;
uniform float u_advect;
uniform float u_diffuse;
varying vec2 v_uv;

vec2 dec(vec4 c) { return c.rg * 2.0 - 1.0; }

void main() {
  vec2 d = dec(texture2D(u_prev, v_uv));
  vec2 a = dec(texture2D(u_prev, v_uv - d * u_texel * u_advect));         // swirls
  vec2 n = dec(texture2D(u_prev, v_uv + vec2(u_texel.x, 0.0)))
         + dec(texture2D(u_prev, v_uv - vec2(u_texel.x, 0.0)))
         + dec(texture2D(u_prev, v_uv + vec2(0.0, u_texel.y)))
         + dec(texture2D(u_prev, v_uv - vec2(0.0, u_texel.y)));
  vec2 v = mix(a, n * 0.25, u_diffuse) * u_dissipation;                   // spread + decay
  v = sign(v) * max(abs(v) - 1.5 / 255.0, 0.0);                           // reach exactly zero
  for (int i = 0; i < 3; i++) {                                           // cursor + ghost pushes
    if (u_force[i] > 0.0) {
      vec2 p = (v_uv - u_mouse[i]) * u_size;
      float g = exp(-dot(p, p) / (u_radiusPx[i] * u_radiusPx[i]));
      v += u_vel[i] * g * u_force[i];
    }
  }
  v = clamp(v, -1.0, 1.0);
  gl_FragColor = vec4(v * 0.5 + 0.5, 0.0, 1.0);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "compile");
  return s;
}

export function createProgram(gl, frag, vert = VERT) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vert));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, frag));
  gl.bindAttribLocation(p, 0, "a_pos");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("link");
  return p;
}

export function makeTarget(gl, w, h, fill) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = data[i + 1] = data[i + 2] = fill;
    data[i + 3] = 255;
  }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { tex, fb };
}

export function freeTargets(gl, list) {
  list.forEach(({ tex, fb }) => {
    gl.deleteTexture(tex);
    gl.deleteFramebuffer(fb);
  });
}

/**
 * A fluid displacement simulation covering one rectangle of the viewport.
 * step() takes the rectangle (viewport px) and the shared input; the
 * resolution follows SIM_SCALE so every layer's field lines up.
 * Note: the caller must have a fullscreen quad bound to attribute 0.
 */
export function createFluidSim(gl) {
  const prog = createProgram(gl, SIM_FRAG);
  const loc = {};
  ["u_prev", "u_texel", "u_size", "u_mouse", "u_vel", "u_radiusPx", "u_force", "u_dissipation", "u_advect", "u_diffuse"].forEach(
    (n) => (loc[n] = gl.getUniformLocation(prog, n))
  );
  const aMouse = new Float32Array(MAX_SPLATS * 2), aVel = new Float32Array(MAX_SPLATS * 2);
  const aR = new Float32Array(MAX_SPLATS), aF = new Float32Array(MAX_SPLATS);
  let targets = [];
  let cur = 0;
  let w = 0, h = 0;

  const ensure = (rw, rh) => {
    const nw = Math.max(8, Math.round(rw * SIM_SCALE));
    const nh = Math.max(8, Math.round(rh * SIM_SCALE));
    if (nw === w && nh === h) return;
    freeTargets(gl, targets);
    w = nw;
    h = nh;
    targets = [makeTarget(gl, w, h, 128), makeTarget(gl, w, h, 128)];
    cur = 0;
  };

  return {
    /** rect: {left, top, width, height} in viewport px; splats: like fluidState.splats (or []) */
    step(rect, splats, dt, viewportH) {
      ensure(rect.width, rect.height);
      const src = targets[cur], dst = targets[1 - cur];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
      gl.viewport(0, 0, w, h);
      gl.useProgram(prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform1i(loc.u_prev, 0);
      gl.uniform2f(loc.u_texel, 1 / w, 1 / h);
      gl.uniform2f(loc.u_size, rect.width, rect.height);
      for (let i = 0; i < MAX_SPLATS; i++) {
        const sp = splats[i];
        aMouse[i * 2] = sp ? (sp.x - rect.left) / rect.width : 0;
        aMouse[i * 2 + 1] = sp ? 1 - (sp.y - rect.top) / rect.height : 0;
        aVel[i * 2] = sp ? sp.vx : 0;
        aVel[i * 2 + 1] = sp ? -sp.vy : 0;
        aR[i] = sp && sp.radius ? sp.radius : RADIUS * viewportH;
        aF[i] = sp ? sp.force : 0;
      }
      gl.uniform2fv(loc.u_mouse, aMouse);
      gl.uniform2fv(loc.u_vel, aVel);
      gl.uniform1fv(loc.u_radiusPx, aR);
      gl.uniform1fv(loc.u_force, aF);
      gl.uniform1f(loc.u_dissipation, Math.pow(DISSIPATION, dt * 60));
      gl.uniform1f(loc.u_advect, ADVECTION);
      gl.uniform1f(loc.u_diffuse, DIFFUSION);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      cur = 1 - cur;
    },
    get texture() {
      return targets[cur]?.tex;
    },
    reset() {
      w = h = 0;
    },
    dispose() {
      freeTargets(gl, targets);
      targets = [];
    },
  };
}
