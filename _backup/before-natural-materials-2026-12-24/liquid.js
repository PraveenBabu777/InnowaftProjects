/* A click on the leading red cube turns it into a bubble of liquid paint, which then draws itself together into the
   same cube again. Only the shape is touched, and only while it lasts: the cube keeps its material (so its red), and
   stage.js goes on moving it along its path as if nothing had happened; the bubble rides on it. The shape is worked
   out per vertex around wherever the cube is, driven by springs, so another click half-way never jumps. */
import * as THREE from "three";
import { clamp01, mix, smooth, softBox } from "./kit";

const HOLD = 1.5; // seconds before it draws together again
const SWELL = 6.8, WOBBLE = 0.5; // spring out: speed, and damping (below 1: it swings past a little)
const SHRINK = 4.8; // spring back, critically damped: it arrives without swinging past
const WIDE = 3.5, SHARE = 0.17; // radius: times the cube's size, at most this share of half the view's height
const FINE = 28; // rows of vertices along an edge of the cube
const NEAR = { mouse: 14, touch: 26 }, STILL = 6; // px around the small moving cube that still count as on it; px the pointer may move in a click

/* slow swells running over the skin in different directions: [direction × how many, speed, height] */
const SWELLS = [[[2.1, 0.8, -0.9], 1.7, 0.34], [[-1.2, 2.6, 1.4], -1.5, 0.34], [[2.0, -2.4, 2.6], 2.1, 0.3], [[-4.0, 1.9, 2.4], 2.4, 0.2], [[2.9, 4.1, -2.8], -2.9, 0.15]];

