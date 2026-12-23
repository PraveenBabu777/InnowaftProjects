/* Builds the book, its table and its studio light, and keeps them in the pose of bookState.js. */
import * as THREE from "three";
import { BLOCK_TOP, BOARD, COVER_H, COVER_W, LEAVES, PAGE_H, PULL, makeBlock, makeCase, makeLeaf } from "./bookGeometry";
import { PAGES, THEMED, drawEdges, drawEndpaper, drawJacket, drawJacketRelief, drawPage, drawPaperGrain, drawStone, loadFonts, pageReady } from "./pageArt";
import { printed, smokePrint } from "./pageSmoke";

/* Day and night: the same book, another room. Colours are the site's (theme.css). */
const LOOK = {
  light: { table: 0xf7f3f3, key: 3.1, keyColor: 0xffffff, fill: 1.25, rim: 0.3, env: 0.46, contact: 0.62, pool: 0, lift: 0x2a2828, haze: 0xfffafa, white: 1.45 },
  dark: { table: 0x2e2a2a, key: 2.7, keyColor: 0xffffff, fill: 0.95, rim: 1.1, env: 0.36, contact: 0.88, pool: 0.45, lift: 0x000000, haze: 0x121010, white: 0 },
};
const PAGE_ON = { front: (leaf) => leaf * 2 + 1, back: (leaf) => leaf * 2 + 2 }; // printed page numbers
const smooth = (v) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };

function studioEnvironment(gl) { // softboxes in a dim room: the highlights on cloth and paper
  const room = new THREE.Scene(); room.background = new THREE.Color(0.16, 0.16, 0.165);
  for (const [w, h, x, y, z, power] of [[7, 5, -3, 6, -3, 5], [2, 8, 8, 4, 1, 2.2], [9, 1.4, 0, 3, -9, 4], [6, 4, 2, 5, 8, 0.9]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); room.add(p);
  }
  const pmrem = new THREE.PMREMGenerator(gl), rt = pmrem.fromScene(room, 0.04); pmrem.dispose();
  room.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
  return rt;
}

/* Soft contact shadow on the table: what the sky cannot reach. Two soft rectangles, one under the
   pages and one under the opening cover (Evan Wallace's analytic box blur). */
