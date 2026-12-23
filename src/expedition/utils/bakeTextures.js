import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { FULLSCREEN } from "../shaders/common";
import { NORMAL_BAKE, DETAIL_BAKE, CLOUD_BAKE } from "../shaders/bakes";

const pass = (fragmentShader, uniforms = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FULLSCREEN, fragmentShader, uniforms, depthTest: false, depthWrite: false });

function draw(gl, material, target, layer) {
  const q = new FullScreenQuad(material);
  gl.setRenderTarget(target, layer);
  q.render(gl);
  gl.setRenderTarget(null);
  q.dispose();
}

/** Everything the scene samples, made once on the GPU from the downloaded heights. */
export function bakeTextures(gl, terrain) {
  const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
  const land = (t) => {
    const height = new THREE.DataTexture(t.h, t.n, t.n, THREE.RedFormat, THREE.FloatType);
    height.needsUpdate = true;
    const light = new THREE.DataTexture(t.light, t.lightN, t.lightN, THREE.RGBAFormat);
    light.minFilter = light.magFilter = THREE.LinearFilter; light.needsUpdate = true;
    const map = new THREE.WebGLRenderTarget(t.n, t.n, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: aniso, depthBuffer: false });
    const m = pass(NORMAL_BAKE, { uHeight: { value: height }, uLight: { value: light }, uN: { value: t.n }, uSize: { value: t.size } });
    draw(gl, m, map); m.dispose(); light.dispose();
    return { height, map: map.texture, n: t.n, size: t.size, dispose() { height.dispose(); map.dispose(); } };
  };
  const detail = new THREE.WebGLRenderTarget(1024, 1024, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: aniso, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false });
  const dm = pass(DETAIL_BAKE); draw(gl, dm, detail); dm.dispose();

  const N = 64, noise = new THREE.WebGL3DRenderTarget(N, N, N, { depthBuffer: false });
  noise.texture.minFilter = noise.texture.magFilter = THREE.LinearFilter;
  noise.texture.wrapS = noise.texture.wrapT = noise.texture.wrapR = THREE.RepeatWrapping;
  const cm = pass(CLOUD_BAKE, { uSlice: { value: 0 } });
  for (let i = 0; i < N; i++) { cm.uniforms.uSlice.value = (i + 0.5) / N; draw(gl, cm, noise, i); }
  cm.dispose();

  const near = land(terrain.near), far = land(terrain.far);
  return { near, far, detail: detail.texture, noise: noise.texture, dispose() { near.dispose(); far.dispose(); detail.dispose(); noise.dispose(); } };
}
