import { useEffect } from "react";

/* Scroll-reactive wave on an image: while the page scrolls, the image is redrawn (WebGL)
 * on a finely divided sheet that bends in depth, like a flexible surface the scroll is
 * pushing. Everything is driven by the page's real scroll (window.scrollY, which the
 * site's own smooth scrolling animates — no second scroll engine, no timer):
 *  - WHERE the wave is comes from the scroll position: scrolling down moves the crests
 *    from top to bottom, scrolling up moves them back from bottom to top, and a change of
 *    direction reverses them on the very next frame;
 *  - HOW DEEP it is comes from the scroll speed (smoothed); it is held when scrolling stops
 *    (the image stays in the state where the scroll stopped) and carries on with the scroll.
 * At rest the original <img> is shown untouched (same pixels, crop and layout); the
 * canvas only takes over while there is a wave to draw. Off: reduced motion / no WebGL.
 * The same wave also works on a box that is not a single <img> (the project page's device
 * mockups): pass a `snapshot` function that paints the box into a canvas — see
 * snapshotFigure() below. */

// ---- tuning ----
const WAVELENGTH = 0.95; // of the image height: distance between crests
const TRAVEL = 0.55; // crest movement per px scrolled (px of image per px of scroll)
const DEPTH = 0.055; // max bend depth, as a fraction of the image height
const SWAY = 0.012; // max vertical flex, fraction of the image height (keeps it organic)
const SPEED_FULL = 2200; // px/s of scroll that gives the full depth
const RISE = 0.18; // per-60fps-frame easing of the depth as the scroll speeds up (it is then held)
const PAD = 0.08; // canvas margin around the image (room for the bend), fraction of height
const GRID_X = 40, GRID_Y = 56;

