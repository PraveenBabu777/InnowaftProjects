import { useEffect, useRef } from "react";
import "./ParticleCursor.css";

/* =============================================================================
 * PARTICLE-WAVE CURSOR — tuning
 *
 * Structure (after the reference image):
 *   solid wedge at the tip → dense stipple → wavy dotted strands fanning out
 *   in a cone → strands end in small spiral curls; loose dust in between.
 * Behaviour:
 *   the tail is a flexible spine that trails the cursor (bends with the path,
 *   stretches with speed, settles at rest); waves travel along the strands;
 *   the cursor stirs a fluid field that carries dust and sends out ripples
 *   that push dots aside before they spring back.
 * ========================================================================== */
const PARTICLE_COUNT = 3200; // stipple dots that make up the strands
const PARTICLE_SIZE = 3; // px, largest dots (next to the wedge)
const CURSOR_SIZE = 34; // px, length of the solid wedge
const WAVE_RADIUS = 90; // px, reach of the cursor's disturbance
const WAVE_STRENGTH = 1; // overall strength of ripples / flow (0.5 calm … 2 wild)
const WAVE_SPEED = 260; // px/s, how fast ripples expand outward
const PARTICLE_FRICTION = 0.9; // dust velocity kept per frame
const PARTICLE_DAMPING = 7; // how quickly displaced dots settle back
const TRAIL_LENGTH = 0.32; // s, how much the tail stretches with speed (length ≈ speed × this)
const NOISE_STRENGTH = 18; // px/s, organic drift

/* Strand look */
const STRANDS = 5; // wavy tendrils behind the wedge
const STRAND_WAVELENGTH = 28; // px, one wave along a strand
const STRAND_AMPLITUDE = 4.5; // px, how much the strands wiggle
const STRAND_FLOW = 30; // px/s, waves travelling down the strands
const CONE_SPREAD = 0.4; // how wide the cone opens (0.4 ≈ the reference)
const CURL = 1.3; // turns of the spiral at each strand end
const CURL_RADIUS = 7; // px
const IDLE_TAIL = 110; // px, tail length at rest
const SCATTER = 0.3; // share of dots that are loose stipple between the strands
const MAX_TAIL = 420; // px, longest tail at high speed

/* Advanced */
const CURSOR_FOLLOW = 22; // cursor lag: higher = tighter to the mouse
const SPINE_NODES = 28; // resolution of the flexible tail
const REST_PULL = 2.2; // how firmly the tail returns to its resting pose
const DUST_COUNT = 900; // loose particles carried by the fluid
const DUST_SPAWN = 0.5; // dust per px travelled (+ a trickle at rest)
const RETURN_STIFFNESS = 40;
const FIELD_CELL = 24;
const FIELD_DECAY = 0.94;
const RING_SPACING = 40;
const COLOR = "#000000";
const TIP_EDGE = "rgba(255, 255, 255, 0.9)"; // hairline on the wedge only (visible on dark images)
const INTERACTIVE = "a, button, [role='button'], input, select, textarea, label, summary";

const TAU = Math.PI * 2;
const DEFAULT_ANGLE = Math.atan2(-0.8, -0.6); // at rest the wedge points up-left (as in the reference)

