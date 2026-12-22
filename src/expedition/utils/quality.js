/* Quality tiers. Picked once from the device; the pixel ratio then adapts while running
   (PerformanceMonitor in MountainScene). Desktop is "high"; phones and tablets are "low". */
export const FLOW_QUERY = "(max-width: 999px), (max-height: 599px)"; // small screens: content flows, own camera path

const TIERS = {
  high: { dpr: 1.5, minScale: 0.6, samples: 4, cloudScale: 0.5, cloudSteps: 60, lod: [9, 16, 28], farSegments: 384, heights: 1, flakes: 700, detail: 3 },
  low: { dpr: 1.25, minScale: 0.55, samples: 2, cloudScale: 0.36, cloudSteps: 30, lod: [3.5, 9, 18], farSegments: 160, heights: 2, flakes: 220, detail: 2 },
};

function pick() {
  const forced = new URLSearchParams(location.search).get("quality");
  if (TIERS[forced]) return forced;
  const touch = matchMedia("(hover: none) and (pointer: coarse)").matches;
  return touch || (navigator.hardwareConcurrency ?? 8) <= 4 ? "low" : "high";
}
export const tier = pick();
export const quality = { ...TIERS[tier], scale: 1 }; // `scale` is the live, adaptive part

// ?motion=reduce shows the calm version without changing system settings
export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches || new URLSearchParams(location.search).get("motion") === "reduce";

export function canRun() {
  if (new URLSearchParams(location.search).has("nowebgl")) return false;
  if (typeof DecompressionStream === "undefined") return false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    const ok = !!gl?.getExtension("EXT_color_buffer_float");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return ok;
  } catch {
    return false;
  }
}
