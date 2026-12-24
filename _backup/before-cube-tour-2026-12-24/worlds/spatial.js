/* 03 AR / VR: a miniature spatial-reality lab. A headset hangs over a round stage inside its tracking
   frame; interface panes stand on projectors around it, with a gateway, a wireframe house, AR glasses
   and hand controllers. */
import * as THREE from "three";
import { BLACK, RUBBER, Springs, band, block, face, frame, merge, near, random, slab, softBox, plate } from "../kit";
import { Build, FRONT, Floater, Ground, TURN, at, cloud, platform, puck, sd, solid, stairs, toPlan } from "../diorama";
import { loft } from "../forms";
import { leaves, turf } from "../greenery";

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
const bend = (v) => { v.z -= v.x * v.x * 0.13; return v; }; // everything on the front follows the curve of a face
const zOn = (x) => -x * x * 0.13;

function headset(M) {
  const g = new THREE.Group(), add = (geometry, material, shadow = true) => { const m = new THREE.Mesh(geometry, material); m.castShadow = shadow; m.receiveShadow = shadow; g.add(m); return m; };
  const nose = (v, k) => { if (v.y < 0) v.y += k * Math.exp(-((v.x / 0.42) ** 2)) * Math.min(1, -v.y / 0.5); };
  add(softBox(3.5, 1.72, 0.95, 0.44, [64, 32, 20], (v) => { nose(v, 0.34); bend(v); }), M.pale); // shell
  add(softBox(3.3, 1.52, 0.92, 0.42, [64, 32, 20], (v) => { v.z *= 0.42; nose(v, 0.31); bend(v); v.z += 0.36 + (1 - (v.y / 0.76) ** 2) * 0.05; }), M.gloss); // front glass
  add(softBox(3.55, 1.77, 0.95, 0.465, [64, 32, 20], (v) => { v.z *= 0.09; nose(v, 0.34); bend(v); v.z += 0.12; }), M.metal); // the seam around it
  add(softBox(3.1, 1.5, 0.62, 0.28, [56, 28, 12], (v) => { nose(v, 0.4); v.z = v.z * 1 - v.x * v.x * 0.2 - 0.66; }), M.cloth); // face cushion
  for (const s of [-1, 1]) {
    const lens = new THREE.Group(); lens.position.set(s * 0.66, 0.02, -1); g.add(lens); // eyepieces, seen from behind
    lens.add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 12, 48), M.metal), new THREE.Mesh(new THREE.CircleGeometry(0.42, 48).rotateY(Math.PI), M.gloss));
    for (const y of [0.46, -0.44]) { // tracking cameras in the corners
      const x = s * 1.36, z = zOn(x) + 0.56, cam = new THREE.Group(); cam.position.set(x, y, z); cam.rotation.y = s * 0.36; g.add(cam);
      cam.add(new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.135, 0.05, 32).rotateX(Math.PI / 2), M.metal), new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.056, 32).rotateX(Math.PI / 2), M.gloss), new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 8, 24).translate(0, 0, 0.03), M.soft));
    }
    const arm = add(softBox(0.17, 0.56, 1.5, 0.08, [4, 12, 24], (v) => { v.y *= 1 - Math.max(0, -v.z - 0.1) * 0.28; }), M.pale); arm.position.set(s * 1.77, 0, -1.02); arm.rotation.y = s * -0.05; // side arms with speakers
    const pod = add(softBox(0.24, 0.34, 0.62, 0.11, [6, 10, 14]), M.mid); pod.userData.ink = "graphite"; pod.position.set(s * 1.75, -0.29, -1.28); pod.rotation.x = 0.12;
    const grille = []; for (let i = 0; i < 6; i++) grille.push(block(0.012, 0.13, 0.026, s * 1.875, -0.29, -1.1 - i * 0.07, 0.005)); add(merge(grille), M.dark, false);
    const joint = add(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 36).rotateZ(Math.PI / 2), M.metal); joint.position.set(s * 1.83, 0.02, -0.72);
  }
  const button = add(block(0.34, 0.05, 0.1, 1.02, 0.87, zOn(1.02) + 0.02, 0.024, 3), M.metal), slider = add(block(0.5, 0.05, 0.1, -0.95, 0.87, zOn(0.95) + 0.02, 0.024, 3), M.mid); slider.userData.ink = "graphite"; button.rotation.z = slider.rotation.z = 0;
  const vents = []; for (let i = -9; i <= 9; i++) vents.push(block(0.055, 0.03, 0.2, i * 0.095, 0.862, zOn(i * 0.095) - 0.24, 0.01)); add(merge(vents), M.dark, false);
  // straps: round the back of the head, and over the top
  const back = (t) => { const a = t * Math.PI; return new THREE.Vector3(Math.cos(a) * 1.74, 0.02 + Math.sin(a) * 0.12, -1.55 - Math.sin(a) * 2.05); };
  add(band(back, () => Y.clone(), (t) => 0.42 + Math.sin(t * Math.PI) * 0.26, 0.09, 80), M.cloth);
  add(band((t) => { const a = t * Math.PI; return new THREE.Vector3(0, 0.62 + Math.sin(a) * 1.32, -0.25 - (1 - Math.cos(a)) * 1.62); }, () => X.clone(), 0.42, 0.06, 72), M.cloth);
  const pack = add(softBox(1.25, 0.72, 0.34, 0.16, [28, 16, 8], (v) => { v.z += v.x * v.x * 0.22; }), M.pale); pack.position.set(0, 0.14, -3.72);
  const dial = add(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 40).rotateX(Math.PI / 2), M.metal); dial.position.set(0, 0.14, -3.92);
  return g;
}

