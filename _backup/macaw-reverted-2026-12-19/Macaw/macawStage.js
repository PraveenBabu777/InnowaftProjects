/* Macaw stage: a transparent WebGL layer over the Home hero in which the macaw flies in
 * and lands on a letter of the real (DOM) headline.
 *
 * World units = CSS pixels: the camera is placed so that the z = 0 plane maps 1:1 onto the
 * hero box, so a letter's measured rectangle is directly a 3D landing point.
 *
 * Sequence (state machine): wait → fly (entrance · approach · flare) → settle (bounce,
 * wings fold) → idle (look-around, blinks, breathing, feather and tail motion). Lazily
 * loaded (three.js + the GLB only download after the loading screen), paused when the hero
 * is off screen or the tab is hidden, and it simply never appears if WebGL is missing. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, Mesh, PlaneGeometry,
  ShadowMaterial, PMREMGenerator, ACESFilmicToneMapping, SRGBColorSpace, PCFSoftShadowMap, Vector3,
  Quaternion, Euler, CubicBezierCurve3, MathUtils, CanvasTexture, LinearFilter,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { loadMacaw } from "./macawRig";
import { MACAW_CONFIG } from "./macawConfig";

const D = Math.PI / 180;
const clamp = MathUtils.clamp;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = MathUtils.lerp;
const PERCH_PITCH = 64 * D; // body axis above horizontal when perched
const PERCHED_H = 0.27; // model metres from toes to crown when perched (for sizing)

export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Find the configured letter in the headline and measure its ink top in container px. */
function measureLetter(headline, container, cfg) {
  const walker = document.createTreeWalker(headline, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let full = "";
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.parentElement?.closest(".visually-hidden")) continue;
    nodes.push({ n, start: full.length });
    full += n.data;
  }
  const { char, occurrence } = cfg.letter;
  let idx = -1;
  if (occurrence === "last") idx = full.lastIndexOf(char);
  else if (typeof occurrence === "number") {
    let from = 0;
    for (let k = 0; k <= occurrence; k++) {
      idx = full.indexOf(char, from);
      from = idx + 1;
      if (idx < 0) break;
    }
  } else idx = full.indexOf(char);
  if (idx < 0) idx = 0;
  const hit = nodes.findLast((e) => e.start <= idx) || nodes[0];
  if (!hit) return null;
  const range = document.createRange();
  range.setStart(hit.n, idx - hit.start);
  range.setEnd(hit.n, idx - hit.start + 1);
  const r = range.getBoundingClientRect();
  const box = container.getBoundingClientRect();
  const cs = getComputedStyle(headline);
  const fontPx = parseFloat(cs.fontSize);
  const ctx = (measureLetter.ctx ||= document.createElement("canvas").getContext("2d"));
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const m = ctx.measureText(full[idx]);
  const asc = m.fontBoundingBoxAscent ?? fontPx * 0.97;
  const desc = m.fontBoundingBoxDescent ?? fontPx * 0.25;
  const baseline = r.top + (r.height - (asc + desc)) / 2 + asc;
  const capH = m.actualBoundingBoxAscent || fontPx * 0.7;
  const inkL = r.left - (m.actualBoundingBoxLeft || 0);
  const inkR = r.left + (m.actualBoundingBoxRight || r.width);
  return {
    x: (inkL + inkR) / 2 - box.left + cfg.offsetX * fontPx,
    y: baseline - capH - box.top + cfg.offsetY * fontPx,
    capH,
    inkW: inkR - inkL,
    fontPx,
  };
}

