/* The stage of the services section: one renderer, one scene, one camera. The four worlds stand one
   behind the other along a single flight; the scroll moves the camera along it. Distance dissolves
   into the page colour, so each world comes out of the page and the next one is already in sight.
   Plain Three.js: the scene is driven every frame by scroll and cursor, React only mounts it. */
import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { services } from "./content";
import { onThemeChange, theme, themePreview } from "../../theme/theme";
import { LOOK, SHADE, RoundedBoxGeometry, clamp01, createMaterials, mix, smooth } from "./kit";
import { createRenderer } from "./render";
import { TURN } from "./diorama";
import { createAssembly } from "./assemble";
import { createGrab } from "./grab";
import { createBloom } from "./bloom";
import { createPowder } from "./powder";
import { createTour } from "./tour";
import { createGames } from "./worlds/games";
import { createSoftware } from "./worlds/software";
import { createSpatial } from "./worlds/spatial";
import { createDevices } from "./worlds/devices";
import { WORDS, createGroundWords } from "./groundWords";

const GAP = 46; // distance between two worlds
const FOV = 33;
/* Where the camera stands for each world, and the point it passes on the way to the next
   (x, y, z from the centre of that world), with what it looks at. */
const FLIGHT = [
  { at: [-1.2, 8.4, 25], look: [1.9, 6.5, 0], via: [-3.2, 8.6, -9], viaLook: [0, 5, -30] },
  { at: [5.6, 9.2, 22.5], look: [0.2, 4.5, -1], via: [0.4, 9.6, -8], viaLook: [0, 4, -34] },
  { at: [-2.4, 4.8, 17], look: [0.2, 3.7, 0], via: [0.3, 8.6, -8], viaLook: [0, 3.6, -34] },
  { at: [4.6, 6.2, 20.2], look: [1.3, 3.3, 0] },
];
const BACK = [1.36, 1.36, 1.42, 1.34]; // how much farther off than FLIGHT each world is seen, same angle: these worlds are built wider than version 1
const SIDE = services.map((s) => (s.world === "right" ? 1 : -1)), ASIDE = 0.15; // the half of a wide screen each world stands in, and how far from the middle (share of the width)
const TALL = [1, 1.08, 1, 1.32]; // upright screens: how much farther back each world needs
const SPAN = 23; // half the width the shadows cover
const V = (a, z = 0) => new THREE.Vector3(a[0], a[1], a[2] - z);

function studio(gl, dark) { // softboxes in a room: the highlights on metal and glass
  const room = new THREE.Scene(), base = dark ? 0.05 : 0.6; room.background = new THREE.Color(base, base * 0.985, base * 0.985);
  for (const [w, h, x, y, z, p] of dark ? [[8, 3, -4, 7, -3, 7], [1.2, 9, 9, 3, 2, 9], [1, 8, -9, 3, 3, 5], [10, 0.8, 0, 2.5, -9, 6], [7, 1.1, -3, 4.2, 9, 5], [1, 5, 6, 2, 8, 3.5]] : [[9, 6, -3, 8, -2, 4], [2, 9, 9, 4, 1, 2.6], [8, 3, 2, 5, 9, 1.8]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(p, p * 0.98, p * 0.97), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  }
  const pm = new THREE.PMREMGenerator(gl), rt = pm.fromScene(room, 0.03); pm.dispose(); room.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); return rt;
}

/**
 * @param host    element the canvas is put into
 * @param read    () => { u, inView }: the place on the flight (0 = first world … 3 = last, 4 = the words on the ground, 5 = they are gone) and whether to draw
 * @param calm    reduced motion: no movement of its own, no flight, no cursor
 */
