/* 01 Games: a miniature game world. The controller rests on a stepped stage in the middle; a castle,
   a portal, voxel trees and all the small things of play stand around it, joined by light paths,
   and one bright cube, the player, keeps jumping along the course. */
import * as THREE from "three";
import { BLACK, RUBBER, RoundedBoxGeometry, Swarm, face, mix, plate, random, slab, smooth } from "../kit";
import { Build, FRONT, Field, Floater, Ground, at, blocks, cloud, platform, puck, sd, solid, stairs, topOf } from "../diorama";
import { leafTree, turf, turfBlock } from "../greenery";

const HOP = 1.25; // seconds per jump
/** A few cubes of lawn on the floor; raised ones (y > 0) are steps of it. */
function mound(b, rnd, x, z, y, n, s) {
  if (y > 0) { b.one(() => { for (let l = 0; l < n; l++) { const w = (n - l) * s; turf(b, x, y + l * s * 0.62, z, w, s * 0.6, w, w * 0.2); } }); return; }
  const h = s * (1.3 + rnd() * 1.1); turf(b, x, 0, z, s * 1.15, h); turf(b, x + s * 1.15, 0, z + s * 0.1, s, h * 0.42); if (n > 2) turf(b, x - s * 0.1, 0, z + s * 1.15, s, h * 0.24);
}
const INVADER = ["..#.....#..", "...#...#...", "..#######..", ".##.###.##.", "###########", "#.#######.#", "#.#.....#.#", "...##.##..."];

function controller(M, low) {
  const grip = (x, y, z) => sd.limb(Math.abs(x), y * 1.12, z, [1.95, -0.06, -0.1], [2.72, -0.42, 2.25], 0.98, 0.66);
  const f = (x, y, z) => { const top = sd.box(x, y - 0.02 + z * 0.03, z + 0.15, 2.75, 0.62, 1.25, 0.56); return sd.join(top, grip(x, y, z), 0.75); };
  const b = new Build(low), y = (x, z) => topOf(f, x, z);
  b.as("blue").add(solid(f, [-4, -1.5, -1.8], [4, 1.5, 3.3], low ? 0.14 : 0.085), 0.95);
  b.as("graphite").add(solid((x, yy, z) => Math.max(f(x, yy, z) - 0.028, Math.abs(yy + 0.16 + z * 0.06) - 0.035), [-4.1, -0.7, -1.9], [4.1, 0.3, 3.4], low ? 0.09 : 0.055), 0.93); // the seam between the shells
  // cross pad in its dish
  const px = -1.85, pz = -0.35, py = y(px, pz); b.as("graphite").puck(px, py - 0.05, pz, 0.78, 0.09, 0.95, 0.04, 56);
  b.in(px, py, pz, 0, () => { b.add(new RoundedBoxGeometry(1.14, 0.26, 0.37, 3, 0.06).translate(0, 0.12, 0), RUBBER).add(new RoundedBoxGeometry(0.37, 0.262, 1.14, 3, 0.06).translate(0, 0.12, 0), RUBBER).puck(0, 0.24, 0, 0.1, 0.02, 0.3, 0.01); });
  // two sticks
  for (const [x, z] of [[-0.78, 0.62], [0.95, 0.62]]) { const h = y(x, z); b.puck(x, h - 0.08, z, 0.57, 0.16, 0.99, 0.07, 56).puck(x, h + 0.02, z, 0.43, 0.09, 0.8, 0.03, 48).puck(x, h + 0.08, z, 0.25, 0.26, RUBBER, 0.04).puck(x, h + 0.3, z, 0.4, 0.15, RUBBER, 0.06, 48).puck(x, h + 0.425, z, 0.29, 0.03, 0.2, 0.012, 48); }
  // four buttons, menu keys, light bar, shoulder keys
  for (const [dx, dz, ink] of [[0, -0.42, "yellow"], [0.42, 0, "red"], [0, 0.42, "green"], [-0.42, 0, "sky"]]) { const x = 1.9 + dx, z = -0.42 + dz; b.as("graphite").puck(x, y(x, z) - 0.05, z, 0.235, 0.09, 0.86, 0.03).as(ink, true).puck(x, y(x, z) - 0.02, z, 0.19, 0.17, RUBBER, 0.06); }
  b.as(); for (const x of [-0.52, 0.62]) b.puck(x, y(x, -0.25) - 0.03, -0.25, 0.15, 0.09, RUBBER, 0.03);
  for (const s of [-1, 1]) b.add(new RoundedBoxGeometry(1.35, 0.42, 0.42, 3, 0.18).rotateY(s * -0.12).translate(s * 1.8, 0.2, -1.28), RUBBER);
  const g = new THREE.Group(); g.add(b.mesh(M));
  const bar = new THREE.Mesh(plate(0.62, 0.3, 0.08, 0.03, 0.008).rotateX(-Math.PI / 2), M.ink); bar.position.set(0.05, y(0.05, -0.95) + 0.005, -0.95); g.add(bar); return g;
}