const CONTACT = {
  vertexShader: "varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `varying vec2 p; uniform vec4 uA, uB; uniform vec2 uSoft; uniform float uDark, uPool, uHalf;
    vec2 erf(vec2 x){ vec2 s = sign(x), a = abs(x); x = 1. + (.278393 + (.230389 + .078108 * (a * a)) * a) * a; x *= x; return s - s / (x * x); }
    float box(vec4 r, float s){ vec2 x = erf((p.x - r.xy) / s) * .5, y = erf((p.y - vec2(-uHalf, uHalf)) / s) * .5; return (x.x - x.y) * (y.x - y.y); }
    void main(){ float a = max(box(uA, .05) * .75 + box(uA, .2) * .5, (box(uB, .03 + uB.w * .5) * .75 + box(uB, .2 + uB.w) * .5) * uB.z) * uDark;
      // the lamp makes a pool of light around the book; a tall window throws two faint bars across it
      vec2 q = p - vec2(-.35, .35); float pool = smoothstep(.9, 5.2, length(q * vec2(.82, 1.)));
      float d = dot(p, normalize(vec2(1., .42))) + 2.5, bars = (smoothstep(.55, .1, abs(d)) + smoothstep(.3, .04, abs(d - 1.05)) * .8) * smoothstep(-.6, 2.2, p.y);
      float shade = clamp(pool + .16 * (1. - bars) , 0., 1.) * uPool;
      gl_FragColor = vec4(0., 0., 0., 1. - (1. - min(.94, a)) * (1. - shade)); }`,
};

export function createBook(gl, { pageWidth, jacketWidth, shadowMap, lamps, onDrawn }) {
  const scene = new THREE.Scene(), trash = [];
  const own = (o) => (trash.push(o), o);
  const aniso = Math.min(12, gl.capabilities.getMaxAnisotropy());
  const texture = (canvas, { color = false, repeat } = {}) => {
    const t = own(new THREE.CanvasTexture(canvas)); t.anisotropy = aniso; if (color) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
    return t;
  };

  /* light */
  const env = own(studioEnvironment(gl)); scene.environment = env.texture;
  const keys = Array.from({ length: lamps }, (_, i) => { // lamps side by side act as one wide softbox: the shadow blurs with distance
    const o = ((i + 0.5) / lamps - 0.5) * 0.44, at = [-3.2 + o * 0.75, 5.3 + o * 0.2, -2.6 - o];
    const l = new THREE.DirectionalLight(0xffffff, 1); l.position.set(...at); l.castShadow = true; l.shadow.mapSize.set(shadowMap, shadowMap);
    Object.assign(l.shadow.camera, { left: -2.5, right: 2.5, top: 2.3, bottom: -2.3, near: 1, far: 12 }); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.009; l.shadow.radius = lamps > 2 ? 5 : 7; l.shadow.intensity = 0.92;
    scene.add(l, l.target); return l;
  });
  const fill = new THREE.DirectionalLight(0xffffff, 0.3); fill.position.set(1.5, 2.4, 7); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 1); rim.position.set(2.5, 1.5, -6); scene.add(rim);

  /* table */
  const stone = texture(drawStone(), { repeat: [7, 7] });
  const tableMat = own(new THREE.MeshStandardMaterial({ map: stone, roughness: 0.78, bumpMap: stone, bumpScale: 0.6 }));
  // by day the lit table is exactly the page's white, so the book lies on the page itself and only its shadow shows
  const tablePage = { uWhite: { value: 0 }, uPage: { value: new THREE.Color() } };
  tableMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, tablePage);
    sh.fragmentShader = `uniform float uWhite; uniform vec3 uPage;\n${sh.fragmentShader.replace("#include <tonemapping_fragment>", `#include <tonemapping_fragment>
      if (uWhite > 0.) { float gain = uWhite;
        #ifdef TONE_MAPPING
          gain /= max(toneMappingExposure, .01); // it does not wait for the lamps to come up
        #endif
        gl_FragColor.rgb = min(gl_FragColor.rgb * gain, uPage); }`)}`;
  };
  const table = new THREE.Mesh(own(new THREE.PlaneGeometry(44, 44)), tableMat); table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);
  scene.fog = new THREE.Fog(0, 9, 26);
  const contactMat = own(new THREE.ShaderMaterial({ ...CONTACT, transparent: true, depthWrite: false, uniforms: { uA: { value: new THREE.Vector4(-0.04, COVER_W, 0, 0) }, uB: { value: new THREE.Vector4() }, uDark: { value: 0.5 }, uPool: { value: 0.5 }, uHalf: { value: COVER_H / 2 } } }));
  const contact = new THREE.Mesh(own(new THREE.PlaneGeometry(44, 44)), contactMat); contact.rotation.x = -Math.PI / 2; contact.position.y = 0.002; contact.renderOrder = 1; scene.add(contact);

  /* hardcover */
  const jacket = own(new THREE.MeshPhysicalMaterial({ color: 0x161414, roughness: 0.68, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x575353) }));
  const lining = own(new THREE.MeshStandardMaterial({ color: 0x5a0404, roughness: 0.9 }));
  const rimMat = own(new THREE.MeshStandardMaterial({ color: 0x161414, roughness: 0.75 }));
  const shell = makeCase(); own(shell.geometry);
  const solid = (geometry, material) => { const m = new THREE.Mesh(geometry, material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  solid(shell.geometry, [jacket, lining, rimMat]);

  /* pages */
  const grain = texture(drawPaperGrain(), { repeat: [7, 10] });
  const paper = Array.from({ length: PAGES + 1 }, () => own(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, bumpMap: grain, bumpScale: 0.35 })));
  const smoke = paper.map((m, n) => n && smokePrint(m, n)); // page 0 does not exist
  const cut = own(new THREE.MeshStandardMaterial({ map: texture(drawEdges(), { color: true, repeat: [1, 1] }), roughness: 0.95 }));
  const edge = own(new THREE.MeshStandardMaterial({ color: 0x8a8484, roughness: 0.95 }));
  const block = makeBlock(); own(block.geometry);
  solid(block.geometry, [paper[PAGES], cut]);
  const leaves = Array.from({ length: LEAVES }, (_, i) => { const l = makeLeaf(i); own(l.geometry); solid(l.geometry, [paper[PAGE_ON.front(i)], paper[PAGE_ON.back(i)], edge]); return l; });
  // head and tail bands: the bit of woven silk at the ends of the spine
  const bandMat = own(new THREE.MeshStandardMaterial({ color: 0x950606, roughness: 0.6 })), bandGeo = own(new THREE.CylinderGeometry(0.011, 0.011, BLOCK_TOP - BOARD, 10));
  const bands = [-1, 1].map((z) => { const b = solid(bandGeo, bandMat); b.position.z = z * (PAGE_H / 2 + 0.004); return b; });

  /* ---- printed pages, drawn one at a time while nobody is waiting ---- */
  const prints = new Map(); // "4:dark" → texture
  const keyOf = (n, theme) => `${n}:${THEMED.has(n) ? theme : "any"}`;
  let look = "light", dead = false;
  const dress = () => { for (let n = 1; n <= PAGES; n++) { smoke[n].look(look); const t = prints.get(keyOf(n, look)), m = paper[n]; const had = !!m.map; m.map = t ?? null; m.color.set(t ? 0xffffff : look === "dark" && THEMED.has(n) ? 0x1e1b1b : THEMED.has(n) ? 0xffffff : 0x161414); if (had !== !!t) m.needsUpdate = true; } };
  const idle = () => new Promise((r) => ("requestIdleCallback" in window ? requestIdleCallback(r, { timeout: 400 }) : setTimeout(r, 30)));
  async function print(n, theme) {
    const k = keyOf(n, theme); if (prints.has(k)) return;
    const img = await pageReady(n).catch(() => null); if (dead || (!img && ![1, 4, 7].includes(n))) return;
    await idle(); if (dead || prints.has(k)) return;
    const t = texture(drawPage(n, theme, pageWidth, img), { color: true }); prints.set(k, t);
    gl.initTexture(t); t.image = { width: t.image.width, height: t.image.height }; // it lives on the graphics card now: let the canvas go
    if (k === keyOf(n, look)) { dress(); onDrawn(); }
  }
  async function printAll() {
    await loadFonts(); if (dead) return;
    jacket.map = texture(drawJacket(jacketWidth), { color: true }); jacket.color.set(0xffffff); jacket.bumpMap = texture(drawJacketRelief(jacketWidth / 2)); jacket.bumpScale = 1.6; jacket.needsUpdate = true;
    lining.map = texture(drawEndpaper(jacketWidth / 2), { color: true }); lining.color.set(0xffffff); lining.needsUpdate = true;
    onDrawn("cover");
    const first = look, other = first === "dark" ? "light" : "dark";
    for (let n = 1; n <= PAGES && !dead; n++) await print(n, first);
    for (const n of THEMED) if (!dead) await print(n, other);
  }

  /* ---- pose ---- */
  let last = "";
  function pose({ cover, turns: leafStates }) {
    const turns = leafStates.map((t) => t.p);
    const key = `${cover.toFixed(5)}|${turns.map((t) => t.toFixed(5))}`; if (key === last) return false; last = key;
    for (let n = 1; n <= PAGES; n++) smoke[n].set(printed(n, cover, turns)); // the content comes up as its page opens
    const at = shell.pose(cover), settle = smooth((cover - 0.35) / 0.65);
    block.pose(settle);
    for (const b of bands) { b.scale.y = 1 - 0.5 * settle; b.position.x = -0.004 - PULL * settle; b.position.y = BOARD + ((BLOCK_TOP - BOARD) / 2) * b.scale.y; } // they go down with the gutter
    leaves.forEach((l, i) => { // the page under a turning one is drawn up a little by the air
      const before = i ? turns[i - 1] : cover * 0.999, drag = before > 0 && before < 1 ? 0.022 * Math.sin(Math.PI * before) ** 2 : 0;
      l.pose(Math.max(turns[i], drag * (i || cover > 0.4 ? 1 : 0)), settle, at);
    });
    // the shadow of the cover on the table gathers as it comes down
    const end = at.hx + Math.cos(at.front) * COVER_W, height = Math.max(0, at.hy + Math.sin(at.front) * COVER_W) / COVER_W;
    contactMat.uniforms.uB.value.set(Math.min(end, -0.05), -0.02, end < -0.05 ? (1 - height) ** 2 : 0, height);
    return true;
  }
  function setLook(theme) {
    look = theme; const l = LOOK[theme];
    tableMat.color.set(l.table); tableMat.emissive.set(l.lift); tablePage.uWhite.value = l.white; tablePage.uPage.value.set(l.haze); scene.fog.color.set(l.haze); scene.background = scene.fog.color; scene.environmentIntensity = l.env;
    keys.forEach((k) => { k.color.set(l.keyColor); k.intensity = l.key / keys.length; }); fill.intensity = l.fill; rim.intensity = l.rim; contactMat.uniforms.uDark.value = l.contact; contactMat.uniforms.uPool.value = l.pool;
    dress();
  }
  return { scene, pose, setLook, printAll, get look() { return look; }, dispose() { dead = true; trash.forEach((o) => o.dispose()); keys.forEach((k) => k.dispose()); } };
}
