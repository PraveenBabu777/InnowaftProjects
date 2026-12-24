/* The last moment of the flight, after the four worlds: a line of words printed on the ground. The camera
   rises off the last world and comes to look down on it; then the scroll wears it away, letter by letter,
   each one crumbling into dust that drifts off, until the ground is bare (and the services book comes in).
   Everything here is a function of the scroll position, so it runs backwards just as well.
   Shared by both versions of the worlds (stage.js here and in ServiceWorldsV1).

   One sheet on the floor draws ink and dusty ground; the ink comes from a picture of the words that also
   knows, for every pixel, when its letter's turn is. The dust is one cloud of points taken from that ink. */
import * as THREE from "three";
import { finale } from "./content";
import { RoundedBoxGeometry, clamp01, mix, random, smooth } from "./kit";

export const WORDS = 4; // place on the flight where the words are read; from 4 to 5 they wear away
const AHEAD = 52; // distance behind the last world
const ELEVATION = 1.36; // radians above the ground: nearly straight down
const LETTER = 0.09, DRIFT = 0.24; // share of the way one letter takes to crumble, and its dust to settle
const LOOK = { light: { ink: 0x1c1616, amount: 0.8, ground: 0.13 }, dark: { ink: 0xf4efef, amount: 0.62, ground: 0.022 } };
/* The two settings. Sizes in picture pixels; `width`: how wide the picture is on the ground. */
const WIDE = { lines: finale.wide, w: 2048, h: 1000, width: 25, title: 154, lead: 158, sub: 47, subLines: [finale.text], pill: [430, 112], label: 41, gap: [92, 80], fill: 1.06 };
const TALL = { lines: finale.tall, w: 1024, h: 1330, width: 14, title: 124, lead: 126, sub: 47, subLines: finale.textTall, pill: [430, 118], label: 43, gap: [86, 72], fill: 0.97 };

/** The picture: red = ink, green = when it goes (0 first … 1 last), blue = the button. */
function print(S) {
  const c = document.createElement("canvas"); c.width = S.w; c.height = S.h; const x = c.getContext("2d", { willReadFrequently: true }), cells = [];
  x.fillStyle = "#000"; x.fillRect(0, 0, S.w, S.h); x.textBaseline = "alphabetic";
  const set = (text, font, spacing, y, size, tail = 0) => { // one centred line, letter by letter with its kerning; returns its right end
    x.font = font; x.letterSpacing = `${spacing}px`; const all = x.measureText(text).width - spacing, left = (S.w - all - tail) / 2;
    [...text].forEach((ch, i) => { if (ch !== " ") cells.push({ ch, font, x: left + x.measureText(text.slice(0, i + 1)).width - x.measureText(ch).width, w: x.measureText(ch).width, y, size }); }); return left + all;
  };
  const stop = S.title * 0.2, tail = stop * 1.5, block = (S.lines.length - 1) * S.lead + S.title * 0.72 + S.gap[0] + S.subLines.length * S.sub * 1.35 + S.gap[1] + S.pill[1]; // the red cube is the full stop
  let y = (S.h - block) / 2 + S.title * 0.72, end = 0;
  S.lines.forEach((t, i) => { const last = i === S.lines.length - 1; end = set(t, `800 ${S.title}px "Montserrat", sans-serif`, -0.045 * S.title, y, S.title, last ? tail : 0); if (!last) y += S.lead; });
  const dot = { x: end + tail - stop / 2, y: y - stop / 2, size: stop }; y += S.gap[0] + S.sub * 0.6;
  S.subLines.forEach((t, i) => { if (i) y += S.sub * 1.35; set(t, `italic 500 ${S.sub}px "DM Sans", sans-serif`, 0, y, S.sub); });
  const pill = { x: (S.w - S.pill[0]) / 2, y: y + S.gap[1] - S.sub * 0.2, w: S.pill[0], h: S.pill[1] }, steps = 14, n = cells.length + steps - 1, when = (i) => `rgb(0,${Math.round((i / n) * 255)},0)`;
  x.globalCompositeOperation = "lighten"; x.letterSpacing = "0px";
  cells.forEach((l, i) => { x.fillStyle = when(i); x.fillRect(l.x, l.y - l.size, l.w, l.size * 1.3); });
  for (let i = 0; i < steps; i++) { x.fillStyle = when(cells.length + i); x.fillRect(pill.x + (pill.w / steps) * i - 2, pill.y - 4, pill.w / steps + 4, pill.h + 8); }
  cells.forEach((l) => { x.font = l.font; x.fillStyle = "#f00"; x.fillText(l.ch, l.x, l.y); });
  x.fillStyle = "#00f"; x.fillRect(pill.x - 4, pill.y - 4, pill.w + 8, pill.h + 8);
  // the button is painted solid, its label left bare
  const b = document.createElement("canvas"); b.width = S.w; b.height = S.h; const k = b.getContext("2d");
  k.fillStyle = "#f00"; k.beginPath(); k.roundRect(pill.x, pill.y, pill.w, pill.h, pill.h / 2); k.fill(); k.globalCompositeOperation = "destination-out";
  k.font = `700 ${S.label}px "Montserrat", sans-serif`; k.textAlign = "center"; k.textBaseline = "middle"; k.fillText(finale.action, S.w / 2, pill.y + pill.h / 2 + S.label * 0.04); x.drawImage(b, 0, 0);
  return { canvas: c, data: x.getImageData(0, 0, S.w, S.h).data, dot, pill };
}

