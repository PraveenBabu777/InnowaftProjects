import { useEffect, useRef } from "react";
import mapHi from "./globe-8192.webp";
import mapLo from "./globe-4096.webp";
import { onThemeChange, theme } from "../../theme/theme";
import { EARTH_FRAG, EARTH_VERT, SHADOW_FRAG, SHADOW_VERT } from "./earthShaders";
import { earthProgress, onOutroChange } from "./homeOutro";

/* The O of WORK turns into a plaster Earth as the page scrolls (after the Figma frame).

   A Three.js mesh takes over from the letter: it starts as the O itself (outline measured from
   the real glyph, same colour, same place), rounds into a ring, closes into a sphere, and the
   continents rise out of it. One GSAP timeline holds all the phases; its progress is the Home
   screen's own smoothed scroll clock (homeOutro.js), so it scrubs and reverses with everything
   else. Nothing runs by itself: a frame is drawn only when the scroll, theme or size changes.
   W, R and K are untouched; the text layer only stops drawing the O (cutO). Without WebGL the
   word simply stays WORK. */

const VIEW_LON = -7; // the point of the Earth that faces the visitor: Africa in the middle,
const VIEW_LAT = 13; //  Europe above it, the Americas left, Asia right (as in the reference)
const DIAMETER = 676; // px in the 1440-wide Figma frame
const ROOM = 1.18; // canvas size / globe diameter (relief and contact shadow)
const DISPLACE = 0.03; // the highest land rises 3 % of the radius
const SPOKES = 384; // mesh: steps around / from the middle to the rim
const RINGS = 220;
const TAKE_OVER = 0.02; // share of the progress over which the mesh fades in on top of the letter

/* What the text layer needs to leave the O out (shared with cutO below) */
const cut = { on: false, x: 0, y: 0, font: "" };

/** FluidTextLayer mask: everything except the letter O, once the mesh has replaced it. */
export function cutO(ctx) {
  if (!cut.on) return "full";
  ctx.fillStyle = ctx.strokeStyle = "#000";
  ctx.fillRect(-100, -100, 1e5, 1e5);
  ctx.globalCompositeOperation = "destination-out";
  ctx.font = cut.font;
  ctx.textBaseline = "alphabetic";
  ctx.lineWidth = 3;
  ctx.fillText("O", cut.x, cut.y);
  ctx.strokeText("O", cut.x, cut.y);
  ctx.globalCompositeOperation = "source-over";
  // the layer uploads the mask again only when this name changes
  return `cut ${cut.font} ${cut.x} ${cut.y} ${ctx.canvas.width}`;
}

/** Where the O of the word is, in the word's own px: pen position, baseline, glyph box. */
function measureO(word) {
  const cs = getComputedStyle(word);
  const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.font = font;
  const m = ctx.measureText("O");
  const x = ctx.measureText("WO").width - m.width; // kerning included
  const probe = document.createElement("i");
  probe.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
  word.appendChild(probe);
  const y = probe.getBoundingClientRect().top - word.getBoundingClientRect().top;
  probe.remove();
  const left = x - m.actualBoundingBoxLeft;
  const right = x + m.actualBoundingBoxRight;
  const top = y - m.actualBoundingBoxAscent;
  const bottom = y + m.actualBoundingBoxDescent;
  return { font, x, y, left, right, cx: (left + right) / 2, cy: (top + bottom) / 2, family: cs.fontFamily, weight: cs.fontWeight, size: parseFloat(cs.fontSize) };
}

