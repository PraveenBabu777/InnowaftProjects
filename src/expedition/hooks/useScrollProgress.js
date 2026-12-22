import { useEffect } from "react";
import gsap from "gsap";
import { journey } from "./journey";
import { buildCameraPath } from "../components/Experience/CameraPath";

const MAX = buildCameraPath({ mobile: false }).max;
/** Overall journey progress, 0…1, on every frame it changes. Writes to the DOM, never to state. */
export function useScrollProgress(callback) {
  useEffect(() => {
    let last = -1;
    const tick = () => {
      const p = Math.min(1, Math.max(0, journey.c / MAX));
      if (Math.abs(p - last) > 1e-4) callback((last = p));
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [callback]);
}
