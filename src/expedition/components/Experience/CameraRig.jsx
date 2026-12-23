import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Quaternion, Matrix4, Vector3 } from "three";
import { buildCameraPath, makeSample } from "./CameraPath";
import { journey } from "../../hooks/journey";
import info from "../../data/terrain.json";
import { air, night, NIGHT_SCRIM, setTimeOfDay, view } from "./uniforms";
import { reducedMotion } from "../../utils/quality";

const UP = new Vector3(0, 1, 0), FORWARD = new Vector3(0, 0, -1);

/* Flies the camera. The scroll sets journey.c; the camera follows it with a soft lag, so a
   hard flick of the wheel becomes a smooth surge and scrolling back retraces the same path. */
export default function CameraRig({ mobile, heightAt }) {
  const camera = useThree((s) => s.camera), size = useThree((s) => s.size);
  const path = useMemo(() => buildCameraPath({ mobile, heightAt }), [mobile, heightAt]);
  const s = useMemo(makeSample, []), ahead = useMemo(makeSample, []);
  const tmp = useMemo(() => ({ m: new Matrix4(), roll: new Quaternion(), side: new Vector3(), a: new Vector3(), b: new Vector3() }), []);
  const hop = useRef({ on: false, veil: 0 }), leap = reducedMotion() ? 0.3 : 2.2;
  const paper = useRef(null);
  const bank = useRef(0), pointer = useRef({ x: 0, y: 0, sx: 0, sy: 0 });

  useEffect(() => {
    if (import.meta.env.DEV) window.__path = path;
    if (reducedMotion() || !matchMedia("(hover: hover) and (pointer: fine)").matches) return undefined;
    const move = (e) => { pointer.current.x = (e.clientX / innerWidth) * 2 - 1; pointer.current.y = (e.clientY / innerHeight) * 2 - 1; journey.lastActive = performance.now(); };
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, [path]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    // the scroll leapt over a whole mountain (dragged scrollbar, End key, or reduced motion):
    // cloud closes in, the camera moves unseen, cloud clears
    const gap = Math.abs(journey.c - journey.shown);
    if (gap > leap && !journey.cut) hop.current.on = true;
    const h = hop.current;
    if (h.on) { h.veil = Math.min(1, h.veil + dt * 5); if (h.veil === 1) { h.on = false; journey.cut = true; } }
    else h.veil = Math.max(0, h.veil - dt * 1.5);
    if (journey.cut) { journey.shown = journey.c; journey.cut = false; h.on = false; }
    else if (!h.on) journey.shown += (journey.c - journey.shown) * (1 - Math.exp(-dt * 7));
    if (Math.abs(journey.c - journey.shown) > 1e-3) journey.lastActive = performance.now();

    path.sample(journey.shown, s);
    journey.flight = s.flight; journey.altitude = s.pos.y;
    camera.position.copy(s.pos);

    // lean gently into turns
    path.sample(journey.shown + 0.06, ahead);
    tmp.a.copy(s.look).sub(s.pos).setY(0).normalize(); tmp.b.copy(ahead.look).sub(ahead.pos).setY(0).normalize();
    const turn = tmp.a.x * tmp.b.z - tmp.a.z * tmp.b.x;
    bank.current += (Math.max(-1, Math.min(1, turn * 3)) * 0.09 * s.flight - bank.current) * (1 - Math.exp(-dt * 3));

    tmp.m.lookAt(s.pos, s.look, UP);
    camera.quaternion.setFromRotationMatrix(tmp.m).multiply(tmp.roll.setFromAxisAngle(FORWARD, bank.current));

    const p = pointer.current, k = 1 - Math.exp(-dt * 2.5);
    p.sx += (p.x - p.sx) * k; p.sy += (p.y - p.sy) * k;
    camera.position.add(tmp.side.set(p.sx * 0.10, -p.sy * 0.05, 0).applyQuaternion(camera.quaternion));

    camera.fov = s.fov; camera.near = 0.02; camera.far = 260; camera.aspect = size.width / size.height;
    // slide the picture inside the frame instead of turning away from the mountain
    camera.setViewOffset(size.width, size.height, (-s.shift[0] * size.width) / 2, (s.shift[1] * size.height) / 2, size.width, size.height);
    camera.updateMatrixWorld();

    setTimeOfDay(s.gold);
    air.uPaper.value = s.paper; if (s.paper) air.uPaperFrom.value = s.pos.distanceTo(tmp.a.fromArray(info.peaks.summit)) + 1.4;
    if (s.paper > 0.2 !== paper.current) document.documentElement.toggleAttribute("data-paper", (paper.current = s.paper > 0.2)); // dark or light interface (expedition.css)
    view.uCover.value = s.cover; view.uScrim.value.fromArray(s.shade); view.uScrim.value.w += NIGHT_SCRIM * night.mix;
    view.uVeil.value = Math.max(journey.veil, h.veil * h.veil * (3 - 2 * h.veil)); view.uFade.value = journey.fade;
  }, -1);
  return null;
}
