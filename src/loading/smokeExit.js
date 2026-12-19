/* Loading-screen exit: the SAME smoke dissolve as the hero heading on scroll
 * (src/components/fluid/heroSmoke.js — irregular patches, wispy drifting edges),
 * played quickly over the whole loading screen (owner, 2026-12-19).
 *
 * The hero shader's smokeMask/smokeOffset are rendered once on the GPU into a
 * sprite strip (one row per frame of the dissolve), turned into an image and set
 * as the preloader's CSS mask; the exit then only slides mask-position, so it is
 * smooth and dissolves everything on the screen (background, words, wordmark). */
import { SMOKE_GLSL } from "../components/fluid/heroSmoke";

const FRAMES = 28; // rows in the strip (≈ one per frame at 60 fps for ~470 ms)
const SCALE = 4; // CSS px per mask pixel (the mask is upscaled smoothly)

const VERT = `attribute vec2 a_pos; void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;
// u_smoke becomes a per-row variable instead of a uniform (one dissolve step per row)
const FRAG = `precision highp float;
${SMOKE_GLSL.replace("uniform float u_smoke;", "float u_smoke;")}
uniform vec2 u_frame;   // mask pixels per frame row (w, h)
uniform float u_rows;
uniform float u_scale;
void main() {
  float yTop = u_frame.y * u_rows - gl_FragCoord.y;      // image rows run top → bottom
  float row = floor(yTop / u_frame.y);
  vec2 px = vec2(gl_FragCoord.x, yTop - row * u_frame.y) * u_scale; // CSS px in the viewport
  u_smoke = row / (u_rows - 1.0);
  float m = smokeMask(px + smokeOffset(px));               // wispy, drifting edges
  gl_FragColor = vec4(m);
}`;

let pending = null;

/** Renders the smoke strip for the current viewport. Resolves to an object URL (or null). */
export function prepareSmokeExit() {
  if (pending) return pending;
  pending = new Promise((resolve) => {
    try {
      const w = Math.max(2, Math.ceil(window.innerWidth / SCALE));
      const h = Math.max(2, Math.ceil(window.innerHeight / SCALE));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h * FRAMES;
      const gl = canvas.getContext("webgl", { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
      if (!gl) return resolve(null);
      const sh = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "a_pos");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(gl.getUniformLocation(prog, "u_frame"), w, h);
      gl.uniform1f(gl.getUniformLocation(prog, "u_rows"), FRAMES);
      gl.uniform1f(gl.getUniformLocation(prog, "u_scale"), SCALE);
      gl.uniform2f(gl.getUniformLocation(prog, "u_smokeOrigin"), 0, 0);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.toBlob((blob) => {
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        if (!blob) return resolve(null);
        const url = URL.createObjectURL(blob);
        const img = new Image(); // decode before use, so the first mask frame never flashes
        img.onload = img.onerror = () => resolve(url);
        img.src = url;
      }, "image/png");
    } catch {
      resolve(null);
    }
  });
  return pending;
}

/** Plays the dissolve on `host`. Resolves true when done, false if it couldn't run. */
export async function smokeExit(host, { duration = 470 } = {}) {
  const url = await Promise.race([prepareSmokeExit(), new Promise((r) => setTimeout(() => r(null), 150))]);
  if (!url) return false;
  const s = host.style;
  const set = (k, v) => {
    s.setProperty(k, v);
    s.setProperty("-webkit-" + k, v);
  };
  set("mask-image", `url("${url}")`);
  set("mask-size", `100% ${FRAMES * 100}%`);
  set("mask-repeat", "no-repeat");
  set("mask-position", "0 0%");
  host.classList.add("pl--smoke");
  return new Promise((resolve) => {
    const t0 = performance.now();
    let last = -1;
    const frame = (now) => {
      const t = Math.min(1, (now - t0) / duration);
      const row = Math.round(t * (FRAMES - 1));
      if (row !== last) {
        last = row;
        set("mask-position", `0 ${(row / (FRAMES - 1)) * 100}%`);
      }
      if (t < 1) requestAnimationFrame(frame);
      else resolve(true);
    };
    requestAnimationFrame(frame);
  });
}
