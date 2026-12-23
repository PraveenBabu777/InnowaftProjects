import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { FULLSCREEN } from "../../shaders/common";
import { CLOUD_FRAG, COMPOSITE_FRAG, ERASE_FRAG } from "../../shaders/clouds";
import { quality } from "../../utils/quality";
import { journey } from "../../hooks/journey";
import { themePreview } from "../../../theme/theme";
import { air, inLight, view } from "./uniforms";

/* land and sky (with depth) → cloud volume, low resolution → final picture.
   While the site's theme smoke is on screen (theme/theme.js: toggle hover, and the switch on
   touch screens) the same view is drawn a second time in the other theme's light, over the
   first and only where the smoke is. */
export default function RenderPipeline({ noise, onFirstFrame }) {
  const gl = useThree((s) => s.gl);
  const pipe = useMemo(() => {
    const scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: quality.samples, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    const cloud = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    const invProj = { value: new THREE.Matrix4() };
    const quad = (fragmentShader, uniforms, defines = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FULLSCREEN, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false }));
    const clouds = quad(CLOUD_FRAG, { ...air, uCover: view.uCover, tDepth: { value: scene.depthTexture }, uNoise: { value: noise }, uInvProj: invProj, uCamWorld: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() } }, { STEPS: quality.cloudSteps, STRIDE: (60 / quality.cloudSteps).toFixed(2) });
    const picture = { ...view, uTime: air.uTime, uPaper: air.uPaper, uInvProj: invProj, tScene: { value: scene.texture }, tDepth: { value: scene.depthTexture }, tCloud: { value: cloud.texture } };
    const final = quad(COMPOSITE_FRAG, picture);
    const smoke = { value: null }, over = quad(COMPOSITE_FRAG, { ...picture, tSmoke: smoke }, { SMOKE: 1 });
    // over a see-through sky (the hero) the old picture has to be taken away first, then the new one added
    const erase = quad(ERASE_FRAG, { tSmoke: smoke });
    Object.assign(erase.material, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    Object.assign(over.material, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    return { scene, cloud, clouds, final, erase, over, smoke, invProj };
  }, [noise]);
  useEffect(() => () => { pipe.scene.depthTexture.dispose(); pipe.scene.dispose(); pipe.cloud.dispose(); pipe.smoke.value?.dispose(); for (const q of [pipe.clouds, pipe.final, pipe.erase, pipe.over]) { q.material.dispose(); q.dispose(); } }, [pipe]);

  const state = useRef({ frame: 0, drawn: 0, w: 0, h: 0, smoke: -1 });
  useFrame(({ scene, camera, size, viewport }, delta) => {
    const s = state.current, now = performance.now();
    air.uTime.value += Math.min(delta, 0.1);
    // nobody is scrolling: only clouds move, so half the frame rate is plenty
    if (++s.frame % 2 && !themePreview.on && now - journey.lastActive > 2500 && s.drawn > 30) return;

    const k = Math.min(viewport.dpr, quality.dpr) * quality.scale;
    const w = Math.max(2, Math.round(size.width * k)), h = Math.max(2, Math.round(size.height * k));
    if (w !== s.w || h !== s.h) {
      s.w = w; s.h = h;
      pipe.scene.setSize(w, h);
      const cw = Math.ceil(w * quality.cloudScale), ch = Math.ceil(h * quality.cloudScale);
      pipe.cloud.setSize(cw, ch); view.uCloudSize.value.set(cw, ch);
    }
    pipe.invProj.value.copy(camera.projectionMatrixInverse);
    pipe.clouds.material.uniforms.uCamWorld.value.copy(camera.matrixWorld);
    pipe.clouds.material.uniforms.uCam.value.copy(camera.position);
    const draw = (last) => {
      gl.setRenderTarget(pipe.scene); gl.clear(); gl.render(scene, camera);
      gl.setRenderTarget(pipe.cloud); pipe.clouds.render(gl);
      gl.setRenderTarget(null); last.render(gl);
    };
    draw(pipe.final);
    const map = themePreview.on && themePreview.canvas;
    if (map) {
      if (pipe.smoke.value?.image !== map) {
        pipe.smoke.value?.dispose();
        const t = (pipe.smoke.value = new THREE.CanvasTexture(map));
        t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
      } else if (s.smoke !== themePreview.version) pipe.smoke.value.needsUpdate = true;
      s.smoke = themePreview.version;
      // only the top-right part the smoke can have reached (a few pixels more for the filters)
      const reach = map.reach ?? { x: 1, y: 1 }, targets = [pipe.scene, pipe.cloud];
      for (const t of targets) {
        const rw = Math.min(t.width, Math.ceil(t.width * reach.x) + 4), rh = Math.min(t.height, Math.ceil(t.height * reach.y) + 4);
        t.scissor.set(t.width - rw, t.height - rh, rw, rh); t.scissorTest = true;
      }
      gl.setRenderTarget(null); pipe.erase.render(gl);
      inLight(themePreview.mix, () => draw(pipe.over));
      for (const t of targets) { t.scissor.set(0, 0, t.width, t.height); t.scissorTest = false; }
    }
    if (++s.drawn === 3) onFirstFrame?.();
  }, 1);
  return null;
}
