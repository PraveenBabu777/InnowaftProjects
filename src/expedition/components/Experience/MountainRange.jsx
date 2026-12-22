import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { TERRAIN_VERT, TERRAIN_FRAG } from "../../shaders/terrain";
import { quality } from "../../utils/quality";
import { air } from "./uniforms";

/* The land the camera flies through: 16 × 16 tiles, each drawn at one of four levels of detail
   by its distance, instanced per level (four draw calls), and culled against the view. */
const TILES = 16, SEGMENTS = [128, 64, 32, 16];

function tileGeometry(seg) {
  const w = seg + 3, pos = new Float32Array(w * w * 3), idx = [];
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const k = (j * w + i) * 3, skirt = i === 0 || j === 0 || i === w - 1 || j === w - 1;
    pos[k] = Math.min(1, Math.max(0, (i - 1) / seg)); pos[k + 1] = Math.min(1, Math.max(0, (j - 1) / seg)); pos[k + 2] = skirt ? 1 : 0;
  }
  for (let j = 0; j < w - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
export function terrainMaterial(tex, detail, scale, drop) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: TERRAIN_VERT, fragmentShader: TERRAIN_FRAG, defines: { DETAIL: scale < 1 ? 2 : quality.detail },
    uniforms: { ...air, uHeight: { value: tex.height }, uMap: { value: tex.map }, uDetail: { value: detail }, uN: { value: tex.n }, uSize: { value: tex.size }, uDetailScale: { value: scale }, uDrop: { value: drop } },
  });
}

export default function MountainRange({ textures, heights }) {
  const { group, tiles, levels, material } = useMemo(() => {
    const material = terrainMaterial(textures.near, textures.detail, 1, 0);
    const group = new THREE.Group();
    const levels = SEGMENTS.map((s) => {
      const g = tileGeometry(s), a = new THREE.InstancedBufferAttribute(new Float32Array(TILES * TILES * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aChunk", a); g.instanceCount = 0;
      const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; group.add(mesh);
      return { g, a, mesh, n: 0 };
    });
    const { h, n, size } = heights, step = n / TILES, ts = size / TILES, tiles = [];
    for (let j = 0; j < TILES; j++) for (let i = 0; i < TILES; i++) {
      let top = 0;
      for (let y = 0; y < step; y += 2) for (let x = 0; x < step; x += 2) top = Math.max(top, h[(j * step + y) * n + i * step + x]);
      const x = -size / 2 + i * ts, z = -size / 2 + j * ts;
      tiles.push({ x, z, size: ts, box: new THREE.Box3(new THREE.Vector3(x, -0.3, z), new THREE.Vector3(x + ts, top + 0.1, z + ts)) });
    }
    return { group, tiles, levels, material };
  }, [textures, heights]);

  useEffect(() => () => { levels.forEach((l) => l.g.dispose()); material.dispose(); }, [levels, material]);

  const tmp = useMemo(() => ({ f: new THREE.Frustum(), m: new THREE.Matrix4() }), []);
  useFrame(({ camera }) => {
    tmp.f.setFromProjectionMatrix(tmp.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const l of levels) l.n = 0;
    for (const t of tiles) {
      if (!tmp.f.intersectsBox(t.box)) continue;
      const d = t.box.distanceToPoint(camera.position), [a, b, c] = quality.lod;
      const l = levels[d < a ? 0 : d < b ? 1 : d < c ? 2 : 3];
      l.a.setXYZW(l.n++, t.x, t.z, t.size, 0);
    }
    for (const l of levels) { l.g.instanceCount = l.n; l.mesh.visible = l.n > 0; if (l.n) l.a.needsUpdate = true; }
  }, 0.5);
  return <primitive object={group} />;
}
