import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { onThemeChange, theme, themePreview } from "../../theme/theme";
import { onOutroChange, workReveal } from "../HomeScreen/homeOutro";
import { book, onBookChange } from "./bookState";
import { createBook } from "./createBook";

/* The 3D stage. It draws only when something changed: the scroll, the theme, the size, a page that
   has just been printed. Standing still costs nothing. */
const FOV = 27, DARK_START = 0.62;
const coarse = () => matchMedia("(hover: none) and (pointer: coarse)").matches || innerWidth < 760;
const ease = (v) => { const t = Math.min(1, Math.max(0, v)); return 1 - (1 - t) ** 3; };

function Stage({ onReady }) {
  const gl = useThree((s) => s.gl), invalidate = useThree((s) => s.invalidate), [rig, setRig] = useState(null);
  useEffect(() => {
    const low = coarse();
    const r = createBook(gl, { pageWidth: low ? 896 : 1280, jacketWidth: low ? 1792 : 3072, shadowMap: low ? 1024 : 2048, lamps: low ? 2 : 4, onDrawn: (what) => { if (what === "cover") r.ready = true; invalidate(); } });
    setRig(r);
    return () => r.dispose();
  }, [gl, invalidate]);
  return rig && <Studio key={rig.scene.uuid} rig={rig} onReady={onReady} />;
}

function Studio({ rig, onReady }) {
  const gl = useThree((s) => s.gl), camera = useThree((s) => s.camera), invalidate = useThree((s) => s.invalidate), setDpr = useThree((s) => s.setDpr);
  // the theme toggle's smoke: the same view in the other theme, only where the smoke is (theme.js)
  const smoke = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    const quad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tView: { value: target.texture }, tSmoke: { value: null } }, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: "uniform sampler2D tView, tSmoke; varying vec2 v; void main(){ gl_FragColor = vec4(texture2D(tView, v).rgb, texture2D(tSmoke, v).a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
    }));
    return { target, quad, map: null, version: -1 };
  }, []);

  const render = useRef(() => {});
  if (import.meta.env.DEV) window.__bookRig = { gl, camera, rig, render };
  useEffect(() => {
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.shadowMap.autoUpdate = false;
    gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1;
    const size = new THREE.Vector2();
    render.current = () => {
      const enter = workReveal(); if (enter <= 0) return;
      if (rig.pose(book) || rig.fresh !== false) { gl.shadowMap.needsUpdate = true; rig.fresh = false; }
      // camera: fit the area it is told to look at, from the direction it is told to look from
      const v = book.view, near = 1 - ease(enter), el = v.el - near * 0.1, tan = Math.tan(((FOV / 2) * Math.PI) / 180);
      const d = Math.max(v.w / 2 / (tan * camera.aspect), (v.h * Math.sin(el)) / 2 / tan) + (v.h / 2) * Math.cos(el);
      const dist = d * (1 + near * 0.22);
      camera.position.set(v.x + dist * Math.sin(v.az) * Math.cos(el), v.y + dist * Math.sin(el), v.z + dist * Math.cos(v.az) * Math.cos(el));
      camera.lookAt(v.x, v.y, v.z);
      gl.getSize(size); camera.setViewOffset(size.x, size.y, 0, book.shift * size.y, size.x, size.y);
      rig.scene.fog.near = dist * 1.12; rig.scene.fog.far = dist * 2.6;
      gl.toneMappingExposure = DARK_START + (1 - DARK_START) * ease(enter * 1.2); // the lamps come up as the visitor arrives
      gl.setRenderTarget(null); gl.render(rig.scene, camera);
      if (!themePreview.on || !themePreview.canvas) return;
      if (smoke.map?.image !== themePreview.canvas) { smoke.map?.dispose(); smoke.map = new THREE.CanvasTexture(themePreview.canvas); smoke.quad.material.uniforms.tSmoke.value = smoke.map; }
      if (smoke.version !== themePreview.version) { smoke.map.needsUpdate = true; smoke.version = themePreview.version; }
      const now = rig.look; gl.getDrawingBufferSize(size); smoke.target.setSize(size.x, size.y);
      rig.setLook(themePreview.target); gl.setRenderTarget(smoke.target); gl.render(rig.scene, camera); gl.setRenderTarget(null); rig.setLook(now);
      const clear = gl.autoClear; gl.autoClear = false; smoke.quad.render(gl); gl.autoClear = clear;
    };
  }, [gl, camera, rig, smoke]);

  /* resolution: sharp when still; when the display really misses frames it drops while the pages move */
  const speed = useRef({ scale: 1, slow: 0, fast: 0, moving: false, timer: 0 });
  const size = useThree((s) => s.size);
  const best = Math.min(coarse() ? 1.75 : 2, window.devicePixelRatio || 1, Math.sqrt(5.2e6 / Math.max(1, size.width * size.height)));
  useEffect(() => { setDpr(best); invalidate(); }, [best, setDpr, invalidate, size]);

  useFrame(() => {
    const s = speed.current, drawnAt = document.timeline.currentTime;
    if (rig.printed) requestAnimationFrame((next) => { // how long the screen waited for this picture
      if (next - drawnAt > 24) { s.slow++; s.fast = 0; } else if (++s.fast % 12 === 0) s.slow = 0;
      if (s.slow > 6 && s.scale > 0.5) { s.scale = Math.max(0.5, s.scale - 0.17); s.slow = 0; if (s.moving) setDpr(best * s.scale); }
      if (s.fast > 150 && s.scale < 1) { s.scale = Math.min(1, s.scale + 0.17); s.fast = 0; }
    });
    const v = book.view, pose = `${workReveal()}|${book.cover}|${book.turns.map((t) => t.p)}|${v.az}|${v.el}|${v.w}`, moved = pose !== s.pose; s.pose = pose;
    if (s.scale < 1 && moved) {
      if (!s.moving) { s.moving = true; setDpr(best * s.scale); }
      clearTimeout(s.timer); s.timer = setTimeout(() => { s.moving = false; setDpr(best); invalidate(); }, 260);
    }
    render.current();
    if (rig.ready && !rig.told) { rig.told = true; onReady(); }
    if (themePreview.on) invalidate();
  }, 1);

  useEffect(() => {
    rig.setLook(theme.current); if (!rig.started) { rig.started = true; rig.printAll().then(() => { rig.printed = true; }); }
    const offs = [
      onBookChange(invalidate), onOutroChange(invalidate),
      onThemeChange((t, why) => { if (why !== "preview") { rig.setLook(t.current); render.current(); } invalidate(); }), // drawn at once: the theme switch takes a picture of the page
    ];
    invalidate();
    const timer = speed.current;
    return () => { offs.forEach((f) => f()); clearTimeout(timer.timer); };
  }, [rig, invalidate]);
  useEffect(() => () => { smoke.target.dispose(); smoke.map?.dispose(); smoke.quad.material.dispose(); smoke.quad.dispose(); }, [smoke]);
  return null;
}

// memo: React re-renders the section on every new spread, and the canvas would fall back to its first resolution
export default memo(function BookStage({ onReady, onLost }) {
  return (
    <Canvas frameloop="demand" dpr={1} gl={{ antialias: true, powerPreference: "high-performance" }} camera={{ fov: FOV, near: 0.5, far: 60 }} resize={{ scroll: false }}
      onCreated={({ gl }) => gl.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); onLost(); })}>
      <Stage onReady={onReady} />
    </Canvas>
  );
});
