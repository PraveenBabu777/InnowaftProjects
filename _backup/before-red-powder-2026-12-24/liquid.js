/* A click on the leading red cube makes it burst like a small soft bomb of paint. The drops fall under gravity onto
   whatever stands around (real hits on the objects, or the floor), spread there, run down what is steep, settle, and
   then gather again into the same cube, wherever its path has taken it meanwhile: stage.js moves it on as always.
   Drops and cube share the cube's own material. Paint that has landed is not laid over the picture: it is part of the
   surfaces' shaders (`paint`), so it follows every edge, takes the scene's light and shadow, and goes along with an
   object that is dragged. With no paint about, the shaders change nothing. */
import * as THREE from "three";
import { clamp01, mix, smooth, softBox } from "./kit";

const CHARGE = 0.08; // seconds the cube draws itself together before it bursts
const REST = 2.2; // seconds from the burst until the paint starts to gather
const LIFT = 0.8, SPREAD = 0.55; // how long one drop takes back, and over how long they set off
const SET = 0.5; // seconds in which the gathered bubble becomes the cube
const GRAVITY = 15, UNIT = 0.42; // for a cube of UNIT; larger ones burst larger
const MAX = 24, FINE = 20; // most drops; rows of vertices along an edge of the cube
const NEAR = { mouse: 14, touch: 26 }, STILL = 6; // px around the small moving cube that still count as on it; px the pointer may move in a click

/* slow swells running over the skin in different directions: [direction × how many, speed, height] */
const SWELLS = [[[2.1, 0.8, -0.9], 5, 0.34], [[-1.2, 2.6, 1.4], -4.4, 0.34], [[2.0, -2.4, 2.6], 6, 0.3], [[-4.0, 1.9, 2.4], 7, 0.2], [[2.9, 4.1, -2.8], -8, 0.15]];

/* paint on the surfaces: each spot is a short run from uPaintA (w: radius) along uPaintB; spots that meet flow together */
const field = `
  uniform int uPaintN; uniform vec4 uPaintA[${MAX}], uPaintAll; uniform vec3 uPaintB[${MAX}], uPaintInk; uniform float uPaintGlow; varying vec3 vPaintAt;
  vec4 paintAt(){ // slope and height of the paint here
    vec4 s = vec4(0.); if (uPaintN == 0 || distance(vPaintAt, uPaintAll.xyz) > uPaintAll.w) return s;
    vec3 p = vPaintAt; p += (sin(p.yzx * 5.3 + 1.7) * .05 + sin(p.zxy * 11.7) * .022); // uneven rims
    for (int i = 0; i < uPaintN; i++) { vec4 a = uPaintA[i]; vec3 b = uPaintB[i]; if (a.w <= 0.) continue;
      float h = clamp(dot(p - a.xyz, b) / max(dot(b, b), 1e-5), 0., 1.), r = a.w * (1. - .5 * h); vec3 q = p - a.xyz - b * h; float x = 1. - dot(q, q) / (r * r);
      if (x > 0.) { s.w += x * x; s.xyz -= q * x * 4. / r; } }
    return s;
  }
  float paintMask(float h){ float w = fwidth(h) * .8 + .004; return smoothstep(.2 - w, .2 + w, h); }`;
const wetVertex = `#include <project_vertex>
  { vec4 at = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
      at = instanceMatrix * at;
    #endif
    vPaintAt = (modelMatrix * at).xyz; }`;
const wetSurface = `{ vec4 s = paintAt(); float k = paintMask(s.w); PAINT_ALPHA if (k > 0.) {
      diffuseColor.rgb = mix(diffuseColor.rgb, uPaintInk, k); roughnessFactor = mix(roughnessFactor, .3, k); metalnessFactor *= 1. - k; totalEmissiveRadiance = mix(totalEmissiveRadiance, uPaintInk * uPaintGlow, k);
      vec3 g = (viewMatrix * vec4(s.xyz, 0.)).xyz; g -= normal * dot(g, normal); normal = normalize(normal - g * k * .55 / (1. + s.w)); // it has a body: rounded rims
    } }
  #include <lights_physical_fragment>`;
const hidden = `if (paintMask(paintAt().w) > .5) discard; // marks lie under the paint
  #include <alphamap_fragment>`;

