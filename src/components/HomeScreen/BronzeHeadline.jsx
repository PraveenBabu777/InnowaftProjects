import { useEffect, useRef } from "react";
import fontJson from "./montserrat-black.typeface.json";
import { theme } from "../../theme/theme";

/* 3D bronze treatment for the Home headline (Three.js).
   Every letter of the real HTML headline becomes its own extruded, bevelled solid of dark
   polished bronze, drawn on a canvas laid exactly over the headline. Letter positions,
   kerning and line breaks are read from the browser's own layout of the <h1> text, so the
   wording, font (Montserrat Black), size, wrapping and alignment stay exactly as designed.
   The <h1> text stays in the page (screen readers, selection, no-WebGL fallback); it only
   turns transparent once the 3D letters have rendered.
   Look: brown-black bronze base, copper and champagne reflections from a warm studio
   environment, a dark steel-blue rim, rounded bevels, fine surface wear and small water
   droplets (procedural normal + roughness maps), soft contact shadows on the page.
   Motion: a narrow champagne reflection slowly sweeps across the letters; the letters stay
   still. Reduced motion = no sweep. Nothing renders while the tab or headline is hidden. */

const DEPTH = 0.2; // extrusion, × font size
const BEVEL_T = 0.06; // bevel depth, × font size
const BEVEL_S = 0.04; // bevel width (cut inside the outline, so letter shapes are unchanged)
const MARGIN = 0.35; // canvas overhang around the headline for shadows and bevels, × font size
const FOV = 16; // narrow lens: real depth on the side walls without distorting the text
const SWEEP_MS = 9000; // one reflection sweep across the letters and back
const TEXTURE_TILE = 2.4; // droplet/wear texture tile, × font size

export default function BronzeHeadline({ targetRef }) {
  const wrapRef = useRef(null);

  useEffect(() => {
    const h1 = targetRef.current;
    const wrap = wrapRef.current;
    if (!h1 || !wrap) return;
    let disposed = false;
    let cleanup = () => {};

    import("three").then((THREE) => {
      if (disposed) return;
      try {
        cleanup = start(THREE, h1, wrap);
      } catch (err) {
        console.warn("Bronze headline unavailable, keeping the HTML text.", err);
      }
    });
    return () => {
      disposed = true;
      cleanup();
    };
  }, [targetRef]);

  return <span ref={wrapRef} className="home-screen__bronze" aria-hidden="true" />;
}

