/* 04 Hybrid Applications: one codebase, every device. The stack in the middle sends each change
   down four lines; monitor, laptop, tablet and phone run the same app, each in its own layout,
   and all of them move together when it arrives. */
import * as THREE from "three";
import { Links, Route, Springs, Swarm, block, face, frame, gridFloor, merge, mix, near, plate, slab, smooth } from "../kit";

const BEAT = 3.4, TRAVEL = 1.25; // seconds between two changes; how long one takes to arrive
const VALUES = [[0.4, 0.62, 0.5, 0.86, 0.7, 0.95, 0.58], [0.72, 0.45, 0.9, 0.6, 0.38, 0.66, 1], [0.55, 0.8, 0.66, 0.42, 0.94, 0.5, 0.74]];
const value = (step, i) => VALUES[((step % 3) + 3) % 3][i];

/* The app on a screen of w × h. `wide`: side bar and cards beside the chart; otherwise stacked. */
function app(M, w, h, wide) {
  const g = new THREE.Group(), pad = Math.min(w, h) * 0.07, Z = 0.012, soft = [], ink = [], cards = [], bars = [];
  let x0 = -w / 2 + pad, y = h / 2 - pad; const x1 = w / 2 - pad;
  if (wide) { const s = w * 0.055; for (let i = 0; i < 5; i++) (i ? soft : ink).push(face(s, s, s * 0.3, x0 + s / 2, y - s / 2 - i * s * 1.6, Z)); x0 += s + pad; }
  const head = h * (wide ? 0.05 : 0.028), W = x1 - x0;
  ink.push(slab(W * 0.3, head, 0.01, x0 + W * 0.15, y - head / 2, Z)); soft.push(slab(W * 0.12, head, 0.01, x1 - W * 0.06, y - head / 2, Z)); y -= head + pad;
  const bottom = -h / 2 + pad, chartW = wide ? W * 0.62 : W, chartH = wide ? (y - bottom) * 0.62 : (y - bottom) * 0.42, back = [face(chartW, chartH, pad * 0.45, x0 + chartW / 2, y - chartH / 2, 0.006)];
  for (let i = 0; i < 7; i++) bars.push({ i, x: x0 + pad * 0.7 + ((i + 0.5) * (chartW - pad * 1.4)) / 7, y: y - chartH + pad * 0.5, h: chartH - pad * 1.2, w: ((chartW - pad * 1.4) / 7) * 0.52 });
  if (wide) { const cw = W * 0.38 - pad * 0.7, ch = (y - bottom - pad * 1.4) / 3; for (let i = 0; i < 3; i++) cards.push([x1 - cw / 2, y - ch / 2 - i * (ch + pad * 0.7), cw, ch]); }
  const yy = y - chartH - pad * 0.7;
  if (!wide) { const ch = (yy - bottom - pad * 1.4) / 3; for (let i = 0; i < 3; i++) cards.push([0, yy - ch / 2 - i * (ch + pad * 0.7), W, ch]); }
  else { const hh = yy - bottom; back.push(face(chartW, hh, pad * 0.45, x0 + chartW / 2, yy - hh / 2, 0.006)); for (let i = 0; i < 3; i++) soft.push(slab(chartW * (0.78 - i * 0.14), h * 0.014, 0.01, x0 + pad * 0.6 + (chartW * (0.78 - i * 0.14)) / 2, yy - hh * (0.27 + i * 0.24), Z)); }
  cards.forEach(([cx, cy, cw, ch]) => { back.push(face(cw, ch, pad * 0.45, cx, cy, 0.006)); const r = Math.min(ch * 0.24, cw * 0.12); soft.push(new THREE.CircleGeometry(r, 28).translate(cx - cw / 2 + r * 2, cy, Z)); ink.push(slab(cw * 0.42, ch * 0.075, 0.01, cx + cw * 0.08, cy + ch * 0.11, Z)); soft.push(slab(cw * 0.3, ch * 0.055, 0.01, cx + cw * 0.02, cy - ch * 0.13, Z)); });
  g.add(new THREE.Mesh(merge(back), M.card), new THREE.Mesh(merge(soft), M.onScreenSoft), new THREE.Mesh(merge(ink), M.onScreen));
  const items = bars.map((b) => ({ p: [b.x, b.y, 0.05], s: [b.w, 0.1, 0.05] })), chart = new Swarm(new THREE.BoxGeometry(1, 1, 1), M.onScreen, items, { cast: false, receive: false }); g.add(chart.mesh);
  const pick = new THREE.Mesh(frame(cards[0][2], cards[0][3], pad * 0.45, Math.max(0.018, pad * 0.1), 0.03), M.onScreen); g.add(pick); pick.position.z = 0.05;
  return {
    group: g,
    show(step, f, t, dt) { // f: how far the newest change has settled in (0..1)
      bars.forEach((b, i) => { const v = mix(value(step - 1, b.i), value(step, b.i), smooth(i * 0.06, 0.62 + i * 0.06, f)) * (1 + Math.sin(t * 0.9 + i) * 0.015); items[i].s[1] = b.h * v; items[i].p[1] = b.y + (b.h * v) / 2; });
      chart.update(t, dt, { power: 0 });
      const a = cards[(step + 2) % 3], c = cards[step % 3], k = smooth(0.1, 0.8, f); pick.position.x = mix(a[0], c[0], k); pick.position.y = mix(a[1], c[1], k); pick.position.z = 0.05 + Math.sin(k * Math.PI) * 0.12;
    },
  };
}

