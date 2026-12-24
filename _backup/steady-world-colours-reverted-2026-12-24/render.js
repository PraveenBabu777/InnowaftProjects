/* How the worlds are drawn: the scene goes into an off-screen picture, corners and contacts are
   darkened from its depth (ambient occlusion, half resolution), and the two are put together.
   That soft darkening is what makes the plaster read as a model. */
import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { HAZE, SHADE } from "./kit";

const vertexShader = "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }";

export function createRenderer(gl, low, haze) {
  const size = new THREE.Vector2(), depth = new THREE.DepthTexture(1, 1, THREE.FloatType);
  const view = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: depth });
  const occ = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const flat = { depthTest: false, depthWrite: false, toneMapped: false, vertexShader };
  const ao = new FullScreenQuad(new THREE.ShaderMaterial({ ...flat, defines: { N: low ? 10 : 18 },
    uniforms: { tDepth: { value: depth }, uInv: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() }, uScale: { value: 1 }, uAspect: { value: 1 } },
    fragmentShader: `uniform sampler2D tDepth; uniform mat4 uInv; uniform vec2 uPx; uniform float uScale, uAspect; varying vec2 v;
      const float R = 1.5;
      // always at the middle of a pixel: depth read between two would band the floor
      vec3 at(vec2 p){ vec2 s = uPx * .5; p = (floor(p / s + .01) + .5) * s; vec4 q = uInv * vec4(vec3(p, texture2D(tDepth, p).r) * 2. - 1., 1.); return q.xyz / q.w; }
      void main(){
        vec3 P = at(v), l = P - at(v - vec2(uPx.x, 0.)), r = at(v + vec2(uPx.x, 0.)) - P, d = P - at(v - vec2(0., uPx.y)), u = at(v + vec2(0., uPx.y)) - P;
        vec3 n = normalize(cross(v.x + uPx.x > 1. || (v.x > uPx.x && abs(l.z) < abs(r.z)) ? l : r, v.y + uPx.y > 1. || (v.y > uPx.y && abs(d.z) < abs(u.z)) ? d : u));
        vec2 c = mod(gl_FragCoord.xy, 4.); float turn = (floor(c.x) * 4. + mod(floor(c.y) * 7. + floor(c.x) * 3., 4.) * 4. / 4. + .5) / 16. * 6.2832, sum = 0.;
        float reach = R * uScale / -P.z;
        for (int i = 0; i < N; i++) {
          float k = (float(i) + .5) / float(N), a = turn + k * 6.2832 * 5.; vec2 o = vec2(cos(a) / uAspect, sin(a)) * reach * k;
          vec3 w = at(v + o) - P; float vv = dot(w, w), f = max(1. - vv / (R * R), 0.);
          sum += f * f * max(dot(w, n) - .03, 0.) / (vv + .03);
        }
        gl_FragColor = vec4(clamp(1. - sum * 1.15 / float(N) * R, 0., 1.), -P.z, 0., 1.);
      }`,
  }));
  const out = new FullScreenQuad(new THREE.ShaderMaterial({ ...flat,
    uniforms: { tView: { value: view.texture }, tAO: { value: occ.texture }, tDepth: { value: depth }, uInv: ao.material.uniforms.uInv, uCell: { value: new THREE.Vector2() }, uShade: { value: new THREE.Color(SHADE) }, uCamera: { value: new THREE.Matrix4() }, uAmount: { value: 1 }, ...haze },
    fragmentShader: `uniform sampler2D tView, tAO, tDepth; uniform mat4 uInv; uniform mat4 uCamera; uniform vec2 uCell; uniform vec3 uShade; uniform float uAmount; varying vec2 v;
      ${HAZE}
      void main(){
        vec4 q = uInv * vec4(vec3(v, texture2D(tDepth, v).r) * 2. - 1., 1.); float z = -q.z / q.w, sum = 0., all = 1e-4;
        for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) { vec2 s = texture2D(tAO, v + (vec2(i, j) - 1.5) * uCell).rg; float w = exp(-max(abs(s.y - z) - .08, 0.) * 3.) + 1e-4; sum += s.x * w; all += w; }
        float a = 1. - (1. - sum / all) * uAmount * (1. - hazeOf((uCamera * vec4(q.xyz / q.w, 1.)).xyz)) * step(z, 140.);
        vec3 c = texture2D(tView, v).rgb; c *= mix(uShade, vec3(1.), clamp(a, 0., 1.));
        gl_FragColor = vec4(min(c, 1.), 1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.; // no banding on the pale floor
      }`,
  }));
  return {
    resize() { gl.getDrawingBufferSize(size); view.setSize(size.x, size.y); const w = Math.ceil(size.x / 2), h = Math.ceil(size.y / 2); occ.setSize(w, h); ao.material.uniforms.uPx.value.set(2 / size.x, 2 / size.y); out.material.uniforms.uCell.value.set(1 / w, 1 / h); ao.material.uniforms.uAspect.value = size.x / size.y; },
    render(scene, camera, amount) {
      const A = ao.material.uniforms, B = out.material.uniforms; A.uInv.value.copy(camera.projectionMatrixInverse); A.uScale.value = camera.projectionMatrix.elements[5] / 2; B.uCamera.value.copy(camera.matrixWorld); B.uAmount.value = amount;
      gl.setRenderTarget(view); gl.render(scene, camera); gl.setRenderTarget(occ); ao.render(gl); gl.setRenderTarget(null); out.render(gl);
    },
    dispose() { view.dispose(); occ.dispose(); depth.dispose(); for (const q of [ao, out]) { q.material.dispose(); q.dispose(); } },
  };
}