function castle(b, rnd, x, z, y) {
  const crown = (cx, cz, w, h) => { const n = 3; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if ((i === 0 || j === 0 || i === n - 1 || j === n - 1) && (i + j) % 2 === 0) b.box(cx + (i - (n - 1) / 2) * (w / n), h, cz + (j - (n - 1) / 2) * (w / n), w / n - 0.04, 0.3, w / n - 0.04, 0.99, 0.06); };
  const tower = (cx, cz, w, h, roof) => {
    b.as("castle").slab(cx, y, cz, w, h, w, 0.97, 0.24).slab(cx, y, cz, w + 0.2, 0.26, w + 0.2, 0.96, 0.3).slab(cx, y + h - 0.05, cz, w + 0.3, 0.34, w + 0.3, 0.98, 0.3, 0.07); crown(cx, cz, w + 0.26, y + h + 0.27);
    for (const [dx, dz] of [[0, 1], [1, 0]]) b.as("window").box(cx + dx * (w / 2), y + h * 0.58, cz + dz * (w / 2), dx ? 0.04 : 0.16, 0.42, dz ? 0.04 : 0.16, 0.62, 0.02);
    b.as("castle"); if (roof) b.puck(cx, y + h + 0.26, cz, w * 0.36, 0.5, 0.97).as("roof").add(puck(w * 0.7, roof, 0.05, 48, 0.07).translate(cx, y + h + 0.76, cz), 0.98).puck(cx, y + h + 0.7, cz, w * 0.76, 0.12, 0.98, 0.05, 48);
  };
  const S = 1.75; b.as("castle");
  for (const [dx, dz, w, l] of [[0, -S, 2 * S, 0.4], [0, S, 2 * S, 0.4], [-S, 0, 0.4, 2 * S], [S, 0, 0.4, 2 * S]]) { b.box(x + dx, y, z + dz, w, 1.55, l, 0.93, 0.03); for (let i = 0; i < 4; i++) b.box(x + dx + (w > l ? (i - 1.5) * 0.6 : 0), y + 1.5, z + dz + (l > w ? (i - 1.5) * 0.6 : 0), 0.32, 0.3, 0.32, 0.99, 0.07); }
  tower(x - S, z + S, 0.92, 2.7, 0); tower(x + S, z + S, 0.92, 2.5, 0); tower(x - S, z - S, 0.95, 3.1, 0); tower(x + S, z - S, 0.95, 3.3, 1.5); tower(x - 0.25, z - 0.4, 1.3, 4.5, 2);
  // gate in the front wall
  b.as("frame").add(plate(1.15, 1.35, 0.5, 0.3, 0.04).translate(x, y + 0.64, z + S + 0.14), 1).as("wood", true).add(plate(0.78, 1.12, 0.36, 0.1, 0.02).translate(x, y + 0.52, z + S + 0.28), 0.64);
  return [[x - 0.25, y + 7.2, z - 0.4], [x + S, y + 5.5, z - S]];
}

/** Cloth on a pole: `n` columns, moved every frame. */
function flag(M, x, y, z, w, h, turn, checks) {
  const nx = checks ? 24 : 12, ny = checks ? 16 : 4, g = new THREE.PlaneGeometry(w, h, nx, ny).toNonIndexed().translate(w / 2, 0, 0), p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 3) { const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, dark = checks && (Math.floor((cx / w) * 6) + Math.floor((cy / h + 0.5) * 4)) % 2, t = dark ? BLACK : checks ? 1 : 0.9; for (let k = 0; k < 3; k++) col.set([t, t, t], (i + k) * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); const base = p.array.slice();
  const m = new THREE.Mesh(g, M.flag); m.castShadow = m.receiveShadow = true; m.position.set(x, y, z); m.rotation.y = turn;
  return { m, update(t) { for (let i = 0; i < p.count; i++) { const u = base[i * 3] / w; p.array[i * 3 + 2] = Math.sin(u * 5.2 - t * 2.4 + x) * 0.11 * u * w ** 0.5; p.array[i * 3 + 1] = base[i * 3 + 1] - u * u * 0.08; } p.needsUpdate = true; g.computeVertexNormals(); } };
}