export function createStage(host, { read, calm, onReady, onLost, onStep }) {
  const coarse = matchMedia("(hover: none) and (pointer: coarse)").matches, low = coarse || innerWidth < 900;
  const canvas = document.createElement("canvas"); host.appendChild(canvas);
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.toneMapping = THREE.NoToneMapping; const picture = createRenderer(gl, low);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 1, 150); scene.fog = new THREE.Fog(0, 20, 60); scene.background = new THREE.Color();
  const M = createMaterials(), envs = { light: studio(gl, false), dark: studio(gl, true) };
  const key = new THREE.DirectionalLight(), rim = new THREE.DirectionalLight(), sky = new THREE.HemisphereLight();
  key.castShadow = true; key.shadow.mapSize.setScalar(low ? 1024 : 3072); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.14; key.shadow.radius = 9; Object.assign(key.shadow.camera, { left: -SPAN, right: SPAN, top: SPAN, bottom: -SPAN, near: 1, far: 90 });
  scene.add(key, key.target, rim, rim.target, sky);
  // the table all worlds stand on: only its shadows show, so it is the page itself
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(220, 380).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: SHADE })); floor.receiveShadow = true; floor.position.z = -GAP * 1.5; scene.add(floor);
  // the red cube: it belongs to every world, and leads from one to the next
  const cube = new THREE.Mesh(new RoundedBoxGeometry(1, 1, 1, 3, 0.09), M.accent); cube.castShadow = true; scene.add(cube);
  const assembly = createAssembly(GAP); assembly.always(cube); // the worlds are built up as they appear
  const grab = createGrab(canvas, camera, { calm, clocks: assembly.clocks, onGrab: () => wake() }); grab.prepare(cube, -1); // every object can be taken with the mouse
  const powder = calm ? null : createPowder(gl, canvas, camera, scene, grab, cube, assembly.clocks, GAP, low); // a click bursts the red cube into pigment powder that settles on the worlds and gathers again
  const dot = { t: grab.things.find((t) => t?.root === cube), p: new THREE.Vector3(), size: 0, rail: null, on: null };
  const bloom = createBloom(canvas, grab, M, { calm, onHover: () => { if (calm) wake(); }, dot: () => (powder?.on ? null : Object.assign(dot, { p: grab.carry(dot.t, dot.p.copy(cube.position)), size: cube.scale.y, on: dot.t.on ? null : dot.rail })) }); // and shows its colours under it, and under the red cube

  let words = null; // the line on the ground after the last world (groundWords.js)
  const worlds = [], tours = [], pts = [], looks = [], makers = [createGames, createSoftware, createSpatial, createDevices];
  FLIGHT.forEach((s, i) => { pts.push(V(s.at, i * GAP)); looks.push(V(s.look, i * GAP)); if (s.via) { pts.push(V(s.via, i * GAP)); looks.push(V(s.viaLook, i * GAP)); } });
  const path = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.35), gaze = new THREE.CatmullRomCurve3(looks, false, "catmullrom", 0.35);

  let look = null, w = 1, h = 1, dead = false, ready = false, raf = 0, last = 0, time = 0, u = null, opened = calm ? 1 : 0, heldAt = null;
  const setLook = (name) => {
    if (look === name) return; look = name; const L = LOOK[name];
    scene.background.set(L.page); scene.fog.color.set(L.page); scene.environment = envs[name].texture; scene.environmentIntensity = L.env;
    key.color.set(L.keyColor); key.intensity = L.key; rim.intensity = L.rim; sky.color.set(0xffffff); sky.groundColor.set(L.ground); sky.intensity = L.fill; floor.material.opacity = L.shadow; floor.material.color.set(L.shadowColor); M.set(name); bloom.setLook(name); words?.setLook(name);
  };

  /* ---- cursor: a pointer with weight. It never sets anything directly, it only pulls ---- */
  const raw = { x: 0, y: 0, on: false }, cursor = { x: 0, y: 0, vx: 0, vy: 0, power: 0, ox: 0, oy: 0 }, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), local = { o: new THREE.Vector3(), d: new THREE.Vector3(), ground: new THREE.Vector3(), power: 0, x: 0, y: 0 };
  const move = (e) => { if (e.pointerType === "touch") return; raw.x = (e.clientX / innerWidth) * 2 - 1; raw.y = 1 - (e.clientY / innerHeight) * 2; raw.on = true; };
  const touch = (e) => { const t = e.touches[0]; if (!t) return; raw.x = (t.clientX / innerWidth) * 2 - 1; raw.y = 1 - (t.clientY / innerHeight) * 2; raw.on = true; };
  const leave = (e) => { if (!e?.relatedTarget) raw.on = false; };
  const stepCursor = (dt) => {
    let { x, y } = raw, want = raw.on && !grab.held ? 1 : 0; // while one object is held, the others stop answering the cursor
    if (!raw.on) { x = y = 0; if (coarse) { x = Math.sin(time * 0.31) * 0.55; y = Math.sin(time * 0.23 + 1) * 0.3; want = 0.45; } } // touch: a slow drift stands in for the mouse
    cursor.vx += ((x - cursor.x) * 30 - cursor.vx * 9.5) * dt; cursor.vy += ((y - cursor.y) * 30 - cursor.vy * 9.5) * dt; cursor.x += cursor.vx * dt; cursor.y += cursor.vy * dt;
    cursor.power += (want - cursor.power) * (1 - Math.exp(-dt * 2.6));
    const k = 1 - Math.exp(-dt * 2.1); cursor.ox += (x - cursor.ox) * k; cursor.oy += (y - cursor.oy) * k; // the camera is the heaviest thing here
  };

  const pos = new THREE.Vector3(), aim = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const placeCamera = (plain = false) => { // plain: as it stands once everything is built and the cursor rests
    const tall = w / h < 0.85, c = clamp01(u / 3), e = Math.max(0, -u); path.getPoint(c, pos); gaze.getPoint(c, aim);
    const at = Math.min(2, Math.floor(c * 3)), k = smooth(0, 1, c * 3 - at), room = mix(TALL[at], TALL[at + 1], k), back = mix(BACK[at], BACK[at + 1], k);
    const fit = back * (tall ? room * mix(1.5, 1.12, clamp01((w / h - 0.42) / 0.4)) : Math.max(1, 1.42 / (w / h))); // narrow screens step back
    dir.subVectors(pos, aim); const dist = dir.length(); dir.multiplyScalar(1 / dist);
    const lift = plain ? 0 : (1 - smooth(0, 1, assembly.built(0))) * smooth(0.3, 0, Math.max(0, u)); // the first world is seen from a little higher and farther while it is built; to the others the camera flies in anyway (and higher up it would meet the clouds)
    const az = Math.atan2(dir.x, dir.z) + cursor.ox * 0.13 + Math.sin(time * 0.13) * 0.02, el = Math.min(1.2, Math.max(0.03, Math.asin(dir.y) - cursor.oy * 0.065 + Math.sin(time * 0.17 + 1) * 0.01 + 0.17 * lift)), d = dist * fit * (1 + 0.16 * lift) + e * 9;
    const shot = { aim, az, el, d, far: d - dist, sx: tall ? 0 : -ASIDE * mix(SIDE[at], SIDE[at + 1], smooth(0, 1, c * 3 - at)) * smooth(0.85, 1.35, w / h), sy: tall ? 0.15 : 0.015 }; words?.steer(shot, u, camera, cursor, w, h); // after the last world: up, and over the words
    const flat = Math.cos(shot.el) * shot.d; camera.position.set(aim.x + Math.sin(shot.az) * flat, Math.max(1.1, aim.y + Math.sin(shot.el) * shot.d), aim.z + Math.cos(shot.az) * flat); camera.lookAt(aim);
    side.crossVectors(dir, UP).normalize(); camera.position.addScaledVector(side, -cursor.ox * 0.35 * (1 - clamp01(u - 3)));
    camera.setViewOffset(w, h, shot.sx * w, shot.sy * h, w, h); camera.updateMatrixWorld();
    const open = 0.12 + 0.88 * smooth(0, 1, opened), { far } = shot; scene.fog.near = (24 + far) * open; scene.fog.far = (72 + far) * open;
    // the light travels along, in whole shadow texels so that edges do not swim
    const step = (SPAN * 2) / key.shadow.mapSize.x, z = Math.round(mix(-clamp01(u / 3) * 3 * GAP, words?.z ?? 0, smooth(0.15, 0.85, u - 3)) / step) * step; key.target.position.set(0, 0, z); key.position.set(-15, 34, z + 13); rim.target.position.set(0, 2, z); rim.position.set(12, 9, z - 18);
  };

  const A = { p: new THREE.Vector3() }, B = { p: new THREE.Vector3() }, mid = new THREE.Vector3();
  /* The cube visits every object of a world (tour.js). It sets out once the world stands, from the middle each time;
     the way is laid for what this window shows. */
  const plan = (i) => { const was = u, { ox, oy } = cursor; u = i; cursor.ox = cursor.oy = 0; placeCamera(true); tours[i].plan(camera); u = was; Object.assign(cursor, { ox, oy }); placeCamera(); tours[i].shape = w / h; tours[i].time = 0; };
  const stepTours = (dt) => tours.forEach((tour, i) => {
    const d = Math.abs(u - i); if (d >= 0.97) { tour.time = 0; return; } if (!tour.shape || Math.abs(tour.shape - w / h) > 0.02) plan(i);
    if (!calm && d < 0.35 && assembly.built(i) >= 1) tour.time += dt;
  });
  const placeCube = () => {
    const c = Math.min(3.9999, Math.max(0, u)), i = Math.floor(c), f = smooth(0.1, 0.9, c - i); for (const [k, o] of [[i, A], [i + 1, B]]) { if (k > 3) { words ? words.thread(time, o) : Object.assign(o, { p: o.p.copy(A.p), size: A.size, squash: A.squash, turn: A.turn }); continue; } tours[k].thread(tours[k].time, o); }
    dot.rail = (f === 0 ? A.on : f === 1 && i < 3 ? B.on : null) ?? null;
    camera.getWorldDirection(mid).multiplyScalar(8.5).add(camera.position); mid.y -= 0.7; mid.x += 1.3; // on the way it flies ahead of the camera
    const a = (1 - f) * (1 - f), b = 2 * f * (1 - f), k = f * f; cube.position.set(A.p.x * a + mid.x * b + B.p.x * k, A.p.y * a + mid.y * b + B.p.y * k, A.p.z * a + mid.z * b + B.p.z * k);
    if (f > 0 && f < 1) { const g = Math.sin(f * Math.PI) ** 2; cube.position.lerp(mid, g * 0.5); }
    const s = mix(A.size, B.size, f) * (i ? 1 : mix(smooth(0.45, 0.7, assembly.built(0)), 1, f)), // it waits for the first tiles
      q = mix(A.squash, B.squash, f); cube.scale.set(s * (2 - q), s * q, s * (2 - q)); cube.rotation.set(Math.sin(f * Math.PI) * 2.2, mix(A.turn % (Math.PI / 2), B.turn % (Math.PI / 2), f) + f * Math.PI, 0);
  };

  /* ---- the theme toggle's smoke: the other theme is drawn first, copied, and laid over where the smoke is ---- */
  const smoke = { map: null, version: -1, shot: null, quad: new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { tView: { value: null }, tSmoke: { value: null }, uBox: { value: new THREE.Vector4(0, 0, 1, 1) } }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: "uniform sampler2D tView, tSmoke; uniform vec4 uBox; varying vec2 v; void main(){ gl_FragColor = vec4(texture2D(tView, v).rgb, texture2D(tSmoke, uBox.xy + v * uBox.zw).a); }",
  })) }, size = new THREE.Vector2();
  const draw = () => {
    const other = themePreview.on && themePreview.canvas && themePreview.target !== theme.current; gl.shadowMap.autoUpdate = true;
    if (other) {
      gl.getDrawingBufferSize(size); if (!smoke.shot || smoke.shot.image.width !== size.x || smoke.shot.image.height !== size.y) { smoke.shot?.dispose(); smoke.shot = new THREE.FramebufferTexture(size.x, size.y); smoke.quad.material.uniforms.tView.value = smoke.shot; }
      if (smoke.map?.image !== themePreview.canvas) { smoke.map?.dispose(); smoke.map = new THREE.CanvasTexture(themePreview.canvas); smoke.quad.material.uniforms.tSmoke.value = smoke.map; }
      if (smoke.version !== themePreview.version) { smoke.map.needsUpdate = true; smoke.version = themePreview.version; }
      setLook(themePreview.target); picture.render(scene, camera, LOOK[look].ao); gl.copyFramebufferToTexture(smoke.shot); gl.shadowMap.autoUpdate = false;
      const r = host.getBoundingClientRect(); smoke.quad.material.uniforms.uBox.value.set(0, 1 - r.bottom / innerHeight, 1, r.height / innerHeight); // the smoke is laid out on the window
    }
    setLook(theme.current); picture.render(scene, camera, LOOK[look].ao);
    if (other) { const c = gl.autoClear; gl.autoClear = false; smoke.quad.render(gl); gl.autoClear = c; }
  };

  const update = (dt) => {
    const goal = read(), at = calm ? Math.min(WORDS, Math.round(Math.max(0, goal.u))) : goal.u; u = u == null || calm ? at : u + (at - u) * (1 - Math.exp(-dt * 7)); if (Math.abs(at - u) < 1e-5) u = at;
    if (calm) opened = 1 - 0.9 * smooth(0.3, 0.5, Math.abs(Math.min(WORDS, goal.u) - at)); else if (opened < 1) opened = Math.min(1, opened + dt / 1.1);
    assembly.step(u, dt, calm); if (heldAt != null) assembly.clocks.setScalar(heldAt); if (!calm) stepCursor(dt); placeCamera(); ray.setFromCamera(ndc.set(cursor.x, cursor.y), camera);
    grab.step(dt, u, worlds.map((_, i) => i).filter((i) => Math.abs(u - i) < 0.5).concat(u > 3.5 ? WORDS : []));
    worlds.forEach((world, i) => {
      const on = Math.abs(u - i) < 0.97; world.group.visible = on; if (!on) return;
      // the cursor, seen from that world
      const [ax, az] = world.shift, turn = -world.group.rotation.y; local.o.copy(ray.ray.origin); local.o.x -= ax; local.o.z += i * GAP - az; local.o.applyAxisAngle(UP, turn); local.d.copy(ray.ray.direction).applyAxisAngle(UP, turn);
      local.power = cursor.power * (1 - smooth(0.35, 0.8, Math.abs(u - i))); local.x = cursor.x; local.y = cursor.y; local.pass = smooth(0.12, 0.34, u - i); // 1: the camera is flying on through it
      const t = local.d.y < -0.02 ? Math.min(90, (0.8 - local.o.y) / local.d.y) : 90; local.ground.copy(local.d).multiplyScalar(t).add(local.o); world.update(time, dt, local);
    });
    words?.update(calm ? Math.max(u, goal.u > WORDS ? goal.u : 0) : u, time, dt, camera, scene.fog, gl.domElement.height, calm);
    stepTours(dt); placeCube(); powder?.step(dt, u); bloom.step(dt); onStep?.(calm ? goal.u : u, words?.button(calm ? goal.u : u, camera));
  };

  /* resolution: as sharp as the screen allows, a step lower while frames are really being missed */
  let scale = 1, slow = 0, fast = 0, mean = 16, trial = null;
  const resize = () => {
    w = Math.max(1, host.clientWidth); h = Math.max(1, host.clientHeight); camera.aspect = w / h; camera.fov = w / h < 0.85 ? 42 : FOV; camera.updateProjectionMatrix();
    gl.setPixelRatio(Math.min(low ? 1.6 : 2, devicePixelRatio || 1, Math.sqrt(3.8e6 / (w * h))) * scale); gl.setSize(w, h, false); picture.resize();
  };
  const judge = (ms) => {
    if (ms > 100) return; mean += (ms - mean) * 0.08; if (trial === "off") return;
    if (trial) { // did the last step help? If not, the graphics card is not the brake: sharp again, and leave it
      if (--trial.wait) return; if (mean > trial.before * 0.75) { scale = trial.scale; trial = "off"; resize(); return; } trial = null; slow = 0;
    }
    if (ms > 22) { slow++; fast = 0; } else if (++fast % 20 === 0) slow = 0;
    if (slow > 60 && mean > 21 && scale > 0.65) { trial = { before: mean, scale, wait: 60 }; scale = Math.max(0.65, scale - 0.2); resize(); }
  };
  const frame = (now) => {
    raf = 0; if (dead || !ready) return; const ms = now - last, dt = Math.min(0.05, Math.max(0.001, ms / 1000)); last = now;
    const at = read(); if (!at.inView && at.u < 0) { u = null; assembly.step(-1, 0, calm); } // back up at the hero: the first world is built anew next time
    if (!at.inView || document.hidden) return; if (!calm) { time += dt; judge(ms); }
    update(dt); draw(); if (!calm || themePreview.on || grab.busy || bloom.busy) raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf && ready && !dead) { last = performance.now() - 16; raf = requestAnimationFrame(frame); } };
  const now = () => { if (ready && !dead && read().inView) { update(0.001); draw(); } }; // drawn at once: a theme switch takes a picture of the page
  const onSize = () => { resize(); now(); wake(); };

  const lost = (e) => { e.preventDefault(); if (!dead) onLost(); }; canvas.addEventListener("webglcontextlost", lost);
  const ro = new ResizeObserver(onSize), offTheme = onThemeChange((_, why) => { if (why !== "preview") now(); wake(); });
  const on = [[window, "scroll", wake], [document, "visibilitychange", wake], ...(calm ? [] : [[window, "pointermove", move], [document, "mouseout", leave], [window, "blur", leave], [window, "touchstart", touch], [window, "touchmove", touch], [window, "touchend", leave], [window, "touchcancel", leave]])];
  on.forEach(([t, n, f]) => t.addEventListener(n, f, { passive: true }));

  // built one world per task, so the page stays responsive meanwhile
  (async () => {
    for (let i = 0; i < makers.length; i++) { await new Promise((r) => setTimeout(r)); if (dead) return; const world = makers[i](M, low); world.shift ??= [0, 0]; world.group.position.set(world.shift[0], 0, world.shift[1] - i * GAP); world.group.rotation.y = world.turn ?? TURN; world.group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.geometry.computeBoundingSphere(); }); scene.add(world.group); world.update(0, 0, local); assembly.prepare(world, i); grab.prepare(world.group, i); bloom.prepare(world.group, i); powder?.prepare(world.group); worlds.push(world); tours.push(Object.assign(createTour(world, i, -i * GAP, grab), { time: 0, shape: 0 })); }
    const made = await createGroundWords(-(makers.length - 1) * GAP, low); if (dead) { made.dispose(); return; } words = made; look = null; words.scatter(M.body); scene.add(words.group); words.stones.children.forEach(assembly.always); grab.prepare(words.stones, WORDS); bloom.prepare(words.stones, WORDS); powder?.prepare(words.stones);
    setLook(theme.current); resize(); u = null; update(0.001); worlds.forEach((x) => { x.group.visible = true; }); words.group.traverse((o) => { o.visible = true; }); await gl.compileAsync(scene, camera); if (dead) return;
    draw(); // everything visible once: all buffers are on the graphics card before the visitor arrives
    powder?.rest(); ready = true; if (!read().inView) opened = 1; ro.observe(host); onReady(); now(); wake();
  })().catch((e) => { if (!dead) { console.error("[ServiceWorlds]", e); onLost(); } });

  const stage = {
    wake, hover: (on) => words?.hover(on),
    dispose() {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); offTheme(); on.forEach(([t, n, f]) => t.removeEventListener(n, f)); canvas.removeEventListener("webglcontextlost", lost);
      scene.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); M.dispose(); words?.dispose(); assembly.dispose(); grab.dispose(); bloom.dispose(); powder?.dispose(); floor.material.dispose(); Object.values(envs).forEach((e) => e.dispose()); picture.dispose(); key.shadow.dispose?.();
      smoke.map?.dispose(); smoke.shot?.dispose(); smoke.quad.material.dispose(); smoke.quad.dispose(); gl.dispose(); gl.forceContextLoss(); canvas.remove();
    },
  };
  if (import.meta.env.DEV) window.__worlds = { stage, assembly, grab, bloom, powder, cube, tours, hold: (seconds) => { heldAt = seconds; /* every world stays at that moment of its building; null lets go */ }, gl, scene, camera, worlds, FLIGHT, info: () => ({ scale, u, calls: gl.info.render.calls, tris: gl.info.render.triangles, dpr: gl.getPixelRatio() }), bench: (n = 60) => { const px = new Uint8Array(4), c = gl.getContext(), t = performance.now(); for (let i = 0; i < n; i++) { time += 0.016; update(0.016); draw(); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, px); } return (performance.now() - t) / n; } };
  return stage;
}