/** Draw the headline's glyphs (white) into a canvas at their exact on-screen positions. */
function drawGlyphMask(headline, container, canvas, scale) {
  const box = container.getBoundingClientRect();
  canvas.width = Math.max(1, Math.round(box.width * scale));
  canvas.height = Math.max(1, Math.round(box.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const cs = getComputedStyle(headline);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * scale}px ${cs.fontFamily}`;
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "alphabetic";
  const probe = ctx.measureText("H");
  const asc = probe.fontBoundingBoxAscent, desc = probe.fontBoundingBoxDescent;
  const walker = document.createTreeWalker(headline, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.parentElement?.closest(".visually-hidden")) continue;
    for (let i = 0; i < n.data.length; i++) {
      const ch = n.data[i];
      if (!ch.trim()) continue;
      range.setStart(n, i);
      range.setEnd(n, i + 1);
      const r = range.getBoundingClientRect();
      const h = r.height * scale;
      const baseline = (r.top - box.top) * scale + (h - (asc + desc)) / 2 + asc;
      ctx.fillText(ch, (r.left - box.left) * scale, baseline);
    }
  }
}

export async function createMacawStage({ container, headline, config = MACAW_CONFIG, reducedMotion = false }) {
  const cfg = { ...MACAW_CONFIG, ...config };
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance", premultipliedAlpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.className = "macaw-layer";
  canvas.setAttribute("aria-hidden", "true");
  container.appendChild(canvas);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.55;
  const camera = new PerspectiveCamera(28, 1, 1, 10000);
  const hemi = new HemisphereLight(0xfff4ea, 0x3d2c24, 0.75);
  scene.add(hemi);
  const key = new DirectionalLight(0xfff0de, 2.7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 8;
  scene.add(key, key.target);
  const rim = new DirectionalLight(0xd6e4ff, 1.3);
  scene.add(rim);
  // the page itself catches the bird's soft shadow
  const shadowMat = new ShadowMaterial({ opacity: cfg.shadow[0], depthWrite: false, transparent: true });
  const page = new Mesh(new PlaneGeometry(1, 1), shadowMat);
  page.receiveShadow = true;
  page.renderOrder = -1;
  scene.add(page);

  const rig = await loadMacaw(`${import.meta.env.BASE_URL}${cfg.model}`);
  // glyph mask so the tail/rump/back toes pass BEHIND the letters (feet grip the top edge)
  const maskCanvas = document.createElement("canvas");
  const maskTex = new CanvasTexture(maskCanvas);
  maskTex.minFilter = maskTex.magFilter = LinearFilter;
  maskTex.generateMipmaps = false;
  rig.u.uMask.value = maskTex;
  rig.u.uMaskOn.value = 1;
  const bird = rig.object;
  scene.add(bird);
  bird.visible = false;

  /* ---------------- layout */
  let W = 1, H = 1, perch = null, S = 1;
  const perchW = new Vector3();
  let feetOff = new Vector3();
  const toWorld = (x, y, z = 0, out = new Vector3()) => out.set(x - W / 2, H / 2 - y, z);
  function layout() {
    const box = container.getBoundingClientRect();
    W = Math.max(1, box.width);
    H = Math.max(1, box.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.position.set(0, 0, H / 2 / Math.tan((camera.fov / 2) * D));
    camera.near = camera.position.z * 0.05;
    camera.far = camera.position.z * 4;
    camera.updateProjectionMatrix();
    perch = measureLetter(headline, container, cfg);
    if (!perch) return;
    S = ((perch.capH * 1.55) / PERCHED_H) * cfg.scale;
    drawGlyphMask(headline, container, maskCanvas, 1);
    maskTex.needsUpdate = true;
    const pr = renderer.getPixelRatio();
    rig.u.uRes.value.set(W * pr, H * pr, 0);
    toWorld(perch.x, perch.y, 0, perchW);
    page.scale.set(W * 3, H * 3, 1);
    page.position.set(0, 0, -0.22 * S); // catches a soft shadow just behind the letters
  }

  /* ---------------- perched orientation + where the root sits so the toes touch the letter */
  const qPerch = new Quaternion();
  const e = new Euler();
  function perchQuat(yawExtra = 0, pitchExtra = 0, rollExtra = 0, out = qPerch) {
    e.set(-(PERCH_PITCH + pitchExtra), cfg.rotation * D + yawExtra, rollExtra, "YXZ");
    return out.setFromEuler(e);
  }
  // pose used for the feet measurement (legs gripping, body pitched)
  const perchState = (extra = {}) => ({
    t: 0, amp: 0, fold: 1, legs: { grip: 1 }, bodyPitch: PERCH_PITCH,
    tail: { pitch: -0.2, fan: 0, yaw: 0 }, look: { yaw: 0, pitch: 0, roll: 0 }, ...extra,
  });
  rig.apply(perchState());
  feetOff = rig.feetOffset();
  const rootFor = (q, out) => out.copy(perchW).sub(feetOff.clone().multiplyScalar(S).applyQuaternion(q));

  /* ---------------- flight path (root positions), rebuilt from the live layout */
  const curve = new CubicBezierCurve3(new Vector3(), new Vector3(), new Vector3(), new Vector3());
  function buildPath() {
    const sgn = cfg.from === "right" ? 1 : cfg.from === "left" ? -1 : perch.x < W / 2 ? 1 : -1; // auto: the far side
    const end = rootFor(perchQuat(), new Vector3());
    const span = 0.55 * S; // half wingspan in px
    const d = perch.capH * 3.4;
    const a = cfg.landingAngle * D;
    curve.v0.set(sgn * (W / 2 + span * 1.3), end.y + H * 0.24, 0.5 * S);
    curve.v1.set(lerp(curve.v0.x, end.x, 0.42), end.y + H * 0.14, 0.55 * S);
    curve.v2.set(end.x + sgn * d, end.y + Math.tan(a) * d, 0.2 * S);
    curve.v3.copy(end);
    curve.updateArcLengths();
  }

  /* ---------------- timeline */
  const T = { phase: "wait", t: 0, clock: 0, flapPh: 0 };
  const idle = {
    look: { yaw: 0, pitch: 0, roll: 0 }, target: { yaw: 0.35, pitch: 0, roll: 0 }, vel: { yaw: 0, pitch: 0, roll: 0 },
    nextLook: 1.2, nextBlink: 1.8, blink: -1, double: false, tailFlick: -1, nextTail: 5, shuffle: -1, nextShuffle: 7,
  };
  const pos = new Vector3(), tan = new Vector3(), tmp = new Vector3(), qa = new Quaternion(), qb = new Quaternion();
  let started = false, running = false, visible = true, raf = 0, last = 0, fade = 1, theme = "light";

  function start() {
    if (started || !perch) return;
    started = true;
    bird.visible = true;
    if (reducedMotion) {
      T.phase = "idle";
      T.t = 0;
      fade = 0;
    } else {
      T.phase = "fly";
      T.t = 0;
    }
    wake();
  }

  function springTo(cur, vel, target, k, dt) {
    // critically damped spring (natural, quick head saccades that settle without wobble)
    const w = k, x = cur - target;
    const a = -2 * w * vel - w * w * x;
    vel += a * dt;
    return [cur + vel * dt, vel];
  }

  function updateIdle(dt, s) {
    const I = idle, t = T.clock;
    I.nextLook -= dt;
    if (I.nextLook <= 0) {
      const big = Math.random() < 0.35;
      I.target.yaw = (Math.random() * 2 - 1) * (big ? 1.05 : 0.55) + 0.2;
      I.target.pitch = (Math.random() * 2 - 1) * 0.18 - 0.04;
      I.target.roll = Math.random() < 0.3 ? (Math.random() * 2 - 1) * 0.45 : (Math.random() * 2 - 1) * 0.1; // curious tilt
      I.nextLook = (reducedMotion ? 3.5 : 1.4) + Math.random() * 2.8;
    }
    const k = reducedMotion ? 4 : 11;
    for (const c of ["yaw", "pitch", "roll"]) [I.look[c], I.vel[c]] = springTo(I.look[c], I.vel[c], I.target[c], k, dt);
    // blinking (sometimes a double blink)
    I.nextBlink -= dt;
    if (I.nextBlink <= 0 && I.blink < 0) {
      I.blink = 0;
      I.double = Math.random() < 0.25;
      I.nextBlink = 2 + Math.random() * 4.5;
    }
    let bl = 0;
    if (I.blink >= 0) {
      I.blink += dt;
      const dur = 0.22;
      const p = I.blink / dur;
      bl = p < 0.35 ? p / 0.35 : Math.max(0, 1 - (p - 0.35) / 0.65);
      if (I.blink > dur) {
        if (I.double) {
          I.double = false;
          I.blink = -0.0001;
          I.nextBlink = 0.08;
        } else I.blink = -1;
      }
    }
    // tail flick / fan and a little wing shuffle now and then
    I.nextTail -= dt;
    if (I.nextTail <= 0 && I.tailFlick < 0) {
      I.tailFlick = 0;
      I.nextTail = 5 + Math.random() * 6;
    }
    let tailP = -0.2 + Math.sin(t * 0.7) * 0.025, fan = 0;
    if (I.tailFlick >= 0) {
      I.tailFlick += dt;
      const p = I.tailFlick / 0.9;
      const env = Math.sin(Math.min(1, p) * Math.PI);
      tailP += env * 0.12;
      fan = env * 0.35;
      if (p >= 1) I.tailFlick = -1;
    }
    I.nextShuffle -= dt;
    if (I.nextShuffle <= 0 && I.shuffle < 0) {
      I.shuffle = 0;
      I.nextShuffle = 8 + Math.random() * 8;
    }
    let shake = 0, fold = 1;
    if (I.shuffle >= 0) {
      I.shuffle += dt;
      const p = I.shuffle / 0.7;
      shake = Math.sin(Math.min(1, p) * Math.PI) * 0.6;
      fold = 1 - 0.06 * Math.sin(Math.min(1, p) * Math.PI);
      if (p >= 1) I.shuffle = -1;
    }
    const breath = Math.sin(t * Math.PI * 2 * 0.42) * 0.018;
    Object.assign(s, {
      fold, shake, legs: { grip: 1 }, bodyPitch: PERCH_PITCH, breath,
      look: { yaw: I.look.yaw, pitch: I.look.pitch + Math.sin(t * 0.9) * 0.02, roll: I.look.roll },
      tail: { pitch: tailP, fan, yaw: Math.sin(t * 0.5) * 0.04 }, blinkL: bl, blinkR: bl, flutter: 0.0011,
      jaw: Math.max(0, Math.sin(t * 0.37) - 0.97) * 4 * 0.12, // rare small beak movement
    });
    // whole-body sway pivots around the toes, so the feet never slide
    return perchQuat(Math.sin(t * 0.31) * 0.025, breath * 0.5 + Math.sin(t * 0.23) * 0.015, Math.sin(t * 0.27) * 0.012, qa);
  }

  function frame(dt) {
    T.clock += dt;
    T.t += dt;
    const s = { t: T.clock };
    let q;
    if (T.phase === "fly") {
      const F = cfg.flightDuration;
      const u = clamp(T.t / F, 0, 1);
      buildPath();
      const f = 1 - Math.pow(1 - u, 2.15); // fast in, eases to a stop at touchdown
      curve.getPointAt(f, pos);
      curve.getTangentAt(Math.min(f, 0.995), tan);
      // body orientation follows the path; flares up and turns to its perch facing at the end
      const yawPath = Math.atan2(tan.x, tan.z);
      const pitchPath = Math.atan2(tan.y, Math.hypot(tan.x, tan.z)) * 0.7;
      const flare = smooth(0.7, 0.93, u);
      const settleTurn = smooth(0.78, 1, u);
      const glide = smooth(0.48, 0.58, u) * (1 - smooth(0.66, 0.74, u));
      const freq = lerp(4.1, 3.0, smooth(0.6, 0.9, u)) * (1 - 0.6 * glide);
      T.flapPh += dt * Math.PI * 2 * freq;
      const amp = lerp(1, 0.35, glide) * (1 - smooth(0.93, 1, u) * 0.85) + flare * 0.15;
      const bodyPitch = lerp(pitchPath, PERCH_PITCH * 0.82, flare) + smooth(0.93, 1, u) * PERCH_PITCH * 0.18;
      e.set(-bodyPitch, yawPath, -Math.sin(T.flapPh) * 0.04 * (1 - flare), "YXZ");
      qb.setFromEuler(e);
      q = qa.copy(qb).slerp(perchQuat(), settleTurn);
      // wing-beat bob (body moves against the wings)
      pos.y -= Math.cos(T.flapPh) * 0.012 * S * (1 - flare);
      const legsReach = smooth(0.72, 0.86, u) * (1 - smooth(0.9, 1, u));
      Object.assign(s, {
        phase: T.flapPh, amp, glide, flare, fold: 0, bodyPitch,
        legs: { tuck: 1 - smooth(0.68, 0.84, u), reach: legsReach, grip: smooth(0.9, 1, u) },
        look: { yaw: 0, pitch: -0.1 * flare, roll: 0 }, neckPitch: -0.08 * (1 - flare),
        tail: { pitch: -0.05 - 0.35 * flare, fan: 0.15 + 0.55 * flare, yaw: Math.sin(T.flapPh) * 0.03 },
        flutter: 0.004,
      });
      bird.position.copy(pos);
      if (u >= 1) {
        T.phase = "settle";
        T.t = 0;
      }
    } else if (T.phase === "settle") {
      const Sd = cfg.settleDuration;
      const p = clamp(T.t / Sd, 0, 1);
      // touchdown bounce: the body dips forward then recovers, rotating about the toes
      const bounce = Math.exp(-T.t * 5.5) * Math.sin(T.t * 12) * 0.16;
      T.flapPh += dt * Math.PI * 2 * 3.0 * (1 - p);
      const fold = smooth(0.05, 0.85, p);
      Object.assign(s, {
        phase: T.flapPh, amp: 0.3 * (1 - smooth(0, 0.35, p)), flare: 1 - smooth(0, 0.4, p), fold,
        shake: Math.sin(p * Math.PI) * 0.8 * (1 - fold * 0.5), bodyPitch: PERCH_PITCH,
        legs: { grip: 1 }, look: { yaw: smooth(0.4, 1, p) * 0.3, pitch: -bounce * 0.5, roll: 0 },
        tail: { pitch: -0.4 + 0.2 * smooth(0, 1, p) + bounce * 0.8, fan: 0.7 * (1 - smooth(0.1, 0.8, p)), yaw: 0 },
        flutter: lerp(0.004, 0.0012, p), breath: 0,
      });
      q = perchQuat(0, -bounce, 0, qa);
      idle.look.yaw = s.look.yaw;
      if (p >= 1) {
        T.phase = "idle";
        T.t = 0;
      }
    } else if (T.phase === "idle") {
      q = updateIdle(dt, s);
      if (fade < 1) fade = Math.min(1, fade + dt / 0.7);
    } else {
      return;
    }
    rig.apply(s);
    bird.quaternion.copy(q);
    bird.scale.setScalar(S);
    if (T.phase !== "fly") rootFor(q, bird.position);
    canvas.style.opacity = fade < 1 ? String(fade) : "";
    // key light + shadow camera follow the bird
    bird.getWorldPosition(tmp);
    key.target.position.copy(tmp);
    key.position.copy(tmp).add(new Vector3(-0.3, 1.5, 1.0).multiplyScalar(2.2 * S));
    const sc = key.shadow.camera;
    sc.left = sc.bottom = -0.75 * S;
    sc.right = sc.top = 0.75 * S;
    sc.near = 0.5 * S;
    sc.far = 5 * S;
    sc.updateProjectionMatrix();
    rim.position.copy(tmp).add(new Vector3(0.9, 0.5, -1).multiplyScalar(2 * S));
    rim.target = key.target;
  }

  function loop(now) {
    raf = 0;
    if (!running) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    frame(dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  }
  function wake() {
    running = started && visible && !document.hidden;
    if (running && !raf) {
      last = 0;
      raf = requestAnimationFrame(loop);
    }
  }

  /* ---------------- theme: stronger shadow on the dark theme */
  const applyTheme = () => {
    theme = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    shadowMat.opacity = cfg.shadow[theme === "dark" ? 1 : 0];
    hemi.intensity = theme === "dark" ? 0.55 : 0.75;
  };
  applyTheme();
  const mo = new MutationObserver(applyTheme);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  /* ---------------- visibility + resize */
  const io = new IntersectionObserver((en) => {
    visible = en.some((x) => x.isIntersecting);
    wake();
  });
  io.observe(container);
  const onVis = () => wake();
  document.addEventListener("visibilitychange", onVis);
  const ro = new ResizeObserver(() => {
    layout();
    if (started && !running) renderer.render(scene, camera);
  });
  ro.observe(container);
  ro.observe(headline);
  layout();

  return {
    start,
    _dev: { maskCanvas, rig, bird, get S() { return S; }, get perch() { return perch; } },
    get ready() {
      return !!perch;
    },
    /** dev: render the exact frame `sec` seconds into the sequence (paused) */
    debugSeek(sec) {
      started = true;
      running = false;
      bird.visible = true;
      const F = cfg.flightDuration, Sd = cfg.settleDuration;
      T.phase = sec < F ? "fly" : sec < F + Sd ? "settle" : "idle";
      T.t = sec < F ? sec : sec < F + Sd ? sec - F : sec - F - Sd;
      T.clock = sec;
      T.flapPh = sec * Math.PI * 2 * 3.8;
      frame(0);
      renderer.render(scene, camera);
    },
    /** dev: jump to a phase ("fly" | "settle" | "idle") */
    debugPhase(ph) {
      started = true;
      bird.visible = true;
      T.phase = ph;
      T.t = 0;
      wake();
    },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      scene.traverse((o) => {
        o.geometry?.dispose?.();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach((m) => {
          Object.values(m).forEach((v) => v?.isTexture && v.dispose());
          m.dispose();
        });
      });
      envTex.dispose();
      maskTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
