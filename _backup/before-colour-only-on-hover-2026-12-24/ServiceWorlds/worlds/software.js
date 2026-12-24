/* 02 Business Software: a miniature technology city. Server racks and databases stand on the central
   stage, offices, a cloud station and an analytics wall around it on a clean floor,
   tied together by the network above; light pulses on it are the traffic. */
import * as THREE from "three";
import { BLACK, RUBBER, Links, Route, RoundedBoxGeometry, Springs, Swarm, frame, near, plate, random, slab } from "../kit";
import { Build, FRONT, Floater, Ground, at, building, cloud, platform, scenery, stairs } from "../diorama";
import { loft, sideOf } from "../forms";

const U = 0.3, BASE = 2.05; // one server unit with its gap; height of the central stage
const RACKS = [ // x, z, width, depth, units, standing height
  [-2, -2, 1.75, 1.75, 17, BASE], [0.1, -2.15, 1.75, 1.6, 13, BASE], [-2.15, 0.1, 1.6, 1.75, 11, BASE], [2.15, -2.1, 1.6, 1.6, 8, BASE],
  [...at(-8.6, 0.4), 1.6, 1.6, 9, 0.9], [...at(-10.4, -1.2), 1.6, 1.6, 13, 0.9],
];

/* The analytics wall: a display with a chart that keeps changing. */
function dashboard(M, low, w, h) {
  const g = new THREE.Group(), b = new Build(low); b.as("steel").add(plate(w + 0.44, h + 0.44, 0.22, 0.36, 0.06), 0.97).add(plate(w, h, 0.1, 0.05, 0.015).translate(0, 0, 0.18), BLACK); g.add(b.mesh(M));
  const soft = [], ink = [], Z = 0.225; soft.push(slab(w * 0.3, 0.09, 0.01, -w * 0.3, h * 0.4, Z), slab(w * 0.16, 0.06, 0.01, -w * 0.37, h * 0.33, Z));
  ink.push(new THREE.RingGeometry(h * 0.115, h * 0.17, 48, 1, 0.5, 4.4).translate(w * 0.32, h * 0.2, Z)); soft.push(new THREE.RingGeometry(h * 0.115, h * 0.17, 48, 1, 5, 1.7).translate(w * 0.32, h * 0.2, Z));
  for (let i = 0; i < 4; i++) soft.push(slab(w * (0.24 - (i % 2) * 0.07), 0.07, 0.01, w * 0.32, -h * 0.06 - i * h * 0.1, Z)); for (let i = 0; i < 4; i++) soft.push(slab(w * 0.56, 0.012, 0.01, -w * 0.17, -h * 0.38 + i * h * 0.18, Z));
  soft.forEach((x) => g.add(new THREE.Mesh(x, M.onScreenSoft))); ink.forEach((x) => g.add(new THREE.Mesh(x, M.onScreen)));
  const items = Array.from({ length: 7 }, (_, i) => ({ p: [-w * 0.41 + i * w * 0.08, 0, Z + 0.03], s: [w * 0.045, 1, 0.09] })), bars = new Swarm(new THREE.BoxGeometry(1, 1, 1), M.onScreen, items, { cast: false }); g.add(bars.mesh);
  return { g, update(t, dt, cursor) { items.forEach((b2, i) => { const v = h * (0.24 + 0.17 * Math.sin(i * 0.75 + t * 0.35) + 0.13 * Math.sin(i * 1.9 - t * 0.5)) + 0.06; b2.s[1] = v; b2.p[1] = -h * 0.38 + v / 2; }); bars.update(t, dt, cursor); } };
}