const VERT = `
attribute vec2 a_uv;            // 0..1 across the image (y down)
uniform vec2 u_box;             // image box, px
uniform vec2 u_canvas;          // canvas, px
uniform vec2 u_pad;             // image offset inside the canvas, px
uniform float u_amp;            // 0..1 wave strength
uniform float u_phase;          // wave position (scroll-driven)
uniform float u_lambda, u_depth, u_sway;
varying vec2 v_uv;
varying float v_light;
const float TAU = 6.2831853;
void main() {
  float k = TAU / u_lambda;
  float a = (a_uv.y - u_phase) * k;
  // slightly less bend at the side edges: a sheet curves, it doesn't fold like a blind
  float across = 0.8 + 0.2 * sin(3.14159265 * a_uv.x);
  float z = sin(a) * u_amp * across;                       // -1..1 depth profile
  vec2 p = a_uv * u_box;
  p.y += cos(a) * u_amp * u_sway * u_box.y;                // gentle flex along the travel
  float depth = z * u_depth * u_box.y;                     // px towards the viewer
  float D = 2.6 * max(u_box.x, u_box.y);                   // camera distance (subtle perspective)
  vec2 c = u_box * 0.5;
  p = c + (p - c) * (D / (D - depth));
  vec2 s = (p + u_pad) / u_canvas;                         // 0..1 in the canvas
  gl_Position = vec4(s.x * 2.0 - 1.0, 1.0 - s.y * 2.0, 0.0, 1.0);
  v_uv = a_uv;
  // light from above: faces tilted up catch a little more, faces tilted down a little less
  v_light = 1.0 - cos(a) * u_amp * 0.14;
}`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D u_tex;
uniform vec4 u_crop;            // object-fit: cover → uv offset (xy) and scale (zw)
uniform vec2 u_aa;              // one canvas pixel, in uv units (x, y)
varying vec2 v_uv;
varying float v_light;
void main() {
  vec4 c = texture2D(u_tex, u_crop.xy + v_uv * u_crop.zw);
  // smooth edges without relying on MSAA (often off or weak on phones): fade the outermost
  // ~1.5 canvas pixels, so the bent sides are a soft line instead of a pixel staircase
  vec2 d = min(v_uv, 1.0 - v_uv) / u_aa;
  float edge = smoothstep(0.0, 1.5, min(d.x, d.y));
  gl_FragColor = vec4(c.rgb * v_light, c.a) * edge;   // premultiplied
}`;

function program(gl) {
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.bindAttribLocation(p, 0, "a_uv");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("link");
  return p;
}

// computed colours may come back as color(srgb r g b / a) (from color-mix): make them rgba()
const canvasColor = (css) => {
  const m = /^color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.e-]+))?\)$/.exec(css);
  if (!m) return css;
  const v = (x) => Math.round(Math.min(1, Math.max(0, +x)) * 255);
  return `rgba(${v(m[1])}, ${v(m[2])}, ${v(m[3])}, ${m[4] ?? 1})`;
};

/** Paint a figure (its background + the SVG device mockups inside it, with their drop
 *  shadow) into a canvas, exactly where they sit in the box. Resolves to the canvas. */
export function snapshotFigure(fig) {
  const box = fig.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(box.width * dpr));
  c.height = Math.max(1, Math.round(box.height * dpr));
  const ctx = c.getContext("2d");
  // the box's own background (read without the waving state, which clears it)
  const waving = fig.classList.contains("is-waving");
  if (waving) fig.classList.remove("is-waving");
  ctx.fillStyle = canvasColor(getComputedStyle(fig).backgroundColor);
  if (waving) fig.classList.add("is-waving");
  ctx.fillRect(0, 0, c.width, c.height);
  // real pictures (<img>, object-fit: cover) are painted first, so the wave bends them too
  for (const im of fig.querySelectorAll("img")) {
    if (!im.complete || !im.naturalWidth) continue;
    const r = im.getBoundingClientRect();
    const k = Math.max(r.width / im.naturalWidth, r.height / im.naturalHeight);
    const sw = r.width / k, sh = r.height / k;
    ctx.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, (r.left - box.left) * dpr, (r.top - box.top) * dpr, r.width * dpr, r.height * dpr);
  }
  const svgs = [...fig.querySelectorAll("svg.device")];
  const jobs = svgs.map((svg) => {
    const r = svg.getBoundingClientRect();
    const clone = svg.cloneNode(true);
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", Math.round(r.width * dpr));
    clone.setAttribute("height", Math.round(r.height * dpr));
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" }));
    return new Promise((res) => {
      const im = new Image();
      im.onload = () => res({ im, r, url });
      im.onerror = () => res(null);
      im.src = url;
    });
  });
  return Promise.all(jobs).then((list) => {
    for (const j of list) {
      if (!j) continue;
      ctx.save();
      // same shadow as the CSS (.pp-shot .device: drop-shadow(0 30px 40px rgba(0,0,0,.22)))
      ctx.filter = `drop-shadow(0 ${30 * dpr}px ${20 * dpr}px rgba(0,0,0,0.22))`;
      ctx.drawImage(j.im, (j.r.left - box.left) * dpr, (j.r.top - box.top) * dpr, j.r.width * dpr, j.r.height * dpr);
      ctx.restore();
      URL.revokeObjectURL(j.url);
    }
    return c;
  });
}

/** figureRef: the image's box (its <figure>); imgRef: the <img> inside it. key: re-run per
 *  image. snapshot (optional, instead of an <img>): fig → Promise<canvas> of the box.
 *  opts (optional): enabled (default true) — false skips the effect and frees its WebGL
 *  context (the projects list only enables the images near the screen, as browsers allow
 *  ~16 contexts per page). */
export function useScrollWave(figureRef, imgRef, key, snapshot, opts) {
  const enabled = opts?.enabled ?? true;
  useEffect(() => {
    if (!enabled) return undefined;
    const fig = figureRef.current, img = imgRef?.current;
    if (!fig || (!img && !snapshot)) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    // touch screens / phones: same wave, lighter to draw so touch scrolling stays smooth —
    // a coarser grid and no MSAA (edges are smoothed in the fragment shader instead). Callers keep only the images near the screen alive (one context each).
    const light = !!window.matchMedia?.("(pointer: coarse), (max-width: 899px)").matches;
    const GX = light ? 24 : GRID_X, GY = light ? 36 : GRID_Y;

    const canvas = document.createElement("canvas");
    canvas.className = "pp-wave";
    canvas.setAttribute("aria-hidden", "true");
    // WebGL2 can build mipmaps for any image size (sharp, not jagged, when the image is drawn smaller)
    const gl =
      canvas.getContext("webgl2", { premultipliedAlpha: true, alpha: true, antialias: !light, powerPreference: "high-performance" }) ||
      canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: !light, powerPreference: "high-performance" });
    if (!gl) return undefined;
    let prog;
    try {
      prog = program(gl);
    } catch {
      return undefined;
    }
    fig.appendChild(canvas);

    // grid
    const uvs = [], idx = [];
    for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) uvs.push(i / GX, j / GY);
    for (let j = 0; j < GY; j++)
      for (let i = 0; i < GX; i++) {
        const a = j * (GX + 1) + i, b = a + 1, c = a + GX + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    gl.useProgram(prog);
    const U = (n) => gl.getUniformLocation(prog, n);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const tex = gl.createTexture();
    const isGL2 = typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext;
    const setFilters = () => {
      if (isGL2) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, isGL2 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    };
    let texReady = false, disposed = false, snapGen = 0;
    const texFrom = (src) => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      } catch {
        return false;
      }
      setFilters();
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return true;
    };
    // snapshot boxes: (re)paint the box into the texture — on start, resize and theme change
    const resnap = () => {
      if (!snapshot) return;
      const g = ++snapGen;
      snapshot(fig)
        .then((c) => {
          if (disposed || g !== snapGen || !c) return;
          if (texFrom(c)) {
            texReady = true;
            if (active) draw();
          }
        })
        .catch(() => {});
    };
    const upload = () => {
      if (!img || !img.complete || !img.naturalWidth) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      } catch {
        return; // not drawable (e.g. cross-origin): keep the plain image
      }
      setFilters();
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      texReady = true;
    };
    if (snapshot) resnap();
    else if (img.complete) upload();
    else img.addEventListener("load", upload, { once: true });
    const themeMo = snapshot ? new MutationObserver(resnap) : null;
    themeMo?.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    // sizes
    let bw = 1, bh = 1, padPx = 0, dprNow = 1;
    const layout = () => {
      bw = fig.clientWidth;
      bh = fig.clientHeight;
      padPx = Math.round(bh * PAD);
      const dpr = Math.min(2, window.devicePixelRatio || 1); // full screen sharpness: no pixelation while it bends
      dprNow = dpr;
      canvas.style.left = canvas.style.top = `${-padPx}px`;
      canvas.style.width = `${bw + 2 * padPx}px`;
      canvas.style.height = `${bh + 2 * padPx}px`;
      canvas.width = Math.round((bw + 2 * padPx) * dpr);
      canvas.height = Math.round((bh + 2 * padPx) * dpr);
    };
    layout();
    let lastSize = `${bw}x${bh}`;
    const ro = new ResizeObserver(() => {
      layout();
      const size = `${bw}x${bh}`;
      if (size !== lastSize) {
        lastSize = size;
        resnap();
      }
      if (active) draw();
    });
    ro.observe(fig);

    // object-fit: cover crop, same as the <img>
    const crop = () => {
      if (snapshot) return [0, 0, 1, 1]; // the snapshot is the box itself
      const iw = img.naturalWidth || 1, ih = img.naturalHeight || 1;
      const s = Math.max(bw / iw, bh / ih);
      const sw = bw / (iw * s), sh = bh / (ih * s);
      return [(1 - sw) / 2, (1 - sh) / 2, sw, sh];
    };

    // scroll state (read from the real scroll position every frame)
    let lastY = window.scrollY, lastT = performance.now(), vel = 0, amp = 0, phase = 0;
    let raf = 0, active = false, visible = true;
    const setActive = (on) => {
      if (on === active) return;
      active = on;
      fig.classList.toggle("is-waving", on);
    };

    const draw = () => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const [cx, cy, cw, ch] = crop();
      gl.uniform2f(U("u_box"), bw, bh);
      gl.uniform2f(U("u_canvas"), bw + 2 * padPx, bh + 2 * padPx);
      gl.uniform2f(U("u_pad"), padPx, padPx);
      gl.uniform1f(U("u_amp"), amp);
      gl.uniform1f(U("u_phase"), phase);
      gl.uniform1f(U("u_lambda"), WAVELENGTH);
      gl.uniform1f(U("u_depth"), DEPTH);
      gl.uniform1f(U("u_sway"), SWAY);
      gl.uniform4f(U("u_crop"), cx, cy, cw, ch);
      gl.uniform2f(U("u_aa"), 1 / Math.max(1, bw * dprNow), 1 / Math.max(1, bh * dprNow));
      gl.uniform1i(U("u_tex"), 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    };

    const tick = (now) => {
      raf = 0;
      const dt = Math.min(0.1, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      // position: crests travel with the scroll (down → downwards, up → upwards)
      phase += (dy * TRAVEL) / Math.max(1, bh);
      // depth: grows with the (smoothed) scroll speed and is then HELD — it never relaxes on
      // its own, so when the scroll stops the image stays exactly as bent as it was, and the
      // wave carries on from there when scrolling resumes
      vel += (Math.abs(dy) / dt - vel) * Math.min(1, dt * 12);
      const target = Math.min(1, vel / SPEED_FULL);
      if (target > amp) amp += (target - amp) * (1 - Math.pow(1 - RISE, dt * 60));
      const moving = Math.abs(dy) > 0.01 || vel > 5;
      if (amp < 0.002) {
        // never scrolled yet: the original image
        if (!moving) {
          vel = 0;
          setActive(false);
          return;
        }
      } else if (texReady && visible) {
        setActive(true);
        draw();
      }
      if (!moving) {
        vel = 0;
        return; // scroll stopped: frozen in this state, no more frames until it moves again
      }
      raf = requestAnimationFrame(tick);
    };
    const kick = () => {
      if (!raf && visible && texReady) {
        lastT = performance.now();
        raf = requestAnimationFrame(tick);
      } else if (!raf) {
        lastY = window.scrollY; // off screen: just follow the position
      }
    };
    window.addEventListener("scroll", kick, { passive: true });
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (!visible) setActive(false); // off screen: the plain image (its bend is kept for when it returns)
    });
    io.observe(fig);

    return () => {
      disposed = true;
      window.removeEventListener("scroll", kick);
      img?.removeEventListener("load", upload);
      themeMo?.disconnect();
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      fig.classList.remove("is-waving");
      canvas.remove();
      gl.deleteTexture(tex);
      gl.deleteBuffer(vb);
      gl.deleteBuffer(ib);
      gl.deleteProgram(prog);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [figureRef, imgRef, key, snapshot, enabled]);
}