/* one interface pane: glass, outline, and quiet marks that say "interface" without words */
function pane(M, w, h, kind) {
  const g = new THREE.Group(), marks = [], tints = {}, put = (ink, ...list) => (tints[ink] ??= []).push(...list), z = 0.03, x = -w / 2, y = h / 2;
  const back = new THREE.Mesh(plate(w, h, 0.16, 0.07, 0.02, 0, 0, -0.03), M.screen), rim = new THREE.Mesh(frame(w + 0.14, h + 0.14, 0.22, 0.1, 0.14, 0, 0, -0.02), M.pale); back.castShadow = rim.castShadow = rim.receiveShadow = true; back.userData.ink = "navy"; g.add(back, rim);
  marks.push(slab(w * 0.28, 0.05, 0.01, x + 0.22 + w * 0.14, y - 0.24, z)); put("dim", slab(w * 0.16, 0.03, 0.01, x + 0.22 + w * 0.08, y - 0.36, z));
  if (kind === "bars") for (let i = 0; i < 9; i++) { const b = (0.25 + 0.75 * Math.abs(Math.sin(i * 1.7 + 0.6))) * h * 0.46; put(i === 5 ? "seamBlue" : "bar", slab(w * 0.062, b, 0.01, x + 0.27 + i * ((w - 0.5) / 8.6), -h / 2 + 0.2 + b / 2, z)); }
  if (kind === "dial") { const r = h * 0.25; put("contour", new THREE.RingGeometry(r - 0.02, r, 64).translate(0, -h * 0.08, z)); put("dial", new THREE.RingGeometry(r - 0.075, r - 0.035, 64, 1, 0.4, 3.9).translate(0, -h * 0.08, z)); marks.push(new THREE.CircleGeometry(0.035, 24).translate(0, -h * 0.08, z)); }
  if (kind === "list") for (let i = 0; i < 4; i++) { const yy = y - 0.62 - i * 0.29; put("bar", new THREE.RingGeometry(0.055, 0.075, 24).translate(x + 0.29, yy, z)); put(i % 2 ? "bar" : "violet", slab(w * (0.5 - (i % 3) * 0.09), 0.03, 0.01, x + 0.46 + (w * (0.5 - (i % 3) * 0.09)) / 2, yy, z)); }
  if (kind === "map") { for (let i = 0; i < 5; i++) { const pts = []; for (let k = 0; k <= 60; k++) { const a = (k / 60) * Math.PI * 2, r = (0.14 + i * 0.12) * (1 + 0.16 * Math.sin(a * 3 + i * 0.5) + 0.08 * Math.sin(a * 5)); pts.push(new THREE.Vector3(Math.cos(a) * r * 1.35, Math.sin(a) * r * 0.8 - 0.1, z)); } put("contour", new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.007, 4)); } marks.push(new THREE.CircleGeometry(0.045, 24).translate(0.22, 0.02, z + 0.01)); }
  for (const [ink, list] of Object.entries(tints)) {
    const m = new THREE.Mesh(merge(list), M.onScreenSoft); m.userData.ink = ink; g.add(m); if (kind !== "bars" || ink !== "bar") continue;
    const p = m.geometry.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill(0.5 + 0.5 * Math.min(1, (p.getY(i) + h / 2 - 0.2) / (h * 0.4)), i * 3, i * 3 + 3); m.geometry.setAttribute("color", new THREE.BufferAttribute(c, 3)); // the bars grow brighter towards the top
  }
  g.add(new THREE.Mesh(merge(marks), M.onScreen)); return g;
}

