import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { quality } from "../../utils/quality";
import { terrainMaterial } from "./MountainRange";

/* 240 km of ranges out to the horizon, in one draw call. */
export default function FarRange({ textures }) {
  const mesh = useMemo(() => {
    const plane = new THREE.PlaneGeometry(1, 1, quality.farSegments, quality.farSegments), p = plane.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + 0.5, 0.5 - p.getY(i), 0);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", p); g.setIndex(plane.index); g.instanceCount = 1;
    const s = textures.far.size;
    g.setAttribute("aChunk", new THREE.InstancedBufferAttribute(new Float32Array([-s / 2, -s / 2, s, 0]), 4));
    const m = new THREE.Mesh(g, terrainMaterial(textures.far, textures.detail, 0.3, 0.12));
    m.frustumCulled = false;
    return m;
  }, [textures]);
  useEffect(() => () => { mesh.geometry.dispose(); mesh.material.dispose(); }, [mesh]);
  return <primitive object={mesh} />;
}
