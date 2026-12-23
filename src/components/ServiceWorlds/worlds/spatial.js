/* 03 AR / VR: spatial reality. A headset hangs in a measured space: a lattice of coordinate marks,
   a floor that bends, translucent interface panes, and the tracking frame that holds it in place. */
import * as THREE from "three";
import { Springs, Swarm, band, block, face, frame, gridFloor, merge, near, random, slab, softBox } from "../kit";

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
    const pod = add(softBox(0.24, 0.34, 0.62, 0.11, [6, 10, 14]), M.mid); pod.position.set(s * 1.75, -0.29, -1.28); pod.rotation.x = 0.12;
    const grille = []; for (let i = 0; i < 6; i++) grille.push(block(0.012, 0.13, 0.026, s * 1.875, -0.29, -1.1 - i * 0.07, 0.005)); add(merge(grille), M.dark, false);
    const joint = add(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 36).rotateZ(Math.PI / 2), M.metal); joint.position.set(s * 1.83, 0.02, -0.72);
  }
  const button = add(block(0.34, 0.05, 0.1, 1.02, 0.87, zOn(1.02) + 0.02, 0.024, 3), M.metal), slider = add(block(0.5, 0.05, 0.1, -0.95, 0.87, zOn(0.95) + 0.02, 0.024, 3), M.mid); button.rotation.z = slider.rotation.z = 0;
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
  const g = new THREE.Group(), marks = [], soft = [], z = 0.03, x = -w / 2, y = h / 2;
  g.add(new THREE.Mesh(face(w, h, 0.16), M.glass), new THREE.Mesh(frame(w, h, 0.16, 0.018, 0.012), M.edge));
  marks.push(slab(w * 0.28, 0.05, 0.01, x + 0.22 + w * 0.14, y - 0.24, z)); soft.push(slab(w * 0.16, 0.03, 0.01, x + 0.22 + w * 0.08, y - 0.36, z));
  if (kind === "bars") for (let i = 0; i < 9; i++) { const b = (0.25 + 0.75 * Math.abs(Math.sin(i * 1.7 + 0.6))) * h * 0.46; (i === 5 ? marks : soft).push(slab(w * 0.05, b, 0.01, x + 0.27 + i * ((w - 0.5) / 8.6), -h / 2 + 0.2 + b / 2, z)); }
  if (kind === "dial") { const r = h * 0.25; soft.push(new THREE.RingGeometry(r - 0.02, r, 64).translate(0, -h * 0.08, z)); marks.push(new THREE.RingGeometry(r - 0.075, r - 0.035, 64, 1, 0.4, 3.9).translate(0, -h * 0.08, z), new THREE.CircleGeometry(0.035, 24).translate(0, -h * 0.08, z)); }
  if (kind === "list") for (let i = 0; i < 4; i++) { const yy = y - 0.62 - i * 0.29; soft.push(new THREE.RingGeometry(0.055, 0.075, 24).translate(x + 0.29, yy, z), slab(w * (0.5 - (i % 3) * 0.09), 0.03, 0.01, x + 0.46 + (w * (0.5 - (i % 3) * 0.09)) / 2, yy, z)); }
  if (kind === "map") { for (let i = 0; i < 5; i++) { const pts = []; for (let k = 0; k <= 60; k++) { const a = (k / 60) * Math.PI * 2, r = (0.14 + i * 0.12) * (1 + 0.16 * Math.sin(a * 3 + i * 0.5) + 0.08 * Math.sin(a * 5)); pts.push(new THREE.Vector3(Math.cos(a) * r * 1.35, Math.sin(a) * r * 0.8 - 0.1, z)); } soft.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.007, 4)); } marks.push(new THREE.CircleGeometry(0.045, 24).translate(0.22, 0.02, z + 0.01)); }
  g.add(new THREE.Mesh(merge(soft), M.soft), new THREE.Mesh(merge(marks), M.ink)); return g;
}