/* a clipped round tree on a square of lawn, and cubes of lawn */
let crown = null;
function topiary(b, x, z, s) {
  const low = b.seg === 1, r = 1.12, h = 0.36 * s, y = h + 1.85 * s; crown ??= {}; crown[b.seg] ??= [[0, 0.4], [0.4, 0.72], [0.72, 1]].map(([from, to]) => leaves(r, low ? 480 : 1100, low ? 0.36 : 0.25, 11, (k) => k >= from && k < to));
  b.one(() => {
    turf(b, x, 0, z, 2.7 * s, h, 2.7 * s, 0.32 * s); b.as("trunk").puck(x, h - 0.02, z, 0.17 * s, 1.1 * s, 0.95, 0.03, 20);
    b.as("leafDeep").add(new THREE.SphereGeometry(r * 0.98, 28, 20).scale(s, s, s).translate(x, y, z), 1); ["leaf", "leafLight", "leafDeep"].forEach((ink, i) => b.as(ink).add(crown[b.seg][i].clone().scale(s, s, s).translate(x, y, z), 1));
  });
}
const hedge = (b, x, z, s) => { turf(b, x, 0, z, s * 1.15, s * 1.5); turf(b, x + s * 1.15, 0, z + s * 0.1, s, s * 0.66); turf(b, x - s * 0.1, 0, z + s * 1.15, s, s * 0.38); };

