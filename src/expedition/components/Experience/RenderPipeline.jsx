import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { FULLSCREEN } from "../../shaders/common";
import { CLOUD_FRAG, COMPOSITE_FRAG } from "../../shaders/clouds";
import { quality } from "../../utils/quality";
import { journey } from "../../hooks/journey";
import { air, view } from "./uniforms";

/* land and sky (with depth) → cloud volume, low resolution → final picture */
export default function RenderPipeline({ noise, onFirstFrame }) {
  const gl = useThree((s) => s.gl);
  const pipe = useMemo(() => {
    const scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: quality.samples, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    const cloud = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    const invProj = { value: new THREE.Matrix4() };
    const quad = (fragmentShader, uniforms, defines = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FULLSCREEN, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false }));
    const clouds = quad(CLOUD_FRAG, { ...air, uCover: view.uCover, tDepth: { value: scene.depthTexture }, uNoise: { value: noise }, uInvProj: invProj, uCamWorld: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() } }, { STEPS: quality.cloudSteps, STRIDE: (60 / quality.cloudSteps).toFixed(2) });
    const final = quad(COMPOSITE_FRAG, { ...view, uTime: air.uTime, uInvProj: invProj, tScene: { value: scene.texture }, tDepth: { value: scene.depthTexture }, tCloud: { value: cloud.texture } });
    return { scene, cloud, clouds, final, invProj };
  }, [noise]);
  useEffect(() => () => { pipe.scene.depthTexture.dispose(); pipe.scene.dispose(); pipe.cloud.dispose(); for (const q of [pipe.clouds, pipe.final]) { q.material.dispose(); q.dispose(); } }, [pipe]);

  const state = useRef({ frame: 0, drawn: 0, w: 0, h: 0 });
  useFrame(({ scene, camera, size, viewport }, delta) => {
    const s = state.current, now = performance.now();
    air.uTime.value += Math.min(delta, 0.1);
    // nobody is scrolling: only clouds move, so half the frame rate is plenty
    if (++s.frame % 2 && now - journey.lastActive > 2500 && s.drawn > 30) return;

    const k = Math.min(viewport.dpr, quality.dpr) * quality.scale;
    const w = Math.max(2, Math.round(size.width * k)), h = Math.max(2, Math.round(size.height * k));
    if (w !== s.w || h !== s.h) {
      s.w = w; s.h = h;
      pipe.scene.setSize(w, h);
      const cw = Math.ceil(w * quality.cloudScale), ch = Math.ceil(h * quality.cloudScale);
      pipe.cloud.setSize(cw, ch); view.uCloudSize.value.set(cw, ch);
    }
    gl.setRenderTarget(pipe.scene); gl.clear(); gl.render(scene, camera);
    pipe.invProj.value.copy(camera.projectionMatrixInverse);
    pipe.clouds.material.uniforms.uCamWorld.value.copy(camera.matrixWorld);
    pipe.clouds.material.uniforms.uCam.value.copy(camera.position);
    gl.setRenderTarget(pipe.cloud); pipe.clouds.render(gl);
    gl.setRenderTarget(null); pipe.final.render(gl);
    if (++s.drawn === 3) onFirstFrame?.();
  }, 1);
  return null;
}
