/* 02 Business Software: infrastructure. Server towers on a precise plan, wired on the ground and
   through a network of nodes above, with glass levels between them. Light pulses are the traffic. */
import * as THREE from "three";
import { Links, Route, RoundedBoxGeometry, Springs, Swarm, block, face, frame, gridFloor, merge, near, random, slab } from "../kit";

const U = 0.3; // one server unit with its gap
const PLAN = [ // x, z, width, depth, units
  [0, 0, 2.5, 2.5, 7], [-4.5, -1.5, 1.9, 1.9, 17], [4.5, -2.4, 2.1, 1.8, 21], [-1.9, -5.7, 2.3, 1.8, 25], [2.6, -7.4, 1.8, 1.8, 16],
  [7.6, 1.5, 1.6, 1.6, 11], [-7.8, -1.4, 1.6, 1.6, 10], [3.4, 4.1, 1.5, 1.5, 6], [-2.9, 3.9, 1.5, 1.5, 5], [-8.2, -5.8, 2, 2, 13], [8.6, -6.6, 2, 2, 27],
];

export function createSoftware(M, low) {
  const group = new THREE.Group(), rnd = random(19), floor = gridFloor(M, { size: 50, cell: 0.75 }); group.add(floor);
  // towers: every unit is its own plate, so a tower can open up when the cursor comes near
  const units = [], leds = [], cores = [];
  PLAN.forEach(([x, z, w, d, n], k) => {
    cores.push(slab(w * 0.86, (n - 1) * U, d * 0.86, x, ((n - 1) * U) / 2 + 0.12, z));
    for (let i = 0; i < n; i++) {
      const inset = i === n - 1 ? 0.9 : rnd() < 0.16 ? 0.93 : 1, y = 0.24 + i * U; units.push({ k, i, p: [x, y, z], s: [w * inset, 1, d * inset], tone: 0.9 + rnd() * 0.14 });
      const m = low ? 1 : 1 + Math.floor(rnd() * 3); for (let j = 0; j < m; j++) leds.push({ k, i, blink: rnd() * 9, p: [x - w * 0.4 * inset + j * 0.16, y, z + (d / 2) * inset + 0.004], s: [j ? 0.06 : 0.34 * rnd() + 0.08, 0.035, 0.02] });
    }
  });
  const racks = new Swarm(new RoundedBoxGeometry(1, U - 0.055, 1, 2, 0.03), M.body, units), lights = new Swarm(new THREE.BoxGeometry(1, 1, 1), M.ink, leds, { cast: false, receive: false });
  const core = new THREE.Mesh(merge(cores), M.dark); core.castShadow = core.receiveShadow = true;
  const plinths = new THREE.Mesh(merge(PLAN.map(([x, z, w, d]) => block(w + 0.5, 0.1, d + 0.5, x, 0.05, z, 0.03))), M.pale); plinths.castShadow = plinths.receiveShadow = true;
  group.add(racks.mesh, lights.mesh, core, plinths);
  const open = new Springs(PLAN.length, 22, 7);

  // the centre: a stack of frames turning against each other
  const turning = [];
  for (let i = 0; i < 6; i++) { const s = 2.5 - Math.abs(i - 2.5) * 0.42, m = new THREE.Mesh(frame(s, s, 0.16, 0.13, 0.13).rotateX(Math.PI / 2), i % 2 ? M.metal : M.pale); m.castShadow = true; m.receiveShadow = true; m.position.y = 3 + i * 0.42; m.userData = { y: m.position.y, v: (i % 2 ? -1 : 1) * (0.1 + i * 0.018) }; group.add(m); turning.push(m); }
  const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), M.metal); heart.position.y = 4.05; heart.castShadow = true; group.add(heart);
  for (const [k, y, s] of [[2, 7.1, 1.7], [3, 8.3, 1.8], [10, 9, 1.9]]) { const m = new THREE.Mesh(frame(s, s, 0.1, 0.09, 0.09).rotateX(Math.PI / 2), M.metal); m.position.set(PLAN[k][0], y, PLAN[k][1]); m.userData = { y, v: 0.16 * (k % 2 ? 1 : -1) }; m.castShadow = true; group.add(m); turning.push(m); }

  // glass levels: the layers of a system
  const levels = [[7.4, 5.2, -4.4, 3.5, -1.6], [6, 7.2, 4.6, 4.7, -3.2], [9.5, 4.4, 0.4, 6.3, -6.2]].map(([w, d, x, y, z], i) => {
    const g = new THREE.Group(), pane = new THREE.Mesh(face(w, d, 0.35).rotateX(-Math.PI / 2), M.glass), rim = new THREE.Mesh(frame(w, d, 0.35, 0.025, 0.02).rotateX(-Math.PI / 2), M.edge);
    const marks = []; for (let a = -w / 2 + 0.5; a < w / 2 - 0.3; a += 0.5) marks.push(slab(0.22, 0.004, 0.02, a, 0.01, d / 2 - 0.3)); g.add(pane, rim, new THREE.Mesh(merge(marks), M.edge)); g.position.set(x, y, z); g.userData = { y, i }; group.add(g); return g;
  });

  // wiring on the ground: straight runs with cut corners, as on a circuit board
  const at = (k) => new THREE.Vector3(PLAN[k][0], 0.045, PLAN[k][1]), routes = [];
  for (const [a, b, off] of [[0, 1, 0], [0, 2, 0.3], [0, 7, 0], [0, 8, -0.2], [1, 6, 0], [1, 9, 0.2], [2, 5, -0.2], [2, 4, 0], [3, 1, 0], [3, 4, 0.25], [4, 10, 0], [0, 3, -0.25], [7, 5, 0.1], [8, 6, 0]]) {
    const A = at(a), B = at(b); A.x += off; B.z += off; const sx = Math.sign(B.x - A.x) || 1, sz = Math.sign(B.z - A.z) || 1, c = Math.min(0.7, Math.abs(B.x - A.x), Math.abs(B.z - A.z));
    routes.push(new Route([A, new THREE.Vector3(A.x, 0.045, B.z - sz * c), new THREE.Vector3(A.x + sx * c, 0.045, B.z), B]));
  }
  const wires = new Links(M.soft, routes.flatMap((r) => r.p.slice(1).map((q, i) => [r.p[i], q])), 0.045); group.add(wires.mesh);

  // the network above: nodes tied to their neighbours and down to the towers
  const nodes = []; for (let i = 0; i < (low ? 18 : 34); i++) { const a = i * 2.4, r = 2.4 + Math.sqrt(i) * 1.55; nodes.push({ p: [Math.cos(a) * r, 7.2 + rnd() * 3.4 + (r > 7 ? -1 : 0), Math.sin(a) * r * 0.75 - 3], s: 0.055 + rnd() ** 3 * 0.13, bob: [0.14 + rnd() * 0.14, 0.35 + rnd() * 0.4, rnd() * 6], r: [rnd(), rnd(), 0], spin: [0.2, 0.3, 0] }); }
  const net = new Swarm(new THREE.IcosahedronGeometry(1, 1), M.metal, nodes, { push: 1.5, radius: 2.6 }), pos = nodes.map((n) => new THREE.Vector3(...n.p)), ties = [];
  nodes.forEach((n, i) => { nodes.map((m, j) => [j, pos[i].distanceTo(pos[j])]).filter(([j]) => j > i).sort((a, b) => a[1] - b[1]).slice(0, 2).forEach(([j, d]) => { if (d < 5.5) ties.push([pos[i], pos[j]]); }); });
  [2, 3, 10, 1, 9].forEach((k) => { const top = new THREE.Vector3(PLAN[k][0], PLAN[k][4] * U + 0.2, PLAN[k][1]); ties.push([top, pos.reduce((a, b) => (b.distanceTo(top) < a.distanceTo(top) ? b : a))]); });
  const net2 = new Links(M.line, ties, 0.018); net.mesh.receiveShadow = false; group.add(net.mesh, net2.mesh);

  // the traffic
  const pulses = []; routes.forEach((r, i) => { for (let j = 0; j < 2; j++) pulses.push({ route: r, at: rnd(), v: (0.75 + rnd() * 0.5) / r.length, back: (i + j) % 2, p: [0, 0, 0], s: 0.075 }); });
  ties.forEach((l, i) => { if (i % 2 === 0) pulses.push({ l, at: rnd(), v: 0.16 + rnd() * 0.14, back: i % 4 === 0, p: [0, 0, 0], s: 0.055 }); });
  const traffic = new Swarm(new THREE.SphereGeometry(1, 10, 8), M.ink, pulses, { cast: false, receive: false }), v = new THREE.Vector3(), main = new Route([...routes[3].p.slice().reverse(), ...routes[1].p.slice(1), ...routes[7].p.slice(1)]);
  group.add(traffic.mesh);

  return {
    group,
    update(t, dt, cursor) {
      floor.userData.update(t, cursor);
      const gap = PLAN.map(([x, z, , , n], k) => open.to(k, near(cursor, x, n * U * 0.5, z, 2.6), dt));
      units.forEach((u) => { u.p[1] = 0.24 + u.i * (U + gap[u.k] * 0.075 + Math.max(0, Math.sin(t * 0.35 + u.k * 1.9)) * 0.006); });
      leds.forEach((l) => { l.p[1] = 0.24 + l.i * (U + gap[l.k] * 0.075 + Math.max(0, Math.sin(t * 0.35 + l.k * 1.9)) * 0.006); l.s[1] = Math.sin(t * 1.3 + l.blink * 7) > -0.55 ? 0.035 : 0.008; });
      racks.update(t, dt, cursor); lights.update(t, dt, cursor);
      turning.forEach((m, i) => { m.rotation.y = t * m.userData.v + i * 0.12; m.position.y = m.userData.y + Math.sin(t * 0.6 + i * 0.5) * 0.05 + gap[0] * (i < 6 ? (i - 2.5) * 0.14 : 0); });
      heart.rotation.y = t * 0.35; heart.position.y = 4.05 + Math.sin(t * 0.6) * 0.06;
      levels.forEach((g, i) => { g.position.y = g.userData.y + Math.sin(t * 0.28 + i * 2) * 0.16; g.rotation.y = Math.sin(t * 0.11 + i) * 0.025; });
      net.update(t, dt, cursor); const m = net.mesh.instanceMatrix.array; pos.forEach((q, i) => q.set(m[i * 16 + 12], m[i * 16 + 13], m[i * 16 + 14])); net2.update();
      pulses.forEach((p) => { let f = (p.at + t * p.v) % 1; if (p.back) f = 1 - f; if (p.route) p.route.point(f, v); else v.lerpVectors(p.l[0], p.l[1], f); p.p[0] = v.x; p.p[1] = v.y + (p.route ? 0.05 : 0); p.p[2] = v.z; });
      traffic.update(t, dt, cursor);
    },
    /** The red cube is one packet among the traffic: it runs the main line and returns. */
    thread(t, out) { const f = (t * 0.055) % 2; main.point(f < 1 ? f : 2 - f, out.p); out.p.y = 0.24; out.size = 0.3; out.squash = 1; out.turn = 0; },
  };
}
