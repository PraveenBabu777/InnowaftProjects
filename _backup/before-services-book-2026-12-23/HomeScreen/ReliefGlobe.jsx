import { useEffect, useRef } from "react";
import globeHi from "./globe-8192.webp";
import globeLo from "./globe-4096.webp";
import { theme } from "../../theme/theme";
import "./ReliefGlobe.css";

/* Large 3D plaster globe (Three.js) on the Home screen, after the owner's Figma mockup:
   a huge sphere whose centre sits near the bottom-right corner, so only its upper-left
   part shows (North America, Greenland, the Atlantic, Europe, West Africa).
   Geometry: a high-resolution sphere whose land is really raised (vertex displacement)
   from NASA's public-domain SRTM/GTOPO30 world elevation map, baked by
   tools/bake-globe.py into one texture: R = height, G = land mask, B = plaster cracks.
   Shading (custom shader): per-pixel relief normals from the height map, soft top-left
   light, short cast shadows from coasts and mountains, crackle lines on land.
   Light theme = white plaster; dark theme = charcoal ocean with silver continents.
   Light theme = soft rose plaster (mockup colours). It drifts very gently, can be
   dragged (on the globe only) and eases back. Three.js loads lazily; nothing renders while
   the tab is hidden; reduced motion = no drift. */

const HOME_LON = 10; // longitude (°E) at the (off-screen) centre of the disk: Europe and Africa show on the right, North America on the left
const HOME_TILT = 0.46; // rad, north pole tipped towards the viewer
// where the sphere sits on screen: centre (fractions of the viewport) and radius (fraction of the width)
const LAYOUT = {
  wide: { cx: 0.94, cy: 0.89, r: 0.433 }, // measured from the Figma mockup
  tall: { cx: 0.88, cy: 0.9, r: 0.66 },
};
const DISPLACE = 0.026; // highest land = +2.6 % radius

const VERT = /* glsl */ `
uniform sampler2D uTex;
uniform float uDisp;
varying vec2 vUv;
varying vec3 vObjN;
varying vec3 vViewN;
void main() {
  vUv = uv;
  vObjN = normal;
  float h = textureLod(uTex, uv, 1.5).r;
  vec3 p = position * (1.0 + h * uDisp);
  vViewN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uDisp;
uniform float uBump;
uniform vec3 uLight;      // light direction in the globe's own (object) space
uniform vec3 uLand;
uniform vec3 uOcean;
uniform float uAmbient;
uniform vec3 uRim;
varying vec2 vUv;
varying vec3 vObjN;
varying vec3 vViewN;
const float PI = 3.14159265;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec3 N = normalize(vObjN);
  float sinT = max(length(N.xz), 0.04);
  vec3 east = normalize(vec3(N.z, 0.0, -N.x) + vec3(1e-5, 0.0, 0.0));
  vec3 north = cross(N, east);

  // step: one texel, or the screen footprint when minified (avoids shimmer)
  vec2 st = max(uTexel, fwidth(vUv) * 0.75);
  vec4 c = texture(uTex, vUv);
  float hE = texture(uTex, vUv + vec2(st.x, 0.0)).r;
  float hW = texture(uTex, vUv - vec2(st.x, 0.0)).r;
  float hN = texture(uTex, vUv + vec2(0.0, st.y)).r;
  float hS = texture(uTex, vUv - vec2(0.0, st.y)).r;
  float gu = (hE - hW) / (2.0 * st.x * 2.0 * PI * sinT);
  float gv = (hN - hS) / (2.0 * st.y * PI);
  vec3 n = normalize(N - uBump * uDisp * (gu * east + gv * north));

  vec3 L = normalize(uLight);
  // short cast shadow: is anything between here and the light higher than the ray?
  vec2 lt = vec2(dot(L, east) / (2.0 * PI * sinT), dot(L, north) / PI);
  float lift = max(dot(L, N), 0.08);
  float occ = 0.0;
  for (int i = 1; i <= 4; i++) {
    float d = float(i) * 0.0016;
    float hh = texture(uTex, vUv + normalize(lt + 1e-6) * d).r;
    float ray = c.r + d * 2.0 * PI * lift / max(uDisp, 1e-4) * uDisp * 18.0;
    occ = max(occ, clamp((hh - ray) * 9.0, 0.0, 1.0));
  }

  float land = c.g;
  vec3 albedo = mix(uOcean, uLand, smoothstep(0.15, 0.6, land));
  albedo *= 1.0 - 0.1 * c.b;                                  // plaster cracks
  albedo *= 0.985 + 0.03 * hash(floor(vUv * 4096.0));          // fine paper grain

  float diff = clamp((dot(n, L) + 0.22) / 1.22, 0.0, 1.0);     // soft wrap light
  diff *= 1.0 - 0.55 * occ;
  float sky = 0.5 + 0.5 * n.y;
  vec3 col = albedo * (uAmbient * (0.8 + 0.2 * sky) + (1.0 - uAmbient) * diff);
  // gentle darkening towards the limb, like a matte sphere
  float facing = clamp(vViewN.z, 0.0, 1.0);
  col *= mix(0.82, 1.0, pow(facing, 0.35));
  col += uRim * pow(1.0 - facing, 5.0);                        // thin bright rim, like the mockup
  gl_FragColor = vec4(col, 1.0);
}`;