export function createGames(M, low) {
  const group = new THREE.Group(), rnd = random(7), b = new Build(low), P = (a, t) => at(a, t);

  // the stage in the middle
  const stage = platform(b, rnd, 0, 0, 8.6, 7.6, 0, 1.5); platform(b, rnd, -0.25, -0.3, 7, 6, 1.5, 0.55, { tone: 0.92 });
  stairs(b, 5.95, 1.4, 0, 1.7, 5, 0.3, 0.33, FRONT * 2); stairs(b, 1.9, 5.45, 0, 1.6, 5, 0.3, 0.33);
  // the castle on its hill, with a ramp of steps down to the stage
  const [cx, cz] = P(6, -9.6); platform(b, rnd, cx, cz, 7.4, 7, 0, 3.4); platform(b, rnd, cx - 0.3, cz - 0.4, 5.4, 5.2, 3.4, 0.5, { tone: 0.9 });
  let poles; b.one(() => { poles = castle(b, rnd, cx - 0.3, cz - 0.5, 3.9); }, "castle"); stairs(b, cx - 0.3, cz + 6.05, 0, 1.6, 9, 0.38, 0.32);
  // the portal
  const [px, pz] = P(-7.8, -6.6); platform(b, rnd, px, pz, 6.4, 4.4, 0, 2); platform(b, rnd, px, pz - 0.5, 5.2, 2.8, 2, 0.5); stairs(b, px, pz + 4.2, 0, 2, 6, 0.33, 0.34);
  const arch = new THREE.Shape().moveTo(-2.3, -1.5).lineTo(-2.3, 0).absarc(0, 0, 2.3, Math.PI, 0, true).lineTo(2.3, -1.5).lineTo(1.65, -1.5).lineTo(1.65, 0).absarc(0, 0, 1.65, 0, Math.PI, false).lineTo(-1.65, -1.5), ring = (s, depth, z) => new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 4, curveSegments: 48 }).translate(px, 4, pz - 0.5 + z);
  b.one(() => { b.as("arch").add(ring(arch, 0.34, -0.45), 0.98).add(ring(arch, 0.24, 0.1), 0.98); for (const s of [-1, 1]) b.slab(px + s * 1.98, 2.5, pz - 0.5, 1.05, 0.3, 1.3, 0.97, 0.26); }, "portal");
  const glowPane = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape().moveTo(-1.62, -1.5).lineTo(1.62, -1.5).lineTo(1.62, 0).absarc(0, 0, 1.62, 0, Math.PI), 32), M.glass); glowPane.position.set(px, 4, pz - 0.5); glowPane.userData.grab = "portal"; group.add(glowPane);
  // trees and mounds
  leafTree(b, ...P(-11.2, -0.8), 1.3, 1.3); platform(b, rnd, ...P(-11.2, -0.8), 4.4, 4.4, 0, 1.3);
  leafTree(b, ...P(12.4, 4.6), 0, 1.1); leafTree(b, ...P(-3.6, -8.6), 0, 0.8);
  const [mx, mz] = P(-0.9, -11.6); platform(b, rnd, mx, mz, 6, 4.4, 0, 2.4); mound(b, rnd, mx, mz, 2.4, 4, 0.92);
  mound(b, rnd, ...P(9.6, -5.4), 0, 2, 0.8); mound(b, rnd, ...P(-12.6, -7), 0, 3, 0.85); mound(b, rnd, ...P(12.6, -8.4), 0, 3, 0.9);
  // plinths of the small things
  const plinth = (a, t, w, d, h) => { const [x, z] = P(a, t); const base = platform(b, rnd, x, z, w, d, 0, h); return Object.assign([x, h, z], { base }); };
  const coinAt = plinth(-7.6, 0.6, 2.7, 2.7, 1.9), screenAt = plinth(8.7, -1.6, 2.8, 2.8, 1.5), phonesAt = plinth(8.2, 3.2, 3, 2.7, 1.3), flagAt = plinth(-5.7, 5, 2.6, 2.6, 0.9), boxAt = plinth(5, 7, 2.6, 2.6, 0.5);
  plinth(12.4, 0.6, 2.4, 2.2, 0.5); plinth(10.6, 8, 3.4, 2.6, 0.45); plinth(-13.4, 4.4, 3, 2.6, 0.8);
  blocks(b, [[-9.4, 5.6, 0.95, 1.9], [-8.4, 6, 0.8, 0.6], [13.6, 1.4, 0.8, 1.7], [1.4, 8.6, 0.7, 0.5]]);
  // arcade screen
  b.one(() => b.in(screenAt[0], screenAt[1], screenAt[2], 0.16, () => { b.as("steel").box(0, 0, 0, 1.5, 0.14, 1, 0.98, 0.05).box(0, 0.1, 0, 0.42, 0.75, 0.3, 0.86, 0.05).as("red").add(plate(3.5, 2.7, 0.26, 0.42, 0.07).translate(0, 2.1, 0), 1).add(plate(3.02, 2.2, 0.1, 0.06, 0.02).translate(0, 2.1, 0.2), BLACK); }), "arcade");
  const screen = new THREE.Group(), px2 = 0.125; screen.position.set(screenAt[0], screenAt[1] + 2.1, screenAt[2]); screen.rotation.y = 0.16; screen.userData.grab = "arcade"; group.add(screen);
  const bits = []; INVADER.forEach((row, j) => [...row].forEach((c, i) => { if (c === "#") bits.push(slab(px2, px2, 0.02, (i - 5) * px2, (3.5 - j) * px2, 0)); }));
  const invader = new THREE.Group(); bits.forEach((g) => invader.add(new THREE.Mesh(g, M.onScreen))); invader.userData.ink = "mint"; invader.position.z = 0.25; screen.add(invader);
  // checkered flag, castle flags
  b.one(() => b.as("steel").puck(flagAt[0], flagAt[1], flagAt[2], 0.26, 0.14, 0.95).add(new THREE.CylinderGeometry(0.075, 0.075, 3, 20).translate(flagAt[0], flagAt[1] + 1.55, flagAt[2]), 0.9).as("gold").add(new THREE.SphereGeometry(0.17, 24, 16).translate(flagAt[0], flagAt[1] + 3.1, flagAt[2]), 0.96), "flag");
  b.one(() => poles.forEach(([x, y, z]) => b.as("brass").add(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 10).translate(x, y + 0.45, z), 0.85)), "castle");
  const flags = [flag(M, flagAt[0], flagAt[1] + 2.35, flagAt[2], 1.9, 1.15, FRONT, true), ...poles.map(([x, y, z], i) => flag(M, x, y + 0.8, z, 0.75 - i * 0.1, 0.32, FRONT, false))]; flags.forEach((f, i) => { f.m.userData.grab = i ? "castle" : "flag"; f.m.userData.ink = i ? "red/fabric" : "white/fabric"; group.add(f.m); });
  group.add(b.mesh(M));

  // hero and floating things
  const floats = [], float = (o, x, y, z, turn, opts) => { o.position.set(x, y, z); o.rotation.y += turn; group.add(o); floats.push(new Floater(o, opts)); return o; };
  const pad = new THREE.Group(), inner = controller(M, low); inner.rotation.set(0.42, 0.3, 0.02, "YXZ"); inner.scale.setScalar(1.22); pad.add(inner); float(pad, -0.1, 3.95, -0.1, FRONT, { bob: 0.07, speed: 0.7, sway: 0.025, reach: 4, lift: 0.25 });
  { // headphones: they lean on their cups
    const h = new Build(low), arc = new THREE.TorusGeometry(1.05, 0.13, 14, 60, Math.PI); arc.scale(1, 1, 1.5); h.as("leather").add(arc.translate(0, 0.95, 0), 0.98);
    for (const s of [-1, 1]) h.as("steel").add(new RoundedBoxGeometry(0.2, 0.6, 0.34, 3, 0.08).translate(s * 1.06, 0.78, 0), 0.92).as("orange").add(puck(0.58, 0.3, 0.12, 48).rotateZ(s * -Math.PI / 2).translate(s * 1.0, 0.4, 0), 1).as("steel").add(puck(0.36, 0.06, 0.02, 40).rotateZ(s * -Math.PI / 2).translate(s * 1.28, 0.4, 0), 0.9).as("leather").add(new THREE.TorusGeometry(0.4, 0.17, 14, 40).rotateY(Math.PI / 2).translate(s * 0.92, 0.4, 0), 0.86);
    const o = new THREE.Group(), m = h.mesh(M); m.rotation.x = -0.16; m.scale.setScalar(1.15); o.add(m); float(o, phonesAt[0], phonesAt[1] + 0.28, phonesAt[2], FRONT + 0.5, { bob: 0.04, speed: 0.8, phase: 2 });
  }
  { // mystery block
    const h = new Build(low); h.as("box").box(0, -0.85, 0, 1.7, 1.7, 1.7, 0.96, 0.24); const mark = ["###", "..#", ".##", ".#.", "...", ".#."];
    for (let k = 0; k < 4; k++) h.in(0, 0, 0, (k * Math.PI) / 2, () => { h.as("white"); mark.forEach((r, j) => [...r].forEach((c, i) => { if (c === "#") h.box((i - 1) * 0.21, (2.5 - j) * 0.21 - 0.105, 0.87, 0.215, 0.215, 0.12, 1, 0.02); })); for (const s of [-1, 1]) for (const q of [-1, 1]) h.box(s * 0.66, q * 0.66 - 0.05, 0.85, 0.1, 0.1, 0.05, 0.8, 0.02); });
    h.as("orange").add(plate(0.62, 0.62, 0.05, 0.05, 0.01).rotateX(-Math.PI / 2).translate(0, 0.86, 0), 0.86); const [x, z] = P(5, 7), o = new THREE.Group(); o.add(h.mesh(M)); float(o, x, 1.5, z, 0.1, { bob: 0.12, speed: 0.9, phase: 1, sway: 0.08, lift: 0.8, reach: 2.2 });
  }
  { // parcel under a parachute
    const h = new Build(low), n = 10, dome = new THREE.SphereGeometry(1.75, 60, 18, 0, Math.PI * 2, 0, Math.PI * 0.46), p = dome.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), r = 0.93 + 0.07 * Math.abs(Math.sin((a * n) / 2)); p.setXYZ(i, p.getX(i) * r, p.getY(i) * 0.92, p.getZ(i) * r); } dome.computeVertexNormals();
    h.as("red/fabric").add(dome.clone().translate(0, 2.35, 0), 0.99); const lid = dome.scale(0.97, 0.9, 0.97), ix = lid.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; lid.computeVertexNormals(); h.add(lid.translate(0, 2.35, 0), 0.72);
    h.as("trim/fabric"); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, A = new THREE.Vector3(Math.cos(a) * 1.6, 2.6, Math.sin(a) * 1.6), B = new THREE.Vector3(Math.cos(a) * 0.12, 0.62, Math.sin(a) * 0.12), l = A.distanceTo(B); h.add(new THREE.CylinderGeometry(0.022, 0.022, l, 6).applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), A.sub(B).normalize()), new THREE.Vector3(1, 1, 1))), 0.84); }
    h.as("timber").box(0, -0.55, 0, 1.15, 1.1, 1.15, 0.9, 0.05).as("wood"); for (const s of [-1, 1]) for (const q of [-1, 1]) h.box(s * 0.53, -0.59, q * 0.53, 0.18, 1.18, 0.18, 0.99, 0.03); for (const y of [-0.59, 0.43]) for (const s of [-1, 1]) h.box(0, y, s * 0.53, 1.1, 0.16, 0.18, 0.98, 0.03).box(s * 0.53, y, 0, 0.18, 0.16, 1.1, 0.98, 0.03);
    h.box(0, 0.5, 0, 0.3, 0.14, 0.3, 0.9); const o = new THREE.Group(); o.add(h.mesh(M)); const [x, z] = P(-6.7, -8.2); float(o, x, 9, z, 0.2, { bob: 0.32, speed: 0.45, sway: 0.12, phase: 3 });
  }
  const coin = new Build(low); coin.as("gold").add(new THREE.TorusGeometry(0.55, 0.12, 16, 56), 1).add(puck(0.5, 0.12, 0.03, 48).rotateX(Math.PI / 2).translate(0, 0, -0.06), 0.8); const coinO = new THREE.Group(); coinO.add(coin.mesh(M)); for (const s of [-1, 1]) { const star = new THREE.Mesh(face(0.2, 0.46, 0.08, 0, 0, 0.075), M.ink); star.userData.ink = "shine"; star.rotation.y = s < 0 ? Math.PI : 0; coinO.add(star); } coinO.position.set(coinAt[0], coinAt[1] + 0.85, coinAt[2]); group.add(coinO);
  for (const [a, t, y, s, k] of [[-12, -9.5, 11.2, 1, 3], [1.6, -12, 11.4, 0.8, 5], [12, -10.5, 11, 0.9, 8], ...(low ? [] : [[-14.5, -12, 7.6, 0.9, 11]])]) { const [x, z] = P(a, t); float(cloud(M, low, k, s), x, y, z, FRONT + 0.25, { bob: 0.2, speed: 0.35, phase: k }); }

  // the course: tiles from the portal round the stage to the front steps
  const stops = [[-6.6, -2.2, 2.5], [-5.4, 0.6, 2.9], [-4.3, 2.7, 2.5], [-2.7, 4.6, 2.1], [-0.8, 5.9, 1.8], [1.3, 6.6, 1.5]].map(([a, t, y]) => { const [x, z] = P(a, t); return [x, y, z]; });
  const bobAt = (i, t) => Math.sin(t * 0.8 + i * 1.3) * 0.06, course = new Swarm(turfBlock(1, 0.3, 1, low), M.pale, stops.map((p, i) => ({ p, bob: [0.06, 0.8, i * 1.3] }))), under = new Swarm(new RoundedBoxGeometry(0.56, 0.3, 0.56, 2, 0.05), M.mid, stops.map((p, i) => ({ p: [p[0], p[1] - 0.28, p[2]], bob: [0.06, 0.8, i * 1.3] }))); course.mesh.userData.grab = under.mesh.userData.grab = (i) => `tile ${i}`; course.mesh.userData.ink = "moss"; group.add(course.mesh, under.mesh);

  // cables from base to base, and blocks that answer the cursor
  const ground = new Ground(M, group, low, [[[coinAt.base, "x", 0], [stage, "z", -0.15]], [[flagAt.base, "z", 0], [boxAt.base, "z", 0]], [[stage, "x", -0.1], [phonesAt.base, "z", 0]], [[boxAt.base, "x", 0], [phonesAt.base, "x", 0]], [[screenAt.base, "z", 0], [stage, "x", -0.35]]], { seed: 3 });
  const spots = []; for (let i = 0; i < (low ? 12 : 22); i++) { const [x, z] = P((rnd() - 0.42) * 26, (rnd() - 0.4) * 24); if (Math.abs(x) < 5.6 && Math.abs(z) < 5.6 || Math.hypot(x - cx, z - cz) < 5.6) continue; const s = 0.3 + rnd() ** 2 * 0.6; spots.push([x, -s * 0.15, z, s]); }
  const field = new Field(M, spots, 9, turfBlock(1, 1, 1, low, 0.1)); field.mesh.userData.ink = "moss"; group.add(field.mesh);

  const top = (i, t) => stops[i][1] + bobAt(i, t) + 0.15;
  return {
    group, shift: [0.7, -4.5], hero: [pad],
    update(t, dt, cursor) {
      floats.forEach((f) => f.update(t, dt, cursor)); flags.forEach((f) => f.update(t)); course.update(t, dt, cursor); under.update(t, dt, cursor); ground.update(t, dt, cursor); field.update(t, dt, cursor);
      coinO.rotation.y = t * 0.8; coinO.position.y = coinAt[1] + 0.85 + Math.sin(t * 1.1) * 0.08;
      invader.position.x = Math.round(Math.sin(t * 0.7) * 4) * px2 * 0.8; invader.position.y = Math.floor(t * 1.6) % 2 ? 0.06 : 0;
    },
    /** Where the bright cube is: jumping along the course and back. */
    thread(t, out) {
      const beat = t / HOP, last = stops.length - 1, step = Math.floor(beat) % (last * 2), f = beat % 1, i = step < last ? step : last * 2 - step, j = step < last ? step + 1 : i - 1;
      const k = smooth(0.18, 0.92, f), sq = f < 0.18 ? Math.sin((f / 0.18) * Math.PI) * 0.22 : 0;
      out.p.set(mix(stops[i][0], stops[j][0], k), mix(top(i, t), top(j, t), k) + 0.22 * (1 - sq) + Math.sin(k * Math.PI) * 0.8, mix(stops[i][2], stops[j][2], k));
      out.size = 0.44; out.squash = 1 - sq; out.turn = (step + k) * Math.PI * 0.5;
    },
  };
}