export function createSoftware(M, low) {
  const group = new THREE.Group(), rnd = random(19), b = new Build(low, { led: true }), still = { power: 0 };
  // the stage of the data centre
  const stage = platform(b, rnd, 0, 0, 8.8, 8.8, 0, 1.5); platform(b, rnd, -0.3, -0.3, 7.4, 7.4, 1.5, 0.55, { tone: 0.92 }); stairs(b, 2.6, 6.05, 0, 1.6, 5, 0.3, 0.33); stairs(b, 6.05, 2.4, 0, 1.6, 5, 0.3, 0.33, FRONT * 2);
  // databases: stacked drums
  const drum = (x, z, y, r, n) => b.one(() => { for (let i = 0; i < n; i++) b.as("drum").puck(x, y + i * 0.56, z, r, 0.5, 0.97, 0.09, 56).as(i < n - 1 ? "led" : "drum").puck(x, y + i * 0.56 + 0.44, z, r * 0.93, 0.14, 0.74, 0.02, 48); b.as("drum").puck(x, y + n * 0.56 - 0.04, z, r * 0.72, 0.05, 0.9, 0.02, 48); });
  drum(2.05, 0.35, BASE, 0.95, 3); drum(0.1, 2.3, BASE, 0.8, 2);
  // offices on their hill
  const [ox, oz] = at(5.4, -10); platform(b, rnd, ox, oz, 9, 7.4, 0, 1.6);
  building(b, rnd, ox - 2.5, oz - 1.4, 1.6, 2.1, 2.1, 5.8); building(b, rnd, ox + 0.5, oz - 1.7, 1.6, 2, 2, 4.1); building(b, rnd, ox + 3, oz - 1, 1.6, 1.8, 2.2, 5); building(b, rnd, ox - 2.4, oz + 1.6, 1.6, 2, 1.9, 2.4, { cols: 3, wall: "sand" }); building(b, rnd, ox + 0.7, oz + 1.5, 1.6, 1.9, 1.7, 1.7, { cols: 3 }); stairs(b, ox + 2.8, oz + 5, 0, 1.5, 5, 0.32, 0.34);
  // the cloud station
  const [kx, kz] = at(-6.6, -7.6); platform(b, rnd, kx, kz, 5.6, 5, 0, 1.1); platform(b, rnd, kx, kz, 3.6, 3.2, 1.1, 0.4, { tone: 0.92 }); b.one(() => b.as("hub").puck(kx, 1.5, kz, 1.15, 0.22, 0.98, 0.07, 56).as("led").puck(kx, 1.7, kz, 0.8, 0.1, 0.78, 0.03, 48));
  // plinths
  const plinth = (a, t, w, d, h) => { const [x, z] = at(a, t); const base = platform(b, rnd, x, z, w, d, 0, h); return Object.assign([x, h, z], { base }); };
  const side = plinth(-9.5, -0.4, 5, 3.2, 0.9), wall = plinth(6.6, -3.8, 3.8, 2.8, 2.6), chart = plinth(-6.2, 2.6, 3.2, 2.8, 0.6), safe = plinth(6.5, 3, 2.6, 2.5, 0.9);
  const ground = new Ground(M, group, low, [[[chart.base, "x", 0], [stage, "z", 0.05]], [[stage, "x", 0], [safe.base, "z", 0]], [[wall.base, "x", 0], [safe.base, "x", 0]], [[side.base, "z", 0.2], [chart.base, "z", 0]]], { seed: 11, beads: M.led });
  building(b, rnd, ...at(-13, -4.4), 0, 2, 2, 3.6); building(b, rnd, ...at(0.2, -11.4), 0, 2.2, 2, 3.1, { wall: "slate" });
  scenery(b, rnd, [[-3, -11, "tree", 0.85], [12.8, -4.4, "mound", 0.9], [-12, -9.6, "mound", 1]]);
  // a shield for what is kept safe
  const shield = new THREE.Shape().moveTo(0, 0.95).bezierCurveTo(0.3, 0.75, 0.55, 0.68, 0.8, 0.66).lineTo(0.8, 0).bezierCurveTo(0.78, -0.5, 0.4, -0.85, 0, -1.05).bezierCurveTo(-0.4, -0.85, -0.78, -0.5, -0.8, 0).lineTo(-0.8, 0.66).bezierCurveTo(-0.55, 0.68, -0.3, 0.75, 0, 0.95);
  const sh = new Build(low), cut = (s, d) => new THREE.ExtrudeGeometry(shield, { depth: d, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 18 }).scale(s, s, 1); sh.as("gold").add(cut(1.1, 0.22), 0.97).as("green", true).add(cut(0.84, 0.05).translate(0, 0, 0.25), RUBBER); const shieldO = new THREE.Group(); shieldO.add(sh.mesh(M));
  for (const [x, y, l, a] of [[-0.2, -0.13, 0.42, -0.78], [0.14, 0.05, 0.8, 0.86]]) { const m = new THREE.Mesh(slab(l, 0.13, 0.03).rotateZ(a).translate(x, y, 0.38), M.onScreen); m.userData.ink = "white"; shieldO.add(m); }
  group.add(b.mesh(M));

  const floats = [], float = (o, x, y, z, turn, opts) => { o.position.set(x, y, z); o.rotation.y += turn; group.add(o); floats.push(new Floater(o, opts)); };
  float(shieldO, safe[0], safe[1] + 1.5, safe[2], FRONT - 0.15, { bob: 0.08, speed: 0.7, sway: 0.1 });
  const board = dashboard(M, low, 3.9, 2.5), post = new Build(low); post.as("steel").box(0, 0, 0, 2, 0.14, 1.1, 0.98).box(-0.7, 0.1, 0, 0.22, 0.7, 0.24, 0.86).box(0.7, 0.1, 0, 0.22, 0.7, 0.24, 0.86); const wallO = new THREE.Group(), postM = post.mesh(M); board.g.position.y = 2.15; wallO.add(board.g, postM); wallO.position.set(...wall); wallO.rotation.y = 0.2; group.add(wallO);
  float(cloud(M, low, 21, 1.15), kx, 4.4, kz, FRONT + 0.3, { bob: 0.14, speed: 0.5 }); for (const [a, t, y, s, k] of [[-5.6, -11, 8.6, 0.8, 5], [11.6, -10, 8.6, 0.75, 8], [-12.4, -10, 7.4, 0.9, 12]]) { const [x, z] = at(a, t); float(cloud(M, low, k, s), x, y, z, FRONT + 0.2, { bob: 0.2, speed: 0.35, phase: k }); }
  // up and down between station and cloud
  const arrows = [-1, 1].map((s) => { const a = new Build(low); a.as(s < 0 ? "red" : "green").box(0, -0.42, 0, 0.16, 0.55, 0.16, 1, 0.04).add(new THREE.ConeGeometry(0.26, 0.4, 4).rotateY(Math.PI / 4).translate(0, 0.3, 0), 1); const m = a.mesh(M); if (s < 0) m.rotation.x = Math.PI; m.userData.s = s; const [x, z] = at(s * 0.42, 0); m.position.set(kx + x, 2.6, kz + z); group.add(m); return m; });

  // racks: every unit is its own plate, so a rack can open up when the cursor comes near
  const units = [], leds = [], cores = new Build(low);
  RACKS.forEach(([x, z, w, d, n, y0], k) => {
    cores.one(() => cores.as("core").box(x, y0, z, w * 0.88, (n - 0.4) * U, d * 0.88, 0.62).as("steel").box(x, y0, z, w + 0.2, 0.12, d + 0.2, 0.98), `rack ${k}`);
    for (let i = 0; i < n; i++) {
      units.push({ k, i, p: [x, 0, z], s: [w, 1, d], tone: (i % 4 === 3 ? 0.86 : 0.95) + rnd() * 0.05 });
      const m = low ? 1 : 2 + Math.floor(rnd() * 2); for (let j = 0; j < m; j++) { const s = j ? 0.07 : 0.2 + 0.4 * rnd(), blink = rnd() * 9, u = -0.36 + j * 0.13 + (j ? 0.36 : 0.08); leds.push({ k, i, blink, p: [x + w * u, 0, z + d / 2 + 0.004], s: [s, 0.045, 0.02], h: 0.045 }, { k, i, blink, p: [x + w / 2 + 0.004, 0, z - d * u], s: [0.02, 0.045, s], h: 0.045 }); }
    }
  });
  const racks = new Swarm(loft(1, 1, 0.13, sideOf(-(U - 0.05) / 2, (U - 0.05) / 2, 0.045)), M.body, units), lights = new Swarm(new THREE.BoxGeometry(1, 1, 1), M.ink, leds, { cast: false, receive: false }); const coreMesh = cores.mesh(M); coreMesh.userData.after = 0.9; // when it is built up, the plates go first and hide it
  racks.mesh.userData.grab = (i) => `rack ${units[i].k}`; lights.mesh.userData.grab = (i) => `rack ${leds[i].k}`; racks.mesh.userData.ink = "server"; lights.mesh.userData.ink = (i) => (leds[i].i % 5 === 2 ? "amber" : leds[i].blink > 5.5 ? "mint" : "led"); group.add(racks.mesh, lights.mesh, coreMesh);
  const open = new Springs(RACKS.length, 22, 7);

  // the engine: a stack of frames turning against each other, over the drums
  const turning = [], [hx, hz] = [1.75, 1.95]; for (let i = 0; i < 5; i++) { const s = 1.7 - Math.abs(i - 2) * 0.36, m = new THREE.Mesh(frame(s, s, 0.14, 0.13, 0.12).rotateX(Math.PI / 2), i % 2 ? M.metal : M.pale); m.castShadow = m.receiveShadow = true; m.position.set(hx, BASE + 1.7 + i * 0.34, hz); m.userData = { y: m.position.y, v: (i % 2 ? -1 : 1) * (0.1 + i * 0.018) }; m.userData.grab = "engine"; m.userData.ink = i % 2 ? "ember" : "frost"; group.add(m); turning.push(m); }
  const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), M.metal); heart.position.set(hx, BASE + 2.38, hz); heart.castShadow = true; heart.userData.grab = "engine"; heart.userData.ink = "flare"; group.add(heart);
  // bars that grow on the chart plinth
  const growth = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) growth.push({ p: [chart[0] - 1.05 + i * 0.7, 0, chart[2] - 0.75 + j * 0.75], s: [0.5, 1, 0.5], i, j, tone: 0.9 + ((i + j) % 2) * 0.08 }); const bars = new Swarm(new RoundedBoxGeometry(1, 1, 1, 2, 0.05), M.pale, growth); bars.mesh.userData.ink = (i) => ["lime", "yellow", "orange", "flame"][growth[i].i]; group.add(bars.mesh);

  // the network above: nodes tied to their neighbours and down to the racks
  const nodes = []; for (let i = 0; i < (low ? 8 : 13); i++) { const [x, z] = at(-5.6 + (i % 5) * 2.7 + rnd(), -4.6 + Math.floor(i / 5) * 2.1 + rnd()); const y = 8 + rnd() * 1.6; nodes.push({ p: [x, y, z], y, s: 0.13 + rnd() * 0.12, bob: [0.12, 0.35 + rnd() * 0.3, rnd() * 6] }); }
  const net = new Swarm(new THREE.SphereGeometry(1, 20, 14), M.metal, nodes, { push: 1.2, radius: 2.4 }), pos = nodes.map((n) => new THREE.Vector3(...n.p)), ties = [], tops = []; // tops: where the net is tied to a rack
  nodes.forEach((n, i) => { nodes.map((m, j) => [j, pos[i].distanceTo(pos[j])]).filter(([j]) => j > i).sort((a, c) => a[1] - c[1]).slice(0, 2).forEach(([j, d]) => { if (d < 5) ties.push([pos[i], pos[j]]); }); });
  [0, 1, 2, 5].forEach((k) => { const r = RACKS[k], top = new THREE.Vector3(r[0], r[5] + r[4] * U, r[1]); tops.push([top, top.clone(), units.findIndex((x) => x.k === k)]); ties.push([top, pos.reduce((a, c) => (c.distanceTo(top) < a.distanceTo(top) ? c : a))]); });
  const net2 = new Links(M.line, ties, 0.035); const pulses = ties.filter((_, i) => i % 2 === 0).map((l, i) => ({ l, at: rnd(), v: 0.14 + rnd() * 0.12, back: i % 2, p: [0, 0, 0], s: 0.085 })), traffic = new Swarm(new THREE.SphereGeometry(1, 12, 8), M.brass, pulses, { cast: false, receive: false }), v = new THREE.Vector3(); group.add(traffic.mesh);
  net2.mesh.castShadow = net.mesh.castShadow = false; for (const m of [net.mesh, net2.mesh, traffic.mesh]) m.userData.after = 1.5; // it hangs from the racks, so it waits for them
  net.mesh.userData.ink = "gold"; net2.mesh.userData.grab = traffic.mesh.userData.grab = false; group.add(net.mesh, net2.mesh);

  const run = new Route([[-3.6, 1.6], [-3.6, 3.1], [3.1, 3.1], [3.1, -1]].map(([x, z]) => new THREE.Vector3(x, 0, z)));

  return {
    group, shift: [-0.9, -1.8], hero: [coreMesh, racks.mesh, lights.mesh],
    update(t, dt, cursor) {
      const gap = RACKS.map(([x, z, , , n, y0], k) => open.to(k, near(cursor, x, y0 + n * U * 0.5, z, 2.2), dt)), rise = (o) => RACKS[o.k][5] + 0.27 + o.i * (U + gap[o.k] * 0.07);
      units.forEach((u) => { u.p[1] = rise(u); }); leds.forEach((l) => { l.p[1] = rise(l); l.s[1] = Math.sin(t * 1.3 + l.blink * 7) > -0.55 ? l.h : 0.012; }); racks.update(t, dt, still); lights.update(t, dt, still);
      turning.forEach((m, i) => { m.rotation.y = t * m.userData.v + i * 0.12; m.position.y = m.userData.y + Math.sin(t * 0.6 + i * 0.5) * 0.04; }); heart.rotation.y = t * 0.35;
      growth.forEach((g) => { const h = 0.35 + g.i * 0.36 + g.j * 0.05 + 0.22 * Math.sin(t * 0.6 + g.i * 0.9 + g.j * 1.7); g.s[1] = h; g.p[1] = chart[1] + h / 2; }); bars.update(t, dt, still);
      arrows.forEach((m) => { m.position.y = 2.65 + Math.sin(t * 1.1) * 0.16 * m.userData.s; });
      nodes.forEach((n) => { n.p[1] = n.y + (cursor.pass ?? 0) * 4.5; }); // the net lifts to let the camera through
      net.update(t, dt, cursor); const m = net.mesh.instanceMatrix.array; pos.forEach((q, i) => q.set(m[i * 16 + 12], m[i * 16 + 13], m[i * 16 + 14])); pos.forEach((q, i) => net.mesh.userData.pull?.(i, q)); tops.forEach(([q, home, i]) => { q.copy(home); racks.mesh.userData.pull?.(i, q); }); net2.update(); // the lines stay tied to a node or rack that is being pulled
      pulses.forEach((p) => { let f = (p.at + t * p.v) % 1; if (p.back) f = 1 - f; v.lerpVectors(p.l[0], p.l[1], f); p.p[0] = v.x; p.p[1] = v.y; p.p[2] = v.z; }); traffic.update(t, dt, still);
      board.update(t, dt, still); ground.update(t, dt, still); floats.forEach((f) => f.update(t, dt, cursor));
    },
    /** The bright cube is one packet: it runs round the front of the stage and returns. */
    thread(t, out) { const f = (t * 0.07) % 2; run.point(f < 1 ? f : 2 - f, out.p); out.p.y = BASE + 0.27; out.size = 0.42; out.squash = 1; out.turn = 0; },
  };
}