/** The glyph's two outlines as distances from its centre, in em, for each spoke. */
function traceO(weight, family) {
  const em = 800;
  const cv = document.createElement("canvas");
  cv.width = cv.height = em * 1.2;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  ctx.font = `${weight} ${em}px ${family}`;
  const m = ctx.measureText("O");
  const c = cv.width / 2;
  ctx.fillText("O", c - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, c + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  const { data } = ctx.getImageData(0, 0, cv.width, cv.height);
  const alpha = (x, y) => {
    const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y;
    const a = (i, j) => data[((Y + j) * cv.width + X + i) * 4 + 3];
    return (a(0, 0) * (1 - fx) + a(1, 0) * fx) * (1 - fy) + (a(0, 1) * (1 - fx) + a(1, 1) * fx) * fy;
  };
  const rings = [];
  for (let i = 0; i <= SPOKES; i++) {
    const phi = (i / SPOKES) * Math.PI * 2;
    const dx = Math.cos(phi), dy = -Math.sin(phi);
    let inner = 0, outer = 0, prev = 0;
    for (let r = 1; r < c - 2; r += 0.5) {
      const a = alpha(c + dx * r - 0.5, c + dy * r - 0.5);
      if (prev < 128 && a >= 128 && !inner) inner = r - 0.5 * ((a - 128) / (a - prev));
      if (prev >= 128 && a < 128) outer = r - 0.5 * ((128 - a) / (prev - a));
      prev = a;
    }
    rings.push([inner / em, outer / em]);
  }
  return rings;
}

export default function WorkEarth({ wordRef }) {
  const holderRef = useRef(null);

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};

    const start = async () => {
      const word = wordRef.current;
      const [THREE, { gsap }] = await Promise.all([import("three"), import("gsap")]);
      const wcs = getComputedStyle(word);
      await document.fonts.load(`${wcs.fontWeight} 100px ${wcs.fontFamily}`, "O");
      if (disposed) return;

      // a fresh canvas per mount: a released WebGL context cannot be used again
      const canvas = document.createElement("canvas");
      canvas.className = "work-earth__canvas";
      const holder = holderRef.current;
      holder.appendChild(canvas);
      cleanup = () => canvas.remove();
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the shader works in screen colours
      renderer.setClearColor(0x000000, 0);
      cleanup = () => {
        renderer.dispose();
        renderer.forceContextLoss();
        canvas.remove();
      };

      // big screens get the 8K map, the others 4K
      const dprMax = Math.min(window.devicePixelRatio || 1, 2);
      const diameter = () => (parseFloat(getComputedStyle(word).fontSize) / 350) * DIAMETER;
      const hi = diameter() * dprMax > 1700 && renderer.capabilities.maxTextureSize >= 8192;
      const tex = await new THREE.TextureLoader().loadAsync(hi ? mapHi : mapLo);
      if (disposed) return tex.dispose();
      tex.colorSpace = THREE.NoColorSpace; // data, not colour
      tex.wrapS = THREE.RepeatWrapping;
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      renderer.initTexture(tex); // upload now, not in the middle of the scroll

      const rad = Math.PI / 180;
      const [sl, cl, sp, cp] = [Math.sin(VIEW_LON * rad), Math.cos(VIEW_LON * rad), Math.sin(VIEW_LAT * rad), Math.cos(VIEW_LAT * rad)];
      const texels = tex.image.width / (2 * Math.PI);
      const uniforms = {
        uTex: { value: tex },
        uView: { value: new THREE.Matrix3().set(cl, -sp * sl, cp * sl, 0, cp, sp, -sl, -sp * cl, cp * cl) },
        uPlate: { value: 0 },
        uPeaks: { value: 0 },
        uInflate: { value: 0 },
        uSphere: { value: 0 },
        uShade: { value: 0 },
        uDisp: { value: DISPLACE },
        uStep: { value: 1 / texels },
        uTexels: { value: texels },
        uBump: { value: 0.05 },
        uInk: { value: new THREE.Color() },
        uLand: { value: new THREE.Color() },
        uOcean: { value: new THREE.Color() },
        uLight: { value: new THREE.Vector3(-0.46, 0.62, 0.8).normalize() }, // top left, in front
        uShadow: { value: 0.4 },
        uDim: { value: 0.8 },
      };

      const geometry = new THREE.BufferGeometry();
      const outline = traceO(wcs.fontWeight, wcs.fontFamily);
      const count = (SPOKES + 1) * (RINGS + 1);
      const phis = new Float32Array(count), ts = new Float32Array(count), ring = new Float32Array(count * 2);
      const index = [];
      for (let j = 0, k = 0; j <= RINGS; j++) {
        for (let i = 0; i <= SPOKES; i++, k++) {
          phis[k] = (i / SPOKES) * Math.PI * 2;
          ts[k] = j / RINGS;
          ring[k * 2] = (outline[i][0] * 350 * 2) / DIAMETER; // em -> globe radii
          ring[k * 2 + 1] = (outline[i][1] * 350 * 2) / DIAMETER;
          if (i < SPOKES && j < RINGS) index.push(k, k + SPOKES + 1, k + 1, k + 1, k + SPOKES + 1, k + SPOKES + 2);
        }
      }
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      geometry.setAttribute("phi", new THREE.BufferAttribute(phis, 1));
      geometry.setAttribute("t", new THREE.BufferAttribute(ts, 1));
      geometry.setAttribute("ring", new THREE.BufferAttribute(ring, 2));
      geometry.setIndex(index);
      const material = new THREE.ShaderMaterial({ uniforms, vertexShader: EARTH_VERT, fragmentShader: EARTH_FRAG, side: THREE.DoubleSide, transparent: true }); // "transparent" only so it is drawn after the shadow
      const globe = new THREE.Mesh(geometry, material);
      globe.frustumCulled = false; // its vertices are placed in the shader

      const shadowU = { uRadius: { value: 1 }, uAlpha: { value: 0 } };
      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(ROOM * 2, ROOM * 2),
        new THREE.ShaderMaterial({ uniforms: shadowU, vertexShader: SHADOW_VERT, fragmentShader: SHADOW_FRAG, transparent: true, depthWrite: false, depthTest: false })
      );
      shadow.renderOrder = -1;
      const scene = new THREE.Scene();
      scene.add(shadow, globe);
      const camera = new THREE.OrthographicCamera(-ROOM, ROOM, ROOM, -ROOM, 0, 10);
      camera.position.z = 5;

      // The whole transformation, 0..1
      const u = (n) => uniforms[n];
      const tl = gsap
        .timeline({ paused: true, defaults: { ease: "sine.inOut" } })
        .to(u("uShade"), { value: 1, duration: 0.3 }, 0.02) // flat ink -> lit plaster
        .to(u("uInflate"), { value: 1, duration: 0.3 }, 0.02) // the O rounds into a ring
        .to(u("uSphere"), { value: 1, duration: 0.56 }, 0.14) // the counter closes, it becomes a sphere
        .to(u("uPlate"), { value: 1, duration: 0.34 }, 0.46) // continents rise
        .to(u("uPeaks"), { value: 1, duration: 0.38 }, 0.62); // mountains and terrain

      const LIGHT = { land: new THREE.Color(0.945, 0.942, 0.942), ocean: new THREE.Color(0.815, 0.812, 0.812) };
      const DARK = { land: new THREE.Color(0.9, 0.9, 0.905), ocean: new THREE.Color(0.5, 0.5, 0.51) };

      const place = () => {
        const o = measureO(word);
        const size = diameter() * ROOM;
        const w = word.getBoundingClientRect(), s = holder.getBoundingClientRect();
        canvas.style.left = `${w.left - s.left + o.cx - size / 2}px`;
        canvas.style.top = `${w.top - s.top + o.cy - size / 2}px`;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        renderer.setPixelRatio(dpr);
        renderer.setSize(size, size);
        uniforms.uStep.value = Math.max(1 / texels, 2 / (diameter() * dpr));
        Object.assign(cut, { x: o.x, y: o.y, font: o.font });
        cut.gap = `linear-gradient(to right, #000 ${o.left}px, transparent ${o.left}px ${o.right}px, #000 ${o.right}px)`;
        shown = -1;
      };

      let shown = -1, mix = -1, ink = "", arrive = earthProgress() > 0 ? 0 : 1, raf = 0;
      const draw = () => {
        raf = 0;
        if (disposed) return;
        // the map finished loading after the visitor had already scrolled here: catch up, don't pop
        if (arrive < 1) {
          arrive = Math.min(1, arrive + 0.02);
          queue();
        }
        const p = Math.min(earthProgress(), arrive);
        cut.on = p >= TAKE_OVER;
        word.style.maskImage = cut.on ? cut.gap : ""; // the plain word (reduced motion)
        canvas.style.visibility = p > 0 ? "visible" : "hidden";
        canvas.style.opacity = Math.min(1, p / TAKE_OVER);
        if (p <= 0) { shown = p; return; }
        const color = getComputedStyle(word).color;
        if (p === shown && theme.mix === mix && color === ink) return;
        shown = p;
        mix = theme.mix;
        ink = color;
        tl.progress(Math.max(0, (p - TAKE_OVER) / (1 - TAKE_OVER)));
        const [r, g, b] = color.match(/[\d.]+/g).map((v) => v / 255);
        uniforms.uInk.value.setRGB(r, g, b);
        uniforms.uLand.value.copy(LIGHT.land).lerp(DARK.land, mix);
        uniforms.uOcean.value.copy(LIGHT.ocean).lerp(DARK.ocean, mix);
        uniforms.uShadow.value = 0.34 + 0.12 * mix;
        uniforms.uDim.value = 0.8 - 0.25 * mix;
        const ball = uniforms.uSphere.value;
        const o = (outline[0][1] * 700) / DIAMETER;
        shadowU.uRadius.value = o + (1 - o) * ball;
        shadowU.uAlpha.value = ball * (0.12 + 0.28 * mix);
        renderer.render(scene, camera);
      };
      const queue = () => { raf ||= requestAnimationFrame(draw); };

      // a theme switch fades over a while: keep drawing until it has settled
      let until = 0;
      const follow = () => {
        if (disposed) return;
        queue();
        if (performance.now() < until) requestAnimationFrame(follow);
      };
      const offTheme = onThemeChange(() => {
        until = performance.now() + 3000;
        follow();
      });
      const offScroll = onOutroChange(queue);
      const ro = new ResizeObserver(() => { place(); queue(); });
      ro.observe(word);
      ro.observe(holder);
      place();
      renderer.compile(scene, camera);
      queue();

      cleanup = () => {
        cancelAnimationFrame(raf);
        offTheme();
        offScroll();
        ro.disconnect();
        tl.kill();
        cut.on = false;
        word.style.maskImage = "";
        geometry.dispose();
        material.dispose();
        shadow.geometry.dispose();
        shadow.material.dispose();
        tex.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        canvas.remove();
      };
    };

    start().catch(() => { cut.on = false; }); // no WebGL: the word stays WORK
    return () => {
      disposed = true;
      cleanup();
    };
  }, [wordRef]);

  return <div ref={holderRef} className="work-earth" aria-hidden="true" />;
}
