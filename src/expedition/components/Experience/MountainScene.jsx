import { useEffect, useMemo } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei/core/PerformanceMonitor";
import { NoToneMapping } from "three";
import { bakeTextures } from "../../utils/bakeTextures";
import { quality } from "../../utils/quality";
import MountainRange from "./MountainRange";
import FarRange from "./FarRange";
import { Sky, SummitPlumes, Snowfall } from "./Atmosphere";
import CameraRig from "./CameraRig";
import RenderPipeline from "./RenderPipeline";

function MountainEnvironment({ terrain, mobile, onReady }) {
  const gl = useThree((s) => s.gl);
  const textures = useMemo(() => bakeTextures(gl, terrain), [gl, terrain]);
  useEffect(() => () => textures.dispose(), [textures]);
  return (
    <>
      <CameraRig mobile={mobile} heightAt={terrain.heightAt} />
      <MountainRange textures={textures} heights={terrain.near} />
      <FarRange textures={textures} />
      <Sky noise={textures.noise} />
      <SummitPlumes noise={textures.noise} />
      <Snowfall />
      <RenderPipeline noise={textures.noise} onFirstFrame={onReady} />
    </>
  );
}

export default function MountainScene({ terrain, mobile, onReady, onLost }) {
  return (
    <div className="scene" aria-hidden="true">
      <Canvas
        flat
        dpr={[1, quality.dpr]}
        gl={{ antialias: false, alpha: true, /* the first view lets the page show through its sky */ depth: false, stencil: false, powerPreference: "high-performance", toneMapping: NoToneMapping }}
        camera={{ fov: 34, near: 0.02, far: 260 }}
        onCreated={({ gl }) => {
          gl.autoClear = false;
          gl.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); onLost?.(); });
        }}
      >
        {/* resolution follows the frame rate the device can hold */}
        <PerformanceMonitor ms={300} iterations={6} threshold={0.7} bounds={(hz) => (hz > 90 ? [50, 80] : [45, 57])} factor={1} step={0.12} onChange={({ factor }) => { quality.scale = quality.minScale + (1 - quality.minScale) * factor; }}>
          <MountainEnvironment terrain={terrain} mobile={mobile} onReady={onReady} />
        </PerformanceMonitor>
      </Canvas>
    </div>
  );
}