function start(THREE, h1, wrap) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let disposed = false;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);
  wrap.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 10000);

  // ---- environment: a warm, dark studio (all reflections on the metal come from here) ----
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = buildStudio(THREE);
  const envRT = pmrem.fromScene(envScene, 0.02);
  envScene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  pmrem.dispose();

  // ---- surface detail: droplets + fine wear ----
  const { normalMap, roughnessMap } = makeSurfaceMaps(THREE);

  const bronze = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#9a6440"), // bronze/copper reflectance; the dark look comes from the dark studio
    metalness: 1,
    roughness: 0.2,
    roughnessMap,
    normalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    clearcoat: 0.6, // thin wet / lacquer layer: crisp highlights over the softer metal
    clearcoatRoughness: 0.08,
    envMap: envRT.texture,
    envMapIntensity: 1.1,
  });
  // side walls: darker, slightly duller metal (deep recessed edges, as in the reference)
  bronze.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float facing = clamp(abs(vNormal.z), 0.0, 1.0);
       outgoingLight *= mix(0.62, 1.0, smoothstep(0.15, 0.85, facing));
       #include <opaque_fragment>`,
    );
  };

  // ---- lights (direct): warm key with shadows, champagne rim, faint cool fill ----
  const key = new THREE.DirectionalLight(0xffb06a, 0.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.6;
  key.shadow.radius = 10;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xffdcae, 1.8);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0x9db6cc, 0.35);
  scene.add(fill);

  // the page under the letters: only receives their shadow
  const shadowMat = new THREE.ShadowMaterial({ opacity: 0.32, transparent: true });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMat);
  ground.receiveShadow = true;
  scene.add(ground);

  const font = parseFont(THREE, fontJson);
  const letters = new THREE.Group();
  scene.add(letters);

  // ---- layout: one mesh per letter, at the browser's own position for that letter ----
  let W = 0, H = 0, M = 0, laidOut = false;
  const layout = () => {
    const size = parseFloat(getComputedStyle(h1).fontSize) || 100;
    M = Math.round(size * MARGIN);
    const box = h1.getBoundingClientRect();
    W = Math.max(1, Math.round(box.width + 2 * M));
    H = Math.max(1, Math.round(box.height + 2 * M));
    wrap.style.left = wrap.style.top = `${-M}px`;
    wrap.style.width = `${W}px`;
    wrap.style.height = `${H}px`;
    renderer.setSize(W, H, false);

    camera.aspect = W / H;
    const dist = H / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2)); // 1 unit = 1 CSS px on the page plane
    camera.position.set(0, 0, dist);
    camera.near = dist * 0.5;
    camera.far = dist * 2;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();

    ground.scale.set(W, H, 1);
    ground.position.z = -0.5;
    const L = Math.max(W, H);
    key.position.set(-0.35 * L, 0.5 * L, 1.6 * L);
    const sc = key.shadow.camera;
    sc.left = -W / 2 - M; sc.right = W / 2 + M; sc.top = H / 2 + M; sc.bottom = -H / 2 - M;
    sc.near = 1; sc.far = 4 * L;
    sc.updateProjectionMatrix();
    rim.position.set(0.9 * L, 0.45 * L, 0.2 * L);
    fill.position.set(0.6 * L, -0.5 * L, 0.8 * L);

    const tile = size * TEXTURE_TILE;
    normalMap.repeat.set(1 / tile, 1 / tile);
    roughnessMap.repeat.set(1 / tile, 1 / tile);

    for (const m of letters.children) m.geometry.dispose();
    letters.clear();
    const opts = {
      depth: size * DEPTH,
      bevelEnabled: true,
      bevelThickness: size * BEVEL_T,
      bevelSize: size * BEVEL_S,
      bevelOffset: -size * BEVEL_S, // keep the silhouette = the font's outline
      bevelSegments: 6,
      curveSegments: 10,
    };
    const asc = fontJson.ascender, desc = fontJson.descender;
    const ox = box.left - M, oy = box.top - M; // canvas origin in page px
    for (const g of measureGlyphs(h1)) {
      const shapes = font.shapes(g.ch, size);
      if (!shapes.length) continue;
      const x = g.rect.left - ox - W / 2; // pen position, scene units
      const baseline = g.rect.top + (g.rect.height * asc) / (asc - desc) - oy;
      const y = H / 2 - baseline;
      const geo = new THREE.ExtrudeGeometry(shapes, { ...opts, UVGenerator: worldUV(THREE, x, y) });
      const mesh = new THREE.Mesh(geo, bronze);
      mesh.position.set(x, y, opts.bevelThickness); // back face sits on the page
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      letters.add(mesh);
    }
    laidOut = true;
    draw(performance.now());
  };

  // ---- render ----
  const SWEEP = THREE.MathUtils.degToRad(13);
  const draw = (now) => {
    if (!laidOut) return;
    const t = reduce ? 0.3 : (now % SWEEP_MS) / SWEEP_MS;
    // ease the sweep across, then back: a slow pass of light, never a flicker
    const s = 0.5 - 0.5 * Math.cos(t * Math.PI * 2);
    bronze.envMapRotation.set(0, (s - 0.5) * 2 * SWEEP, 0);
    shadowMat.opacity = 0.2 + theme.mix * 0.25;
    renderer.render(scene, camera);
    if (!h1.classList.contains("is-bronze")) h1.classList.add("is-bronze");
  };

  let raf = 0, visible = true;
  const loop = (now) => {
    raf = 0;
    if (!visible || document.hidden) return;
    draw(now);
    if (!reduce) raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop); };

  let relayoutRaf = 0;
  const relayout = () => {
    cancelAnimationFrame(relayoutRaf);
    relayoutRaf = requestAnimationFrame(() => { layout(); kick(); });
  };
  const ro = new ResizeObserver(relayout);
  ro.observe(h1);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); });
  io.observe(h1);
  const onVis = () => kick();
  document.addEventListener("visibilitychange", onVis);
  // positions depend on the real web font: lay out once it is in
  document.fonts.load('900 100px "Montserrat"').catch(() => {}).finally(() => { if (!disposed) relayout(); });

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    cancelAnimationFrame(relayoutRaf);
    ro.disconnect();
    io.disconnect();
    document.removeEventListener("visibilitychange", onVis);
    h1.classList.remove("is-bronze");
    for (const m of letters.children) m.geometry.dispose();
    ground.geometry.dispose();
    shadowMat.dispose();
    bronze.dispose();
    normalMap.dispose();
    roughnessMap.dispose();
    envRT.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}

