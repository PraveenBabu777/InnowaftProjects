/* Any object of a world can be taken with the mouse, follows it, and springs back to its place when let go.
   What counts as one object: a direct child of the world (or of a group marked `userData.layer`), one instance
   of a swarm, or one piece of a Build; `userData.grab` (a name, or (instance) => name) and `Build.one` join
   several into one, `userData.grab = false` leaves something out (lines and light on the floor); `userData.thin`: anything solid behind it is taken first.
   Like the building-up (assemble.js) the movement is done on the graphics card: every vertex knows its object
   (aGrab), and only objects that are off their place are moved, on top of whatever they do by themselves.
   At rest the shader changes nothing. */
import * as THREE from "three";
import { clamp01 } from "./kit";

const SLOTS = 8; // objects that can be away from their place at the same time
const HOME = 8.2, SETTLE = 0.56; // the spring back: speed, and damping (below 1: it swings past a little)
const FAR = 9, STRETCH = 6; // up to FAR an object keeps up with the cursor, beyond that it holds back
const THROW = 16, LEAN = 0.2; // fastest speed kept on letting go; how far an object leans while it is swung (radians)

const head = `#include <common>
  attribute float aGrab; uniform int uGrabbed; uniform vec4 uGrabAt[${SLOTS}]; uniform vec3 uGrabBy[${SLOTS}], uGrabTurn[${SLOTS}];
  int grabSlot(){ for (int i = 0; i < uGrabbed; i++) if (abs(aGrab - uGrabAt[i].w) < .5) return i; return -1; }
  mat4 grabPlace(){
    #ifdef USE_INSTANCING
      return modelMatrix * instanceMatrix;
    #else
      return modelMatrix;
    #endif
  }
  vec3 grabTurn(vec3 v, vec3 r){ float a = length(r); if (a < 1e-6) return v; vec3 k = r / a; return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1. - cos(a)); }`;
const normal = `#include <beginnormal_vertex>
  { int i = grabSlot(); if (i >= 0) { mat3 m = mat3(grabPlace()); objectNormal = normalize(transpose(m) * grabTurn(transpose(inverse(m)) * objectNormal, uGrabTurn[i])); } }`;
const place = `{ int i = grabSlot(); if (i >= 0) { mat4 m = grabPlace(); vec3 c = uGrabAt[i].xyz, w = (m * vec4(transformed, 1.)).xyz; transformed = (inverse(m) * vec4(c + grabTurn(w - c, uGrabTurn[i]) + uGrabBy[i], 1.)).xyz; } }
  #include <project_vertex>`;

