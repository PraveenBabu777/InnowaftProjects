/* 01 Games: a voxel universe. A generated landscape, floating islands with their architecture,
   and a course of platforms on which one small red cube, the player, keeps jumping. */
import * as THREE from "three";
import { RoundedBoxGeometry, Springs, Swarm, mix, near, noise2, random, smooth, voxelMesh } from "../kit";

const V = 0.2; // voxel size of the islands

/* An island: a flat top, a crumbling underside, and whatever `build(put, rnd)` raises on it. */
function island(seed, radius, depth, build) {
  const rnd = random(seed), n = noise2(seed), cells = [], put = (x, y, z, tone) => cells.push([x, y, z, tone]);
  for (let x = -radius; x <= radius; x++) for (let z = -radius; z <= radius; z++) {
    const r = Math.hypot(x, z) / radius + (n(x * 0.22 + 20, z * 0.22 + 20) - 0.5) * 0.5; if (r > 1) continue;
    const low = Math.round((1 - r) ** 0.7 * depth * (0.55 + n(x * 0.5 + 40, z * 0.5) * 0.9));
    for (let y = -low; y <= 0; y++) put(x, y, z, y === 0 ? 1.06 : 0.86);
  }
  build(put, rnd);
  return voxelMesh(cells, V, rnd);
}
const box = (put, x0, x1, y0, y1, z0, z1, tone, skip) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) if (!skip?.(x, y, z)) put(x, y, z, tone); };

/* Architecture, not toys: slender blades, arcades and setbacks, and tops that dissolve into loose voxels. */
const fray = (put, rnd, x0, x1, y0, h, z0, z1) => box(put, x0, x1, y0, y0 + h, z0, z1, 1.04, (x, y) => rnd() < ((y - y0 + 1) / (h + 1)) ** 0.55);
const monument = (put, rnd) => {
  box(put, -12, 12, 1, 1, -9, 9, 0.97); box(put, -11, 11, 2, 2, -8, 7, 1); box(put, -10, 10, 3, 3, -7, 5, 1.02);
  box(put, -9, 9, 4, 13, -6, 3, 0.95, (x, y, z) => (z >= 1 || Math.abs(x) >= 8) && !((x + 30) % 3 === 0 && (z === 3 || (z + 30) % 3 === 0 && Math.abs(x) === 9))); // hall with an arcade
  box(put, -11, 11, 14, 14, -8, 5, 1.05); box(put, -10, 10, 15, 15, -7, 4, 0.98); // the overhanging roof
  const fins = (x, y, z) => Math.abs(x) === 4 && (z + 40) % 2 === 1 || Math.abs(z + 2) === 4 && (x + 40) % 2 === 1;
  box(put, -4, 4, 16, 30, -6, 2, 0.98, fins); box(put, -4, 4, 31, 31, -6, 2, 1.05); box(put, -3, 3, 32, 41, -5, 1, 1, (x, y, z) => (Math.abs(x) === 3 && z % 2 === 0) || (Math.abs(z + 2) === 3 && x % 2 !== 0));
  box(put, -3, 3, 42, 42, -5, 1, 1.05); box(put, -1, 1, 43, 47, -3, -1, 1); fray(put, rnd, -1, 1, 48, 9, -3, -1);
  box(put, -8, -7, 16, 34, -6, 0, 0.94); fray(put, rnd, -8, -7, 35, 7, -6, 0); box(put, 7, 8, 16, 25, -5, 1, 0.94); fray(put, rnd, 7, 8, 26, 8, -5, 1); // blades
  for (let i = 0; i < 4; i++) box(put, -4, 4, 1, 3 - i, 6 + i, 6 + i, 1.04); // the steps
};
const portal = (put, rnd) => {
  box(put, -8, 8, 1, 1, -3, 3, 1); box(put, -7, 7, 2, 2, -2, 2, 1.03);
  box(put, -7, 7, 3, 20, -1, 1, 0.97, (x, y, z) => (Math.abs(x) < 5 && y < 18) || (z === 0 && (Math.abs(x) === 7 || y === 20))); box(put, -4, 4, 3, 17, 0, 0, 1.04, (x, y) => Math.abs(x) < 4 && y < 17); fray(put, rnd, -7, -1, 21, 8, -1, 1);
};
const monoliths = (put, rnd) => { for (const [x, z, w, h] of [[-5, -3, 2, 17], [-1, -5, 1, 26], [3, -2, 2, 11], [-3, 3, 1, 7], [4, 3, 1, 15], [1, 1, 1, 5]]) { box(put, x, x + w, 1, h, z, z + w, 0.95 + rnd() * 0.08); fray(put, rnd, x, x + w, h + 1, 6, z, z + w); } };
const wheel = (put) => {
  for (let x = -10; x <= 10; x++) for (let y = -10; y <= 10; y++) { const r = Math.hypot(x, y); if (r > 7.6 && r < 10.2) box(put, x, x, y + 12, y + 12, -1, 1, 1, (a, b, z) => z === 0 && r > 9.2); }
  box(put, -4, 4, 1, 1, -2, 2, 1);
};