/* Each visible character of the headline with its layout box (page px), from the browser's
   own text layout: kerning, word spacing and line breaks exactly as the CSS draws them. */
function measureGlyphs(h1) {
  const out = [];
  const range = document.createRange();
  const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.closest(".home-screen__bronze")) continue;
    const text = node.data;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (/\s/.test(ch)) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getClientRects()[0];
      if (rect && rect.width) out.push({ ch, rect });
    }
  }
  return out;
}

/* three.js typeface JSON → shapes for one character at a pixel size (y up, pen at 0,0). */
function parseFont(THREE, json) {
  const cache = new Map();
  const toPath = (o, scale) => {
    const path = new THREE.ShapePath();
    const t = o.split(" ");
    for (let i = 0; i < t.length; ) {
      const a = t[i++];
      const n = () => parseFloat(t[i++]) * scale;
      if (a === "m") path.moveTo(n(), n());
      else if (a === "l") path.lineTo(n(), n());
      else if (a === "q") { const x = n(), y = n(), x1 = n(), y1 = n(); path.quadraticCurveTo(x1, y1, x, y); }
      else if (a === "b") { const x = n(), y = n(), x1 = n(), y1 = n(), x2 = n(), y2 = n(); path.bezierCurveTo(x1, y1, x2, y2, x, y); }
    }
    return path;
  };
  return {
    shapes(ch, size) {
      const g = json.glyphs[ch] || json.glyphs[ch.toUpperCase()];
      if (!g || !g.o) return [];
      const k = `${ch}@${size}`;
      if (!cache.has(k)) {
        if (cache.size > 300) cache.clear();
        cache.set(k, toPath(g.o, size / json.resolution).toShapes());
      }
      return cache.get(k);
    },
  };
}

/* UVs in page space (offset by the letter's position), so the droplet texture runs on
   continuously from letter to letter instead of repeating identically in each one. */
function worldUV(THREE, ox, oy) {
  const V = (u, v) => new THREE.Vector2(u, v);
  return {
    generateTopUV(geometry, p, a, b, c) {
      return [V(p[a * 3] + ox, p[a * 3 + 1] + oy), V(p[b * 3] + ox, p[b * 3 + 1] + oy), V(p[c * 3] + ox, p[c * 3 + 1] + oy)];
    },
    generateSideWallUV(geometry, p, a, b, c, d) {
      const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
      const bx = p[b * 3], by = p[b * 3 + 1], bz = p[b * 3 + 2];
      const cx = p[c * 3], cy = p[c * 3 + 1], cz = p[c * 3 + 2];
      const dx = p[d * 3], dy = p[d * 3 + 1], dz = p[d * 3 + 2];
      if (Math.abs(ay - by) < Math.abs(ax - bx)) {
        return [V(ax + ox, 1 - az), V(bx + ox, 1 - bz), V(cx + ox, 1 - cz), V(dx + ox, 1 - dz)];
      }
      return [V(ay + oy, 1 - az), V(by + oy, 1 - bz), V(cy + oy, 1 - cz), V(dy + oy, 1 - dz)];
    },
  };
}

/* The studio the metal reflects: mostly dark warm brown (the bronze reads brown-black),
   a big copper softbox up-left, a champagne strip overhead, a low copper bounce, a cool
   steel-blue rim on the right (the reference's blue edge reflections), and one narrow
   champagne strip in front, which the animation sweeps across the letters' faces. */
function buildStudio(THREE) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0.035, 0.022, 0.014);
  const panel = (w, h, rgb, pos) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb), side: THREE.DoubleSide }),
    );
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(5, 4, [2.6, 1.15, 0.42], [-4, 4, 3]); // copper key softbox
  panel(8, 0.8, [2.4, 1.9, 1.25], [0, 5, 1]); // champagne overhead strip
  panel(10, 2, [0.5, 0.2, 0.07], [0, -4.5, 2.5]); // low copper bounce
  panel(1.6, 6, [0.32, 0.48, 0.66], [5, 0.5, -0.5]); // cool steel rim, right
  panel(1.2, 6, [0.22, 0.12, 0.06], [-5, -0.5, -1]); // dim warm left
  panel(10, 6, [0.03, 0.017, 0.01], [0, 0, 6]); // the warm dark the faces mostly reflect
  panel(0.22, 7, [3.6, 2.7, 1.7], [0.4, 0.5, 5.6]); // narrow champagne strip (the moving highlight)
  return s;
}