export function createLiquid(canvas, camera, scene, grab, cube, always, low) {
  const ink = cube.material, count = low ? 15 : MAX, id = cube.geometry.attributes.aGrab.array[0], self = grab.things[id];
  const uniforms = { uPaintN: { value: 0 }, uPaintA: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) }, uPaintB: { value: Array.from({ length: MAX }, () => new THREE.Vector3()) }, uPaintAll: { value: new THREE.Vector4() }, uPaintInk: { value: ink.color }, uPaintGlow: { value: 0 } };
  const seen = new Set([ink]);
  const patch = (x, floor) => {
    if (seen.has(x) || x.isShaderMaterial) return; seen.add(x); const before = x.onBeforeCompile, key = x.customProgramCacheKey();
    x.onBeforeCompile = (s, gl) => {
      before.call(x, s, gl); Object.assign(s.uniforms, uniforms); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vPaintAt;").replace("#include <project_vertex>", wetVertex);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${field}`); s.fragmentShader = x.isMeshBasicMaterial ? s.fragmentShader.replace("#include <alphamap_fragment>", hidden) : s.fragmentShader.replace("#include <lights_physical_fragment>", wetSurface.replace("PAINT_ALPHA", floor ? "if (k <= 0.) discard; diffuseColor.a = k;" : ""));
    };
    x.customProgramCacheKey = () => `paint${floor ? " floor" : ""} ${key}`;
  };
  /** Lets paint land on everything in a group. */
  const prepare = (group) => group.traverse((mesh) => { if (mesh.isMesh) patch(mesh.material); });

  // the floor itself is only shadow: a clear sheet on it takes the paint
  const wet = ink.clone(); wet.onBeforeCompile = ink.onBeforeCompile; wet.customProgramCacheKey = ink.customProgramCacheKey; wet.transparent = true; wet.depthWrite = false; patch(wet, true);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), wet); sheet.receiveShadow = true; sheet.renderOrder = 20; sheet.position.y = 0.03; scene.add(sheet);

  // the drops: round in front, drawn out behind
  const tear = new THREE.SphereGeometry(1, 20, 14).rotateX(Math.PI / 2), tp = tear.attributes.position;
  for (let i = 0; i < tp.count; i++) { const z = tp.getZ(i); if (z < 0) tp.setXYZ(i, tp.getX(i) * (1 + z * 0.35), tp.getY(i) * (1 + z * 0.35), z * 1.3); } tear.computeVertexNormals();
  const swarm = new THREE.InstancedMesh(tear, ink, MAX); swarm.castShadow = true; swarm.frustumCulled = false; scene.add(swarm);

  const solid = cube.geometry, soft = softBox(1, 1, 1, 0.09, [FINE, FINE, FINE]); // the same rounded cube, with enough points to flow
  const pos = soft.attributes.position, n = pos.count, rest = pos.array.slice(); pos.setUsage(THREE.DynamicDrawUsage); soft.attributes.normal.setUsage(THREE.DynamicDrawUsage);
  always({ geometry: soft }); soft.setAttribute("aGrab", new THREE.BufferAttribute(new Float32Array(n).fill(id), 1)); soft.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);

  let on = false, t = 0, began = null, k = 1, home = REST, set = 0, body = 0, beat = 0, burst = false, drops = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), w = new THREE.Vector3(), here = new THREE.Vector3(), scale = new THREE.Vector3(), inv = new THREE.Matrix3(), fwd = new THREE.Matrix3(), Z = new THREE.Vector3(0, 0, 1), DOWN = new THREE.Vector3(0, -1, 0), ray = new THREE.Ray(), w0 = new THREE.Vector3();
  const rnd = (a, b) => a + Math.random() * (b - a), edge = () => Math.cbrt(cube.scale.x * cube.scale.y * cube.scale.z), ease = (x) => x * x * (3 - 2 * x);

  /** The cube's skin: from the cube itself (round 0) to a restless bubble of radius r (round 1). */
  const shape = (r, round, rough) => {
    m.compose(v.set(0, 0, 0), cube.quaternion, cube.scale); fwd.setFromMatrix4(m); inv.copy(fwd).invert(); const F = fwd.elements, I = inv.elements, a = pos.array;
    for (let i = 0; i < n * 3; i += 3) {
      const x = rest[i], y = rest[i + 1], z = rest[i + 2], bx = F[0] * x + F[3] * y + F[6] * z, by = F[1] * x + F[4] * y + F[7] * z, bz = F[2] * x + F[5] * y + F[8] * z, d = 1 / Math.sqrt(bx * bx + by * by + bz * bz), dx = bx * d, dy = by * d, dz = bz * d;
      let h = 0; for (let j = 0; j < SWELLS.length; j++) { const [e, speed, tall] = SWELLS[j]; h += tall * Math.sin(dx * e[0] + dy * e[1] + dz * e[2] + t * speed + j * 1.7); }
      const out = r * (1 + h * rough), px = mix(bx, dx * out, round), py = mix(by, dy * out, round), pz = mix(bz, dz * out, round);
      a[i] = I[0] * px + I[3] * py + I[6] * pz; a[i + 1] = I[1] * px + I[4] * py + I[7] * pz; a[i + 2] = I[2] * px + I[5] * py + I[8] * pz;
    }
    pos.needsUpdate = true; soft.computeVertexNormals();
  };

  const pop = () => { if (on) return; on = true; t = 0; set = 0; body = 0; beat = 0; burst = false; home = REST; began = null; drops = []; k = Math.min(3, Math.max(0.75, edge() / UNIT)); cube.geometry = soft; shape(edge() * 0.56, 0, 0); };

  const fling = () => {
    burst = true; const eye = v.copy(camera.position).sub(here).setY(0).normalize().clone(), turn = Math.random() * 6.28;
    for (let i = 0; i < count; i++) { // evenly around, a few heavy ones and many small ones; a little towards the viewer, where it can be seen landing
      const a = turn + i * 2.39996 + rnd(-0.25, 0.25), heavy = i % 3 === 0, r = (heavy ? rnd(0.2, 0.28) : rnd(0.06, 0.15)) * k, up = heavy ? rnd(2.2, 3.8) : rnd(1.6, 5.2), flat = heavy ? rnd(0.4, 1.5) : rnd(0.9, 2.9);
      const speed = new THREE.Vector3(Math.cos(a) * flat, up, Math.sin(a) * flat).addScaledVector(eye, 0.7).multiplyScalar(k);
      drops.push({ r, speed, at: here.clone().addScaledVector(speed, 0.02), state: "fly", age: 0, wait: Math.random() * SPREAD, run: rnd(0.35, 1), wide: r * (heavy ? rnd(2.7, 3.3) : rnd(3, 4)) });
    }
  };
  /** Paint keeps to its place on the object, however that moves. */
  const onto = (d) => { d.at.copy(d.local); if (d.thing) { d.at.applyMatrix4(grab.frame(d.thing)); grab.carry(d.thing, d.at); } };
  const land = (d, hit) => {
    d.state = "stuck"; d.age = 0; d.thing = hit?.t ?? null; d.normal = hit?.normal ?? new THREE.Vector3(0, 1, 0); if (d.normal.dot(d.speed) > 0) d.normal.negate();
    d.local = d.at.clone(); if (d.thing) d.local.applyMatrix4(m.copy(grab.frame(d.thing)).invert());
    const steep = 1 - Math.max(0, d.normal.y); d.down = DOWN.clone().addScaledVector(d.normal, d.normal.y); if (steep > 0.2 && d.down.lengthSq() > 1e-4) d.down.normalize().multiplyScalar(steep * d.run * 0.8 * k); else d.down.set(0, 0, 0);
  };
  const fly = (d, dt) => {
    ray.origin.copy(d.at); d.speed.y -= GRAVITY * k * dt; d.speed.multiplyScalar(Math.exp(-dt * 0.5)); const far = d.speed.length() * dt; ray.direction.copy(d.speed).normalize();
    const hit = grab.trace(ray, far + d.r * 0.4, self); if (hit) { d.at.copy(hit.point); land(d, hit); return; }
    d.at.addScaledVector(d.speed, dt); if (d.at.y <= 0) { d.at.y = 0; land(d, null); }
  };

  const finish = () => { on = false; cube.geometry = solid; swarm.count = 0; sheet.visible = false; uniforms.uPaintN.value = 0; drops = []; };
  /** After the cube has been put in its place for this frame. `u`: the place on the flight. */
  const step = (dt, u) => {
    if (!on) return; t += dt; began ??= u; here.copy(cube.position); grab.carry(self, here); const s = edge(), since = t - CHARGE;
    if (Math.abs(u - began) > 0.25) home = Math.min(home, since); // the camera is flying on: gather at once
    if (since < 0) { shape(s * 0.56 * (1 - 0.2 * Math.sin((t / CHARGE) * Math.PI)), smooth(0, CHARGE * 0.7, t), 0.1); return; }
    if (!burst) fling();

    let shown = 0, spots = 0, back = 0; const all = uniforms.uPaintAll.value.set(0, 0, 0, 0);
    for (const d of drops) {
      d.age += dt; if (d.state === "fly") fly(d, dt); if (d.state === "stuck") onto(d);
      if ((d.state === "stuck" || d.state === "fly") && since > home + d.wait) { d.from = d.state === "stuck" ? d.wide : 0; d.state = "lift"; d.age = 0; d.start = d.at.clone(); d.normal ??= new THREE.Vector3(0, 1, 0); }
      let wide = 0;
      if (d.state === "stuck") { const x = Math.min(1, d.age / 0.26) - 1; wide = d.wide * (1 + 2.4 * x * x * x + 1.4 * x * x); } // it splashes out a little too far, and settles
      if (d.state === "lift") {
        wide = d.from * (1 - smooth(0, 0.5, d.age)); const e = ease(clamp01((d.age - 0.12) / (LIFT - 0.12))); if (d.local) onto(d); else d.at.copy(d.start);
        const a = (1 - e) * (1 - e), b = 2 * e * (1 - e), c = e * e; v.copy(d.at).lerp(here, 0.35).addScaledVector(d.normal, 0.7 * k); v.y += 0.8 * k; // off the surface, in an arc
        w.copy(d.at).multiplyScalar(a).addScaledVector(v, b).addScaledVector(here, c); d.speed.copy(w).sub(d.seen ?? w).divideScalar(dt); (d.seen ??= new THREE.Vector3()).copy(w);
        if (d.age >= LIFT) { d.state = "home"; beat = 0; } else put(shown++, w, d.speed, mix(d.r, s * 0.24, e) * smooth(0, 0.3, d.age));
      } else if (d.state === "fly") put(shown++, d.at, d.speed, d.r * smooth(-0.03, 0.06, d.age));
      if (d.state === "home") back++;
      if (wide > 0.01) { uniforms.uPaintA.value[spots].set(d.at.x, d.at.y, d.at.z, wide); uniforms.uPaintB.value[spots].copy(d.down).multiplyScalar((d.state === "lift" ? wide / d.wide : 1) * (d.ran = Math.max(d.ran ?? 0, d.state === "stuck" ? 1 - Math.exp(-d.age * 1.7) : 0))); spots++; }
    }
    // the sphere all paint lies in: everything outside skips the sum
    const A = uniforms.uPaintA.value, B = uniforms.uPaintB.value; for (let i = 0; i < spots; i++) { all.x += A[i].x / spots; all.y += A[i].y / spots; all.z += A[i].z / spots; } for (let i = 0; i < spots; i++) all.w = Math.max(all.w, Math.hypot(A[i].x - all.x, A[i].y - all.y, A[i].z - all.z) + A[i].w + B[i].length() + 0.2);
    uniforms.uPaintN.value = spots; uniforms.uPaintGlow.value = ink.emissiveIntensity; sheet.visible = spots > 0; sheet.position.x = all.x; sheet.position.z = all.z; sheet.scale.set(all.w * 2, 1, all.w * 2); wet.color.copy(ink.color); wet.emissive.copy(ink.emissive); wet.emissiveIntensity = ink.emissiveIntensity; wet.roughness = ink.roughness;
    swarm.count = shown; swarm.instanceMatrix.needsUpdate = true;

    // what is left at the cube's place: the flash of the burst, later the bubble the drops gather in
    if (!back) { shape(Math.max(1e-3, s * (0.56 + 0.8 * smooth(0, 0.05, since)) * (1 - smooth(0.04, 0.17, since))), 1, 0.55); return; }
    beat += dt; body += (Math.cbrt(back / count) - body) * (1 - Math.exp(-dt * 16)); if (back === count) set += dt;
    const e = smooth(0, SET, set); shape(s * 0.56 * Math.max(1e-3, body) * (1 + 0.14 * Math.exp(-beat * 7) * Math.sin(beat * 26)), 1 - e, 0.28 * (1 - e)); if (set >= SET) finish();
  };
  const put = (i, at, speed, r) => { const fast = speed.length(), long = 1 + Math.min(0.55, (fast / k) * 0.06); if (fast > 1e-3) q.setFromUnitVectors(Z, w0.copy(speed).divideScalar(fast)); swarm.setMatrixAt(i, m.compose(at, q, scale.set(r / Math.sqrt(long), r / Math.sqrt(long), r * long))); };

  /* ---- a click, or a tap: pressed and let go on the cube without dragging it ---- */
  const at = { x: 0, y: 0, hit: false };
  const under = (e) => {
    if (grab.held === self) return true; const r = canvas.getBoundingClientRect(), top = grab.pick(e.clientX, e.clientY); if (top?.t === self) return true;
    v.copy(cube.position).project(camera); if (v.z > 1) return false; const px = Math.hypot(r.left + ((v.x + 1) / 2) * r.width - e.clientX, r.top + ((1 - v.y) / 2) * r.height - e.clientY);
    return px < (e.pointerType === "touch" ? NEAR.touch : NEAR.mouse) && !(top && top.d < camera.position.distanceTo(cube.position) - 0.5); // not through something in front of it
  };
  const down = (e) => { at.hit = !on && e.isPrimary && e.button === 0 && under(e); at.x = e.clientX; at.y = e.clientY; };
  const click = (e) => { if (at.hit && Math.hypot(e.clientX - at.x, e.clientY - at.y) < STILL) pop(); at.hit = false; };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("click", click);
  return {
    pop, step, prepare, rest: () => { if (!on) finish(); }, get on() { return on; }, get drops() { return drops; },
    dispose() { canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("click", click); solid.dispose(); soft.dispose(); tear.dispose(); swarm.dispose(); wet.dispose(); },
  };
}
