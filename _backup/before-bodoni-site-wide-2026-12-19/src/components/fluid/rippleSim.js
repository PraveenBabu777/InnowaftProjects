/* Water-ripple surface for the project pages (FluidBackground, fluidOnly): a 2D wave
 * equation on a height field, ping-ponged on the GPU. The pointer drops ripples that
 * spread, interfere and fade out on their own; the page then reflects the surface's
 * slopes (light, shade, a faint sheen). Runs continuously — no time limit, no settling.
 *
 * Heights are stored with 16-bit precision packed into RGBA8 (R,G = height now; B,A =
 * height one step ago), so it works on every WebGL device without float-texture
 * extensions. A second, smooth RGBA8 texture holds the surface slope for rendering.
 * Note: the caller must have a fullscreen quad bound to attribute 0. */
import { createProgram } from "./fluidSim";

export const RIPPLE_SCALE = 0.4; // simulation resolution vs. screen px
export const RIPPLE_STEPS_PER_SEC = 120; // wave speed: steps per second (≈ texels travelled / s)
export const RIPPLE_DAMPING = 0.974; // per step: lower = ripples die out sooner
export const RIPPLE_RADIUS = 24; // px, size of a drop
export const RIPPLE_STRENGTH = 0.15; // how deep a drop pushes the surface
export const MAX_DROPS = 8; // per frame (a fast stroke is split into several drops)

const PACK = `
vec2 pack16(float v) { // v in -1..1 → two bytes
  float x = clamp(v * 0.5 + 0.5, 0.0, 1.0) * 65535.0;
  float hi = floor(x / 256.0);
  return vec2(hi, x - hi * 256.0) / 255.0;
}
float unpack16(vec2 b) {
  return (b.x * 255.0 * 256.0 + b.y * 255.0) / 65535.0 * 2.0 - 1.0;
}`;

const STEP_FRAG = `
precision highp float;
uniform sampler2D u_state;
uniform vec2 u_texel;
uniform float u_damping;
uniform vec4 u_drops[${MAX_DROPS}]; // x, y (sim px), radius (sim px), strength
uniform int u_dropCount;
varying vec2 v_uv;
${PACK}
float h(vec2 o) { return unpack16(texture2D(u_state, v_uv + o * u_texel).rg); }
void main() {
  vec4 s = texture2D(u_state, v_uv);
  float cur = unpack16(s.rg), prev = unpack16(s.ba);
  // wave equation (explicit, at its stability limit): spreads at one texel per step
  float next = (h(vec2(-1.0, 0.0)) + h(vec2(1.0, 0.0)) + h(vec2(0.0, -1.0)) + h(vec2(0.0, 1.0))) * 0.5 - prev;
  next *= u_damping;
  vec2 p = v_uv / u_texel;
  for (int i = 0; i < ${MAX_DROPS}; i++) {
    if (i >= u_dropCount) break;
    vec4 d = u_drops[i];
    float r = length(p - d.xy) / d.z;
    next -= d.w * exp(-r * r * 2.5); // a soft dent → rings
  }
  gl_FragColor = vec4(pack16(clamp(next, -1.0, 1.0)), pack16(cur));
}`;

// slope of the surface (central differences, slightly widened), smooth & filterable
const SLOPE_FRAG = `
precision highp float;
uniform sampler2D u_state;
uniform vec2 u_texel;
varying vec2 v_uv;
${PACK}
float h(vec2 o) { return unpack16(texture2D(u_state, v_uv + o * u_texel).rg); }
void main() {
  float gx = (h(vec2(1.0, 0.0)) - h(vec2(-1.0, 0.0))) * 0.7 + (h(vec2(2.0, 0.0)) - h(vec2(-2.0, 0.0))) * 0.15;
  float gy = (h(vec2(0.0, 1.0)) - h(vec2(0.0, -1.0))) * 0.7 + (h(vec2(0.0, 2.0)) - h(vec2(0.0, -2.0))) * 0.15;
  gl_FragColor = vec4(clamp(vec2(gx, gy) * 4.0 * 0.5 + 0.5, 0.0, 1.0), 0.5, 1.0);
}`;

function target(gl, w, h, filter, fill) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < data.length; i += 4) data.set(fill, i);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { tex, fb };
}

export function createRippleSim(gl) {
  const stepProg = createProgram(gl, STEP_FRAG);
  const slopeProg = createProgram(gl, SLOPE_FRAG);
  const FLAT = [128, 0, 128, 0]; // packed height 0 (now and before)
  let w = 0, h = 0, scale = 1, state = [], slope = null, cur = 0, acc = 0;
  const dropData = new Float32Array(MAX_DROPS * 4);
  const free = () => {
    [...state, ...(slope ? [slope] : [])].forEach(({ tex, fb }) => {
      gl.deleteTexture(tex);
      gl.deleteFramebuffer(fb);
    });
    state = [];
    slope = null;
  };

  return {
    get texture() {
      return slope?.tex;
    },
    resize(vw, vh) {
      const nw = Math.max(16, Math.round(vw * RIPPLE_SCALE));
      const nh = Math.max(16, Math.round(vh * RIPPLE_SCALE));
      if (nw === w && nh === h && state.length) return;
      free();
      w = nw;
      h = nh;
      scale = nw / vw;
      state = [target(gl, w, h, gl.NEAREST, FLAT), target(gl, w, h, gl.NEAREST, FLAT)];
      slope = target(gl, w, h, gl.LINEAR, [128, 128, 128, 255]);
      cur = 0;
    },
    reset() {
      const s = w, t = h;
      w = h = 0;
      if (s) this.resize(s / RIPPLE_SCALE, t / RIPPLE_SCALE);
    },
    /** drops: [{ x, y (viewport px), strength (0..1) }]; dt in seconds */
    step(dt, drops) {
      if (!state.length) return;
      acc = Math.min(acc + dt * RIPPLE_STEPS_PER_SEC, 4); // never more than 4 steps behind
      let pending = drops.slice(0, MAX_DROPS);
      gl.viewport(0, 0, w, h);
      gl.useProgram(stepProg);
      const u = (n) => gl.getUniformLocation(stepProg, n);
      gl.uniform2f(u("u_texel"), 1 / w, 1 / h);
      gl.uniform1f(u("u_damping"), RIPPLE_DAMPING);
      gl.uniform1i(u("u_state"), 0);
      gl.activeTexture(gl.TEXTURE0);
      while (acc >= 1) {
        acc -= 1;
        dropData.fill(0);
        pending.forEach((d, i) => dropData.set([d.x * scale, (1 - d.y / (h / scale)) * h, RIPPLE_RADIUS * scale, d.strength * RIPPLE_STRENGTH], i * 4));
        gl.uniform4fv(u("u_drops"), dropData);
        gl.uniform1i(u("u_dropCount"), pending.length);
        pending = []; // drops go in once, on the first step of the frame
        gl.bindTexture(gl.TEXTURE_2D, state[cur].tex);
        gl.bindFramebuffer(gl.FRAMEBUFFER, state[1 - cur].fb);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        cur = 1 - cur;
      }
      gl.useProgram(slopeProg);
      gl.uniform2f(gl.getUniformLocation(slopeProg, "u_texel"), 1 / w, 1 / h);
      gl.uniform1i(gl.getUniformLocation(slopeProg, "u_state"), 0);
      gl.bindTexture(gl.TEXTURE_2D, state[cur].tex);
      gl.bindFramebuffer(gl.FRAMEBUFFER, slope.fb);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    dispose: free,
  };
}
