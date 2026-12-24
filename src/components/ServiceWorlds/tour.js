/* The way of the red cube through a world: from object to object, over and around whatever stands between them,
   until it has been on all of them, and round again. Nothing is laid out by hand: the world is looked at from above once
   (how high it is at each place, and which object is on top there), every object gets a place to land that the
   camera can see, and the order is the shortest round trip. The cube stays on an object that moves or is dragged. */
import * as THREE from "three";
import { clamp01, mix, smooth } from "./kit";

const HALF = 20, CELL = 0.2, N = Math.round((HALF * 2) / CELL); // what is looked at: a square around the centre of the world
const TINY = 0.9, SMALL = 1.2; // objects below TINY (nodes of a net) are not in the way; below SMALL they are not visited
const APART = 1.2; // places to land closer together than this count as one
const REST = 0.62, CROUCH = 0.16; // seconds on an object (its colours come up meanwhile, bloom.js), the last of them spent gathering for the jump
const AIR = 0.18; // room between the cube and what it passes
const BENDS = [0, 0.18, -0.18, 0.36, -0.36, 0.6, -0.6]; // ways round an obstacle: how far to the side, per unit of distance

const arch = (k) => Math.pow(Math.max(0, 4 * k * (1 - k)), 0.7);

/**
 * @param world  { group, cube: edge length of the red cube there }, standing in its place and prepared by grab.js
 * @param z      where the centre of that world is
 */
