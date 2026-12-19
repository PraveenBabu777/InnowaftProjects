/* First-visit intro (owner, 2026-12-19): the "Innowaft" wordmark forms out of liquid chrome.
 *
 * Plain script (not bundled) so it starts before the app bundle. It draws into the
 * loading screen's <canvas class="pl__chrome"> while <html> has the "is-intro" class
 * (set in index.html's head script); src/loading/preloader.js waits for
 * window.__plIntroDone before showing the sound choice or opening the site.
 *
 * How it works (same idea as the reference video):
 *  1. A "field" is painted each frame on a small 2D canvas: soft round drops (radial
 *     gradients) added together, plus a blurred copy of the wordmark. Where drops overlap,
 *     their values add up, so they melt into each other like metaballs.
 *  2. The drops fly in from a scattered ring onto points inside the letters; then the
 *     blurred wordmark fades in under them, so the drops become the letters.
 *  3. A WebGL2 shader cuts the field at 0.5 (the liquid's surface), turns the field into a
 *     rounded height, takes its slope as a surface normal, and shades it like polished
 *     chrome: a reflected studio environment (bright soft-boxes, dark horizon), a dark
 *     rim on steep edges and a highlight that sweeps across. It also casts a soft shadow.
 * No WebGL2: the intro is skipped and the normal LOADING… screen shows. */