const HOP = 1.15; // seconds per jump

export function createGames(M, low) {
  const group = new THREE.Group(), rnd = random(7), isles = [];
  const add = (geometry, x, y, z, turn, bob) => { const m = new THREE.Mesh(geometry, M.voxel); m.castShadow = m.receiveShadow = true; m.rotation.y = turn; m.position.set(x, y, z); m.userData = { y, x, z, turn, bob }; group.add(m); isles.push(m); };
  add(island(3, 18, 15, monument), 2.4, 3.9, -3, -0.42, [0.16, 0.42, 0]);
  add(island(11, 10, 11, portal), -7, 5.6, -7, 0.55, [0.22, 0.5, 1.7]);
  add(island(23, 8, 10, monoliths), 10, 6.6, -7.5, 0.2, [0.24, 0.46, 3.1]);
  add(island(31, 6, 7, wheel), 8.3, 2.7, 2.8, -0.7, [0.18, 0.6, 4.4]);
  if (!low) add(island(41, 8, 12, monoliths), -3.4, 9.4, -16, 0.9, [0.3, 0.35, 2.2]);
  const sway = new Springs(isles.length * 3, 14, 6);

  // the landscape: terraces of soft-edged columns, open in the middle, rising towards the haze
  const N = low ? 42 : 60, C = low ? 1.06 : 0.7, terrain = [], n = noise2(5), h2 = (x, z) => { const r = Math.hypot(x, z) / 21; return Math.round(((n(x * 0.13 + 30, z * 0.13 + 30) - 0.36) * 5.2 * (0.45 + r * 1.5) + 0.35 - smooth(0.7, 1, r) * 7) / 0.34) * 0.34; };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = (i - N / 2) * C, z = (j - N / 2) * C, h = h2(x, z); if (h < 0.02 || Math.hypot(x, z) > 21) continue;
    const shade = [[C, 0], [-C, 0], [0, C], [0, -C]].reduce((a, [u, v]) => a + Math.max(0, h2(x + u, z + v) - h), 0); // tall neighbours take the light
    terrain.push({ p: [x, h - 2, z], tone: (0.86 + rnd() * 0.1 + Math.min(0.08, h * 0.02)) * (1 - Math.min(0.34, shade * 0.16)) });
  }
  const land = new Swarm(low ? new THREE.BoxGeometry(C * 0.97, 4, C * 0.97) : new RoundedBoxGeometry(C * 0.975, 4, C * 0.975, 1, 0.045), M.body, terrain);
  const rise = new Springs(terrain.length, 26, 7), a = land.mesh.instanceMatrix.array; group.add(land.mesh);

  // the course: platforms from the front left up to the citadel's gate
  const stops = [[-6.8, 2.5, 5.4], [-4.9, 3, 4.5], [-3.1, 3.5, 5], [-1.5, 4.05, 3.9], [-0.1, 4.45, 4.7], [1.5, 4.75, 3.7]];
  const course = new Swarm(new RoundedBoxGeometry(1.15, 0.3, 1.15, 2, 0.06), M.pale, stops.map((p, i) => ({ p, bob: [0.1, 0.8, i * 1.3] })));
  const under = new Swarm(new RoundedBoxGeometry(0.62, 0.34, 0.62, 1, 0.05), M.mid, stops.map((p, i) => ({ p: [p[0], p[1] - 0.3, p[2]], bob: [0.1, 0.8, i * 1.3] })));
  // loose pieces of the world, each turning at its own pace
  const loose = [], centres = [[-6.5, 7.5, -4], [6.6, 8.6, -3], [9.5, 5, 2], [-4, 5.4, 1], [2.5, 11, -5]];
  for (let i = 0; i < (low ? 36 : 84); i++) { const c = centres[i % centres.length], s = 0.08 + rnd() ** 2 * 0.3; loose.push({ p: [c[0] + (rnd() - 0.5) * 5, c[1] + (rnd() - 0.5) * 3.4, c[2] + (rnd() - 0.5) * 4.5], s, r: [rnd() * 3, rnd() * 3, 0], spin: [(rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.9, 0], bob: [0.12 + rnd() * 0.2, 0.3 + rnd() * 0.5, rnd() * 6], tone: 0.82 + rnd() * 0.3 }); }
  const pieces = new Swarm(new RoundedBoxGeometry(1, 1, 1, 1, 0.08), M.body, loose, { push: 1.5, radius: 2 });
  group.add(course.mesh, under.mesh, pieces.mesh);

  const top = (i, t) => stops[i][1] + Math.sin(t * 0.8 + i * 1.3) * 0.1 + 0.15;
  return {
    group,
    update(t, dt, cursor) {
      isles.forEach((m, i) => {
        const { x, y, z, turn, bob } = m.userData, f = near(cursor, x, y, z, 4);
        m.position.y = y + Math.sin(t * bob[1] + bob[2]) * bob[0] + sway.to(i * 3, f * 0.35, dt);
        m.rotation.set(sway.to(i * 3 + 1, f * 0.05, dt), turn + Math.sin(t * 0.12 + i) * 0.05, sway.to(i * 3 + 2, f * (x > 0 ? -0.06 : 0.06), dt) + Math.sin(t * 0.3 + i * 2) * 0.012);
      });
      const g = cursor.ground, w = cursor.power;
      for (let i = 0; i < terrain.length; i++) { // the ground swells under the cursor and never lies quite still
        const [x, y, z] = terrain[i].p, dx = x - g.x, dz = z - g.z, near2 = w > 0.002 ? Math.exp(-(dx * dx + dz * dz) / 7) * w : 0;
        a[i * 16 + 13] = y + rise.to(i, near2 * 0.95, dt) + Math.sin(t * 0.55 + x * 0.32 + z * 0.21) * 0.07;
      }
      land.mesh.instanceMatrix.needsUpdate = true;
      course.update(t, dt, cursor); under.update(t, dt, cursor); pieces.update(t, dt, cursor);
    },
    /** Where the red cube is: jumping along the course and back. */
    thread(t, out) {
      const beat = t / HOP, last = stops.length - 1, step = Math.floor(beat) % (last * 2), f = beat % 1, i = step < last ? step : last * 2 - step, j = step < last ? step + 1 : i - 1;
      const k = smooth(0.18, 0.92, f), sq = f < 0.18 ? Math.sin((f / 0.18) * Math.PI) * 0.22 : 0;
      out.p.set(mix(stops[i][0], stops[j][0], k), mix(top(i, t), top(j, t), k) + 0.19 * (1 - sq) + Math.sin(k * Math.PI) * 0.85, mix(stops[i][2], stops[j][2], k));
      out.size = 0.38; out.squash = 1 - sq; out.turn = (step + k) * Math.PI * 0.5;
    },
  };
}
