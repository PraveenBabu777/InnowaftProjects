import { useEffect, useRef } from "react";
import { DISPLACEMENT, fluidState, createFluidSim, createProgram } from "../fluid/fluidSim";
import { onThemeChange } from "../../theme/theme";

/* Liquid cursor movement for the Home forest picture.
 *
 * The cursor stirs the same shared fluid simulation as every other page (the background
 * publishes its input in `fluidState`; this layer runs a mirror of the simulation over the
 * hero). While the water is moving, this canvas redraws the painted forest through the
 * displacement field, so the picture smears and swirls behind the cursor and relaxes back.
 * When everything is still the canvas fades out and the plain painted forest shows again
 * (it is pixel-identical, so there is no visible jump) and no GPU work is done.
 *
 * Props: lightRef / darkRef = the two painted forest canvases (see FogForest.jsx). */

const STRENGTH = 2.4; // × the shared DISPLACEMENT: the soft forest needs a bolder push than text to read as liquid
const SETTLE_MS = 2600; // keep simulating this long after the last push, until the ripples die out
const FADE_MS = 400; // theme cross-fade, matches the CSS 0.6 s transition closely

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5); // y down
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG = `
precision highp float;
uniform sampler2D u_light;
uniform sampler2D u_dark;
uniform sampler2D u_disp;
uniform float u_mix;     // 0 = light picture, 1 = dark picture
uniform vec2 u_size;     // canvas, px
uniform float u_dispPx;
varying vec2 v_uv;
void main() {
  vec2 d = texture2D(u_disp, vec2(v_uv.x, 1.0 - v_uv.y)).rg * 2.0 - 1.0;
  d = sign(d) * max(abs(d) - 0.01, 0.0);
  vec2 uv = v_uv + vec2(-d.x, d.y) * u_dispPx / u_size;
  vec3 a = texture2D(u_light, uv).rgb;
  vec3 b = texture2D(u_dark, uv).rgb;
  gl_FragColor = vec4(mix(a, b, u_mix), 1.0);
}`;

export default function ForestLiquid({ lightRef, darkRef }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const light = lightRef.current, dark = darkRef.current;
    if (!canvas || !light || !dark) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
    if (!gl) return undefined;

    let disposed = false, raf = 0, last = performance.now(), lastPush = 0, shown = false, visible = true;
    let prog, fluid, texL, texD, uMix, uSize, uDispPx;
    let mixNow = document.documentElement.dataset.theme === "dark" ? 1 : 0;
    let mixTarget = mixNow;

    const upload = (tex, src) => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    };
    const mkTex = (unit) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };

    // the painted pictures can be re-painted (resize) or the other palette can arrive late:
    // copy them to the GPU at the start of every burst of movement
    const syncPictures = () => {
      if (canvas.width !== light.width || canvas.height !== light.height) {
        canvas.width = light.width;
        canvas.height = light.height;
        gl.uniform2f(uSize, canvas.width, canvas.height);
      }
      gl.activeTexture(gl.TEXTURE0);
      upload(texL, light);
      gl.activeTexture(gl.TEXTURE2);
      upload(texD, dark);
    };

    const init = () => {
      prog = createProgram(gl, FRAG, VERT);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      fluid = createFluidSim(gl);
      texL = mkTex(0);
      texD = mkTex(2);
      gl.useProgram(prog);
      gl.uniform1i(gl.getUniformLocation(prog, "u_light"), 0);
      gl.uniform1i(gl.getUniformLocation(prog, "u_disp"), 1);
      gl.uniform1i(gl.getUniformLocation(prog, "u_dark"), 2);
      uMix = gl.getUniformLocation(prog, "u_mix");
      uSize = gl.getUniformLocation(prog, "u_size");
      uDispPx = gl.getUniformLocation(prog, "u_dispPx");
    };

    const pushing = () => {
      if (performance.now() - fluidState.at > 120) return false;
      return fluidState.splats.some((s) => s.force > 0 && Math.abs(s.vx) + Math.abs(s.vy) > 0.002);
    };

    const show = (v) => {
      if (v === shown) return;
      shown = v;
      canvas.classList.toggle("is-on", v);
    };

    const frame = (now) => {
      raf = 0;
      if (disposed) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      const push = visible && pushing();
      if (push) {
        if (!shown || now - lastPush > SETTLE_MS) {
          // a new burst: make sure the GPU copies of the pictures are current
          const painted = light.width > 300 && document.querySelector(".fog-forest.is-painted");
          if (painted) syncPictures();
        }
        lastPush = now;
      }
      const live = visible && now - lastPush < SETTLE_MS && lastPush > 0;
      if (live && light.width > 300) {
        if (!shown) {
          // first frame of a burst: draw once before fading in, so the canvas never shows stale pixels
          gl.useProgram(prog);
        }
        const rect = canvas.getBoundingClientRect();
        fluid.step(rect, push ? fluidState.splats : [], dt, window.innerHeight);
        mixNow += Math.sign(mixTarget - mixNow) * Math.min(Math.abs(mixTarget - mixNow), (dt * 1000) / FADE_MS);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(prog);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, fluid.texture);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texL);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, texD);
        gl.uniform1f(uMix, mixNow);
        gl.uniform1f(uDispPx, DISPLACEMENT * STRENGTH);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        show(true);
      } else if (shown) {
        show(false);
        fluid.reset?.(); // next burst starts from still water
      }
      // idle: a single cheap check per frame (reads two numbers) until the cursor stirs again
      raf = requestAnimationFrame(frame);
    };

    init();
    gl.uniform2f(uSize, canvas.width, canvas.height);
    const offTheme = onThemeChange(() => {
      mixTarget = document.documentElement.dataset.theme === "dark" ? 1 : 0;
    });
    const io = new IntersectionObserver((es) => {
      visible = es[es.length - 1].isIntersecting;
    });
    io.observe(canvas);
    const onVis = () => {
      if (document.visibilityState === "visible" && !raf && !disposed) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    const onLost = (e) => { e.preventDefault(); disposed = true; cancelAnimationFrame(raf); canvas.classList.remove("is-on"); };
    canvas.addEventListener("webglcontextlost", onLost);
    raf = requestAnimationFrame(frame);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      offTheme?.();
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      try { fluid?.dispose(); } catch { /* context already gone */ }
    };
  }, [lightRef, darkRef]);

  return <canvas ref={ref} className="fog-forest__liquid" />;
}