/* Procedural surface maps (one tile, seamless): small water droplets as smooth domes
   (glossy) over fine wear: patchy roughness, light pitting and faint polishing scratches. */
function makeSurfaceMaps(THREE) {
  const N = 512;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const hgt = new Float32Array(N * N);
  const rough = new Float32Array(N * N).fill(1);
  const idx = (x, y) => (((y % N) + N) % N) * N + (((x % N) + N) % N);

  // wear: smooth value noise → patchy roughness and a very low, uneven surface
  const noise = (cells, sd) => {
    let s2 = sd;
    const r2 = () => ((s2 = (s2 * 16807) % 2147483647) / 2147483647);
    const g = Array.from({ length: cells * cells }, r2);
    const out = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const gx = (x / N) * cells, gy = (y / N) * cells;
      const ix = gx | 0, iy = gy | 0, fx = gx - ix, fy = gy - iy;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const v = (a, b) => g[((b % cells) * cells) + (a % cells)];
      const top = v(ix, iy) + (v(ix + 1, iy) - v(ix, iy)) * sx;
      const bot = v(ix, iy + 1) + (v(ix + 1, iy + 1) - v(ix, iy + 1)) * sx;
      out[y * N + x] = top + (bot - top) * sy;
    }
    return out;
  };
  const n1 = noise(6, 11), n2 = noise(23, 29);
  for (let i = 0; i < N * N; i++) {
    hgt[i] = (n1[i] - 0.5) * 0.2 + (n2[i] - 0.5) * 0.12;
    rough[i] = 0.85 + n1[i] * 0.25 + (n2[i] - 0.5) * 0.08;
  }
  // pitting
  for (let k = 0; k < 260; k++) {
    const cx = rnd() * N, cy = rnd() * N, r = 0.6 + rnd() * 1.2;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
      const d = Math.hypot(x, y) / r;
      if (d < 1) hgt[idx((cx | 0) + x, (cy | 0) + y)] -= (1 - d * d) * 0.4;
    }
  }
  // faint polishing scratches (mostly horizontal)
  for (let k = 0; k < 70; k++) {
    let x = rnd() * N, y = rnd() * N;
    const ang = (rnd() - 0.5) * 0.5, len = 30 + rnd() * 140;
    for (let t = 0; t < len; t++) {
      x += Math.cos(ang); y += Math.sin(ang);
      const i = idx(x | 0, y | 0);
      hgt[i] -= 0.35;
      rough[i] *= 0.85;
    }
  }
  // water droplets: domes, a few larger ones, many small; glossy
  const drops = [];
  for (let k = 0; k < 150; k++) {
    const big = rnd() < 0.08;
    drops.push({ x: rnd() * N, y: rnd() * N, r: big ? 5 + rnd() * 5 : 1.2 + rnd() * 2.6, e: 0.75 + rnd() * 0.5 });
  }
  for (const d of drops) {
    const R = Math.ceil(d.r * 1.6);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const q = Math.hypot(x * d.e, y / d.e) / d.r;
      if (q >= 1) continue;
      const i = idx((d.x | 0) + x, (d.y | 0) + y);
      const dome = Math.sqrt(1 - q * q) * d.r * 0.55;
      if (dome > hgt[i]) hgt[i] = Math.max(hgt[i], dome);
      rough[i] = Math.min(rough[i], 0.18 + q * 0.25);
    }
  }

  const nData = new Uint8Array(N * N * 4), rData = new Uint8Array(N * N * 4);
  const STRENGTH = 0.8;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (hgt[idx(x + 1, y)] - hgt[idx(x - 1, y)]) * STRENGTH;
    const dy = (hgt[idx(x, y + 1)] - hgt[idx(x, y - 1)]) * STRENGTH;
    const l = Math.hypot(dx, dy, 2);
    const i = (y * N + x) * 4;
    nData[i] = ((-dx / l) * 0.5 + 0.5) * 255;
    nData[i + 1] = ((dy / l) * 0.5 + 0.5) * 255; // canvas y runs down, texture v runs up
    nData[i + 2] = ((2 / l) * 0.5 + 0.5) * 255;
    nData[i + 3] = 255;
    const r = Math.max(0, Math.min(1, rough[y * N + x]));
    rData[i] = rData[i + 1] = rData[i + 2] = r * 255;
    rData[i + 3] = 255;
  }
  const tex = (data) => {
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  return { normalMap: tex(nData), roughnessMap: tex(rData) };
}