export default function ReliefGlobe() {
  const holder = useRef(null);

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    let disposed = false;
    let cleanup = () => {};

    import("three").then((THREE) => {
      if (disposed) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const small = Math.min(window.innerWidth, window.innerHeight) < 700 || matchMedia("(pointer: coarse)").matches;

      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
      } catch {
        return; // no WebGL: simply no globe
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 1.75));
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      // orthographic, in CSS pixels: the whole front hemisphere shows, like a photo of a globe
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5000, 5000);
      camera.position.set(0, 0, 1000);

      const hi = !small && renderer.capabilities.maxTextureSize >= 8192;
      const texSize = hi ? 8192 : 4096;
      const tex = new THREE.TextureLoader().load(hi ? globeHi : globeLo, () => el.classList.add("is-ready"));
      tex.colorSpace = THREE.NoColorSpace; // data, not colour
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

      const uniforms = {
        uTex: { value: tex },
        uTexel: { value: new THREE.Vector2(1 / texSize, 2 / texSize) },
        uDisp: { value: DISPLACE },
        uBump: { value: 3.0 },
        uLight: { value: new THREE.Vector3() },
        uLand: { value: new THREE.Color() },
        uOcean: { value: new THREE.Color() },
        uAmbient: { value: 0.4 },
        uRim: { value: new THREE.Color() },
      };
      const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG });
      const seg = small ? [400, 200] : [720, 360];
      const globe = new THREE.Mesh(new THREE.SphereGeometry(1, seg[0], seg[1]), material);
      const homeSpin = -((HOME_LON + 90) * Math.PI) / 180;
      globe.rotation.y = homeSpin;
      const pivot = new THREE.Group();
      pivot.rotation.x = HOME_TILT;
      pivot.add(globe);
      scene.add(pivot);

      const lightWorld = new THREE.Vector3(-0.62, 0.58, 0.72).normalize(); // top-left, in front
      const q = new THREE.Quaternion();

      // full-screen canvas; the sphere is placed and scaled to the LAYOUT in pixels
      const place = { x: 0, y: 0, r: 0 }; // on-screen centre and radius in CSS px
      const resize = () => {
        const w = el.clientWidth;
        const h = el.clientHeight;
        renderer.setSize(w, h, false);
        camera.left = -w / 2;
        camera.right = w / 2;
        camera.top = h / 2;
        camera.bottom = -h / 2;
        camera.updateProjectionMatrix();
        const L = w / h < 1 ? LAYOUT.tall : LAYOUT.wide;
        place.x = L.cx * w;
        place.y = L.cy * h;
        place.r = L.r * w;
        pivot.scale.setScalar(place.r);
        pivot.position.set(place.x - w / 2, -(place.y - h / 2), 0);
      };
      const ro = new ResizeObserver(resize);
      ro.observe(el);
      resize();

      // drag to turn; it eases back to the home view a few seconds after letting go
      let dragging = false;
      let lastX = 0;
      let lastY = 0;
      let velY = 0;
      let offY = 0;
      let offX = 0;
      let idleSince = 0;
      const down = (e) => {
        const b = el.getBoundingClientRect();
        if (Math.hypot(e.clientX - b.left - place.x, e.clientY - b.top - place.y) > place.r) return; // only on the globe
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        el.setPointerCapture?.(e.pointerId);
      };
      const move = (e) => {
        if (!dragging) return;
        const k = 1.6 / place.r;
        velY = (e.clientX - lastX) * k;
        offY += velY;
        offX = THREE.MathUtils.clamp(offX + (e.clientY - lastY) * k * 0.6, -0.5, 0.5);
        lastX = e.clientX;
        lastY = e.clientY;
      };
      const up = () => {
        if (dragging) idleSince = performance.now();
        dragging = false;
      };
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);

      const LIGHT = { land: new THREE.Color(1.0, 0.94, 0.94), ocean: new THREE.Color(0.9, 0.79, 0.79), rim: new THREE.Color(0.35, 0.33, 0.33) };
      const DARK = { land: new THREE.Color(0.74, 0.745, 0.75), ocean: new THREE.Color(0.075, 0.075, 0.08), rim: new THREE.Color(0.22, 0.24, 0.27) };
      let raf = 0;
      let prev = performance.now();
      const t0 = prev;
      const frame = (now) => {
        raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - prev) / 1000);
        prev = now;
        if (!dragging) {
          offY += velY;
          velY *= Math.pow(0.04, dt);
          if (now - idleSince > 2500) {
            // ease back home (choose the nearest full turn)
            offY -= Math.round(offY / (2 * Math.PI)) * 2 * Math.PI;
            offY *= Math.pow(0.35, dt);
            offX *= Math.pow(0.35, dt);
          }
        }
        const drift = reduce ? 0 : Math.sin((now - t0) / 7000) * 0.08;
        globe.rotation.y = homeSpin + offY + drift;
        pivot.rotation.x = HOME_TILT + offX;
        globe.updateWorldMatrix(true, false);
        globe.getWorldQuaternion(q).invert();
        uniforms.uLight.value.copy(lightWorld).applyQuaternion(q);
        const m = theme.mix;
        uniforms.uLand.value.copy(LIGHT.land).lerp(DARK.land, m);
        uniforms.uOcean.value.copy(LIGHT.ocean).lerp(DARK.ocean, m);
        uniforms.uRim.value.copy(LIGHT.rim).lerp(DARK.rim, m);
        uniforms.uAmbient.value = 0.4 - 0.08 * m;
        renderer.render(scene, camera);
      };
      const vis = () => {
        cancelAnimationFrame(raf);
        if (!document.hidden) {
          prev = performance.now();
          raf = requestAnimationFrame(frame);
        }
      };
      document.addEventListener("visibilitychange", vis);
      vis();

      cleanup = () => {
        cancelAnimationFrame(raf);
        document.removeEventListener("visibilitychange", vis);
        ro.disconnect();
        el.removeEventListener("pointerdown", down);
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
        globe.geometry.dispose();
        material.dispose();
        tex.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    });

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return (
<div ref={holder} className="relief-globe" aria-hidden="true" />
  );
}