export function createSpatial(M, low) {
  const group = new THREE.Group(), rnd = random(5), centre = new THREE.Vector3(0.2, 3.3, 0), floor = gridFloor(M, { size: 40, cell: 0.8, wave: 1, seg: low ? 40 : 90, y: 0.05 }); group.add(floor);
  const device = headset(M), rig = new THREE.Group(); rig.add(device); device.position.z = 1.35; device.scale.setScalar(1.22); rig.position.copy(centre); group.add(rig);

  // the tracking frame: corners of a box, axes, and rings that measure rotation
  const box = [], S = [3.1, 1.95, 3.3], L = 0.42, T = 0.022;
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const [a, b, c] = [x * S[0], y * S[1], z * S[2]]; box.push(slab(L, T, T, a - (x * L) / 2, b, c), slab(T, L, T, a, b - (y * L) / 2, c), slab(T, T, L, a, b, c - (z * L) / 2)); }
  const cage = new THREE.Mesh(merge(box), M.ink), rings = [[4.5, 0.009, 1.35, 0.1], [4.95, 0.006, 1.75, -0.07], [5.4, 0.009, 1.1, 0.045]].map(([r, w, tilt, v]) => {
    const parts = [new THREE.TorusGeometry(r, w, 6, 160)]; for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, l = i % 6 ? 0.08 : 0.2; parts.push(slab(l, 0.012, 0.012).translate(r + l / 2 + 0.04, 0, 0).rotateZ(a)); }
    const g = new THREE.Group(), m = new THREE.Mesh(merge(parts), M.soft); g.add(m); g.rotation.x = tilt; g.position.copy(centre); g.userData = { m, v, tilt }; group.add(g); return g;
  });
  cage.position.copy(centre); group.add(cage);

  // panes around the viewer, nearer and farther
  const panes = [["bars", 2.9, 1.9, -5.2, 4.7, -1.2, 0.5], ["dial", 1.9, 1.9, 5, 5, -0.6, -0.42], ["list", 2, 2, 5.7, 2.4, 1.2, -0.62], ["map", 3.4, 2.1, 2.4, 6.9, -4.6, -0.16], ["bars", 3.6, 2.2, -3.4, 7.4, -6.4, 0.22]].slice(0, low ? 4 : 5).map(([kind, w, h, x, y, z, turn], i) => { const g = pane(M, w, h, kind); g.position.set(x, y, z); g.userData = { x, y, z, turn, i }; group.add(g); return g; });
  const lean = new Springs(panes.length * 3, 20, 7), look = new Springs(2, 9, 5);

  // solid geometry in the distance gives the space its depth
  const solids = [[-9, 3.2, -9, 1.5, 0], [8.6, 4.4, -8, 1.2, 1], [-7.6, 8.4, -11, 0.9, 1], [10.5, 8.8, -12, 1.7, 0], [1, 10.6, -13, 1.1, 2], [-9.6, 6.4, -3.5, 0.6, 2]].map(([x, y, z, s, k], i) => { const m = new THREE.Mesh([new THREE.IcosahedronGeometry(s, 0), new THREE.OctahedronGeometry(s, 0), new THREE.TorusGeometry(s, s * 0.26, 20, 60)][k], i % 2 ? M.body : M.pale); m.castShadow = true; m.position.set(x, y, z); m.userData = { y, i }; group.add(m); return m; });

  // the lattice: a mark at every coordinate, drawn aside by the cursor
  const cross = merge([slab(1, 0.09, 0.09), slab(0.09, 1, 0.09), slab(0.09, 0.09, 1)]), marks = [];
  for (let x = -5; x <= 5; x++) for (let y = 0; y < 5; y++) for (let z = -4; z <= (low ? 0 : 1); z++) { const p = [x * 2.1, 1.1 + y * 2.1, z * 2.4 - 1]; if (Math.hypot(p[0] - centre.x, (p[1] - centre.y) * 1.3, p[2]) < 3.7) continue; marks.push({ p, s: 0.1 + rnd() * 0.05, base: 0.13, bob: [0.03, 0.5, rnd() * 6] }); }
  const lattice = new Swarm(cross, M.line, marks, { push: 0.9, radius: 2, cast: false, receive: false }); group.add(lattice.mesh);
  // a plane of light reading the space, front to back
  const scan = new THREE.Mesh(frame(6.6, 4.5, 0.3, 0.012, 0.008), M.edge); scan.position.copy(centre); group.add(scan);

  return {
    group,
    update(t, dt, cursor) {
      floor.userData.update(t, cursor);
      const lx = look.to(0, cursor.x * cursor.power, dt), ly = look.to(1, cursor.y * cursor.power, dt);
      rig.position.y = centre.y + Math.sin(t * 0.7) * 0.13; rig.rotation.set(0.13 + Math.sin(t * 0.43) * 0.035 - ly * 0.2, -0.52 + Math.sin(t * 0.31) * 0.12 + lx * 0.34, Math.sin(t * 0.37) * 0.025); // it looks towards the cursor
      cage.rotation.y = rig.rotation.y * 0.96; cage.position.y = centre.y + Math.sin(t * 0.7 - 0.5) * 0.08;
      rings.forEach((g, i) => { g.userData.m.rotation.z = t * g.userData.v; g.rotation.x = g.userData.tilt + Math.sin(t * 0.2 + i) * 0.05 - ly * 0.06; g.rotation.y = Math.sin(t * 0.17 + i * 2) * 0.08 + lx * 0.08; });
      panes.forEach((g, k) => { const { x, y, z, turn, i } = g.userData, f = near(cursor, x, y, z, 2.6), yy = y + Math.sin(t * 0.5 + i * 1.7) * 0.11; g.position.set(x, yy, z + lean.to(k * 3, f * 0.7, dt)); g.rotation.set(lean.to(k * 3 + 1, f * -0.1 * cursor.y, dt), turn + Math.sin(t * 0.27 + i) * 0.04 + lean.to(k * 3 + 2, f * 0.12 * cursor.x, dt), 0); });
      solids.forEach((m, i) => { m.rotation.set(t * 0.07 + i, t * 0.09 + i * 2, 0); m.position.y = m.userData.y + Math.sin(t * 0.3 + i * 1.4) * 0.25; });
      marks.forEach((m) => { m.s = m.base * (1 + near(cursor, m.p[0], m.p[1], m.p[2], 2) * 1.4); }); lattice.update(t, dt, cursor);
      const f = (t * 0.09) % 2, s = f < 1 ? f : 2 - f; scan.position.z = -3.4 + s * s * (3 - 2 * s) * 6.8;
    },
    /** The red cube is the tracked anchor: it circles the headset on the measuring ring. */
    thread(t, out) { const a = t * 0.32 + 0.6; out.p.set(Math.cos(a) * 4.5, 0, Math.sin(a) * 4.5).applyAxisAngle(X, -0.22).add(centre); out.size = 0.24; out.squash = 1; out.turn = t * 0.8; },
  };
}
