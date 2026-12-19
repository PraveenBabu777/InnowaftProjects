/* GPU renderer for the scroll-in wave (WaveInImage.jsx).
 *
 * The old path drew ~170 image strips per frame with the 2D canvas API from a source up
 * to 2200px wide — a lot of CPU/driver work on a phone. Here the image is a textured
 * triangle strip whose vertices are bent by the wave in the vertex shader: one draw call,
 * all the work on the GPU. One WebGL context is shared by every image (phones allow only
 * a handful of contexts), rendered off-screen and blitted into each image's own 2D canvas.
 * Returns null when WebGL is not available: WaveInImage then keeps using the 2D path.
 */

const COLS = 96; // quads across: the wave is one smooth sine, this is far more than enough

const VERT = `
attribute vec2 a_uv;             // x: 0..1 across the image, y: 0 = top edge, 1 = bottom edge
uniform vec2 u_size;             // canvas size in CSS px
uniform vec4 u_box;              // x0, padY, W (drawn width), bh (frame height)
uniform vec4 u_src;              // source rect, normalised: x, y, w, h
uniform vec2 u_wave;             // amp, e
varying vec2 v_tex;
void main() {
  float u = a_uv.x;
  float wy = u_wave.x * sin(3.14159265 * u) * sin(3.14159265 * (u * 0.9 + u_wave.y * 0.6));
  vec2 p = vec2(u_box.x + u * u_box.z, u_box.y + wy + a_uv.y * u_box.w);
  gl_Position = vec4(p.x / u_size.x * 2.0 - 1.0, 1.0 - p.y / u_size.y * 2.0, 0.0, 1.0);
  v_tex = vec2(u_src.x + u * u_src.z, u_src.y + a_uv.y * u_src.w);
}`;

const FRAG = `
precision mediump float;
uniform sampler2D u_tex;
varying vec2 v_tex;
void main() { gl_FragColor = texture2D(u_tex, v_tex); }`;

let shared; // undefined = not tried yet, null = unavailable

function create() {
  const canvas = document.createElement("canvas");
  const opts = { alpha: true, premultipliedAlpha: true, antialias: true, depth: false, stencil: false, powerPreference: "high-performance" };
  const gl2 = canvas.getContext("webgl2", opts);
  const gl = gl2 || canvas.getContext("webgl", opts);
  if (!gl) return null;

  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, "a_uv");
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  const uv = new Float32Array((COLS + 1) * 4);
  for (let i = 0; i <= COLS; i++) uv.set([i / COLS, 0, i / COLS, 1], i * 4);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);

  const U = (n) => gl.getUniformLocation(prog, n);
  const uSize = U("u_size"), uBox = U("u_box"), uSrc = U("u_src"), uWave = U("u_wave");
  gl.uniform1i(U("u_tex"), 0);

  const textures = new Map(); // img element → { tex, w, h }
  let lost = false;
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener("webglcontextrestored", () => { lost = false; textures.clear(); });

  /** Upload the image once (mipmapped on WebGL2, so the big source downsizes cleanly). */
  const prepare = (img) => {
    if (lost) return null;
    let t = textures.get(img);
    if (t) return t;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    } catch {
      gl.deleteTexture(tex);
      return null;
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (gl2) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    t = { tex, w: img.naturalWidth, h: img.naturalHeight };
    textures.set(img, t);
    return t;
  };

  /** Free the GPU memory of an image that is off-screen or settled. */
  const release = (img) => {
    const t = textures.get(img);
    if (!t) return;
    gl.deleteTexture(t.tex);
    textures.delete(img);
  };

  /**
   * Draw one frame into `ctx` (the image's own 2D canvas).
   * cw/ch: canvas size in CSS px; res: backing-store scale; box: x0, padY, W, bh;
   * src: source rect in image px {x, y, w, h}; amp / e: wave height and eased progress.
   */
  const draw = (img, ctx, cw, ch, res, box, src, amp, e) => {
    const t = prepare(img);
    if (!t) return false;
    const pw = Math.round(cw * res), ph = Math.round(ch * res);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    gl.viewport(0, 0, pw, ph);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.uniform2f(uSize, cw, ch);
    gl.uniform4f(uBox, box.x0, box.padY, box.W, box.bh);
    gl.uniform4f(uSrc, src.x / t.w, src.y / t.h, src.w / t.w, src.h / t.h);
    gl.uniform2f(uWave, amp, e);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, (COLS + 1) * 2);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.drawImage(canvas, 0, 0, ctx.canvas.width, ctx.canvas.height);
    return !lost;
  };

  return { prepare, release, draw };
}

export function getWaveGL() {
  if (shared === undefined) {
    try {
      shared = create();
    } catch {
      shared = null;
    }
  }
  return shared;
}
