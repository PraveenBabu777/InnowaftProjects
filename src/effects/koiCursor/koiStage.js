import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { KOI } from "./koiConfig";
import { theme } from "../../theme/theme";
import * as G from "./koiGeometry";
import { createShared, makeKoiMaterial, makeShadowMaterial, KIND, SPINE_N } from "./koiMaterial";

/* =============================================================================
 * Koi cursor stage: one transparent full-screen WebGL layer above the page.
 *
 * States (see README): UNDER → EMERGE → SWIM ⇄ IDLE → DIVE → UNDER.
 * The fish is a 3D chain ("spine") whose head steers after the pointer and rises
 * or sinks through the water plane z = 0; every other node follows the one in
 * front of it with a limited bend, so the head always crosses the surface first
 * and the tail last. Body waves, fin strokes and strand flow are layered on top.
 * ========================================================================== */

const S = { UNDER: "underwater", EMERGE: "emerging", SWIM: "swimming", IDLE: "idle", DIVE: "diving" };
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export function startKoiStage() {
  /* ---------- renderer ---------- */
  const canvas = document.createElement("canvas");
  canvas.className = "koi-cursor-canvas";
  canvas.setAttribute("aria-hidden", "true");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  } catch {
    return null; // no WebGL: the normal cursor stays
  }
  document.body.appendChild(canvas);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const shadowScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 10, 6000);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.7;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xfff6ec, 2.1);
  key.position.set(-0.55, 0.85, 1.25); // top-left, in front: the reference's soft studio light
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.55);
  rim.position.set(0.7, -0.6, 0.5);
  scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9cfc2, 0.55));

  /* ---------- fish ---------- */
  const shared = createShared();
  const U = shared.uniforms;
  const parts = [
    // name, geometry, kind, look, grooves, bump, ao, order, offset
    ["body", G.buildBody(), KIND.rigid, "pearl", 30, 1.3, 1, 0],
    ["head", G.buildHead(), KIND.rigid, "pearl", 30, 1.3, 1, 0],
    ["foreheadMarking", G.buildForehead(), KIND.rigid, "red", 2.2, 0.9, 1, 2, 2],
    ["redOrnament", G.buildOrnament(), KIND.rigid, "red", 3, 0.7, 0.9, 2, 2],
    ["leftPectoralFin", G.buildPectoral(1), KIND.pectoral, "fin", 10, 1.2, 1, 3],
    ["rightPectoralFin", G.buildPectoral(-1), KIND.pectoral, "fin", 10, 1.2, 1, 3],
    ["tail", G.buildTail(), KIND.strand, "strand", 7, 1.0, 1, 5],
    ["filaments", G.buildFilaments(), KIND.strand, "strand", 0, 0, 0, 6],
    ["petals", G.buildPetals(), KIND.strand, "strand", 2.5, 0.5, 0.8, 7],
  ];
  const mats = [];
  const fish = new THREE.Group();
  fish.name = "koi";
  for (const [name, geo, kind, look, grooves, bump, ao, order, offset] of parts) {
    const mat = makeKoiMaterial(shared, { kind, look, grooves, bump, ao, offset });
    mats.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    fish.add(mesh);
    const sm = new THREE.Mesh(geo, makeShadowMaterial(shared, kind));
    sm.frustumCulled = false;
    shadowScene.add(sm);
  }
  scene.add(fish);

  /* ---------- soft shadow on the page (silhouette → small target → blurred) ---------- */
  const shadowRT = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false });
  const quadGeo = new THREE.PlaneGeometry(1, 1);
  const shadowMat = new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: shadowRT.texture },
      uBox: { value: new THREE.Vector4(-1, -1, 1, 1) },
      uBuf: { value: new THREE.Vector2(1, 1) },
      uOffset: { value: new THREE.Vector2() },
      uBlur: { value: 6 },
      uOpacity: { value: KOI.shadow.opacity },
      uColor: { value: new THREE.Color("#2b2117") },
    },
    vertexShader: /* glsl */ `
      uniform vec4 uBox;
      void main() { gl_Position = vec4(mix(uBox.xy, uBox.zw, position.xy + 0.5), 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex; uniform vec2 uBuf, uOffset; uniform float uBlur, uOpacity; uniform vec3 uColor;
      void main() {
        vec2 uv = (gl_FragCoord.xy - uOffset) / uBuf;
        vec2 px = uBlur / uBuf;
        float a = texture2D(uTex, uv).r * 0.2;
        for (int i = 0; i < 12; i++) {
          float ang = float(i) * 0.5236 + 0.26;
          float r = (i % 2 == 0) ? 1.0 : 0.55;
          a += texture2D(uTex, uv + vec2(cos(ang), sin(ang)) * px * r).r * (0.8 / 12.0);
        }
        gl_FragColor = vec4(uColor, a * uOpacity);
      }`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const shadowQuad = new THREE.Mesh(quadGeo, shadowMat);
  shadowQuad.frustumCulled = false;
  shadowQuad.renderOrder = -10;
  scene.add(shadowQuad);

  /* ---------- the (invisible) water surface: only its ripples are drawn ---------- */
  const R = KOI.ripple;
  const ripples = Array.from({ length: R.max }, () => new THREE.Vector4(0, 0, -99, 0));
  let ripHead = 0;
  const rippleMat = new THREE.ShaderMaterial({
    uniforms: {
      uRip: { value: ripples },
      uTime: { value: 0 },
      uLife: { value: R.life },
      uSpeed: { value: R.speed },
      uDark: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vXY;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vXY = w.xy;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec4 uRip[${R.max}];
      uniform float uTime, uLife, uSpeed, uDark;
      varying vec2 vXY;
      void main() {
        float h = 0.0;
        for (int i = 0; i < ${R.max}; i++) {
          vec4 r = uRip[i];
          float age = uTime - r.z;
          if (age < 0.0 || age > uLife) continue;
          float k = age / uLife;
          float rad = 4.0 + uSpeed * age * (1.0 - 0.3 * k) * (0.6 + 0.4 * r.w);
          float d = length(vXY - r.xy) - rad;
          float w = 2.5 + 1.6 * age; // thin, crisp rings (wide ones read as a blurred smear)
          float env = exp(-d * d / (w * w * 2.0)) * (1.0 - k) * (1.0 - k) * r.w;
          h += env * sin(d / w * 2.8);
        }
        vec2 g = vec2(dFdx(h), dFdy(h));
        float s = dot(g, vec2(-0.6, 0.8)) * 7.0;
        float a = clamp(abs(s), 0.0, 1.0) * 0.16 + abs(h) * 0.012;
        vec3 lit = vec3(1.0);
        vec3 dim = mix(vec3(0.2, 0.26, 0.3), vec3(0.0), uDark);
        gl_FragColor = vec4(s > 0.0 ? lit : dim, a);
        if (gl_FragColor.a < 0.003) discard;
      }`,
    transparent: true,
    depthWrite: false,
  });
  const ripplePlane = new THREE.Mesh(quadGeo, rippleMat);
  ripplePlane.frustumCulled = false;
  ripplePlane.renderOrder = 20;
  scene.add(ripplePlane);

  function addRipple(x, y, amp) {
    const now = U.uTime.value;
    for (const r of ripples) if (now - r.z < 0.16 && Math.hypot(r.x - x, r.y - y) < 16) return; // already rippling here
    ripples[ripHead].set(x, y, now, clamp(amp, 0.1, 1.2));
    ripHead = (ripHead + 1) % R.max;
  }
  const ripplesAlive = () => ripples.some((r) => U.uTime.value - r.z < R.life);

  /* ---------- sizing ---------- */
  let W = 1, H = 1, dpr = 1, L = KOI.bodyLength(window.innerWidth);
  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, W * H > 2.5e6 ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.position.set(0, 0, H / 2 / Math.tan((camera.fov * Math.PI) / 360)); // 1 unit = 1 css px at z = 0
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    shadowRT.setSize(Math.ceil(W * dpr), Math.ceil(H * dpr)); // full resolution: a crisp, sculpture-like shadow
    shadowMat.uniforms.uBuf.value.set(W * dpr, H * dpr);
    if (state === S.UNDER) setLength(KOI.bodyLength(W));
  }

  /* ---------- the spine ---------- */
  const N = SPINE_N;
  const total = 1 + KOI.plume; // in body lengths
  let seg = 1;
  const sim = new Float32Array(N * 3); // follow-the-leader chain (no wave)
  const ren = new Float32Array(N * 3); // + body wave, what is drawn
  const prevZ = new Float32Array(N);
  function setLength(l) {
    L = l;
    // the body's ridge count follows its size so they stay ~3 px apart on screen
    mats[0].userData.own.uGrooveFreq.value = mats[1].userData.own.uGrooveFreq.value = Math.round(l * 0.13);
    seg = (total * L) / (N - 1);
    U.uL.value = L;
  }

  /* head state */
  const head = { x: 0, y: 0, z: -KOI.diveDepth, heading: 0, v: 0, vz: 0 };

  function layStraight() {
    const c = Math.cos(head.heading), s = Math.sin(head.heading);
    for (let i = 0; i < N; i++) {
      sim[i * 3] = head.x - c * seg * i;
      sim[i * 3 + 1] = head.y - s * seg * i;
      sim[i * 3 + 2] = head.z - seg * i * 0.35;
      prevZ[i] = sim[i * 3 + 2];
    }
  }

  function followChain(dt) {
    sim[0] = head.x;
    sim[1] = head.y;
    sim[2] = head.z;
    const climb = clamp(head.vz / Math.max(head.v, 50), -0.75, 0.75);
    let px = -Math.cos(head.heading), py = -Math.sin(head.heading), pz = -climb;
    let l = Math.hypot(px, py, pz);
    px /= l; py /= l; pz /= l;
    for (let i = 1; i < N; i++) {
      const u = (i * seg) / L;
      const maxBend = u < 1 ? 0.07 : 0.11;
      const straighten = (u < 1 ? 1.4 : 0.6) * dt;
      const j = i * 3, k = j - 3;
      let dx = sim[j] - sim[k], dy = sim[j + 1] - sim[k + 1], dz = sim[j + 2] - sim[k + 2];
      l = Math.hypot(dx, dy, dz);
      if (l < 1e-5) { dx = px; dy = py; dz = pz; } else { dx /= l; dy /= l; dz /= l; }
      // relax towards the segment in front (a resting fish straightens out)
      dx += (px - dx) * straighten; dy += (py - dy) * straighten; dz += (pz - dz) * straighten;
      // limit the bend between neighbouring segments
      let dot = dx * px + dy * py + dz * pz;
      const ang = Math.acos(clamp(dot / (Math.hypot(dx, dy, dz) || 1), -1, 1));
      if (ang > maxBend) {
        let qx = dx - px * dot, qy = dy - py * dot, qz = dz - pz * dot;
        const ql = Math.hypot(qx, qy, qz) || 1;
        qx /= ql; qy /= ql; qz /= ql;
        const c = Math.cos(maxBend), s = Math.sin(maxBend);
        dx = px * c + qx * s; dy = py * c + qy * s; dz = pz * c + qz * s;
      }
      // keep the body near horizontal (no fish standing on its tail)
      dz = clamp(dz, -0.55, 0.55);
      l = Math.hypot(dx, dy, dz);
      dx /= l; dy /= l; dz /= l;
      sim[j] = sim[k] + dx * seg;
      sim[j + 1] = sim[k + 1] + dy * seg;
      sim[j + 2] = sim[k + 2] + dz * seg;
      px = dx; py = dy; pz = dz;
    }
  }

  /* body wave + frames → spine texture */
  const tex = shared.data;
  let beatPhase = 0, waveAmp = KOI.waveIdle, finPhase = 0, flow = 0;
  function writeSpine() {
    const k = TAU * 0.85;
    for (let i = 0; i < N; i++) {
      const j = i * 3;
      const u = (i * seg) / L;
      // lateral of the un-waved chain
      const a = Math.max(i - 1, 0) * 3, b = Math.min(i + 1, N - 1) * 3;
      let bx = sim[b] - sim[a], by = sim[b + 1] - sim[a + 1];
      const bl = Math.hypot(bx, by) || 1;
      bx /= bl; by /= bl;
      const sx = -by, sy = bx; // cross(up, back)
      const env = (0.12 + 0.88 * Math.min(u, 1) ** 2) * (u > 1 ? 1 + 0.45 * (u - 1) : 1);
      const off = waveAmp * L * env * Math.sin(beatPhase - u * k);
      ren[j] = sim[j] + sx * off;
      ren[j + 1] = sim[j + 1] + sy * off;
      ren[j + 2] = sim[j + 2];
    }
    for (let i = 0; i < N; i++) {
      const a = Math.max(i - 1, 0) * 3, b = Math.min(i + 1, N - 1) * 3, j = i * 3;
      let bx = ren[b] - ren[a], by = ren[b + 1] - ren[a + 1], bz = ren[b + 2] - ren[a + 2];
      const bl = Math.hypot(bx, by, bz) || 1;
      bx /= bl; by /= bl; bz /= bl;
      // side = normalize(cross(up, back)), up' = cross(back, side)
      let sx = -by, sy = bx;
      const sl = Math.hypot(sx, sy) || 1;
      sx /= sl; sy /= sl;
      const ux = by * 0 - bz * sy, uy = bz * sx - bx * 0, uz = bx * sy - by * sx;
      const t0 = i * 4, t1 = (N + i) * 4, t2 = (2 * N + i) * 4, t3 = (3 * N + i) * 4;
      tex[t0] = ren[j]; tex[t0 + 1] = ren[j + 1]; tex[t0 + 2] = ren[j + 2];
      tex[t1] = bx; tex[t1 + 1] = by; tex[t1 + 2] = bz;
      tex[t2] = sx; tex[t2 + 1] = sy; tex[t2 + 2] = 0;
      tex[t3] = ux; tex[t3 + 1] = uy; tex[t3 + 2] = uz;
    }
    U.uSpine.value.needsUpdate = true;
  }

  const api = { hold: false };

  /* ---------- pointer ---------- */
  const ptr = { x: 0, y: 0, has: false, last: -1e9, speed: 0, dirX: 1, dirY: 0, lastX: 0, lastY: 0, lastT: 0 };
  const root = document.documentElement;
  let state = S.UNDER;
  let stateT = 0;
  let diveSide = 1;
  const now = () => performance.now() / 1000;

  let enabled = true;
  /* pointer input: mouse/pen moves, and on touch screens the finger (touch or drag) */
  function feed(clientX, clientY, target, touch) {
    if (!enabled) return;
    const t = now();
    const x = clientX - W / 2, y = H / 2 - clientY;
    if (ptr.has) {
      const dt = Math.max(t - ptr.lastT, 1 / 240);
      const dx = x - ptr.lastX, dy = y - ptr.lastY, d = Math.hypot(dx, dy);
      if (d < 0.5 && !touch) return;
      ptr.speed = damp(ptr.speed, Math.min(d / dt, 6000), 10, dt);
      if (d > 2) { ptr.dirX = dx / d; ptr.dirY = dy / d; }
    }
    ptr.x = x; ptr.y = y; ptr.lastX = x; ptr.lastY = y; ptr.lastT = t; ptr.last = t; ptr.has = true;
    ptr.touch = touch;
    // keep the system cursor where precision matters (links, buttons, text fields)
    if (!touch) {
      const keep = target instanceof Element && target.closest(KOI.keepCursorOn);
      root.classList.toggle("koi-cursor--native", !!keep);
    }
    if (state === S.UNDER || state === S.DIVE) emerge();
    if (state === S.IDLE) setState(S.SWIM);
    wake();
  }
  function onMove(e) {
    if (e.pointerType === "touch") return; // fingers come through onTouch (keeps working while the page scrolls)
    feed(e.clientX, e.clientY, e.target, false);
  }
  function onTouch(e) {
    const f = e.touches[0];
    if (f) feed(f.clientX, f.clientY, e.target, true);
  }
  function onLeave(e) {
    if (e.relatedTarget) return;
    ptr.last = now() - KOI.idleBeforeDive; // left the window: dive now
  }
  function onBlur() {
    ptr.last = now() - KOI.idleBeforeDive;
  }

  function setState(s) {
    state = s;
    stateT = 0;
    root.dataset.koi = s;
    if (window.__koi) window.__koi.state = s;
  }

  function emerge() {
    const deep = maxZ() < -KOI.clarity * 4;
    const far = Math.hypot(head.x - ptr.x, head.y - ptr.y) > L * 0.9;
    if (state === S.UNDER || (deep && far)) {
      // hidden in the depths: start a little behind the pointer, already swimming towards it
      setLength(KOI.bodyLength(W));
      const dx = ptr.dirX, dy = ptr.dirY;
      head.heading = Math.atan2(dy, dx);
      head.x = ptr.x - dx * KOI.emergeStart * L;
      head.y = ptr.y - dy * KOI.emergeStart * L;
      head.z = -KOI.diveDepth * 0.8;
      head.v = KOI.emergeSpeed * 0.6;
      head.vz = 0;
      layStraight();
    }
    setState(S.EMERGE);
  }

  function maxZ() {
    let m = -Infinity;
    for (let i = 0; i < N; i++) m = Math.max(m, sim[i * 3 + 2]);
    return m;
  }

  /* ---------- simulation ---------- */
  let wakeT = 0;
  function step(dt) {
    const t = now();
    stateT += dt;
    if (api.hold) ptr.last = t; // debug: window.__koi.hold = true keeps the fish up
    const sinceMove = t - ptr.last;
    if (sinceMove > 0.12) ptr.speed = damp(ptr.speed, 0, 6, dt);

    // state transitions
    if (state === S.EMERGE && head.z > KOI.surfaceZ - 3) setState(S.SWIM);
    if (state === S.SWIM && sinceMove > 0.25) setState(S.IDLE);
    if (state === S.IDLE && sinceMove > KOI.idleBeforeDive) {
      diveSide = Math.random() < 0.5 ? -1 : 1;
      setState(S.DIVE);
    }
    if (state === S.DIVE && maxZ() < -KOI.clarity * 5.2) {
      setState(S.UNDER);
      root.classList.remove("koi-cursor-on");
    }

    // horizontal steering
    const dx = ptr.x - head.x, dy = ptr.y - head.y;
    const dist = Math.hypot(dx, dy);
    let targetV, turnTo = null;
    if (state === S.DIVE) {
      targetV = KOI.diveSpeed;
      head.heading += diveSide * KOI.diveTurn * dt * Math.min(1, stateT);
    } else {
      const top = clamp(KOI.cruiseSpeed + ptr.speed * KOI.speedGain, KOI.cruiseSpeed, KOI.maxSpeed);
      targetV = dist < KOI.hotspotRadius ? 0 : Math.min(top, dist * KOI.arrive);
      if (state === S.EMERGE) targetV = Math.max(targetV, Math.min(KOI.emergeSpeed, dist * 3 + 60));
      if (dist > 1) turnTo = Math.atan2(dy, dx);
    }
    if (turnTo !== null && dist > KOI.hotspotRadius) {
      const diff = angDiff(head.heading, turnTo);
      // right at the hotspot: turn softly so the snout doesn't jitter
      const near = clamp((dist - KOI.hotspotRadius) / 10, 0, 1);
      const maxW = (KOI.turnRate + head.v * KOI.turnPerSpeed) * (0.35 + 0.65 * near);
      head.heading += clamp(diff * 7, -maxW, maxW) * dt;
      // a fish slows right down to turn round (and so never orbits the pointer); it never slides sideways
      const facing = clamp(Math.cos(Math.min(Math.abs(diff), Math.PI)), 0, 1);
      targetV *= state === S.EMERGE ? Math.max(facing, 0.35) : facing * facing;
      // never faster than it can turn into the gap (turn radius < half the distance)
      if (state !== S.EMERGE) targetV = Math.min(targetV, Math.max(dist * maxW * 0.5, 40));
    }
    const a = targetV > head.v ? KOI.accel * (state === S.DIVE ? 0.3 : 1) : KOI.decel;
    head.v += clamp(targetV - head.v, -a * dt, a * dt);
    head.x += Math.cos(head.heading) * head.v * dt;
    head.y += Math.sin(head.heading) * head.v * dt;

    // vertical: rise through / sink below the surface at a swimming angle
    const zTarget = state === S.DIVE || state === S.UNDER ? -KOI.diveDepth : KOI.surfaceZ + Math.sin(t * 1.3) * 1.2;
    const rate = 28 + KOI.riseRate * head.v;
    const vzT = clamp((zTarget - head.z) * 3.2, -rate, rate);
    head.vz = damp(head.vz, vzT, 6, dt);
    head.z += head.vz * dt;

    followChain(dt);

    // ripples where the body crosses the surface, a last one as the tail goes under
    for (let i = 0; i < N; i += 3) {
      const z = sim[i * 3 + 2];
      if ((prevZ[i] > 0) !== (z > 0)) {
        const amp = i === 0 ? 0.9 : 0.35 + 0.4 * (1 - i / N);
        addRipple(sim[i * 3], sim[i * 3 + 1], amp);
      }
      prevZ[i] = z;
    }
    const tail = (N - 1) * 3;
    if ((prevZ[N - 1] > 0) !== (sim[tail + 2] > 0)) {
      addRipple(sim[tail], sim[tail + 1], 1.0);
      addRipple(sim[tail] + 6, sim[tail + 1] - 4, 0.5);
    }
    prevZ[N - 1] = sim[tail + 2];
    wakeT -= dt;
    if ((state === S.SWIM || state === S.IDLE) && head.v > 260 && wakeT <= 0) {
      wakeT = R.wakeEvery;
      addRipple(head.x, head.y, clamp(head.v / 1500, 0.12, 0.4));
    }

    // cursor: hidden once the head is out of the water, back when the fish is gone
    if (state !== S.UNDER && head.z > 0 && !ptr.touch) root.classList.add("koi-cursor-on");

    // swimming rhythm follows speed
    const v = head.v;
    const beat = clamp(KOI.beatIdle + v * KOI.beatPerSpeed, KOI.beatIdle, KOI.beatMax);
    beatPhase += TAU * beat * dt;
    waveAmp = damp(waveAmp, clamp(KOI.waveIdle + v * KOI.wavePerSpeed, KOI.waveIdle, KOI.waveMax), 3, dt);
    const idle = clamp(1 - v / 220, 0, 1);
    finPhase += TAU * (0.55 + 0.5 * idle + v / 900) * dt;
    flow += TAU * (0.35 + beat * 0.55) * dt;
    U.uFinPhase.value = finPhase;
    U.uFlow.value = flow;
    U.uIdle.value = damp(U.uIdle.value, idle, 4, dt);
    U.uFold.value = damp(U.uFold.value, clamp((v - 140) / 600, 0, 1), 4, dt);
    U.uFan.value = damp(U.uFan.value, 1 - 0.45 * clamp(v / 900, 0, 1), 3, dt);
  }

  /* ---------- draw ---------- */
  function toNdc(x, y) {
    return [x / (W / 2), y / (H / 2)];
  }
  function draw() {
    const dark = theme.mix || 0;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < N; i++) {
      minX = Math.min(minX, ren[i * 3]); maxX = Math.max(maxX, ren[i * 3]);
      minY = Math.min(minY, ren[i * 3 + 1]); maxY = Math.max(maxY, ren[i * 3 + 1]);
    }
    const m = L * 0.75 + 40;
    const [ax, ay] = toNdc(minX - m, minY - m), [bx, by] = toNdc(maxX + m, maxY + m);
    shadowMat.uniforms.uBox.value.set(ax, ay, bx, by);
    shadowMat.uniforms.uOffset.value.set(KOI.shadow.offset[0] * dpr, KOI.shadow.offset[1] * dpr);
    shadowMat.uniforms.uBlur.value = KOI.shadow.blur * dpr;
    shadowMat.uniforms.uOpacity.value = KOI.shadow.opacity + (KOI.shadow.opacityDark - KOI.shadow.opacity) * dark;
    rippleMat.uniforms.uDark.value = dark;
    rippleMat.uniforms.uTime.value = U.uTime.value;

    // ripple plane covers the live ripples only
    let rx0 = Infinity, ry0 = Infinity, rx1 = -Infinity, ry1 = -Infinity;
    for (const r of ripples) {
      const age = U.uTime.value - r.z;
      if (age < 0 || age > R.life) continue;
      const ext = 20 + R.speed * age + 30;
      rx0 = Math.min(rx0, r.x - ext); rx1 = Math.max(rx1, r.x + ext);
      ry0 = Math.min(ry0, r.y - ext); ry1 = Math.max(ry1, r.y + ext);
    }
    ripplePlane.visible = rx0 < rx1;
    if (ripplePlane.visible) {
      ripplePlane.position.set((rx0 + rx1) / 2, (ry0 + ry1) / 2, 0);
      ripplePlane.scale.set(rx1 - rx0, ry1 - ry0, 1);
    }

    const fishOn = state !== S.UNDER;
    fish.visible = fishOn;
    shadowQuad.visible = fishOn;
    if (fishOn) {
      renderer.setRenderTarget(shadowRT);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(shadowScene, camera);
      renderer.setRenderTarget(null);
    }
    renderer.render(scene, camera);
  }

  /* ---------- loop ---------- */
  let raf = 0, lastT = now(), running = false;
  function frame() {
    const t = now();
    const dt = Math.min(t - lastT, 1 / 20);
    lastT = t;
    U.uTime.value += dt;
    step(dt);
    writeSpine();
    draw();
    if (state === S.UNDER && !ripplesAlive()) {
      running = false;
      renderer.clear();
      return;
    }
    raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (running) return;
    running = true;
    lastT = now();
    raf = requestAnimationFrame(frame);
  }

  resize();
  setLength(KOI.bodyLength(W));
  layStraight();
  setState(S.UNDER);
  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("touchstart", onTouch, { passive: true });
  window.addEventListener("touchmove", onTouch, { passive: true });
  document.addEventListener("mouseout", onLeave);
  window.addEventListener("blur", onBlur);

  Object.defineProperties(api, Object.getOwnPropertyDescriptors({
    /** on/off (e.g. per page). Off: the fish is gone at once and the normal cursor is back. */
    setEnabled(on) {
      enabled = !!on;
      if (enabled) return;
      cancelAnimationFrame(raf);
      running = false;
      head.z = -KOI.diveDepth;
      head.v = head.vz = 0;
      layStraight();
      for (const r of ripples) r.z = -99;
      setState(S.UNDER);
      root.classList.remove("koi-cursor-on", "koi-cursor--native");
      renderer.setRenderTarget(null);
      renderer.clear();
    },
    fish,
    /** debug: window.__koi.studio(400) holds a big, still fish head-down in the middle of the screen */
    studio(length = 400) {
      enabled = true;
      api.hold = true;
      setLength(length);
      head.x = ptr.x = 0;
      head.y = ptr.y = -H / 2 + length * 0.3;
      head.heading = -Math.PI / 2;
      head.z = KOI.surfaceZ;
      head.v = head.vz = 0;
      ptr.has = true;
      ptr.last = now();
      layStraight();
      for (let i = 0; i < N; i++) sim[i * 3 + 2] = KOI.surfaceZ;
      setState(S.SWIM);
      wake();
    },
    get head() { return { ...head }; },
    get spine() { return Array.from(ren); }, // debug: drawn spine nodes (x, y, z)…
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      document.removeEventListener("mouseout", onLeave);
      window.removeEventListener("blur", onBlur);
      root.classList.remove("koi-cursor-on", "koi-cursor--native");
      renderer.dispose();
      canvas.remove();
    },
  }));
  return api;
}