/* the still model around the headset, laid out on the plan like the other worlds */
function lab(M, low, rnd) {
  const group = new THREE.Group(), b = new Build(low), P = (a, t) => at(a, t), floats = []; group.rotation.y = TURN; group.userData.layer = true;
  const float = (o, x, y, z, turn, opts) => { o.position.set(x, y, z); o.rotation.y += turn; group.add(o); floats.push(new Floater(o, opts)); };
  /** An unlit part of the object `name`: it reads as light. */
  const light = (geometry, ink, name, material = M.ink) => { const m = new THREE.Mesh(geometry, material); m.userData.ink = ink; m.userData.grab = name; m.userData.lamp = true; group.add(m); return m; };
  const strip = (w, d, r) => { const g = loft(w, d, r, [[0, -0.028], [0, 0.028]]), n = g.attributes.position.count - 36 * 3; for (const k of ["position", "normal"]) g.setAttribute(k, new THREE.BufferAttribute(g.attributes[k].array.slice(0, n * 3), 3)); return g; }; // loft without its lid (36 corners)
  let bases = 0; /** A base with a line of light in the seam under its lid. */
  const lit = (x, z, w, d, y, h, ink = "seam") => { const name = `base ${bases++}`, r = Math.min(0.95, Math.max(0.2, Math.min(w, d) * 0.16)), s = y + h - Math.min(0.42, h * 0.42); let base; b.one(() => { base = platform(b, rnd, x, z, w, d, y, h); }, name); if (h >= 0.3) light(strip(w - 0.08, d - 0.08, r - 0.04).translate(x, s, z), ink, name); return base; };
  // the round stage
  const stage = lit(0, 0, 8, 8, 0, 0.55, "seamBlue"); b.one(() => b.as("disc").puck(0, 0.52, 0, 3.4, 0.35, 0.93, 0.08, 96).as("discTop").puck(0, 0.84, 0, 2.7, 0.28, 0.98, 0.08, 96).as("core").puck(0, 1.08, 0, 1.5, 0.06, 0.78, 0.02, 72), "stage");
  const ticks = []; for (let i = 0; i < 24; i++) ticks.push(slab(i % 6 ? 0.22 : 0.5, 0.03, 0.06, 2.15, 1.125, 0).rotateY((i / 24) * Math.PI * 2)); light(merge(ticks), "neon", "stage");
  light(new THREE.CylinderGeometry(2.715, 2.715, 0.1, 96, 1, true).translate(0, 0.94, 0), "neon", "stage"); light(new THREE.RingGeometry(2.7, 3.02, 96).rotateX(-Math.PI / 2).translate(0, 0.882, 0), "neon", "stage", M.glass); // blue light under the upper disc, and on the lower one
  // projectors under the two side panes
  const plinth = (a, t, w, d, h) => { const [x, z] = P(a, t); const base = lit(x, z, w, d, 0, h); return Object.assign([x, h, z], { base }); };
  const feet = []; for (const [a, t, h, beam] of [[-5.6, -1.6, 1.7, 1.9], [4.9, -1.6, 2.2, 2.1], [5.5, 0.1, 0.7, 0.7]]) { const foot = plinth(a, t, 2.5, 2.3, h), [x, y, z] = foot, name = `projector ${a}`; feet.push(foot.base); b.one(() => b.as("disc").puck(x, y, z, 0.62, 0.2, 0.98, 0.06, 48).as("core").puck(x, y + 0.18, z, 0.4, 0.05, 0.76, 0.02, 40), name); const cone = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.36, beam, 40, 1, true), M.halo); cone.position.set(x, y + 0.2 + beam / 2, z); cone.userData.grab = name; group.add(cone); }
  // the gateway
  const [gx, gz] = P(-11, -8); lit(gx, gz, 5.6, 4, 0, 1.5); lit(gx, gz - 0.3, 4.2, 2.4, 1.5, 0.45); stairs(b, gx, gz + 3.6, 0, 1.9, 5, 0.3, 0.32);
  b.one(() => b.as("arch").add(frame(3.3, 4.3, 0.5, 0.42, 0.6).translate(gx, 4.05, gz - 0.3), 0.97).as("copper").add(frame(2.7, 3.7, 0.32, 0.16, 0.36).translate(gx, 4.05, gz - 0.3), 0.8), "gateway"); const veil = new THREE.Mesh(face(2.4, 3.4, 0.22), M.glass); veil.position.set(gx, 4.05, gz - 0.3); const line = new THREE.Mesh(frame(2.42, 3.42, 0.24, 0.06, 0.4), M.ink); line.position.copy(veil.position); veil.userData.grab = line.userData.grab = "gateway"; veil.userData.ink = "mirror"; line.userData.ink = "amber"; group.add(veil, line);
  // a house in wireframe: half planned, half built
  const [hx, hz] = P(7.6, -9.6), W = 4, D = 3.6, T = 0.13; lit(hx, hz, 6.4, 5.6, 0, 1.8);
  b.one(() => b.in(hx, 1.8, hz, 0, () => {
    b.as("timber");
    for (const y of [0, 1.7, 3.4]) { for (const z of [-D / 2, 0, D / 2]) b.box(0, y, z, W + T, T, T, 0.99, 0.02); for (const x of [-W / 2, 0, W / 2]) b.box(x, y, 0, T, T, D + T, 0.99, 0.02); }
    for (const x of [-W / 2, 0, W / 2]) for (const z of [-D / 2, 0, D / 2]) b.box(x, 0, z, T, 3.4, T, 0.99, 0.02);
    for (const z of [-D / 2, D / 2]) for (const s of [-1, 1]) b.add(slab(Math.hypot(W / 2, 1.5), T, T).rotateZ(s * -Math.atan2(1.5, W / 2)).translate(s * W / 4, 4.2, z), 0.99); b.box(0, 4.88, 0, T, T, D + T, 0.99, 0.02);
    b.as("brick").box(-W / 4, 0.1, -D / 4, W / 2 - 0.2, 1.55, D / 2 - 0.2, 0.86).box(W / 4, 0.1, -D / 4, W / 2 - 0.2, 0.9, D / 2 - 0.2, 0.9).box(-W / 4, 1.8, -D / 4, W / 2 - 0.2, 1.1, D / 2 - 0.2, 0.93).box(-W / 4, 0.1, D / 4, W / 2 - 0.2, 0.45, D / 2 - 0.2, 0.95);
  }));
  // AR glasses
  const glasses = plinth(9.4, -3.2, 2.9, 2.6, 1.5), [ax, ay, az] = glasses, eye = new Build(low); for (const s of [-1, 1]) { eye.as("graphite").add(frame(1.02, 0.78, 0.3, 0.12, 0.16).translate(s * 0.6, 0, 0), 0.99).add(face(0.8, 0.56, 0.2, s * 0.6, 0, 0.02), BLACK).add(block(0.09, 0.14, 1.5, s * 1.14, 0.2, -0.75, 0.04, 2), 0.96).add(block(0.1, 0.24, 0.5, s * 1.14, 0.18, -0.35, 0.04, 2), 0.9); } eye.add(block(0.26, 0.1, 0.12, 0, 0.12, 0, 0.04, 2), 0.99); const eyeO = new THREE.Group(); eyeO.add(eye.mesh(M)); eyeO.scale.setScalar(1.15); eyeO.rotation.x = 0.1; b.one(() => b.as("disc").puck(ax, ay, az, 0.8, 0.14, 0.98).puck(ax, ay + 0.12, az, 0.16, 0.5, 0.86)); float(eyeO, ax, ay + 1.15, az, FRONT - 0.5, { bob: 0.07, speed: 0.7, sway: 0.09 });
  // hand controllers: a grip under a tracking ring
  const hands = plinth(3.6, 3.7, 3.4, 2.4, 0.5), [cx, cy, cz] = hands; for (const s of [-1, 1]) {
    const h = new Build(low); h.as("white").add(solid((x, y, z) => sd.join(sd.limb(x, y, z, [0, 0.12, 0], [0, -0.75, -0.3], 0.21, 0.16), sd.box(x, y - 0.2, z - 0.04, 0.3, 0.14, 0.32, 0.12), 0.2), [-0.5, -1.1, -0.6], [0.5, 0.5, 0.5], low ? 0.07 : 0.045), 0.97).as("graphite").add(new THREE.TorusGeometry(0.5, 0.065, 14, 56).rotateX(1.15).translate(0, 0.42, 0.26), 0.99).add(puck(0.09, 0.14, 0.03, 24).translate(-s * 0.1, 0.33, 0.02), RUBBER).add(puck(0.05, 0.07, 0.02, 20).translate(s * 0.12, 0.33, 0.1), RUBBER).add(puck(0.05, 0.07, 0.02, 20).translate(s * 0.12, 0.33, -0.06), RUBBER);
    const o = new THREE.Group(), [ox, oz] = P(s * 0.72, 0), m = h.mesh(M); m.rotation.set(0.35, 0, s * -0.14); o.add(m); float(o, cx + ox, cy + 1.05, cz + oz, FRONT + s * 0.2, { bob: 0.08, speed: 0.8, phase: s, sway: 0.08, lift: 0.4, reach: 2 });
  }
  const ground = new Ground(M, group, low, [[[feet[0], "z", 0], [stage, "z", -0.2]], [[glasses.base, "x", 0], [feet[2], "x", 0]], [[hands.base, "z", 0], [stage, "z", 0.12]]], { seed: 5 });
  for (const [a, t, s] of [[-9.6, -2.2, 0.95], [-1, -10.4, 1.05], [12.4, -1.2, 0.9]]) topiary(b, ...P(a, t), s); for (const [a, t, s] of [[2, -11.4, 0.95], [-13, -7, 0.85], [13, -7.4, 0.95]]) hedge(b, ...P(a, t), s);
  group.add(b.mesh(M)); for (const [a, t, y, s, k] of [[-5, -11, 8.8, 0.85, 5], [9.6, -13, 9.8, 0.8, 8]]) { const [x, z] = P(a, t); float(cloud(M, low, k, s), x, y, z, FRONT + 0.2, { bob: 0.2, speed: 0.35, phase: k }); }
  return { group, update(t, dt, cursor) { ground.update(t, dt, cursor); floats.forEach((f) => f.update(t, dt, cursor)); } };
}