export default function ParticleCursor() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduce) return undefined; // native cursor for touch / reduced motion

    const root = document.documentElement;
    root.classList.add("has-particle-cursor");
    const ctx = canvas.getContext("2d");

    /* ---------- strand dots (fixed structure, animated) ---------- */
    const P = PARTICLE_COUNT;
    const dU = new Float32Array(P); // 0..1 position along the tail
    const dLane = new Float32Array(P); // -1..1 across the cone
    const dStrand = new Int8Array(P); // strand index
    const dJx = new Float32Array(P), dJy = new Float32Array(P); // jitter seed
    const dSize = new Float32Array(P);
    const dSeed = new Float32Array(P);
    const dOx = new Float32Array(P), dOy = new Float32Array(P); // ripple displacement
    const dOvx = new Float32Array(P), dOvy = new Float32Array(P);
    const strandEnd = new Float32Array(STRANDS); // where each strand starts curling
    const strandPhase = new Float32Array(STRANDS);

    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    const shuffleStrands = () => {
      for (let i = 0; i < STRANDS; i++) {
        strandEnd[i] = 0.62 + Math.random() * 0.3;
        strandPhase[i] = i * 0.55 + Math.random() * 0.5; // nearly in phase → parallel waves
      }
    };
    shuffleStrands();
    for (let k = 0; k < P; k++) {
      dU[k] = Math.random() ** 1.8; // denser towards the wedge
      dStrand[k] = (Math.random() * STRANDS) | 0;
      const loose = Math.random() < SCATTER;
      dLane[k] = loose ? 9 : STRANDS > 1 ? (dStrand[k] / (STRANDS - 1)) * 2 - 1 : 0; // 9 marks loose stipple
      dJx[k] = gauss();
      dJy[k] = gauss();
      dSize[k] = 0.45 + Math.random() * 0.6;
      dSeed[k] = Math.random() * TAU;
    }

    /* ---------- dust (free physics particles) ---------- */
    const N = DUST_COUNT;
    const px = new Float32Array(N), py = new Float32Array(N);
    const vx = new Float32Array(N), vy = new Float32Array(N);
    const ox = new Float32Array(N), oy = new Float32Array(N);
    const ovx = new Float32Array(N), ovy = new Float32Array(N);
    const age = new Float32Array(N), life = new Float32Array(N);
    const size0 = new Float32Array(N);
    const alive = new Uint8Array(N);
    let next = 0, liveCount = 0;

    /* ---------- flexible spine ---------- */
    const M = SPINE_NODES;
    const sx = new Float32Array(M), sy = new Float32Array(M);
    let tailLen = IDLE_TAIL;

    /* ---------- fluid field + ripples ---------- */
    let cols = 0, rows = 0, fu, fv, fu2, fv2;
    const rings = [];

    /* ---------- render buffers ---------- */
    const RMAX = P + N;
    const rx = new Float32Array(RMAX), ry = new Float32Array(RMAX);
    const rs = new Float32Array(RMAX), ra = new Float32Array(RMAX);

    let vw = 0, vh = 0, dpr = 1;
    let mx = 0, my = 0, hx = 0, hy = 0, phx = 0, phy = 0, hvx = 0, hvy = 0;
    let angle = DEFAULT_ANGLE, lastHeading = 0, turnAccum = 0, travelled = 0;
    let spawnCarry = 0, inside = false, tipAlpha = 0, hoverScale = 1, hoverTarget = 1;
    let time = 0, flow = 0, raf = 0, last = 0;

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      cols = Math.ceil(vw / FIELD_CELL) + 2;
      rows = Math.ceil(vh / FIELD_CELL) + 2;
      fu = new Float32Array(cols * rows);
      fv = new Float32Array(cols * rows);
      fu2 = new Float32Array(cols * rows);
      fv2 = new Float32Array(cols * rows);
    };

    const sampleField = (arr, x, y) => {
      const gx = Math.min(cols - 1.001, Math.max(0, x / FIELD_CELL));
      const gy = Math.min(rows - 1.001, Math.max(0, y / FIELD_CELL));
      const i = gx | 0, j = gy | 0, fx = gx - i, fy = gy - j;
      const a = arr[j * cols + i], b = arr[j * cols + i + 1];
      const c = arr[(j + 1) * cols + i], d = arr[(j + 1) * cols + i + 1];
      return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
    };

    const resetSpine = () => {
      const bx = -Math.cos(DEFAULT_ANGLE), by = -Math.sin(DEFAULT_ANGLE);
      const seg = IDLE_TAIL / (M - 1);
      for (let i = 0; i < M; i++) {
        sx[i] = hx + bx * seg * i;
        sy[i] = hy + by * seg * i;
      }
      tailLen = IDLE_TAIL;
    };

    /* fluid: cursor injects velocity; field advects, diffuses (wave) and decays */
    const stepField = (dt, speed) => {
      if (speed > 5 && tipAlpha > 0.01) {
        const s = WAVE_RADIUS * 0.45;
        const inj = Math.min(1, 6 * dt) * WAVE_STRENGTH * tipAlpha;
        const ci = hx / FIELD_CELL, cj = hy / FIELD_CELL;
        const rc = Math.ceil(WAVE_RADIUS / FIELD_CELL);
        for (let j = Math.max(1, (cj | 0) - rc); j <= Math.min(rows - 2, (cj | 0) + rc); j++) {
          for (let i = Math.max(1, (ci | 0) - rc); i <= Math.min(cols - 2, (ci | 0) + rc); i++) {
            const dx = (i - ci) * FIELD_CELL, dy = (j - cj) * FIELD_CELL;
            const w = Math.exp(-(dx * dx + dy * dy) / (2 * s * s)) * inj;
            const k = j * cols + i;
            fu[k] += (hvx * 0.6 - fu[k]) * w;
            fv[k] += (hvy * 0.6 - fv[k]) * w;
          }
        }
      }
      const decay = Math.pow(FIELD_DECAY, dt * 60);
      for (let j = 1; j < rows - 1; j++) {
        for (let i = 1; i < cols - 1; i++) {
          const k = j * cols + i;
          const ax = (i - (fu[k] * dt) / FIELD_CELL) * FIELD_CELL;
          const ay = (j - (fv[k] * dt) / FIELD_CELL) * FIELD_CELL;
          const au = sampleField(fu, ax, ay), av = sampleField(fv, ax, ay);
          const nu = (fu[k - 1] + fu[k + 1] + fu[k - cols] + fu[k + cols]) * 0.25;
          const nv = (fv[k - 1] + fv[k + 1] + fv[k - cols] + fv[k + cols]) * 0.25;
          fu2[k] = (au * 0.8 + nu * 0.2) * decay;
          fv2[k] = (av * 0.8 + nv * 0.2) * decay;
        }
      }
      [fu, fu2] = [fu2, fu];
      [fv, fv2] = [fv2, fv];
    };

    /* spine: follow-the-leader rope, stretched by speed, pulled to rest pose, stirred by the fluid */
    const stepSpine = (dt, speed) => {
      const target = Math.min(MAX_TAIL, IDLE_TAIL + speed * TRAIL_LENGTH);
      tailLen += (target - tailLen) * (1 - Math.exp(-(target > tailLen ? 6 : 1.5) * dt));
      const seg = tailLen / (M - 1);
      const calm = Math.max(0, 1 - speed / 250);
      const pull = REST_PULL * (0.1 + 0.9 * calm) * dt;
      const bx = -Math.cos(DEFAULT_ANGLE), by = -Math.sin(DEFAULT_ANGLE);
      sx[0] = hx;
      sy[0] = hy;
      for (let i = 1; i < M; i++) {
        // rest pose + organic sway + fluid drift
        const sway = Math.sin(time * 1.3 + i * 0.45) * NOISE_STRENGTH * 0.04 * (i / M);
        sx[i] += (hx + bx * seg * i - sx[i]) * pull - by * sway + sampleField(fu, sx[i], sy[i]) * dt * 0.25;
        sy[i] += (hy + by * seg * i - sy[i]) * pull + bx * sway + sampleField(fv, sx[i], sy[i]) * dt * 0.25;
        // keep segment length (the tail trails the path)
        const ddx = sx[i] - sx[i - 1], ddy = sy[i] - sy[i - 1];
        const d = Math.hypot(ddx, ddy) || 1;
        sx[i] = sx[i - 1] + (ddx / d) * seg;
        sy[i] = sy[i - 1] + (ddy / d) * seg;
      }
    };

    const spawnDust = (count, speed) => {
      const dx = Math.cos(angle), dy = Math.sin(angle), nx = -dy, ny = dx;
      const L = CURSOR_SIZE * hoverScale;
      for (let n = 0; n < count; n++) {
        const k = next;
        next = (next + 1) % N;
        if (!alive[k]) liveCount++;
        const t = 0.55 + Math.random() * 1.2;
        const half = L * CONE_SPREAD * t;
        const lat = (Math.random() * 2 - 1) * half * 1.2;
        const u = Math.random();
        const ax = phx + (hx - phx) * u, ay = phy + (hy - phy) * u;
        px[k] = ax - dx * t * L + nx * lat;
        py[k] = ay - dy * t * L + ny * lat;
        const back = 15 + speed * 0.1 * Math.random();
        const side = (Math.random() - 0.5) * (25 + speed * 0.05);
        vx[k] = hvx * 0.3 * Math.random() - dx * back + nx * side;
        vy[k] = hvy * 0.3 * Math.random() - dy * back + ny * side;
        ox[k] = oy[k] = ovx[k] = ovy[k] = 0;
        age[k] = 0;
        life[k] = 0.6 + Math.random() * 1.1;
        size0[k] = PARTICLE_SIZE * (0.25 + Math.random() * 0.55);
        alive[k] = 1;
      }
    };

    // ripple + bow-wave push applied to a displacement (returns via spring)
    const tmp = [0, 0];
    const pushAt = (x, y, speed, dt, calm) => {
      let fx = 0, fy = 0;
      const R = WAVE_RADIUS * 0.6;
      const ddx = x - hx, ddy = y - hy, d2 = ddx * ddx + ddy * ddy;
      if (!calm && d2 < R * R && d2 > 0.01) {
        const d = Math.sqrt(d2), f = (1 - d / R) * speed * 0.6 * WAVE_STRENGTH * dt;
        fx += (ddx / d) * f;
        fy += (ddy / d) * f;
      }
      for (let r = 0; r < rings.length; r++) {
        const ring = rings[r];
        const qx = x - ring.x, qy = y - ring.y;
        const qd = Math.sqrt(qx * qx + qy * qy) || 1;
        const delta = qd - ring.r;
        if (delta > -18 && delta < 18) {
          const f = Math.cos((delta / 18) * (Math.PI / 2)) * ring.amp * dt;
          fx += (qx / qd) * f;
          fy += (qy / qd) * f;
        }
      }
      tmp[0] = fx;
      tmp[1] = fy;
    };

    const stepDust = (dt, speed) => {
      const fr = Math.pow(PARTICLE_FRICTION, dt * 60);
      const calm = speed < 50;
      for (let k = 0; k < N; k++) {
        if (!alive[k]) continue;
        age[k] += dt;
        if (age[k] >= life[k]) {
          alive[k] = 0;
          liveCount--;
          continue;
        }
        const x = px[k], y = py[k];
        const nX = Math.sin(y * 0.021 + time * 0.7) + Math.sin((x + y) * 0.013 - time * 0.45);
        const nY = Math.cos(x * 0.019 - time * 0.6) + Math.cos((x - y) * 0.011 + time * 0.5);
        vx[k] = vx[k] * fr + (sampleField(fu, x, y) - vx[k]) * 2.2 * dt + nX * NOISE_STRENGTH * dt * 3;
        vy[k] = vy[k] * fr + (sampleField(fv, x, y) - vy[k]) * 2.2 * dt + nY * NOISE_STRENGTH * dt * 3;
        pushAt(x, y, speed, dt, calm);
        ovx[k] += tmp[0] + (-RETURN_STIFFNESS * ox[k] - PARTICLE_DAMPING * ovx[k]) * dt;
        ovy[k] += tmp[1] + (-RETURN_STIFFNESS * oy[k] - PARTICLE_DAMPING * ovy[k]) * dt;
        ox[k] += ovx[k] * dt;
        oy[k] += ovy[k] * dt;
        px[k] = x + vx[k] * dt;
        py[k] = y + vy[k] * dt;
      }
    };

    const stepRings = (dt, speed) => {
      travelled += speed * dt;
      if (travelled > RING_SPACING && speed > 60 && tipAlpha > 0.5) {
        travelled = 0;
        rings.push({ x: hx, y: hy, r: 4, amp: Math.min(1, speed / 1500) * 220 * WAVE_STRENGTH });
      }
      if (speed > 120) {
        const heading = Math.atan2(hvy, hvx);
        let dA = heading - lastHeading;
        dA = Math.atan2(Math.sin(dA), Math.cos(dA));
        turnAccum = turnAccum * Math.pow(0.85, dt * 60) + Math.abs(dA);
        lastHeading = heading;
        if (turnAccum > 0.7) {
          turnAccum = 0;
          rings.push({ x: hx, y: hy, r: 4, amp: Math.min(1, speed / 1200) * 330 * WAVE_STRENGTH });
        }
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ring.r += WAVE_SPEED * dt;
        ring.amp *= Math.exp(-2.5 * dt);
        if (ring.amp < 2 || ring.r > WAVE_RADIUS * 3) rings.splice(i, 1);
      }
      if (rings.length > 8) rings.splice(0, rings.length - 8);
    };

    /* position + tangent on the spine at distance s from the tip */
    const sp = [0, 0, 0, 0];
    const spineAt = (s) => {
      const seg = tailLen / (M - 1);
      const f = Math.min(M - 1.0001, Math.max(0, s / seg));
      const i = f | 0, t = f - i;
      const x0 = sx[i], y0 = sy[i], x1 = sx[i + 1], y1 = sy[i + 1];
      sp[0] = x0 + (x1 - x0) * t;
      sp[1] = y0 + (y1 - y0) * t;
      const tx = x1 - x0, ty = y1 - y0, tl = Math.hypot(tx, ty) || 1;
      sp[2] = tx / tl; // tangent, pointing away from the tip
      sp[3] = ty / tl;
    };

    /* build this frame's dot positions into the render buffers */
    const layout = (dt, speed) => {
      let n = 0;
      const L = CURSOR_SIZE * hoverScale;
      const start = L * 0.5; // strands begin inside the wedge's back (hidden by it)
      const span = Math.max(1, tailLen - start);
      const calm = speed < 50;
      if (tipAlpha > 0.01) {
        for (let k = 0; k < P; k++) {
          const u = dU[k];
          const si = dStrand[k];
          const loose = dLane[k] > 2;
          const end = loose ? 1 : strandEnd[si];
          const ss = start + Math.min(u, end) * span;
          spineAt(ss);
          const tx = sp[2], ty = sp[3], nx = -ty, ny = tx;
          // near the wedge: a dense, evenly stippled zone; further out: strands
          const strandness = Math.min(1, Math.max(0, (u - 0.04) / 0.2));
          const coneHalf = CONE_SPREAD * ss;
          const amp = STRAND_AMPLITUDE * Math.min(1, Math.max(0, ss - L * 0.7) / STRAND_WAVELENGTH) * strandness;
          const wave = Math.sin(((ss - flow) / STRAND_WAVELENGTH) * TAU + strandPhase[si]) * amp;
          const lane = loose
            ? dJx[k] * 0.75 // loose stipple fills the whole cone
            : dLane[k] * 0.8 * strandness + dJx[k] * 0.6 * (1 - strandness);
          let acr = lane * coneHalf + (loose ? wave * 0.4 : wave);
          let alo = 0;
          // strand ends twist into small spirals
          if (!loose && u > end) {
            const c = (u - end) / (1 - end);
            const th = c * CURL * TAU * (dLane[k] >= 0 ? 1 : -1);
            const r = CURL_RADIUS * (1 - c * 0.6);
            acr += Math.sin(th) * r;
            alo += (1 - Math.cos(th)) * r;
          }
          // strand thickness (diffuses with distance) + gentle breathing
          const thick = loose ? 2 + ss * 0.05 : 1.3 + ss * 0.02;
          acr += dJy[k] * thick + Math.sin(time * 1.7 + dSeed[k]) * 0.5;
          alo += (loose ? dJy[k] * 3 : dJx[k] * thick * 0.8);
          const x = sp[0] + nx * acr + tx * alo;
          const y = sp[1] + ny * acr + ty * alo;

          // ripples / bow-wave displace dots; springs bring them back
          pushAt(x, y, speed, dt, calm);
          dOvx[k] += tmp[0] + (-RETURN_STIFFNESS * dOx[k] - PARTICLE_DAMPING * dOvx[k]) * dt;
          dOvy[k] += tmp[1] + (-RETURN_STIFFNESS * dOy[k] - PARTICLE_DAMPING * dOvy[k]) * dt;
          dOx[k] += dOvx[k] * dt;
          dOy[k] += dOvy[k] * dt;

          rx[n] = x + dOx[k];
          ry[n] = y + dOy[k];
          rs[n] = PARTICLE_SIZE * dSize[k] * (1.15 - 0.75 * u ** 0.7) * (loose ? 0.6 : 1);
          ra[n] = tipAlpha * (1 - u ** 2.2 * 0.75) * (loose ? 0.8 : 1);
          n++;
        }
      }
      for (let k = 0; k < N; k++) {
        if (!alive[k]) continue;
        const lt = 1 - age[k] / life[k];
        rx[n] = px[k] + ox[k];
        ry[n] = py[k] + oy[k];
        rs[n] = Math.max(0.4, size0[k] * lt ** 0.6);
        ra[n] = lt ** 1.2 * 0.85;
        n++;
      }
      return n;
    };

    const BUCKETS = 6;
    const draw = (count) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = COLOR;
      // round stipple dots, batched by opacity: 6 fills per frame
      for (let b = BUCKETS; b >= 1; b--) {
        const lo = (b - 1) / BUCKETS, hi = b / BUCKETS;
        ctx.beginPath();
        let any = false;
        for (let k = 0; k < count; k++) {
          const a = ra[k];
          if (a <= lo || a > hi) continue;
          const r = Math.max(0.3, rs[k] * 0.5);
          if (r < 0.6) {
            ctx.rect(rx[k] - r, ry[k] - r, r * 2, r * 2);
          } else {
            ctx.moveTo(rx[k] + r, ry[k]);
            ctx.arc(rx[k], ry[k], r, 0, TAU);
          }
          any = true;
        }
        if (any) {
          ctx.globalAlpha = hi;
          ctx.fill();
        }
      }

      // solid wedge (the sharp leading edge)
      if (tipAlpha > 0.01) {
        const L = CURSOR_SIZE * hoverScale;
        const W = L * CONE_SPREAD;
        const dx = Math.cos(angle), dy = Math.sin(angle), nx = -dy, ny = dx;
        const back = 0.68;
        const bx = hx - dx * L * back, by = hy - dy * L * back;
        ctx.globalAlpha = tipAlpha;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.quadraticCurveTo(hx - dx * L * 0.35 + nx * W * 0.25, hy - dy * L * 0.35 + ny * W * 0.25, bx + nx * W * back, by + ny * W * back);
        ctx.quadraticCurveTo(bx - dx * 3, by - dy * 3, bx - nx * W * back, by - ny * W * back);
        ctx.quadraticCurveTo(hx - dx * L * 0.35 - nx * W * 0.25, hy - dy * L * 0.35 - ny * W * 0.25, hx, hy);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = tipAlpha * 0.85;
        ctx.strokeStyle = TIP_EDGE;
        ctx.lineWidth = 1;
        ctx.lineJoin = "round";
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      time += dt;

      const k = 1 - Math.exp(-CURSOR_FOLLOW * dt);
      phx = hx;
      phy = hy;
      const nhx = hx + (mx - hx) * k, nhy = hy + (my - hy) * k;
      hvx = hvx * 0.7 + ((nhx - hx) / dt) * 0.3;
      hvy = hvy * 0.7 + ((nhy - hy) / dt) * 0.3;
      hx = nhx;
      hy = nhy;
      const speed = Math.hypot(hvx, hvy);
      flow += (STRAND_FLOW + speed * 0.05) * dt;

      tipAlpha += ((inside ? 1 : 0) - tipAlpha) * (1 - Math.exp(-8 * dt));
      hoverScale += (hoverTarget - hoverScale) * (1 - Math.exp(-12 * dt));

      stepField(dt, speed);
      stepSpine(dt, speed);
      // the wedge points away from the tail
      const target = Math.atan2(sy[0] - sy[2], sx[0] - sx[2]);
      let dA = target - angle;
      dA = Math.atan2(Math.sin(dA), Math.cos(dA));
      angle += dA * (1 - Math.exp(-14 * dt));

      spawnCarry += (8 * dt + DUST_SPAWN * speed * dt) * tipAlpha;
      const sn = spawnCarry | 0;
      if (sn > 0) {
        spawnDust(Math.min(sn, 200), speed);
        spawnCarry -= sn;
      }
      stepRings(dt, speed);
      stepDust(dt, speed);
      draw(layout(dt, speed));

      if (!inside && tipAlpha < 0.01 && liveCount <= 0 && rings.length === 0) {
        raf = 0;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        fu.fill(0);
        fv.fill(0);
      } else {
        raf = requestAnimationFrame(tick);
      }
    };

    const wake = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const onMove = (e) => {
      if (e.pointerType === "touch") return;
      mx = e.clientX;
      my = e.clientY;
      if (!inside && tipAlpha < 0.05) {
        hx = phx = mx;
        hy = phy = my;
        hvx = hvy = 0;
        angle = DEFAULT_ANGLE;
        resetSpine();
        shuffleStrands(); // a slightly different tail each time it appears
      }
      inside = true;
      hoverTarget = e.target instanceof Element && e.target.closest(INTERACTIVE) ? 1.3 : 1;
      wake();
    };
    const onDown = (e) => {
      if (e.pointerType === "touch") return;
      rings.push({ x: hx, y: hy, r: 2, amp: 260 * WAVE_STRENGTH });
      spawnDust(50, 400);
      wake();
    };
    const onOut = (e) => {
      if (!e.relatedTarget) {
        inside = false;
        wake();
      }
    };
    const onBlur = () => {
      inside = false;
      wake();
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("mouseout", onOut);
    window.addEventListener("blur", onBlur);

    return () => {
      cancelAnimationFrame(raf);
      root.classList.remove("has-particle-cursor");
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.removeEventListener("mouseout", onOut);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  return <canvas ref={ref} className="particle-cursor" aria-hidden="true" />;
}