export function createTour(world, index, z, grab) {
  const top = new Float32Array(N * N), owner = new Int32Array(N * N).fill(-1), from = []; // from: [mesh, instance, object] an entry of `owner` stands for
  const size = world.cube, v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Matrix4();
  const col = (x) => Math.floor((x + HALF) / CELL), row = (w) => Math.floor((w - z + HALF) / CELL), inside = (i, j) => i >= 0 && j >= 0 && i < N && j < N;
  const height = (x, w) => { const i = col(x), j = row(w); return inside(i, j) ? top[j * N + i] : 0; };
  const put = (i, j, y, who) => { if (inside(i, j) && y > top[j * N + i]) { top[j * N + i] = y; owner[j * N + i] = who; } };

  /* ---- the world from above ---- */
  const triangle = (who) => {
    for (const [p, q] of [[a, b], [b, c], [c, a]]) { // along its edges: upright and slim ones lie between the middles of the cells
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(q.x - p.x), Math.abs(q.z - p.z)) / (CELL * 0.6))); for (let s = 0; s < n; s++) { const k = s / n; put(col(mix(p.x, q.x, k)), row(mix(p.z, q.z, k)), mix(p.y, q.y, k), who); }
    }
    const det = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z); if (Math.abs(det) < 1e-9) return;
    const i0 = col(Math.min(a.x, b.x, c.x)), i1 = col(Math.max(a.x, b.x, c.x)), j0 = row(Math.min(a.z, b.z, c.z)), j1 = row(Math.max(a.z, b.z, c.z));
    for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) {
      const x = (i + 0.5) * CELL - HALF, w = (j + 0.5) * CELL - HALF + z, p = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (w - c.z)) / det, q = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (w - c.z)) / det;
      if (p >= 0 && q >= 0 && p + q <= 1) put(i, j, p * a.y + q * b.y + (1 - p - q) * c.y, who);
    }
  };
  world.group.updateMatrixWorld(true);
  world.group.traverse((mesh) => {
    if (!mesh.isMesh || mesh.material.transparent || mesh.userData.grab === false || !mesh.geometry.attributes.aGrab) return;
    const g = mesh.geometry, p = g.attributes.position, ids = g.attributes.aGrab.array, order = g.index?.array, n = order ? order.length : p.count, known = new Map();
    const entry = (id, instance) => { if (!known.has(id)) { const t = grab.things[id]; known.set(id, t && t.world === index && t.size >= TINY ? from.push([mesh, instance, t]) - 1 : -1); } return known.get(id); };
    for (let k = 0; k < (mesh.isInstancedMesh ? mesh.count : 1); k++) {
      if (mesh.isInstancedMesh) { known.clear(); if (entry(ids[k], k) < 0) continue; mesh.getMatrixAt(k, m); m.premultiply(mesh.matrixWorld); } else m.copy(mesh.matrixWorld);
      for (let i = 0; i < n; i += 3) {
        const [e, f, h] = order ? [order[i], order[i + 1], order[i + 2]] : [i, i + 1, i + 2], who = mesh.isInstancedMesh ? entry(ids[k], k) : entry(ids[e], null); if (who < 0) continue;
        a.fromBufferAttribute(p, e).applyMatrix4(m); b.fromBufferAttribute(p, f).applyMatrix4(m); c.fromBufferAttribute(p, h).applyMatrix4(m); triangle(who);
      }
    }
  });

  /* ---- where to land ---- */
  /** How well the cube stands on a cell: 1 all of it on something level, less on an edge or a tip; below 0 it would stick in something. */
  const stand = (i, j) => { const y = top[j * N + i], r = Math.ceil(size / 2 / CELL); let on = 0, all = 0; for (let q = -r; q <= r; q++) for (let p = -r; p <= r; p++) { if (!inside(i + p, j + q)) return -1; const d = top[(j + q) * N + i + p] - y; if (d > 0.16) return -1; all++; if (d > -0.16) on++; } return on / all; };
  const hidden = (p, eye) => { for (let s = 0.6; s < 24; s += 0.3) { v.copy(eye).sub(p).setLength(s).add(p); if (height(v.x, v.z) > v.y + 0.1) return true; } return false; };
  const cells = new Map(); for (let k = 0; k < N * N; k++) { if (owner[k] < 0) continue; const t = from[owner[k]][2]; if (t.size < SMALL) continue; if (!cells.has(t)) cells.set(t, []); cells.get(t).push(k); }

  /** A place on an object as it is now. Things that turn round and round (`userData.spins`) only take it along, they do not turn it; on those
      that tumble ("tumbles") it keeps to the top. */
  const matrix = (s, out) => { if (s.instance == null) return out.copy(s.mesh.matrixWorld); s.mesh.getMatrixAt(s.instance, out); return out.premultiply(s.mesh.matrixWorld); };
  const crest = (s, out) => { // the highest point of something that tumbles: a mean of its uppermost corners, so that it wanders and never jumps
    const p = s.mesh.geometry.attributes.position; let high = -1e9, sum = 0; for (let i = 0; i < p.count; i++) high = Math.max(high, v.fromBufferAttribute(p, i).applyMatrix4(m).y);
    out.set(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); const w = Math.exp((v.y - high) * 14); if (w < 1e-3) continue; out.addScaledVector(v, w); sum += w; } out.divideScalar(sum).y = high; return out;
  };
  const live = (s, out) => { matrix(s, m); if (s.spins === "tumbles") crest(s, out); else if (s.spins) out.setFromMatrixPosition(m).add(s.local); else out.copy(s.local).applyMatrix4(m); return grab.carry(s.t, out); };

  let stops = [], legs = [], total = 0;
  /** Lays out the round trip for what `camera` sees of the world. */
  const plan = (camera) => {
    const found = [], eye = camera.position;
    for (const [t, list] of cells) {
      let best = null; const try_ = (k, strict) => {
        const i = k % N, j = (k - i) / N, s = stand(i, j); if (strict && s < 0) return; const p = b.set((i + 0.5) * CELL - HALF, top[k] + size / 2, (j + 0.5) * CELL - HALF + z);
        const score = p.y * 0.8 + s * 2.4 + (p.z - z) * 0.12; if (best && score <= best.score) return; // high up, on something level, towards the front
        c.copy(p).project(camera); if (Math.abs(c.x) > 0.93 || Math.abs(c.y) > 0.88 || c.z > 1 || hidden(p, eye)) return; best = { score, k, p: p.clone() };
      };
      const every = Math.max(1, Math.floor(list.length / 500)); for (let i = 0; i < list.length; i += every) try_(list[i], true); if (!best || !list.length) for (let i = 0; i < list.length && !best; i += every) try_(list[i], false);
      if (!best) continue; const [mesh, instance] = from[owner[best.k]]; let spins = false; for (let o = mesh; o && o !== world.group; o = o.parent) spins ||= o.userData.spins ?? false;
      found.push({ t, mesh, instance, spins, p: best.p.setY(best.p.y - size / 2) });
    }
    if (!found.length) return false;
    // close together: the larger object stands for both
    found.sort((x, y) => y.t.size - x.t.size); const kept = []; for (const s of found) if (!kept.some((o) => o.p.distanceTo(s.p) < APART)) kept.push(s);
    // the round trip: it begins in the middle, goes on to the nearest each time, then crossings are taken out
    const mid = (s) => Math.hypot(s.p.x, s.p.z - z), route = [kept.splice(kept.reduce((k, s, i) => (mid(s) < mid(kept[k]) ? i : k), 0), 1)[0]];
    while (kept.length) { const at = route.at(-1).p; route.push(kept.splice(kept.reduce((k, s, i) => (s.p.distanceTo(at) < kept[k].p.distanceTo(at) ? i : k), 0), 1)[0]); }
    const L = route.length, d = (i, j) => route[i % L].p.distanceTo(route[j % L].p);
    for (let better = true, n = 0; better && n < 40; n++) { better = false; for (let i = 0; i < L - 2; i++) for (let j = i + 2; j < L; j++) if (i || j < L - 1) if (d(i, j) + d(i + 1, j + 1) < d(i, i + 1) + d(j, j + 1) - 1e-4) { route.splice(i + 1, j - i, ...route.slice(i + 1, j + 1).reverse()); better = true; } }
    stops = route; for (const s of stops) { matrix(s, m); s.local = s.spins ? s.p.clone().sub(v.setFromMatrixPosition(m)) : s.p.clone().applyMatrix4(m.invert()); }
    // each jump: the shortest way that touches nothing
    total = 0; legs = stops.map((s, i) => {
      const e = stops[(i + 1) % L], far = Math.hypot(e.p.x - s.p.x, e.p.z - s.p.z); let best = null;
      for (const bend of far > 1.5 ? BENDS : [0]) {
        let lift = 0.45 + far * 0.1; for (let q = 1; q < 40; q++) {
          const k = q / 40, o = bend * 4 * k * (1 - k), x = mix(s.p.x, e.p.x, k) - (e.p.z - s.p.z) * o, w = mix(s.p.z, e.p.z, k) + (e.p.x - s.p.x) * o; if (Math.min(k, 1 - k) * far < size * 0.5) continue;
          let y = 0; for (const [p, r] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) y = Math.max(y, height(x + p * size * 0.6, w + r * size * 0.6));
          lift = Math.max(lift, (y + AIR - mix(s.p.y, e.p.y, k)) / arch(k));
        }
        const cost = far * (1 + bend * bend * 2.6) + lift * 1.7; if (!best || cost < best.cost) best = { cost, bend, lift };
      }
      const start = total, time = 0.5 + 0.085 * (Math.hypot(far, e.p.y - s.p.y) + best.lift * 1.4); total += REST + time; return { ...best, start, time };
    });
    return true;
  };

  /** Where the cube is after `time` seconds of the tour. `out.on`: the object it is on. */
  const thread = (time, out) => {
    out.size = size; out.squash = 1; out.turn = 0; out.on = null; if (!stops.length) { out.p.set(0, -2, z); return; }
    const s = time % total; let i = legs.length - 1; while (i && legs[i].start > s) i--; const leg = legs[i], at = s - leg.start, k = smooth(0, 1, clamp01((at - REST) / leg.time)), land = at < 0.22 && time > 1 ? Math.sin((at / 0.22) * Math.PI) * 0.16 : 0, crouch = at < REST ? smooth(REST - CROUCH, REST, at) * 0.2 : 0.2 * smooth(0.12, 0, k);
    live(stops[i], a); live(stops[(i + 1) % stops.length], b); const o = leg.bend * 4 * k * (1 - k), dx = b.x - a.x, dz = b.z - a.z;
    out.squash = 1 - land - crouch; out.p.set(mix(a.x, b.x, k) - dz * o, mix(a.y, b.y, k) + arch(k) * leg.lift + (size * out.squash) / 2, mix(a.z, b.z, k) + dx * o);
    out.turn = k * Math.PI * 0.5; out.on = k < 0.04 ? stops[i].t : k > 0.96 ? stops[(i + 1) % stops.length].t : null;
  };
  return { plan, thread, get stops() { return stops; }, get legs() { return legs; }, get total() { return total; }, objects: cells.size };
}