(function () {
  var html = document.documentElement;
  var finish = function () {
    if (window.__plIntroDone) return;
    window.__plIntroDone = true;
    window.dispatchEvent(new Event("innowaft:intro-done"));
  };
  if (!html.classList.contains("is-intro")) return finish();
  var root = document.getElementById("preloader");
  var cv = root && root.querySelector(".pl__chrome");
  var D = window.__plLogoD; // wordmark outline (index.html), 356 × 68 units
  var gl = cv && D && cv.getContext("webgl2", { premultipliedAlpha: true, antialias: false, alpha: true });
  if (!gl) {
    html.classList.remove("is-intro");
    return finish();
  }

  var VW = 356, VH = 68;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var coarse = window.matchMedia && window.matchMedia("(hover: none), (pointer: coarse)").matches;
  var logoPath = new Path2D(D);

  // ---- timeline (seconds)
  var FLY_START = 0.15, FLY_SPREAD = 0.55, FLY_DUR = 1.35; // drops fly in, staggered
  var MERGE_START = 1.25, MERGE_DUR = 1.0; // the wordmark condenses out of the drops
  var DONE_AT = reduce ? 0.9 : 3.5; // fully formed and settled → the site may continue

  // ---- field canvas (2D): drops + blurred wordmark, at FS × CSS px
  var FS = coarse ? 0.4 : 0.5;
  var field = document.createElement("canvas"), fx = field.getContext("2d");
  var logoTex = document.createElement("canvas"), lx = logoTex.getContext("2d");
  var soft = document.createElement("canvas"), sx = soft.getContext("2d"); // wide blur of the field = the liquid's height
  var drops = [], W = 0, H = 0, box = null;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function layout() {
    var cw = window.innerWidth, ch = window.innerHeight;
    W = Math.max(2, Math.round(cw * FS)); H = Math.max(2, Math.round(ch * FS));
    field.width = logoTex.width = soft.width = W; field.height = logoTex.height = soft.height = H;
    // the wordmark box: same place and size as the loading-screen wordmark (.pl__logo)
    var bw = Math.min(900, cw * 0.84) * FS, bh = bw * VH / VW;
    box = { x: W / 2 - bw / 2, y: H * 0.46 - bh / 2, w: bw, h: bh, s: bw / VW };
    // blurred wordmark: the letters' share of the field (blur = soft liquid edge)
    lx.setTransform(1, 0, 0, 1, 0, 0); lx.clearRect(0, 0, W, H);
    lx.fillStyle = "#000"; lx.fillRect(0, 0, W, H);
    lx.filter = "blur(" + Math.max(1.2, box.s * 0.9).toFixed(2) + "px)";
    lx.setTransform(box.s, 0, 0, box.s, box.x, box.y);
    lx.fillStyle = "#fff"; lx.fill(logoPath, "evenodd");
    lx.filter = "none"; lx.setTransform(1, 0, 0, 1, 0, 0);
    // drop targets: random points inside the letters
    var probe = document.createElement("canvas"); probe.width = VW; probe.height = VH;
    var px = probe.getContext("2d"); px.fillStyle = "#fff"; px.fill(logoPath, "evenodd");
    var data = px.getImageData(0, 0, VW, VH).data, inside = [];
    for (var y = 0; y < VH; y += 2) for (var x = 0; x < VW; x += 2) if (data[(y * VW + x) * 4 + 3] > 200) inside.push(x, y);
    var n = coarse ? 70 : 120, cx = W / 2, cy = box.y + box.h / 2;
    drops = [];
    for (var i = 0; i < n; i++) {
      var k = (Math.random() * (inside.length / 2)) | 0;
      var tx = box.x + inside[k * 2] * box.s, ty = box.y + inside[k * 2 + 1] * box.s;
      // start: pushed outward from the centre onto a loose ring around the word
      var ang = Math.atan2(ty - cy, tx - cx) + rand(-0.5, 0.5);
      var dist = rand(0.35, 0.75) * box.w;
      drops.push({
        sx: cx + Math.cos(ang) * dist, sy: cy + Math.sin(ang) * dist * 0.55,
        tx: tx, ty: ty,
        r: box.s * rand(5, 9.5), // drop radius (field px)
        delay: FLY_START + Math.random() * FLY_SPREAD,
        wob: rand(0, 6.28), wf: rand(1.5, 3)
      });
    }
  }

  // soft drop sprite: value falls off smoothly from the centre (sums like a metaball)
  var sprite = document.createElement("canvas"); sprite.width = sprite.height = 64;
  (function () {
    var s = sprite.getContext("2d"), g = s.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,0.82)");
    g.addColorStop(0.7, "rgba(255,255,255,0.3)"); g.addColorStop(1, "rgba(255,255,255,0)");
    s.fillStyle = g; s.fillRect(0, 0, 64, 64);
  })();

  var ease = function (t) { t = Math.min(1, Math.max(0, t)); return 1 - Math.pow(1 - t, 3); };
  var smooth = function (t) { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

  function paintField(t) {
    fx.globalCompositeOperation = "source-over";
    fx.fillStyle = "#000"; fx.fillRect(0, 0, W, H);
    fx.globalCompositeOperation = "lighter";
    var m = reduce ? 1 : smooth((t - MERGE_START) / MERGE_DUR); // wordmark share
    if (m < 1) {
      for (var i = 0; i < drops.length; i++) {
        var d = drops[i], p = ease((t - d.delay) / FLY_DUR);
        if (t < d.delay) continue;
        var grow = smooth((t - d.delay) / 0.35); // drops swell in
        var w = (1 - p) * box.s * 6; // wobble while flying, still at rest
        var x = d.sx + (d.tx - d.sx) * p + Math.sin(t * d.wf + d.wob) * w;
        var y = d.sy + (d.ty - d.sy) * p + Math.cos(t * d.wf * 0.8 + d.wob) * w;
        var r = d.r * grow * (1 - m * 0.6) * (1 + 0.25 * (1 - p));
        fx.globalAlpha = 1 - m;
        fx.drawImage(sprite, x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2);
      }
    }
    if (m > 0) { fx.globalAlpha = m; fx.drawImage(logoTex, 0, 0); }
    fx.globalAlpha = 1;
    // height map: the field blurred wide, so every drop and letter is a rounded dome
    sx.filter = "none"; sx.fillStyle = "#000"; sx.fillRect(0, 0, W, H);
    sx.filter = "blur(" + Math.max(1.5, box.s * 1.5).toFixed(2) + "px)";
    sx.drawImage(field, 0, 0); sx.filter = "none";
  }

  // ---- WebGL2 chrome shading
  var VS = "#version 300 es\nin vec2 p; out vec2 uv; void main(){ uv = p * 0.5 + 0.5; uv.y = 1.0 - uv.y; gl_Position = vec4(p, 0.0, 1.0); }";
  var FSRC = [
    "#version 300 es",
    "precision highp float;",
    "in vec2 uv; out vec4 o;",
    "uniform sampler2D F, S; uniform vec2 tx; uniform float time, sweep, dark, bend;",
    "float f(vec2 q){ return texture(F, q).r; }",
    "float h(vec2 q){ float b = texture(S, q).r; return smoothstep(0.12, 0.98, b); }", // rounded liquid profile
    "vec3 env(vec3 r){",
    "  float y = r.y;",
    "  float sky = smoothstep(-0.35, 0.9, y);",
    "  float c = mix(0.06, 0.78, sky);",
    "  c += 0.9 * smoothstep(0.42, 0.55, y) * (1.0 - smoothstep(0.72, 0.86, y));", // overhead soft-box
    "  c += 0.55 * smoothstep(0.55, 0.8, r.x) * (1.0 - smoothstep(-0.1, 0.4, abs(y)));", // side soft-box
    "  c *= 1.0 - 0.75 * exp(-pow((y + 0.08) * 7.0, 2.0));", // dark horizon line
    "  c += 0.12 * sin(r.x * 9.0 + r.y * 5.0 + time * 0.6);", // subtle studio clutter
    "  return vec3(c) * vec3(1.0, 0.985, 0.985);",
    "}",
    "void main(){",
    "  float v = f(uv);",
    "  float w = max(fwidth(v), 0.002) * 0.9;",
    "  float a = smoothstep(0.5 - w, 0.5 + w, v);",
    "  vec2 dx = vec2(tx.x, 0.0), dy = vec2(0.0, tx.y);",
    "  float gx = h(uv + dx) - h(uv - dx), gy = h(uv + dy) - h(uv - dy);",
    "  vec3 n = normalize(vec3(-gx * bend, gy * bend, 1.0));",
    "  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);",
    "  r.y = -r.y; r = normalize(r + vec3(0.0, 0.18, 0.0));",
    "  vec3 col = env(r);",
    "  float rim = pow(1.0 - n.z, 1.4);", // steep edges go dark, like the video's chrome contours
    "  col *= 1.0 - 0.55 * rim;",
    "  float g = exp(-pow((uv.x + uv.y * 0.45 - sweep) * 9.0, 2.0));", // sweeping glint
    "  col += g * (0.35 + 0.9 * pow(max(n.z, 0.0), 6.0)) * (1.0 - rim * 0.6);",
    "  col = clamp(col, 0.0, 1.0);",
    "  float sh = smoothstep(0.15, 0.6, f(uv - vec2(tx.x * 3.0, tx.y * 5.0))) * (0.22 + 0.2 * dark);", // soft cast shadow
    "  float A = a + sh * (1.0 - a);",
    "  o = vec4(col * a, A);",
    "}"
  ].join("\n");
  function sh(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  var prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FSRC));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) {
    html.classList.remove("is-intro");
    return finish();
  }
  gl.useProgram(prog);
  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  function mkTex(unit) {
    var t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  var tex = mkTex(0), texS = mkTex(1);
  var U = {};
  ["F", "S", "tx", "time", "sweep", "dark", "bend"].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
  gl.uniform1i(U.F, 0); gl.uniform1i(U.S, 1);

  var sized = "";
  function resize() {
    var key = window.innerWidth + "x" + window.innerHeight;
    if (key === sized) return;
    sized = key;
    var dpr = Math.min(1.5, window.devicePixelRatio || 1) * (coarse ? 0.75 : 1);
    cv.width = Math.round(window.innerWidth * dpr); cv.height = Math.round(window.innerHeight * dpr);
    layout();
  }

  var t0 = 0, endAt = 0, doneSent = false;
  function frame(now) {
    if (!root.isConnected || !html.classList.contains("is-intro")) {
      // intro over: keep drawing while the canvas fades out (CSS), then free the GPU
      if (!endAt) endAt = now;
      if (!root.isConnected || now - endAt > 900) {
        var lose = gl.getExtension("WEBGL_lose_context"); if (lose) lose.loseContext();
        return;
      }
    }
    if (!t0) t0 = now;
    var t = (now - t0) / 1000;
    resize();
    paintField(t);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, field);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texS);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, soft);
    gl.uniform1f(U.bend, 2.2 / Math.max(0.6, box.s)); // slope → normal, independent of screen size
    gl.uniform2f(U.tx, 1 / W, 1 / H);
    gl.uniform1f(U.time, t);
    // the glint crosses once as the word forms, then drifts back and forth slowly
    var sweep = reduce ? 0.6 : t < 3.2 ? -0.4 + (t / 3.2) * 2.0 : 1.6 - 0.5 * (1 - Math.cos((t - 3.2) * 0.8));
    gl.uniform1f(U.sweep, sweep);
    gl.uniform1f(U.dark, html.dataset.theme === "dark" ? 1 : 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!doneSent) { cv.classList.add("is-ready"); }
    if (!doneSent && t >= DONE_AT) { doneSent = true; finish(); }
    requestAnimationFrame(frame);
  }
  cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); html.classList.remove("is-intro"); finish(); });
  requestAnimationFrame(frame);
  setTimeout(finish, 9000); // never hold the site if frames stall
})();