export function createDevices(M, low) {
  const group = new THREE.Group(), floor = gridFloor(M, { size: 44, cell: 1 }); group.add(floor);
  const mesh = (parent, geometry, material, shadow = true) => { const m = new THREE.Mesh(geometry, material); m.castShadow = shadow; m.receiveShadow = shadow; parent.add(m); return m; };
  const devices = [], device = (x, y, z, turn, tilt, w, h, wide, r, dock) => {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body); group.add(g); g.position.set(x, y, z);
    const ui = app(M, w, h, wide); body.add(ui.group); devices.push({ g, body, ui, x, y, z, turn, tilt, dock, i: devices.length }); return { g, body, ui, r };
  };
  { // monitor
    const { body, ui } = device(0.4, 5.3, -3.6, 0.06, -0.02, 6.5, 3.65, true, 0.1, [0.4, 0.62, -3.4]);
    mesh(body, plate(6.8, 3.95, 0.16, 0.16, 0.03, 0, 0, -0.1), M.metal); mesh(body, face(6.72, 3.87, 0.14, 0, 0, -0.008), M.gloss, false);
    mesh(body, block(2.6, 1.5, 0.28, 0, -0.1, -0.3, 0.12, 3), M.body); mesh(body, block(0.7, 2.5, 0.12, 0, -1.75, -0.42, 0.05, 2), M.metal); mesh(body, plate(2.5, 1.5, 0.2, 0.09, 0.02).rotateX(-Math.PI / 2).translate(0, -2.98, -0.2), M.metal); ui.group.position.z = 0.004;
  }
  { // laptop
    const { body, ui } = device(5.5, 2.5, -0.4, -0.42, 0, 3.85, 2.35, true, 0.08, [5.4, 0.62, 0.1]), lid = new THREE.Group(); lid.position.set(0, -0.62, -0.7); lid.rotation.x = -0.24; body.add(lid);
    mesh(lid, plate(4.1, 2.62, 0.13, 0.075, 0.018, 0, 1.33, -0.045), M.metal); mesh(lid, face(4.03, 2.55, 0.11, 0, 1.33, -0.004), M.gloss, false); lid.add(ui.group); ui.group.position.set(0, 1.35, 0.004);
    mesh(body, plate(4.1, 2.75, 0.13, 0.12, 0.025).rotateX(-Math.PI / 2).translate(0, -0.7, 0.68), M.metal); mesh(body, new THREE.CylinderGeometry(0.05, 0.05, 3.4, 20).rotateZ(Math.PI / 2).translate(0, -0.63, -0.7), M.dark);
    const keys = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 13; c++) if (r < 4 || c < 3 || c > 9) keys.push(block(0.235, 0.03, 0.2, (c - 6) * 0.275, -0.63, -0.32 + r * 0.24, 0.012)); keys.push(block(1.88, 0.03, 0.2, 0, -0.63, 0.64, 0.012)); mesh(body, merge(keys), M.dark);
    mesh(body, plate(1.35, 0.85, 0.07, 0.01, 0.003).rotateX(-Math.PI / 2).translate(0, -0.638, 1.36), M.pale, false);
  }
  { // tablet
    const { body, ui } = device(-5, 3.9, -1.2, 0.42, -0.05, 2.42, 3.35, false, 0.16, [-4.7, 0.62, -0.9]);
    mesh(body, plate(2.72, 3.65, 0.22, 0.13, 0.035, 0, 0, -0.075), M.metal); mesh(body, face(2.65, 3.58, 0.2, 0, 0, -0.006), M.gloss, false); mesh(body, new THREE.CylinderGeometry(0.11, 0.11, 0.05, 28).rotateX(Math.PI / 2).translate(-1.02, 1.48, -0.16), M.dark); ui.group.position.z = 0.004;
  }
  { // phone
    const { body, ui } = device(2.5, 2.45, 2.7, -0.16, -0.08, 1.12, 2.38, false, 0.2, [2.45, 0.62, 2.8]);
    mesh(body, plate(1.28, 2.62, 0.2, 0.12, 0.035, 0, 0, -0.07), M.metal); mesh(body, face(1.23, 2.57, 0.18, 0, 0, -0.006), M.gloss, false); mesh(body, face(0.3, 0.07, 0.035, 0, 1.2, 0.012), M.dark, false); mesh(body, block(0.03, 0.34, 0.05, 0.65, 0.42, -0.07, 0.012, 2), M.metal); mesh(body, block(0.52, 0.56, 0.06, -0.28, 0.92, -0.15, 0.03, 2), M.metal); ui.group.position.z = 0.004;
  }
  // the layers behind the screens: outline and glass, an exploded view of the same interface
  const layers = []; for (const [k, w, h, r] of [[0, 6.8, 3.95, 0.16], [2, 2.72, 3.65, 0.22]]) for (let i = 1; i <= 2; i++) { const l = new THREE.Group(); l.add(new THREE.Mesh(face(w, h, r), M.glass), new THREE.Mesh(frame(w, h, r, 0.022, 0.014), M.edge)); devices[k].body.add(l); l.userData = { i, k }; layers.push(l); }

  // the shared codebase: a stack of plates with lines of code on top
  const core = new THREE.Vector3(-0.65, 0, 1.3), stack = []; for (let i = 0; i < 5; i++) { const m = mesh(group, plate(2 - i * 0.05, 2 - i * 0.05, 0.22, 0.15, 0.03).rotateX(-Math.PI / 2), [M.dark, M.pale, M.metal, M.pale, M.dark][i]); m.position.copy(core); m.userData.y = 0.28 + i * 0.3; stack.push(m); }
  const code = []; [[0, 0.7], [0.2, 0.9], [0.4, 0.55], [0.4, 0.8], [0.2, 0.4], [0, 0.6]].forEach(([x, w], i) => code.push(slab(w, 0.012, 0.075, -0.68 + x + w / 2, 0.084, -0.6 + i * 0.235))); mesh(stack[4], merge(code), M.onScreen, false);

  // one line from the stack to a dock under each device
  const H = 0.12, routes = devices.map(({ dock: [x, y, z] }) => { const sx = Math.sign(x - core.x), sz = Math.sign(z - core.z) || 1, c = Math.min(0.6, Math.abs(z - core.z) * 0.9, Math.abs(x - core.x) * 0.9), v = (a, b, d) => new THREE.Vector3(a, b, d); return new Route([v(core.x, H, core.z), v(core.x, H, z - sz * c), v(core.x + sx * c, H, z), v(x - sx * 0.25, H, z), v(x, H + 0.25, z), v(x, y, z)]); });
  const wires = new Links(M.soft, routes.flatMap((r) => r.p.slice(1).map((p, i) => [r.p[i], p])), 0.05); wires.mesh.castShadow = true; group.add(wires.mesh);
  mesh(group, merge(devices.flatMap(({ dock: [x, y, z] }) => [new THREE.TorusGeometry(0.3, 0.035, 12, 48).rotateX(Math.PI / 2).translate(x, y, z), new THREE.CylinderGeometry(0.1, 0.1, 0.07, 28).translate(x, y, z)])), M.metal);

  const N = low ? 5 : 9, dots = routes.flatMap((r, k) => Array.from({ length: N }, (_, i) => ({ k, i, p: [0, 0, 0], s: 0.05 }))), particles = new Swarm(new THREE.SphereGeometry(1, 10, 8), M.ink, dots, { cast: false, receive: false }); group.add(particles.mesh);
  const springs = new Springs(devices.length * 4, 20, 7), v = new THREE.Vector3(), clock = (t) => { const b = Math.max(0, t) / BEAT; return [Math.floor(b), (b % 1) * BEAT]; };
  return {
    group,
    update(t, dt, cursor) {
      floor.userData.update(t, cursor);
      const [step, s] = clock(t), settle = Math.min(1, Math.max(0, s - TRAVEL) / 1.1), hit = s > TRAVEL ? Math.exp(-(s - TRAVEL) * 3.2) : 0;
      devices.forEach(({ g, body, ui, x, y, z, turn, tilt, i }) => {
        const f = near(cursor, x, y, z, 3), j = i * 4;
        g.position.set(x, y + Math.sin(t * 0.6 + i * 1.6) * 0.1 + springs.to(j, f * 0.16 + hit * 0.05, dt), z + springs.to(j + 1, f * 0.45, dt));
        g.rotation.set(tilt + springs.to(j + 2, -cursor.y * cursor.power * 0.07, dt), turn + Math.sin(t * 0.33 + i) * 0.03 + springs.to(j + 3, cursor.x * cursor.power * 0.12, dt), Math.sin(t * 0.41 + i * 2) * 0.008);
        ui.show(step, settle, t, dt); body.userData.f = f;
      });
      layers.forEach((l) => { const { i, k } = l.userData; l.position.set(i * 0.16, i * 0.13, -0.42 - i * (0.34 + Math.sin(t * 0.4 + k) * 0.05 + springs.v[k * 4 + 1] * 0.5)); });
      stack.forEach((m, i) => { m.position.y = m.userData.y + Math.sin(t * 0.8 + i * 0.5) * 0.02 + i * 0.09 * Math.exp(-s * 2.6); m.rotation.y = Math.sin(t * 0.25 + i * 0.25) * 0.07; });
      dots.forEach((d) => { // a short train of particles, sent on every beat, thinning out on the way
        const f = (s - d.i * 0.07) / TRAVEL; if (f <= 0 || f >= 1) { d.s = 0.0001; return; } routes[d.k].point(f * f * (3 - 2 * f), v); d.p[0] = v.x; d.p[1] = v.y; d.p[2] = v.z; d.s = 0.07 * (1 - d.i / (N + 2)) * Math.min(1, f * 8, (1 - f) * 8);
      });
      particles.update(t, dt, cursor);
    },
    /** The red cube is the change itself: out to one device with each beat, then home again. */
    thread(t, out) { const [step, s] = clock(t), k = step % 4, f = smooth(0, TRAVEL, s) - smooth(BEAT - TRAVEL, BEAT, s); routes[k].point(f, out.p); out.p.y += 0.14 + smooth(0.85, 1, f) * 0.18 + smooth(0.12, 0, f) * 1.95; out.size = 0.28; out.squash = 1; out.turn = t * 0.9; },
  };
}
