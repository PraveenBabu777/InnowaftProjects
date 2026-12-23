/* The four pictures printed in the services book (Home, second section), rendered from small 3D
 * scenes made here: no stock photos, no client screens.
 * Light is accumulated: hundreds of renders, each with one light from another direction, add up to
 * real soft shadows and ambient occlusion. Run it with `node tools/book-art/bake.mjs` (dev server on). */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

const q = new URLSearchParams(location.search), which = q.get("art") ?? "games", SAMPLES = +(q.get("n") ?? 220), SCALE = +(q.get("s") ?? 1);
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const RED = 0x950606, BONE = 0xf4efef;
const mat = (color, roughness = 0.8, more = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, ...more });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const box = (w, h, d, m, x, y, z, r = 0.03) => mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z);

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.toneMapping = THREE.NoToneMapping;

function studio(panels) { // a dark room with softboxes, for reflections
  const s = new THREE.Scene(); s.background = new THREE.Color(0x050505);
  for (const [w, h, x, y, z, power, color = 0xffffff] of panels) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  }
  return new THREE.PMREMGenerator(renderer).fromScene(s, 0.02).texture;
}
function canvasTexture(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; }
const rr = (g, x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };

/* ------------------------------------------------------------------ scenes */
const arts = {
  /* a wanderer in front of a ruined gate, the sun standing in its ring (one picture over two pages) */
  games() {
    const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x8a0a0a, 0.026);
    scene.background = canvasTexture(16, 1024, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, "#140303"); l.addColorStop(0.3, "#440505"); l.addColorStop(0.58, "#950606"); l.addColorStop(0.7, "#c0392b"); l.addColorStop(1, "#500404"); g.fillStyle = l; g.fillRect(0, 0, w, h); });
    const rock = mat(0x431414, 0.95), stone = mat(0x662a2a, 0.9), dark = mat(0x180c0c, 0.9);
    // terraces: a valley of square columns, stepping up on both sides
    const n = 74, cell = 1, im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), rock, n * n), m4 = new THREE.Matrix4(), col = new THREE.Color();
    const noise = (x, z) => Math.sin(x * 0.31 + z * 0.17) * 0.9 + Math.sin(x * 0.12 - z * 0.23 + 2) * 1.5 + Math.sin(z * 0.41 + x * 0.05) * 0.5;
    let k = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x = (i - n / 2) * cell, z = 6 - j * cell, off = Math.abs(x - 6.2 + Math.sin(z * 0.13) * 1.4), valley = Math.max(0, off - 3.4);
      let h = Math.pow(valley, 1.12) * 0.42 + noise(x, z) * Math.min(1, valley / 3) * 0.9 + rnd() * 0.5 * Math.min(1, valley);
      h = Math.round(Math.max(0, h) * 2) / 2; if (x < -3 && z > -14) h *= 0.42;
      const H = h + 4; m4.makeScale(cell * 0.985, H, cell * 0.985); m4.setPosition(x, h - H / 2, z); im.setMatrixAt(k, m4);
      im.setColorAt(k++, col.setHSL(0.0, 0.35 + rnd() * 0.2, 0.62 + rnd() * 0.3));
    }
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
    // stairs to the gate
    for (let i = 0; i < 12; i++) scene.add(box(5.4 - i * 0.12, 0.3, 1.1, stone, 6.2, 0.15 + i * 0.3, -12.5 - i * 0.62, 0.03));
    const gate = new THREE.Group(); gate.position.set(6.2, 3.5, -21);
    gate.add(box(9, 1, 3.6, stone, 0, 0, 0)); 
    const ring = mesh(new THREE.TorusGeometry(4.5, 0.62, 4, 200), stone, 0, 5.1, 0); ring.rotation.z = Math.PI / 4; gate.add(ring);
        for (const s of [-1, 1]) { gate.add(box(1.7, 9.5, 2.2, stone, s * 6.4, 4.2, 0)); gate.add(box(2.3, 0.7, 2.8, stone, s * 6.4, 9.1, 0)); gate.add(box(0.5, 3.6, 0.5, dark, s * 6.4, 3.4, 1.2)); }
    scene.add(gate);
    const sun = new THREE.Mesh(new THREE.CircleGeometry(7.6, 120), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.7, 0.6), fog: false })); sun.position.set(17.6, 17.2, -62); scene.add(sun);
    // blocks that have come loose and hang in the air
    for (let i = 0; i < 26; i++) { const s = 0.25 + rnd() * 0.9, b = box(s, s, s, rnd() > 0.75 ? mat(RED, 0.6) : stone, -13 + rnd() * 30, 5.5 + rnd() * 9, -12 - rnd() * 16, 0.02); b.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); scene.add(b); }
    // the player
    const p = new THREE.Group(), cloth = mat(0x120c0c, 0.95, { side: THREE.DoubleSide }), scarf = mat(0xc0141a, 0.7, { side: THREE.DoubleSide });
    const cape = new THREE.LatheGeometry([[0.05, 1.5], [0.17, 1.44], [0.25, 1.2], [0.31, 0.8], [0.42, 0.22]].map(([r, y]) => new THREE.Vector2(r, y)), 28); p.add(mesh(cape, cloth)); 
    p.add(mesh(new THREE.SphereGeometry(0.17, 24, 18), cloth, 0, 1.63, 0)); const hood = mesh(new THREE.ConeGeometry(0.2, 0.36, 24), cloth, 0, 1.76, 0.03); hood.rotation.x = 0.35; p.add(hood);
    for (const s of [-1, 1]) p.add(mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.42, 12), cloth, s * 0.13, 0.2, 0));
    p.add(mesh(new THREE.TorusGeometry(0.16, 0.07, 10, 24).rotateX(Math.PI / 2), scarf, 0, 1.46, 0));
    const tail = new THREE.PlaneGeometry(1.5, 0.2, 30, 2), tp = tail.attributes.position; for (let i = 0; i < tp.count; i++) { const x = tp.getX(i) + 0.75; tp.setXYZ(i, x, tp.getY(i) * (1 - x * 0.35) + Math.sin(x * 4.2) * 0.11 + x * 0.1, 0.1 + Math.sin(x * 5) * 0.08); } tail.computeVertexNormals(); p.add(mesh(tail, scarf, 0.1, 1.43, 0.08));
    const staff = mesh(new THREE.CylinderGeometry(0.02, 0.025, 2.3, 8), cloth, -0.42, 1.12, 0); staff.rotation.z = 0.05; p.add(staff); p.add(mesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.6, 1.4) }), -0.47, 2.32, 0));
    p.position.set(4.7, 0, -3.4); p.scale.setScalar(1.3); scene.add(p);
    const cam = new THREE.PerspectiveCamera(37, 10 / 7, 0.1, 200); cam.position.set(1.2, 3.1, 9.6); cam.lookAt(1.7, 4.7, -16);
    return { scene, cam, size: [2560, 1792], key: [[5, 9, -26], 5.2, 0xff8a80, 0.12], sky: [2.6, 0xff9a9a], span: 34, focus: [3, 2, -12], grade: { exposure: 1.0, vignette: 0.5, halo: 0.35 } };
  },

  /* a dashboard taken apart into its layers */
  software() {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b1a1b);
    const slab = mat(0x2a2829, 0.55), bone = mat(BONE, 0.7), red = mat(RED, 0.5), grey = mat(0x6f6a6a, 0.7), deep = mat(0x1a1919, 0.6);
    scene.add(mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), mat(0x201f20, 0.9), 0, -0.1, 0));
    const plate = (y, w, d, m, x = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.add(box(w, 0.16, d, m, 0, 0, 0, 0.07)); scene.add(g); return g; };
    // base: a floor of figures
    const a = plate(0.1, 6.4, 6.4, slab);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) {
      const h = 0.16 + (0.5 + 0.5 * Math.sin(i * 0.8 + j * 0.9)) * (0.4 + i * 0.1) + rnd() * 0.2;
      a.add(box(0.42, h, 0.42, j === 3 ? red : j % 2 ? grey : bone, -2.5 + i * 0.625, 0.08 + h / 2, -1.9 + j * 0.8, 0.035));
    }
    // middle: rows of a table, one of them picked out
    const b = plate(3.3, 6.4, 6.4, bone);
    b.add(box(1.25, 0.05, 5.7, slab, -2.3, 0.1, 0)); for (let i = 0; i < 7; i++) b.add(box(0.75, 0.05, 0.13, i === 1 ? red : grey, -2.35, 0.14, -2.2 + i * 0.52, 0.06));
    for (let i = 0; i < 8; i++) { const on = i === 3; b.add(box(4, 0.05, 0.46, on ? red : mat(0xd6d0d0, 0.8), 0.95, on ? 0.2 : 0.1, -2.35 + i * 0.67, 0.06)); [0.5, 0.9, 0.55].forEach((w, k) => b.add(box(w * (0.7 + rnd() * 0.5), 0.04, 0.11, on ? bone : k ? grey : deep, -0.45 + k * 1.3, on ? 0.245 : 0.145, -2.35 + i * 0.67, 0.05))); }
    // top: the summary, a ring and a curve
    const c = plate(6.1, 3.0, 3.0, deep, -1.55, 1.55), arc = (from, len, m, r = 0.86) => { const t = mesh(new THREE.TorusGeometry(r, 0.19, 20, 80, len).rotateX(-Math.PI / 2), m, 0, 0.24, 0); t.rotation.y = from; return t; };
    c.add(arc(0, 3.7, red), arc(3.95, 1.25, bone), arc(5.45, 0.6, grey));
    const d = plate(6.1, 3.0, 6.2, slab, 1.65, 0), pts = [[-1.1, 2.4], [-0.5, 1.7], [-0.75, 0.9], [0.2, 0.2], [0, -0.6], [0.85, -1.4], [0.95, -2.4]].map(([x, z]) => new THREE.Vector3(x, 0.26, z));
    d.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.065, 12), red)); pts.forEach((v) => d.add(mesh(new THREE.SphereGeometry(0.14, 20, 16), bone, v.x, v.y, v.z)));
    for (let i = 0; i < 6; i++) d.add(box(2.5, 0.02, 0.025, grey, 0, 0.09, -2.4 + i * 0.96, 0.01));
    const e = plate(6.1, 3.0, 2.95, bone, -1.55, -1.6); [1.9, 1.3, 1.6].forEach((w, i) => e.add(box(w, 0.06, 0.2, i ? grey : deep, -1.1 + w / 2, 0.11, -0.8 + i * 0.5, 0.09))); e.add(box(1.1, 0.12, 0.46, red, -0.55, 0.13, 0.95, 0.2));
    const cam = new THREE.OrthographicCamera(-4.55, 4.55, 6.37, -6.37, 0.1, 80); cam.position.set(14, 15.5, 14); cam.lookAt(0, 3.0, 0);
    return { scene, cam, size: [1280, 1792], key: [[-6, 13, 7], 2.7, 0xfff4f4, 0.35], sky: [1.7, 0xdfe6f2], span: 11, focus: [0, 3, 0], env: studio([[8, 8, 0, 10, 0, 3], [3, 10, -9, 3, 2, 3]]), envPower: 0.35, grade: { exposure: 0.95, vignette: 0.35 } };
  },

  /* a headset in the light of the world it shows */
  arvr() {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0909);
    const shell = mat(0x1b1a1c, 0.42, { clearcoat: 0.4, clearcoatRoughness: 0.35 }), soft = mat(0x100f10, 0.95), strap = mat(0x242225, 0.9), bone = mat(BONE, 0.5), glass = mat(0x050304, 0.12, { clearcoat: 1, clearcoatRoughness: 0.03, reflectivity: 1 });
    const g = new THREE.Group();
    // a bent, rounded body: every point of a rounded box wrapped around the face
    const bend = (geo, R) => { const p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = x / R, c = Math.cos(a), s = Math.sin(a), nx = n.getX(i), nz = n.getZ(i); p.setX(i, s * (R + z)); p.setZ(i, c * (R + z) - R); n.setXYZ(i, nx * c + nz * s, n.getY(i), nz * c - nx * s); } return geo; };
    const slabGeo = (w, h, d, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); const dip = 0.3; s.lineTo(-0.55, -y); s.quadraticCurveTo(-0.3, -y, -0.2, -y + dip * 0.6); s.quadraticCurveTo(0, -y + dip * 1.35, 0.2, -y + dip * 0.6); s.quadraticCurveTo(0.3, -y, 0.55, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.13, bevelThickness: 0.13, bevelSegments: 8, curveSegments: 40, steps: 1 }).translate(0, 0, -d / 2); };
    // finer triangles so the flat faces can bend
    const fine = (geo) => { const P = geo.attributes.position, N = geo.attributes.normal, out = [], nor = []; const at = (i) => [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)];
      const cut = (v, depth) => { const L = v.map((a, k) => Math.abs(a[0] - v[(k + 1) % 3][0])), m = L.indexOf(Math.max(...L)); if (L[m] < 0.06 || depth > 9) { for (const q of v) { out.push(q[0], q[1], q[2]); nor.push(q[3], q[4], q[5]); } return; } const A = v[m], B = v[(m + 1) % 3], C = v[(m + 2) % 3], M = A.map((q, k) => (q + B[k]) / 2); cut([A, M, C], depth + 1); cut([M, B, C], depth + 1); };
      for (let i = 0; i < P.count; i += 3) cut([at(i), at(i + 1), at(i + 2)], 0);
      const t = new THREE.BufferGeometry(); t.setAttribute("position", new THREE.Float32BufferAttribute(out, 3)); t.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); return t; };
    const smoothNormals = (geo) => { // average normals of touching faces, unless the crease is sharp
      const p = geo.attributes.position, map = new Map(), fn = []; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      const key = (i) => `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
      for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); const n = b.clone().cross(c); fn.push(n); for (let k = 0; k < 3; k++) { const q = key(i + k); map.has(q) ? map.get(q).push(n) : map.set(q, [n]); } }
      const out = new Float32Array(p.count * 3), s = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { const own = fn[(i / 3) | 0], u = own.clone().normalize(); s.set(0, 0, 0); for (const n of map.get(key(i))) if (n.clone().normalize().dot(u) > 0.6) s.add(n); s.normalize().toArray(out, i * 3); }
      geo.setAttribute("normal", new THREE.BufferAttribute(out, 3)); return geo; };
    const part = (w, h, d, r, R) => bend(fine(smoothNormals(slabGeo(w, h, d, r))), R);
    g.add(mesh(part(3.5, 1.62, 0.62, 0.55, 2.3), shell, 0, 0, 0)); g.add(mesh(part(3.28, 1.42, 0.3, 0.5, 2.55), glass, 0, 0, 0.42)); g.add(mesh(part(3.05, 1.42, 0.6, 0.5, 2.0), soft, 0, 0, -0.62));
    const band = (w, r, sx, m, y) => { const t = new THREE.TorusGeometry(r, w, 4, 120); t.scale(1, 1, 1); const o = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => { const a = -0.25 + (i / 39) * (Math.PI + 0.5); return new THREE.Vector3(Math.cos(a) * 1.72 * sx, y(i / 39), -0.55 - Math.sin(a) * 2.3); })), 160, w, 16), m); o.scale.y = 2.6; return o; };
    g.add(band(0.09, 1, 1, strap, (t) => 0.02 + Math.sin(t * Math.PI) * 0.07)); 
    for (const s of [-1, 1]) { const arm = mesh(new RoundedBoxGeometry(0.13, 0.46, 1.5, 6, 0.06), shell, s * 1.74, 0.02, -0.95); arm.rotation.y = s * -0.02; g.add(arm); const ear = mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.16, 48).rotateZ(Math.PI / 2), bone, s * 1.83, -0.02, -1.4); g.add(ear); g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 48).rotateZ(Math.PI / 2), mat(RED, 0.4), s * 1.835, -0.02, -1.4)); }
    const over = new THREE.CatmullRomCurve3([[0, 0.72, -0.5], [0, 1.45, -1.05], [0, 1.72, -1.8], [0, 1.35, -2.55], [0, 0.4, -2.88]].map((v) => new THREE.Vector3(...v))); const top = mesh(new THREE.TubeGeometry(over, 80, 0.07, 14), strap); top.scale.x = 3.4; g.add(top);
    g.rotation.set(0.16, -0.6, 0.05); g.position.set(-0.12, 0.25, 0); g.scale.setScalar(0.86); scene.add(g);
    // the world behind it: rings of light, a horizon grid, frames that hold nothing yet
    const glow = (r, t, p, z) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 12, 220), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.035, 0.035).multiplyScalar(p) })); o.position.set(0.15, 0.6, z); return o; };
    scene.add(glow(2.95, 0.03, 7, -4.6), glow(3.75, 0.01, 1.5, -5.4), glow(4.7, 0.008, 0.6, -6.2));
    const floor = mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), mat(0x180909, 0.7, { envMapIntensity: 0, specularIntensity: 0.2 }), 0, -2.3, 0); scene.add(floor);
    const line = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 0.025, 0.025) }); for (let i = -14; i <= 14; i++) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 40), line); a.position.set(i * 0.8, -2.295, -8); const b = new THREE.Mesh(new THREE.BoxGeometry(40, 0.004, 0.012), line); b.position.set(0, -2.295, i * 0.8 - 6); scene.add(a, b); }
    const white = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.84, 0.81, 0.81) });
    for (const [x, y, z, w, h] of [[-1.45, 2.75, 0.2, 0.9, 0.6], [1.45, -1.4, 1.2, 0.6, 0.6]]) for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.014, 0.014), white), b = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.2, 0.014), white); a.position.set(x + sx * (w / 2 - 0.1), y + (sy * h) / 2, z); b.position.set(x + (sx * w) / 2, y + sy * (h / 2 - 0.1), z); scene.add(a, b); }
    const cam = new THREE.PerspectiveCamera(30, 5 / 7, 0.1, 100); cam.position.set(0, 0.7, 12.6); cam.lookAt(0, 0.35, 0);
    return { scene, cam, size: [1280, 1792], key: [[1.5, 6, -3.5], 1.7, 0xff3434, 0.4], sky: [1.5, 0xfff4f4], span: 8, focus: [0, 0, 0], env: studio([[1.4, 7, -7, 3, 5, 9], [7, 1.2, 1, 8, 3, 7], [6, 6, 2, 1, -8, 5, 0xff1818], [1, 6, 8, 0, 3, 4, 0xff2626]]), envPower: 1, grade: { exposure: 1.25, vignette: 0.45, halo: 0.55 } };
  },

  /* one interface on every device (one picture over two pages) */
  hybrid() {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8d0606); scene.fog = new THREE.Fog(0x8d0606, 24, 46);
    const wall = mat(0x790505, 0.9); scene.add(mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), wall));
    const metal = mat(0x1a191a, 0.38, { metalness: 0.55 }), keys = mat(0x0c0c0c, 0.8);
    const ui = (g, w, h, cols) => { const u = w / 100 * (cols > 1 ? 1 : 2.4); g.fillStyle = "#f4efef"; g.fillRect(0, 0, w, h); const pad = 5 * u, side = cols > 1 ? 17 * u : 0;
      if (side) { rr(g, 0, 0, side, h, 0, "#141414"); rr(g, pad * 0.7, pad, 7 * u, 2 * u, u, "#950606"); for (let i = 0; i < 6; i++) rr(g, pad * 0.7, pad * 2.3 + i * 4.2 * u, (7 + (i * 5) % 4) * u, 1.2 * u, u, "#6f6f6f"); }
      const x0 = side + pad, W = w - side - pad * 2; let y = pad * (side ? 1 : 1.9);
      rr(g, x0, y, W * 0.42, 2.9 * u, 1.4 * u, "#141414"); rr(g, w - pad - 4 * u, y - 0.4 * u, 4 * u, 4 * u, 2 * u, "#950606"); y += 7 * u;
      const hero = side ? 17 * u : 21 * u; rr(g, x0, y, W, hero, 1.8 * u, "#a00808"); g.strokeStyle = "#f4efef"; g.lineWidth = 0.7 * u; g.lineCap = "round"; g.beginPath(); for (let i = 0; i <= 30; i++) { const t = i / 30, yy = y + hero * (0.72 - t * 0.38 - Math.sin(t * 9) * 0.1); i ? g.lineTo(x0 + W * (0.06 + t * 0.88), yy) : g.moveTo(x0 + W * 0.06, yy); } g.stroke(); y += hero + 2.5 * u;
      const cw = (W - 2.5 * u * (cols - 1)) / cols; for (let i = 0; i < 24; i++) { const cx = x0 + (i % cols) * (cw + 2.5 * u), cy = y + Math.floor(i / cols) * 13.5 * u; if (cy > h) break; rr(g, cx, cy, cw, 11 * u, 1.6 * u, i === 1 ? "#141414" : "#ffffff"); rr(g, cx + 2 * u, cy + 2.4 * u, 3.4 * u, 3.4 * u, 1.7 * u, i === 1 ? "#950606" : "#d6d0d0"); rr(g, cx + 7 * u, cy + 2.6 * u, Math.min(cw - 10 * u, 11 * u), 1.2 * u, u, i === 1 ? "#f4efef" : "#141414"); rr(g, cx + 7 * u, cy + 4.8 * u, Math.min(cw - 12 * u, 7 * u), 1 * u, u, "#a8a2a2"); } };
    const screen = (w, h, px, cols) => new THREE.MeshPhysicalMaterial({ color: 0, roughness: 0.25, emissive: 0xffffff, emissiveMap: canvasTexture(px, Math.round((px * h) / w), (g, a, b) => ui(g, a, b, cols)), emissiveIntensity: 0.8 });
    const slab = (w, h, t, r, m) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return mesh(new THREE.ExtrudeGeometry(s, { depth: t, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 4, curveSegments: 20 }).translate(0, 0, -t / 2), m); };
    const device = (w, h, t, r, px, cols, m = 0.09) => { const g = new THREE.Group(); g.add(slab(w, h, t, r, metal)); const s = new THREE.Mesh(new THREE.PlaneGeometry(w - m * 2, h - m * 2), screen(w - m * 2, h - m * 2, px, cols)); s.position.z = t / 2 + 0.024; s.receiveShadow = true; g.add(s); return g; };
    // the laptop, on the left page
    const lap = new THREE.Group(), lid = device(5.4, 3.5, 0.08, 0.16, 1800, 3, 0.12); lid.position.set(0, 1.86, -1.72); lid.rotation.x = -0.24; lap.add(lid); const base = slab(5.4, 3.5, 0.13, 0.16, metal); base.rotation.x = -Math.PI / 2; base.position.y = 0.1; lap.add(base);
    for (let r = 0; r < 5; r++) for (let k = 0; k < 13; k++) lap.add(box(0.31, 0.03, 0.27, keys, -2.22 + k * 0.37, 0.19, -1.25 + r * 0.33, 0.02)); lap.add(box(1.7, 0.01, 0.95, mat(0x232122, 0.3, { metalness: 0.5 }), 0, 0.186, 1.08, 0.004)); lap.position.set(-3.95, 0, 0.2); lap.rotation.y = 0.3; scene.add(lap);
    // tablet and phone, on the right page
    const tab = device(2.9, 3.9, 0.1, 0.2, 1200, 2); tab.position.set(2.75, 1.9, -1.1); tab.rotation.set(-0.27, -0.12, 0, "YXZ"); scene.add(tab); const leg = box(2, 0.05, 1.9, metal, 2.8, 0.75, -1.95); leg.rotation.set(0.95, -0.12, 0, "YXZ"); scene.add(leg);
    const ph = device(1.42, 2.95, 0.11, 0.22, 800, 1, 0.07); ph.position.set(5.55, 1.45, 0.75); ph.rotation.set(-0.2, -0.42, 0, "YXZ"); scene.add(ph); const l2 = box(0.9, 0.05, 1.35, metal, 5.85, 0.55, 0.05); l2.rotation.set(0.95, -0.42, 0, "YXZ"); scene.add(l2);
    // one line runs through all of them
    const cord = new THREE.CatmullRomCurve3([[-12, 0.06, 2.4], [-9, 0.06, 2.6], [-6.4, 0.06, 3.2], [-3, 0.06, 2.75], [-0.6, 0.06, 1.2], [0.6, 0.06, 0.5], [2.1, 0.06, 1.3], [3.7, 0.06, 2.6], [5.8, 0.06, 2.7], [9.5, 0.06, 1.6], [12, 0.06, 1.2]].map((v) => new THREE.Vector3(...v))); scene.add(mesh(new THREE.TubeGeometry(cord, 300, 0.055, 14), mat(BONE, 0.6)));
    const cam = new THREE.PerspectiveCamera(26, 10 / 7, 0.1, 100); cam.position.set(0, 7.4, 23); cam.lookAt(0, 3.75, 0);
    return { scene, cam, size: [2560, 1792], key: [[-7, 11, 6], 2.5, 0xfff4f4, 0.4], sky: [1.5, 0xffe4e4], span: 11, focus: [0, 1, 0], env: studio([[9, 5, 0, 9, 2, 3], [2, 8, -9, 4, 4, 4]]), envPower: 0.5, grade: { exposure: 1, vignette: 0.3 } };
  },
};

/* ------------------------------------------------------------------ light accumulation */
const { scene, cam, size, key, sky, span, focus, env, envPower = 0, grade } = arts[which](), [W, H] = size.map((v) => Math.round(v * SCALE));
renderer.setSize(W, H); document.body.append(renderer.domElement);
if (env) { scene.environment = env; scene.environmentIntensity = envPower; }
const F = new THREE.Vector3(...focus), light = (power, color) => { const l = new THREE.DirectionalLight(color, power), c = l.shadow.camera; l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(c, { left: -span, right: span, top: span, bottom: -span, near: 0.5, far: span * 5 }); l.shadow.normalBias = 0.03; l.shadow.bias = -0.0006; l.target.position.copy(F); scene.add(l, l.target); return l; };
const K = light(key[1], key[2]), S = light(sky[0], sky[1]), dir = new THREE.Vector3(...key[0]).normalize();
const one = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }), sum = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, depthBuffer: false });
const add = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: one.texture }, k: { value: 1 / SAMPLES } }, vertexShader: "varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: "uniform sampler2D t; uniform float k; varying vec2 v; void main(){ gl_FragColor=vec4(min(texture2D(t,v).rgb,vec3(12.))*k,1.); }", blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false }));
renderer.autoClear = false; renderer.setRenderTarget(sum); renderer.setClearColor(0, 1); renderer.clear();
const halton = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
for (let i = 1; i <= SAMPLES; i++) {
  const u = halton(i, 2), a = halton(i, 3) * Math.PI * 2, r = Math.sqrt(u);
  S.position.set(r * Math.cos(a), Math.sqrt(1 - u) + 0.04, r * Math.sin(a)).multiplyScalar(span * 2).add(F);
  const j = key[3], b = halton(i, 5) * Math.PI * 2, t = Math.sqrt(halton(i, 7)) * j;
  K.position.copy(dir).add(new THREE.Vector3(Math.cos(b) * t, Math.sin(b) * t * 0.6, Math.sin(b * 1.7) * t)).normalize().multiplyScalar(span * 2).add(F);
  cam.setViewOffset(W, H, halton(i, 11) - 0.5, halton(i, 13) - 0.5, W, H);
  renderer.setRenderTarget(one); renderer.clear(); renderer.render(scene, cam);
  renderer.setRenderTarget(sum); add.render(renderer);
}
const out = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: sum.texture }, e: { value: grade.exposure }, vg: { value: grade.vignette }, halo: { value: grade.halo ?? 0.3 }, r: { value: new THREE.Vector2(W, H) } }, vertexShader: "varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }",
  fragmentShader: `uniform sampler2D t; uniform float e, vg, halo; uniform vec2 r; varying vec2 v;
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  vec3 film(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
  void main(){ vec3 c=vec3(0.), g=vec3(0.); c=texture2D(t,v).rgb; float w=0.;
    float j=h(floor(v*r)+3.)*6.2832; for(int i=0;i<220;i++){ float u=(float(i)+h(floor(v*r)+float(i)))/220., a=float(i)*2.39996+j, q=u*u*.13; vec3 s=texture2D(t,v+vec2(cos(a),sin(a)*r.x/r.y)*q).rgb; float k=exp(-u*2.2); g+=min(max(s-1.,0.),vec3(3.))*k; w+=k; } // halo around lights
    c+=g/w*halo; vec2 d=(v-.5)*2.; c*=1.-vg*smoothstep(.35,1.9,dot(d,d)); c=film(c*e*.9); c=pow(c,vec3(1./2.2)); c+=(h(floor(v*r))-.5)*.022; gl_FragColor=vec4(c,1.); }`, depthTest: false }));
renderer.setRenderTarget(null); renderer.clear(); out.render(renderer);
const pre = document.createElement("pre"); pre.id = "out"; pre.hidden = true; pre.textContent = renderer.domElement.toDataURL("image/webp", 0.86); document.body.append(pre);