export function createSpatial(M, low) {
  const group = new THREE.Group(), rnd = random(5), centre = new THREE.Vector3(0.2, 3.7, 0);
  const model = lab(M, low, rnd); group.add(model.group);
  const device = headset(M), rig = new THREE.Group(); rig.add(device); device.position.z = 1.35; device.scale.setScalar(1.22); rig.position.copy(centre); group.add(rig);

  // the tracking frame: corners of a box, axes, and rings that measure rotation
  const box = [], S = [3.1, 1.95, 3.3], L = 0.5, T = 0.06;
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const [a, b, c] = [x * S[0], y * S[1], z * S[2]]; box.push(slab(L, T, T, a - (x * L) / 2, b, c), slab(T, L, T, a, b - (y * L) / 2, c), slab(T, T, L, a, b, c - (z * L) / 2)); }
  const cage = new THREE.Mesh(merge(box), M.ink), rings = [[4.3, 0.035, 1.42, 0.1], [4.75, 0.025, 1.72, -0.07]].map(([r, w, tilt, v]) => {
    const parts = [new THREE.TorusGeometry(r, w, 6, 160)]; for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, l = i % 6 ? 0.08 : 0.2; parts.push(slab(l, 0.03, 0.03).translate(r + l / 2 + 0.04, 0, 0).rotateZ(a)); }
    const g = new THREE.Group(), m = new THREE.Mesh(merge(parts), M.pale); m.castShadow = true; g.add(m); g.rotation.x = tilt; g.position.copy(centre); g.userData = { m, v, tilt, ink: "orange" }; group.add(g); return g;
  });
  cage.castShadow = true; cage.userData.ink = "gold"; cage.position.copy(centre); group.add(cage);

  // panes around the viewer, nearer and farther
  const panes = [["bars", 2.9, 1.9, -5.6, 4.7, -1.6, 0.5], ["dial", 1.9, 1.9, 4.9, 5.4, -1.6, -0.42], ["list", 2, 2, 5.5, 2.55, 0.1, -0.62], ["map", 3.4, 2.1, 2.4, 6.9, -4.6, -0.16], ["bars", 3.6, 2.2, -3.4, 7.4, -6.4, 0.22]].slice(0, low ? 4 : 5).map(([kind, w, h, x, y, z, turn], i) => { const g = pane(M, w, h, kind); g.position.set(x, y, z); g.userData = { x, y, z, turn, i }; group.add(g); return g; });
  const lean = new Springs(panes.length * 3, 20, 7), look = new Springs(2, 9, 5);

  // solid geometry in the distance gives the space its depth
  const solids = [[8.8, 3.9, -5, 0.85, 1], [-7.6, 8.4, -11, 0.9, 1], [10.5, 9.4, -12, 1.4, 0], [4, 10.4, -13, 1.1, 2], [-9.4, 6.6, -4, 0.55, 2]].map(([x, y, z, s, k], i) => { const m = new THREE.Mesh([new THREE.IcosahedronGeometry(s, 0), new THREE.OctahedronGeometry(s, 0), new THREE.TorusGeometry(s, s * 0.26, 20, 60)][k], i % 2 ? M.body : M.pale); m.castShadow = true; m.position.set(x, y, z); m.userData = { y, i, ink: ["stone", "oak", "teal"][k] }; group.add(m); return m; });

  // a plane of light reading the space, front to back
  const scan = new THREE.Mesh(frame(6.6, 4.3, 0.3, 0.03, 0.02), M.edge); scan.position.copy(centre); group.add(scan); for (const o of [cage, ...rings, scan]) o.userData.thin = true;

  return {
    group, turn: 0, hero: [rig, cage, ...rings, scan],
    update(t, dt, cursor) {
      model.update(t, dt, toPlan(cursor));
      const lx = look.to(0, cursor.x * cursor.power, dt), ly = look.to(1, cursor.y * cursor.power, dt);
      rig.position.y = centre.y + Math.sin(t * 0.7) * 0.13; rig.rotation.set(0.13 + Math.sin(t * 0.43) * 0.035 - ly * 0.2, -0.52 + Math.sin(t * 0.31) * 0.12 + lx * 0.34, Math.sin(t * 0.37) * 0.025); // it looks towards the cursor
      cage.rotation.y = rig.rotation.y * 0.96; cage.position.y = centre.y + Math.sin(t * 0.7 - 0.5) * 0.08;
      rings.forEach((g, i) => { g.userData.m.rotation.z = t * g.userData.v; g.rotation.x = g.userData.tilt + Math.sin(t * 0.2 + i) * 0.05 - ly * 0.06; g.rotation.y = Math.sin(t * 0.17 + i * 2) * 0.08 + lx * 0.08; });
      panes.forEach((g, k) => { const { x, y, z, turn, i } = g.userData, f = near(cursor, x, y, z, 2.6), yy = y + Math.sin(t * 0.5 + i * 1.7) * 0.11; g.position.set(x, yy, z + lean.to(k * 3, f * 0.7, dt)); g.rotation.set(lean.to(k * 3 + 1, f * -0.1 * cursor.y, dt), turn + Math.sin(t * 0.27 + i) * 0.04 + lean.to(k * 3 + 2, f * 0.12 * cursor.x, dt), 0); });
      solids.forEach((m, i) => { m.rotation.set(t * 0.07 + i, t * 0.09 + i * 2, 0); m.position.y = m.userData.y + Math.sin(t * 0.3 + i * 1.4) * 0.25; });
      const f = (t * 0.09) % 2, s = f < 1 ? f : 2 - f; scan.position.z = -3.4 + s * s * (3 - 2 * s) * 6.8;
    },
    /** The bright cube is the tracked anchor: it circles the headset on the measuring ring. */
    thread(t, out) { const a = t * 0.32 + 0.6; out.p.set(Math.cos(a) * 4.3, 0, Math.sin(a) * 4.3).applyAxisAngle(X, -0.22).add(centre); out.size = 0.3; out.squash = 1; out.turn = t * 0.8; out.on = rings[0]; },
  };
}