const NOISE = `float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
  float cloud(vec2 p){ return noise(p) * .55 + noise(p * 2.1 + 9.) * .3 + noise(p * 4.3 + 3.) * .15; }`;

export async function createGroundWords(z0, low) {
  await Promise.all(['800 100px "Montserrat"', '700 40px "Montserrat"', 'italic 500 40px "DM Sans"'].map((f) => document.fonts.load(f, finale.wide.join("")))).catch(() => {});
  const z = z0 - AHEAD, group = new THREE.Group(), stones = new THREE.Group(); group.position.z = z; group.visible = false;
  const shared = { uGone: { value: 0 }, uInk: { value: new THREE.Color() }, uSeen: { value: 0 }, uTime: { value: 0 }, uSize: { value: new THREE.Vector2(1, 1) }, uFog: { value: new THREE.Vector2(1, 2) } };
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, uniforms: { ...shared, tInk: { value: null }, uAmount: { value: 1 }, uGround: { value: 0 }, uBare: { value: 0 }, uHover: { value: 0 }, uPixel: { value: new THREE.Vector2() } },
    vertexShader: "varying vec2 vAt; varying float vFar; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vAt = vec2(w.x, -(w.z - modelMatrix[3].z)); vec4 e = viewMatrix * w; vFar = -e.z; gl_Position = projectionMatrix * e; }",
    fragmentShader: `uniform sampler2D tInk; uniform vec2 uSize, uFog, uPixel; uniform vec3 uInk; uniform float uGone, uSeen, uAmount, uGround, uBare, uHover; varying vec2 vAt; varying float vFar; ${NOISE}
      void main(){
        vec2 uv = vAt / uSize + .5; vec3 ink = texture2D(tInk, uv).rgb; vec2 in01 = step(vec2(0.), uv) * step(uv, vec2(1.)); ink *= in01.x * in01.y;
        float broad = cloud(vAt * .55 + 4.), fine = cloud(vAt * 3.4), grain = noise(vAt * 17.) * .6 + noise(vAt * 31.) * .4;
        // worn: thin where the ground stands up, missing in a few flakes; the button is kept in better shape
        float button = ink.b, wear = mix(.5, 1., smoothstep(.25, .62, fine * .7 + broad * .3)); wear *= mix(1., smoothstep(.16, .34, grain), .75); wear = mix(wear, max(wear, .94), button);
        // it comes out of the dust as the camera arrives
        float come = smoothstep(0., .3, uSeen * 1.3 - (1. - fine) * .3);
        // and goes letter by letter, grain by grain
        float e = clamp((uGone * ${(1 + LETTER + DRIFT).toFixed(3)} - ink.g) / ${LETTER.toFixed(3)}, 0., 1.), q = grain * .65 + fine * .35, stay = smoothstep(e * 1.25 - .25, e * 1.25, q);
        // pressed into the ground: the edge towards the light (lower left) lies in shade
        float edge = clamp(ink.r - texture2D(tInk, uv - uPixel * vec2(1.6, 1.6)).r, 0., 1.);
        float a = ink.r * mix(uAmount, max(uAmount, .88), button) * (wear + edge * .25 + button * uHover * .3) * come * stay;
        float ring = 1. - smoothstep(.25, 1., length(vAt / (uSize * vec2(.86, 1.)))), seam = 1. - smoothstep(.0, .022, abs(cloud(vAt * .34 + 17.) - .5));
        float ground = (smoothstep(.38, .8, broad) * .5 + smoothstep(.5, .85, fine) * .45 + smoothstep(.8, .95, grain) * .5 + seam * .5) * uGround * ring * smoothstep(0., .7, uSeen) * (1. - uBare);
        a = clamp(a + ground * (1. - a), 0., 1.) * (1. - smoothstep(uFog.x, uFog.y, vFar)); if (a < .002) discard; gl_FragColor = vec4(uInk, a);
        #include <colorspace_fragment>
      }` }));
  sheet.position.y = 0.012; sheet.renderOrder = 2;
  const COUNT = low ? 5000 : 14000, dust = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, uniforms: { ...shared, uAmount: sheet.material.uniforms.uAmount, uUnit: { value: 1 }, uPx: { value: 1 } },
    vertexShader: `attribute float aWhen; attribute vec4 aRnd; uniform float uGone, uTime, uUnit, uPx; uniform vec2 uFog; varying float vA;
      void main(){
        float born = ${LETTER.toFixed(3)} * aRnd.x * .85, t = clamp((uGone * ${(1 + LETTER + DRIFT).toFixed(3)} - aWhen - born) / ${DRIFT.toFixed(3)}, 0., 1.), go = t * (.35 + .65 * t);
        vec3 p = position; // lifted off the ground, carried to the right by a light air, each grain at its own pace
        p.x += uUnit * (go * (.5 + 2.1 * aRnd.y) + sin(t * 4. + aRnd.z * 6.28 + uTime * .5) * .16 * t);
        p.z -= uUnit * (go * (aRnd.z - .3) * 1.1 + cos(t * 3.4 + aRnd.w * 6.28 + uTime * .43) * .16 * t);
        p.y += uUnit * go * (.15 + 1.5 * aRnd.w);
        vec4 e = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * e; float s = uUnit * mix(.035, .085, aRnd.y * aRnd.y) * (1. + t * .5) * uPx / -e.z;
        vA = smoothstep(0., .1, t) * pow(1. - t, 1.4) * min(1., s * s) * (1. - smoothstep(uFog.x, uFog.y, -e.z)); gl_PointSize = max(s, 1.); if (t <= 0. || t >= 1.) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: `uniform vec3 uInk; uniform float uAmount; varying float vA; void main(){ float d = length(gl_PointCoord - .5), a = vA * uAmount * .75 * (1. - smoothstep(.2, .5, d)); if (a < .002) discard; gl_FragColor = vec4(uInk, a);
        #include <colorspace_fragment>
      }` }));
  dust.frustumCulled = false; dust.renderOrder = 3; group.add(sheet, dust, stones);

  let S = null, dot = null, corners = null, gone = 0, hover = 0, wantHover = 0;
  /** Sets the words for an upright or a wide screen. */
  const compose = (tall) => {
    const next = tall ? TALL : WIDE; if (S === next) return; S = next; const p = print(S), k = S.width / S.w, H = S.h * k, X = (x) => x * k - S.width / 2, Z = (y) => y * k - H / 2, U = sheet.material.uniforms;
    U.tInk.value?.dispose(); const map = new THREE.CanvasTexture(p.canvas); map.colorSpace = THREE.NoColorSpace; map.anisotropy = 8; U.tInk.value = map; shared.uSize.value.set(S.width, H); U.uPixel.value.set(1 / S.w, 1 / S.h); sheet.scale.set(S.width * 1.8, 1, H * 2.1); dust.material.uniforms.uUnit.value = tall ? 0.8 : 1;
    const at = new Float32Array(COUNT * 3), when = new Float32Array(COUNT), rnd = new Float32Array(COUNT * 4), r = random(23), d = p.data;
    for (let i = 0, tries = 0; i < COUNT && tries < COUNT * 80; tries++) {
      const x = Math.floor(r() * S.w), y = Math.floor(r() * S.h), o = (y * S.w + x) * 4; if (d[o] < 128) continue;
      at[i * 3] = X(x); at[i * 3 + 1] = 0.02; at[i * 3 + 2] = Z(y); when[i] = d[o + 1] / 255; for (let j = 0; j < 4; j++) rnd[i * 4 + j] = r(); i++;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(at, 3)); g.setAttribute("aWhen", new THREE.BufferAttribute(when, 1)); g.setAttribute("aRnd", new THREE.BufferAttribute(rnd, 4)); dust.geometry.dispose(); dust.geometry = g;
    dot = { x: X(p.dot.x), z: Z(p.dot.y), size: p.dot.size * k }; const q = p.pill; corners = [[q.x, q.y], [q.x + q.w, q.y], [q.x, q.y + q.h], [q.x + q.w, q.y + q.h]].map(([x, y]) => new THREE.Vector3(X(x), 0, Z(y) + z));
  };
  const v = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3();
  return {
    group, stones, z,
    /** A few loose blocks of the worlds' plaster lie about: they give the ground its scale and shadows. */
    scatter(material) {
      const r = random(77); for (const [x, y, s] of [[-13.2, -5.6, 0.95], [-14.6, -3.9, 0.5], [-11.7, 6.9, 0.6], [12.9, -6.3, 0.62], [14.3, 4.6, 1.05], [12.7, 6.2, 0.45], [-6.2, -7.7, 0.36], [5.6, 7.9, 0.4], [-15.4, 2.6, 0.34], [15.2, -1.8, 0.36]]) {
        const m = new THREE.Mesh(new RoundedBoxGeometry(s, s, s, 2, s * 0.06), material); m.position.set(x, s / 2, y); m.rotation.y = r() * 1.5; m.castShadow = m.receiveShadow = true; stones.add(m);
      }
    },
    setLook(name) { const L = LOOK[name], U = sheet.material.uniforms; shared.uInk.value.set(L.ink); U.uAmount.value = L.amount; U.uGround.value = L.ground; },
    /** Takes the camera over from the last world. `shot`: { aim, az, el, d, sx, sy, far } as the stage has worked it out. */
    steer(shot, u, camera, cursor, w, h) {
      const k = clamp01(u - 3); if (!k) return; compose(w / h < 0.85); const g = clamp01(u - WORDS), t = Math.tan((camera.fov * Math.PI) / 360) * 2, H = (S.width * S.h) / S.w;
      const d = Math.max((S.width * S.fill * 1.18) / (t * (w / h)), (H * 0.92) / t) * (1 + 0.05 * smooth(0, 1, g)); // all of it fits; while it goes the camera still rises a little
      // a crane shot: first straight up, clear of the last world and already looking ahead to the words, then over them
      const flat = Math.cos(shot.el) * shot.d, az = cursor.ox * 0.025, away = Math.cos(ELEVATION) * d; from.set(shot.aim.x + Math.sin(shot.az) * flat, shot.aim.y + Math.sin(shot.el) * shot.d, shot.aim.z + Math.cos(shot.az) * flat);
      to.set(cursor.ox * 0.5, 0, z - cursor.oy * 0.3); shot.aim.lerp(to, 1 - (1 - k) ** 2.2); to.add(v.set(Math.sin(az) * away, Math.sin(ELEVATION) * d, Math.cos(az) * away));
      const a = (1 - k) ** 3, b = 3 * k * (1 - k) ** 2, c = 3 * k * k * (1 - k), e = k ** 3; v.set(from.x * (a + b) + to.x * (c + e), from.y * (a + b) + b * 21 + to.y * (c + e), from.z * (a + b) - b * 3 + (to.z + 15) * c + to.z * e).sub(shot.aim);
      shot.d = v.length(); shot.az = Math.atan2(v.x, v.z); shot.el = Math.asin(v.y / shot.d); shot.sx *= 1 - k; shot.sy *= 1 - k; shot.far = mix(shot.far, d - 18, k);
    },
    /** `calm` (reduced motion): the words only fade. */
    update(u, time, dt, camera, fog, bufferHeight, calm) {
      const on = u > 3.02; group.visible = on; if (!on) return; gone = clamp01(u - WORDS); const U = sheet.material.uniforms; compose(camera.aspect < 0.85);
      shared.uSeen.value = calm ? 1 - smooth(0.25, 0.75, gone) : 0.16 * smooth(3.25, 3.55, u) + 0.84 * smooth(3.5, 3.93, u); // barely there at first
      shared.uGone.value = calm ? 0 : gone; shared.uTime.value = time; shared.uFog.value.set(fog.near, fog.far); U.uBare.value = smooth(0.72, 1, gone);
      hover += (wantHover - hover) * (1 - Math.exp(-dt * 9)); U.uHover.value = hover; dust.visible = !calm && gone > 0 && gone < 1; dust.material.uniforms.uPx.value = (bufferHeight * camera.projectionMatrix.elements[5]) / 2;
      const still = camera.aspect >= 0.85; stones.visible = still;
    },
    hover(on) { wantHover = on ? 1 : 0; },
    /** The red cube ends the sentence, as its full stop. */
    thread(_, out) { compose(S ? S === TALL : false); out.p.set(dot.x, dot.size / 2, dot.z + z); out.size = dot.size; out.squash = 1; out.turn = 0; },
    /** Where the painted button is on the screen, 0..1 from the top left, and whether it can be used. */
    button(u, camera) {
      let l = 1, r = 0, t = 1, b = 0; if (!corners || u < 3.9 || u > 4.6) return null;
      for (const c of corners) { v.copy(c).project(camera); l = Math.min(l, v.x / 2 + 0.5); r = Math.max(r, v.x / 2 + 0.5); t = Math.min(t, 0.5 - v.y / 2); b = Math.max(b, 0.5 - v.y / 2); } return { l, t, w: r - l, h: b - t };
    },
    dispose() { sheet.material.uniforms.tInk.value?.dispose(); sheet.material.dispose(); dust.material.dispose(); },
  };
}