export function createGrab(canvas, camera, { calm, clocks, onGrab }) {
  const uniforms = { uGrabbed: { value: 0 }, uGrabAt: { value: Array.from({ length: SLOTS }, () => new THREE.Vector4()) }, uGrabBy: { value: Array.from({ length: SLOTS }, () => new THREE.Vector3()) }, uGrabTurn: { value: Array.from({ length: SLOTS }, () => new THREE.Vector3()) } };
  const things = [null], meshes = [], active = [], seen = new Set(); // things[id]; id 0: cannot be taken
  let held = null, skip = null, place0 = 0, u = 0, visible = [];
  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), box = new THREE.Box3(), UP = new THREE.Vector3(0, 1, 0);

  const patch = (material) => {
    if (!material || seen.has(material)) return; seen.add(material); const before = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.onBeforeCompile = (s, gl) => { before.call(material, s, gl); Object.assign(s.uniforms, uniforms); s.vertexShader = s.vertexShader.replace("#include <common>", head).replace("#include <beginnormal_vertex>", normal).replace("#include <project_vertex>", place); };
    material.customProgramCacheKey = () => `grab ${key}`;
  };

  /* ---- which vertex belongs to which object ---- */
  /** Where an object is by itself: the origin of its group, or of its instance. */
  const origin = (t, out) => { if (t.instance == null) return out.setFromMatrixPosition(t.root.matrixWorld); t.root.getMatrixAt(t.instance, m); return out.setFromMatrixPosition(m).applyMatrix4(t.root.matrixWorld); };
  const prepare = (group, world) => { // world: 0..3, 4 for the ground after them, or -1 for what belongs to all of them
    const names = new Map(); group.updateMatrixWorld(true);
    const thing = (name, root, instance) => { let id = name == null ? undefined : names.get(name); if (id == null) { id = things.length; things.push({ id, world, root, instance, meshes: new Set(), box: new THREE.Box3() }); if (name != null) names.set(name, id); } return id; };
    const claim = (id, mesh, bounds, matrix) => { const t = things[id]; t.meshes.add(mesh); t.box.union(box.copy(bounds).applyMatrix4(matrix)); };
    group.traverse((mesh) => {
      if (!mesh.isMesh) return; patch(mesh.material); patch(mesh.customDepthMaterial);
      let root = mesh, grab = mesh.userData.grab; while (root !== group && root.parent !== group && !root.parent.userData.layer) { root = root.parent; grab ??= root.userData.grab; }
      const g = mesh.geometry, n = g.attributes.position.count, { parts, keys } = g.userData; g.computeBoundingBox();
      if (mesh.isInstancedMesh) {
        const ids = new Float32Array(mesh.count);
        if (grab !== false) for (let i = 0; i < mesh.count; i++) { ids[i] = root === mesh ? thing(typeof grab === "function" ? grab(i) : grab, mesh, i) : thing(grab ?? root, root); mesh.getMatrixAt(i, m); claim(ids[i], mesh, g.boundingBox, m.premultiply(mesh.matrixWorld)); }
        g.setAttribute("aGrab", new THREE.InstancedBufferAttribute(ids, 1)); if (grab === false) return; meshes.push({ mesh, world, ids });
        /** Moves a point of the mesh's space along with instance i: for what is tied to it. */
        mesh.userData.pull = (i, p) => { const t = things[ids[i]]; if (!t.on) return; p.applyMatrix4(mesh.matrixWorld).sub(t.pivot).applyQuaternion(turned(t)).add(t.pivot).add(t.by).applyMatrix4(m.copy(mesh.matrixWorld).invert()); };
        return;
      }
      const ids = new Float32Array(n), pieces = [];
      if (grab !== false) {
        if (parts && root === mesh && grab == null) parts.forEach(([from, count], k) => { // a Build standing in the world: piece by piece
          const bounds = new THREE.Box3(); for (let i = from; i < from + count; i++) bounds.expandByPoint(v.fromBufferAttribute(g.attributes.position, i));
          const id = thing(keys[k], mesh); things[id].stands = true; ids.fill(id, from, from + count); claim(id, mesh, bounds, mesh.matrixWorld); pieces.push([from, count, id, bounds]);
        }); else { const id = thing(grab ?? root, root); ids.fill(id); claim(id, mesh, g.boundingBox, mesh.matrixWorld); }
      }
      g.setAttribute("aGrab", new THREE.BufferAttribute(ids, 1)); if (grab !== false) meshes.push({ mesh, world, ids, pieces });
    });
    for (const t of things) if (t && t.drop == null) { t.drop = origin(t, v).y - t.box.min.y; t.size = t.box.getSize(v).length(); }
  };
  const turned = (t) => { const l = t.turn.length(); return l < 1e-6 ? q.identity() : q.setFromAxisAngle(a.copy(t.turn).divideScalar(l), l); };

  /* ---- what is under the cursor ---- */
  const caster = new THREE.Raycaster(), ndc = new THREE.Vector2(), local = new THREE.Ray(), inv = new THREE.Matrix4(), pointer = { x: 0, y: 0 };
  const aim = () => { const r = canvas.getBoundingClientRect(); caster.setFromCamera(ndc.set(((pointer.x - r.left) / r.width) * 2 - 1, 1 - ((pointer.y - r.top) / r.height) * 2), camera); return caster.ray; };
  /** Nearest hit among the meshes; `only`: just this object, otherwise all that are in their place. */
  const cast = (only, best) => {
    const take = (id, point, vertex, entry, face) => {
      const t = things[id]; if (!t || t === skip || (only ? t !== only : t.on)) return; const d = point.distanceTo(caster.ray.origin) + (t.root.userData.thin ? 1e3 : 0); if (best && d >= best.d) return;
      const due = entry.mesh.geometry.attributes.aDue; if (entry.world >= 0 && entry.world < 4 && clocks.getComponent(entry.world) < due.getX(vertex) + due.getY(vertex)) return; // not built yet
      best = { t, d, point: point.clone().add(only ? only.by : v.set(0, 0, 0)), entry, face, vertex };
    };
    for (const entry of meshes) {
      const { mesh, world, ids, pieces } = entry; if (world >= 0 && !visible.includes(world)) continue; if (only && !only.meshes.has(mesh)) continue;
      if (!pieces?.length) { if (mesh.isInstancedMesh) mesh.boundingSphere = null; for (const h of caster.intersectObject(mesh, false)) { const i = h.instanceId ?? h.face.a; take(ids[i], h.point, i, entry, h.face); } continue; }
      local.copy(caster.ray).applyMatrix4(inv.copy(mesh.matrixWorld).invert()); const p = mesh.geometry.attributes.position;
      for (const [from, count, id, bounds] of pieces) { if (!local.intersectsBox(bounds)) continue; for (let i = from; i < from + count; i += 3) if (local.intersectTriangle(a.fromBufferAttribute(p, i), b.fromBufferAttribute(p, i + 1), c.fromBufferAttribute(p, i + 2), true, v)) take(id, v.clone().applyMatrix4(mesh.matrixWorld), i, entry); }
    }
    return best;
  };
  const pick = () => {
    aim(); let best = cast(null, null);
    for (const t of active) { const from = caster.ray.origin; from.sub(t.by); best = cast(t, best); from.add(t.by); } // caught again on its way back
    return best;
  };

  /** The first thing a ray meets within `far`, and which way its surface faces there; `but`: passed over. */
  const trace = (ray, far, but) => {
    caster.ray.copy(ray); caster.far = far; skip = but; const best = cast(null, null); caster.far = Infinity; skip = null; if (!best || best.point.distanceTo(ray.origin) > far) return null;
    const { mesh } = best.entry, p = mesh.geometry.attributes.position, i = best.vertex; best.normal = new THREE.Vector3();
    if (best.face) best.normal.copy(best.face.normal); else THREE.Triangle.getNormal(a.fromBufferAttribute(p, i), b.fromBufferAttribute(p, i + 1), c.fromBufferAttribute(p, i + 2), best.normal);
    if (mesh.isInstancedMesh) { mesh.getMatrixAt(i, m); best.normal.transformDirection(m); } best.normal.transformDirection(mesh.matrixWorld); return best;
  };
  /** The matrix an object moves with by itself: that of its group, or of its instance. */
  const frame = (t) => { if (t.instance == null) return own.copy(t.root.matrixWorld); t.root.getMatrixAt(t.instance, own); return own.premultiply(t.root.matrixWorld); }, own = new THREE.Matrix4();

  /** What is at a place in the window. Not while something is held. */
  const look = (x, y) => { pointer.x = x; pointer.y = y; return visible.length ? pick() : null; };
  /** Moves a point in space along with an object that is off its place. */
  const carry = (t, p) => (t.on ? p.sub(t.pivot).applyQuaternion(turned(t)).add(t.pivot).add(t.by) : p);

  /* ---- taking, moving, letting go ---- */
  const down = (e) => {
    if (e.pointerType === "touch" || e.button !== 0 || held || !visible.length) return; // touch scrolls the page
    pointer.x = e.clientX; pointer.y = e.clientY; const hit = pick(); if (!hit) return; const { t, point } = hit;
    if (!t.on) {
      if (active.length === SLOTS) return; t.on = true; active.push(t); t.by = new THREE.Vector3(); t.speed = new THREE.Vector3(); t.turn = new THREE.Vector3(); t.spin = new THREE.Vector3(); t.arm = new THREE.Vector3(); t.pivot = new THREE.Vector3(); t.at = new THREE.Vector3(); t.goal = new THREE.Vector3();
      t.culled = [...t.meshes].map((x) => [x, x.frustumCulled]); t.culled.forEach(([x]) => { x.frustumCulled = false; }); // it may be seen where its place is not
      t.arm.copy(point).sub(origin(t, v)); t.pivot.copy(point);
    }
    t.at.copy(t.pivot).add(t.by); t.offset = point.clone().sub(t.at); // taken again elsewhere: no jump
    t.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(v), point); t.goal.copy(t.at); held = t; place0 = u; canvas.setPointerCapture?.(e.pointerId); onGrab();
  };
  const move = (e) => { if (!held) return; if (e.buttons === 0) { drop(); return; } pointer.x = e.clientX; pointer.y = e.clientY; };
  const drop = () => { if (!held) return; held.speed.clampLength(0, THROW); held = null; };
  const up = (e) => { if (e.button === 0 || e.type === "pointercancel") drop(); };
  const still = (e) => { if (held) e.preventDefault(); }; // no text gets selected on the way
  const on = [[canvas, "pointerdown", down], [canvas, "mousedown", still], [window, "pointermove", move], [window, "pointerup", up], [window, "pointercancel", up], [window, "blur", drop]];
  on.forEach(([t, n, f]) => t.addEventListener(n, f));

  const follow = (t, floor) => { // where the cursor wants it: in the plane facing the camera; what reaches the floor slides on it
    const ray = aim(); if (!ray.intersectPlane(t.plane, v)) return; const low = floor + t.offset.y;
    if (v.y < low) { const k = (low - ray.origin.y) / ray.direction.y; if (!(k > 0)) return; v.copy(ray.direction).multiplyScalar(k).add(ray.origin); }
    v.sub(t.offset).sub(t.pivot); const l = v.length(); if (l > FAR) v.multiplyScalar((FAR + STRETCH * (1 - Math.exp((FAR - l) / STRETCH))) / l); // smoothly less and less
    t.goal.copy(v).add(t.pivot);
  };
  const step = (dt, at, shown) => {
    u = at; visible = shown; if (held && Math.abs(u - place0) > 0.2) drop(); // the camera is flying on
    for (let i = active.length - 1; i >= 0; i--) {
      const t = active[i], mine = t === held; origin(t, t.pivot).add(t.arm); const depth = -Math.max(0, t.pivot.y - t.arm.y - t.drop); // how far down the floor is
      if (mine) follow(t, t.pivot.y + depth);
      const w = mine ? 25 - 12 * clamp01(t.size / 9) : HOME, z = mine ? 0.9 : calm ? 1 : SETTLE, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; // big things are heavier in the hand
      if (mine) t.by.copy(t.at).sub(t.pivot); // held, it stays with the hand, whatever it does by itself
      for (let k = 0; k < n; k++) {
        if (mine) v.copy(t.goal).sub(t.pivot).sub(t.by); else v.copy(t.by).negate();
        const above = t.by.y >= 0; t.speed.addScaledVector(v.multiplyScalar(w * w).addScaledVector(t.speed, -2 * z * w), h); t.by.addScaledVector(t.speed, h);
        const low = !mine && t.stands && above ? 0 : depth; if (t.by.y < low) { t.by.y = low; if (t.speed.y < 0) t.speed.y *= -0.2; } // it lands, it does not sink in
        v.crossVectors(UP, t.speed).multiplyScalar(calm ? 0 : -0.014).clampLength(0, LEAN / (1 + t.size * 0.12)); // the lower end trails behind
        t.spin.addScaledVector(v.sub(t.turn).multiplyScalar(90).addScaledVector(t.spin, -11), h); t.turn.addScaledVector(t.spin, h);
      }
      t.at.copy(t.pivot).add(t.by);
      if (!mine && t.by.lengthSq() < 2.5e-7 && t.speed.lengthSq() < 2.5e-5 && t.turn.lengthSq() < 2.5e-7 && t.spin.lengthSq() < 2.5e-5) { t.on = false; t.by.set(0, 0, 0); t.culled.forEach(([x, was]) => { x.frustumCulled = was; }); active.splice(i, 1); }
    }
    uniforms.uGrabbed.value = active.length; active.forEach((t, i) => { uniforms.uGrabAt.value[i].set(t.pivot.x, t.pivot.y, t.pivot.z, t.id); uniforms.uGrabBy.value[i].copy(t.by); uniforms.uGrabTurn.value[i].copy(t.turn); });
  };
  return {
    prepare, step, things, active, pick: look, carry, trace, frame,
    get held() { return held; }, get busy() { return active.length > 0; },
    dispose() { on.forEach(([t, n, f]) => t.removeEventListener(n, f)); },
  };
}