export function createLiquid(canvas, camera, grab, cube, always) {
  const solid = cube.geometry, soft = softBox(1, 1, 1, 0.09, [FINE, FINE, FINE]); // the same rounded cube, with enough points to flow
  const pos = soft.attributes.position, n = pos.count, rest = pos.array.slice(); pos.setUsage(THREE.DynamicDrawUsage); soft.attributes.normal.setUsage(THREE.DynamicDrawUsage);
  const id = solid.attributes.aGrab.array[0]; always({ geometry: soft }); soft.setAttribute("aGrab", new THREE.BufferAttribute(new Float32Array(n).fill(id), 1)); soft.boundingSphere = new THREE.Sphere();

  let on = false, size = 0, speed = 0, held = 0, t = 0, since = 0; // size: 0 the cube … 1 the full bubble
  const tail = new THREE.Vector3(), last = new THREE.Vector3(), away = new THREE.Vector3(), hit = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), inv = new THREE.Matrix3(), fwd = new THREE.Matrix3(), v = new THREE.Vector3();
  const pop = () => {
    held = HOLD; since = 0; speed += 1.5; hit.copy(camera.position).sub(cube.position).normalize();
    if (!on) { on = true; tail.set(0, 0, 0); last.copy(cube.position); cube.geometry = soft; shape(); }
  };

  const shape = () => {
    m.compose(v.set(0, 0, 0), cube.quaternion, cube.scale); fwd.setFromMatrix4(m); inv.copy(fwd).invert(); const F = fwd.elements, I = inv.elements;
    away.copy(camera.position).sub(cube.position); const dist = away.length(), s = Math.cbrt(cube.scale.x * cube.scale.y * cube.scale.z); away.divideScalar(dist);
    const full = Math.max(s * 0.8, Math.min(s * WIDE, dist * Math.tan((camera.fov * Math.PI) / 360) * SHARE)), r = mix(s * 0.56, full, size), round = smooth(0, 0.3, size);
    // it swells towards the eye, so it stays where the cube is seen and does not sink into what stands around it
    const cx = away.x * full * size, cy = (away.y + 0.35) * full * size, cz = away.z * full * size;
    const rough = round * (0.25 + 0.08 * Math.min(1, Math.abs(speed) / 4)), ring = 0.2 * Math.exp(-since * 2.6) * Math.sin(since * 13), a = pos.array, l = tail.length(), tx = l ? tail.x / l : 0, ty = l ? tail.y / l : 0, tz = l ? tail.z / l : 0;
    for (let i = 0; i < n * 3; i += 3) {
      const x = rest[i], y = rest[i + 1], z = rest[i + 2], bx = F[0] * x + F[3] * y + F[6] * z, by = F[1] * x + F[4] * y + F[7] * z, bz = F[2] * x + F[5] * y + F[8] * z;
      const k = 1 / Math.sqrt(bx * bx + by * by + bz * bz), dx = bx * k, dy = by * k, dz = bz * k;
      let h = 0; for (let j = 0; j < SWELLS.length; j++) { const [d, w, tall] = SWELLS[j]; h += tall * Math.sin(dx * d[0] + dy * d[1] + dz * d[2] + t * w + j * 1.7); }
      const c = dx * hit.x + dy * hit.y + dz * hit.z, out = r * (1 + h * rough + ring * round * (1.5 * c * c - 0.5)); // the knock of the click rings through it
      const back = Math.max(0, dx * tx + dy * ty + dz * tz), drag = back * back * l; // the side it comes from hangs behind
      const px = mix(bx, cx + dx * out + tx * drag, round), py = mix(by, cy + dy * out + ty * drag, round), pz = mix(bz, cz + dz * out + tz * drag, round);
      a[i] = I[0] * px + I[3] * py + I[6] * pz; a[i + 1] = I[1] * px + I[4] * py + I[7] * pz; a[i + 2] = I[2] * px + I[5] * py + I[8] * pz;
    }
    pos.needsUpdate = true; soft.computeVertexNormals(); soft.boundingSphere.radius = (full * 3.5 + l) / Math.min(cube.scale.x, cube.scale.y, cube.scale.z);
    return full;
  };

  /** After the cube has been put in its place for this frame. */
  const step = (dt) => {
    if (!on) return; t += dt; since += dt; held -= dt; const out = held > 0, w = out ? SWELL : SHRINK, z = out ? WOBBLE : 1, parts = Math.max(1, Math.ceil(dt * 240)), h = dt / parts;
    for (let i = 0; i < parts; i++) { speed += (((out ? 1 : 0) - size) * w * w - 2 * z * w * speed) * h; size += speed * h; } size = Math.max(0, size);
    if (!out && size < 0.0015) { on = false; size = speed = 0; cube.geometry = solid; return; } // less than a pixel from the cube by now
    tail.add(last).sub(cube.position); last.copy(cube.position); tail.multiplyScalar(Math.exp(-dt * 9)); const full = shape(); tail.clampLength(0, full * 0.7 * clamp01(size));
  };

  /* ---- a click, or a tap: pressed and let go on the cube without dragging it ---- */
  const at = { x: 0, y: 0, hit: false };
  const under = (e) => {
    if (grab.held?.id === id) return true; const r = canvas.getBoundingClientRect(), seen = grab.pick(e.clientX, e.clientY); if (seen?.t.id === id) return true;
    v.copy(cube.position).project(camera); if (v.z > 1) return false; const px = Math.hypot(r.left + ((v.x + 1) / 2) * r.width - e.clientX, r.top + ((1 - v.y) / 2) * r.height - e.clientY);
    return px < (e.pointerType === "touch" ? NEAR.touch : NEAR.mouse) && !(seen && seen.d < camera.position.distanceTo(cube.position) - 0.5); // not through something in front of it
  };
  const down = (e) => { at.hit = e.isPrimary && e.button === 0 && under(e); at.x = e.clientX; at.y = e.clientY; };
  const click = (e) => { if (at.hit && Math.hypot(e.clientX - at.x, e.clientY - at.y) < STILL) pop(); at.hit = false; };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("click", click);
  return { pop, step, get size() { return size; }, get on() { return on; }, dispose() { canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("click", click); solid.dispose(); soft.dispose(); } };
}
