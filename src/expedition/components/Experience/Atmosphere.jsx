import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SKY_VERT, SKY_FRAG } from "../../shaders/terrain";
import { PLUME_VERT, PLUME_FRAG } from "../../shaders/clouds";
import info from "../../data/terrain.json";
import { quality } from "../../utils/quality";
import { journey } from "../../hooks/journey";
import { air } from "./uniforms";

/** Sky, sun and high cirrus: a triangle behind everything. */
export function Sky({ noise }) {
  const mesh = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, depthWrite: false, uniforms: { ...air, uNoise: { value: noise }, uInvViewProj: { value: new THREE.Matrix4() } } }));
    m.frustumCulled = false; m.renderOrder = 10; // after the land, so only visible sky is shaded
    m.onBeforeRender = (_, __, cam) => m.material.uniforms.uInvViewProj.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    return m;
  }, [noise]);
  useEffect(() => () => { mesh.geometry.dispose(); mesh.material.dispose(); }, [mesh]);
  return <primitive object={mesh} />;
}

/** Snow blown off the high summits by the jet stream (instanced: one draw call). */
export function SummitPlumes({ noise }) {
  const mesh = useMemo(() => {
    const plane = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", plane.attributes.position); g.setAttribute("uv", plane.attributes.uv); g.setIndex(plane.index);
    const list = [["summit", 5.2], ["expedition", 2.6], ["achievements", 2.6], ["beyond", 3.2]];
    g.setAttribute("aPeak", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(([id, len]) => [...info.peaks[id], len])), 4));
    g.instanceCount = list.length;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PLUME_VERT, fragmentShader: PLUME_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...air, uNoise: { value: noise } } }));
    m.frustumCulled = false; m.renderOrder = 20;
    return m;
  }, [noise]);
  useEffect(() => () => { mesh.geometry.dispose(); mesh.material.dispose(); }, [mesh]);
  return <primitive object={mesh} />;
}

/** Snow crystals close to the lens; they give the flight its sense of speed. */
export function Snowfall() {
  const points = useMemo(() => {
    const n = quality.flakes, a = new Float32Array(n * 3).map(() => Math.random()), g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(a, 3));
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, transparent: true, depthWrite: false,
      uniforms: { uTime: air.uTime, uSunColor: air.uSunColor, uAlpha: { value: 0 }, uPx: { value: 1 } },
      vertexShader: `uniform float uTime, uPx; out float vA;
        void main() { const float B = 0.6; // km: a box of air that wraps around the camera
          vec3 p = position * B + vec3(uTime * 0.030, -uTime * 0.008, uTime * 0.012 * (0.5 + position.y));
          p = mod(p - cameraPosition, B) - B * 0.5; vec4 v = viewMatrix * vec4(p + cameraPosition, 1.0);
          float d = length(p); vA = smoothstep(B * 0.5, B * 0.2, d) * smoothstep(0.015, 0.05, d);
          gl_Position = projectionMatrix * v; gl_PointSize = clamp(uPx * 0.16 * (0.5 + position.x) / -v.z, 1.0, 5.0 * uPx); }`,
      fragmentShader: `precision highp float; uniform vec3 uSunColor; uniform float uAlpha; in float vA; out vec4 o;
        void main() { float r = length(gl_PointCoord - 0.5); o = vec4(uSunColor * 0.4 + 0.25, smoothstep(0.5, 0.1, r) * vA * uAlpha); }`,
    });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 30;
    return p;
  }, []);
  useEffect(() => () => { points.geometry.dispose(); points.material.dispose(); }, [points]);
  useFrame(({ viewport }) => { points.material.uniforms.uAlpha.value = 0.32 + 0.5 * (journey.flight ?? 0); points.material.uniforms.uPx.value = viewport.dpr; });
  return <primitive object={points} />;
}
