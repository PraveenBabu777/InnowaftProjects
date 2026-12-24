/* A click on the leading red cube makes it burst into red pigment powder, like a high-speed photograph of one:
   a dense cloud thrown out in uneven plumes, thousands of fine grains, and crumbs of broken pigment. The air stops
   the fine powder almost at once and it hangs there; the crumbs fly on and fall. All of it comes down on whatever
   stands around, lies there as a dusting, and after a while blows together into the same cube again, wherever its
   path has taken it meanwhile: stage.js moves it on as always.
   Three things are drawn: clouds (soft sheets eaten away by grain), grains (points) and crumbs (small lit stones).
   What the powder lands on is read once per burst: the scene seen from above, as heights and object numbers
   (`survey`). So it meets tops and walls alike, and goes along with an object that moves. The finest dusting is part
   of the surfaces' own shaders (`coat`). With no powder about, the shaders change nothing. */
import * as THREE from "three";
import { clamp01, mix, random, smooth } from "./kit";

const REST = 5.4; // seconds from the burst until the powder starts to gather
const LIFT = 1.1, SPREAD = 1.1; // how long one grain takes back, and over how long they set off
const UNIT = 0.42, REACH = 4.1; // for a cube of UNIT the plumes reach this far; larger ones burst larger
const CELLS = 256; // the survey: cells along each side
const NEAR = { mouse: 14, touch: 26 }, STILL = 6; // px around the small moving cube that still count as on it; px the pointer may move in a click
const MOVES = 12; // powdered objects that can be off the place they had at the burst
const LOW = -1, HIGH = 40; // heights the survey can tell apart

/* The plumes, as the camera sees them: direction (right, up), length, width, share of the cloud, of the grains and of the crumbs. */
const PLUMES = [
  [-0.95, -0.12, 0.86, 0.26, 1.5, 1.5, 0.7], // broad, to the left
  [-0.12, 1.0, 0.62, 0.34, 1.4, 1.4, 0.5], // broad, up
  [-0.42, 0.9, 0.9, 0.14, 0.25, 0.7, 1.5], // crumbs, up left
  [0.68, 0.73, 0.88, 0.12, 0.6, 0.8, 0.2], // a wisp, up right
  [0.2, 0.98, 1.12, 0.07, 0.25, 0.7, 0.05], // a thin fine jet, up
  [0.96, 0.26, 0.92, 0.08, 0.3, 0.6, 0.5], // a narrow one, right
  [0.94, -0.3, 1.0, 0.13, 1.0, 1.0, 0.1], // smoke, right and down
  [0.55, -0.83, 0.88, 0.2, 1.2, 1.2, 0.3], // heavy, down right
  [-0.4, -0.9, 0.62, 0.3, 0.3, 0.8, 2.6], // most of the crumbs, down left
  [-0.9, 0.42, 0.72, 0.09, 0.3, 0.5, 0.2], // a small spike, left
];

/* ---- the dusting on the surfaces ---- */
const hash = `float pHash(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float pNoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.);
    return mix(mix(mix(pHash(i), pHash(i + e.yxx), f.x), mix(pHash(i + e.xyx), pHash(i + e.yyx), f.x), f.y), mix(mix(pHash(i + e.xxy), pHash(i + e.yxy), f.x), mix(pHash(i + e.xyy), pHash(i + e.yyy), f.x), f.y), f.z); }`;
const coat = `
  uniform sampler2D uTops, uDust; uniform vec3 uField, uPowderInk; uniform float uCoat; varying vec3 vPowderAt;
  ${hash}
  float powderHere(){
    if (uCoat <= 0.) return 0.; vec2 at = vec2(vPowderAt.x - uField.x, uField.y - vPowderAt.z) / uField.z + .5; if (min(at.x, at.y) < 0. || max(at.x, at.y) > 1.) return 0.;
    vec2 d = texture2D(uDust, at).rg; if (max(d.r, d.g) <= .002) return 0.;
    vec2 off = abs(vPowderAt.y - texture2D(uTops, at).rg); d *= 1. - smoothstep(.07, .2, off); vec3 face = cross(dFdx(vPowderAt), dFdy(vPowderAt)); d *= smoothstep(.45, .8, abs(face.y) / max(length(face), 1e-9)); // it lies on tops, not on walls
    float grain = pNoise(vPowderAt * 4.3) * .3 + pNoise(vPowderAt * 15.) * .3 + pHash(floor(vPowderAt * 38.)) * .4;
    return smoothstep(grain - .1, grain + .2, max(d.r, d.g) * 1.25 * uCoat - .06);
  }`;
const coatVertex = `#include <project_vertex>
  { vec4 at = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
      at = instanceMatrix * at;
    #endif
    at = modelMatrix * at; for (int i = 0; i < uMoves; i++) if (abs(aGrab - uMoveId[i]) < .5) at = uMoveBack[i] * at; // to where it was at the burst
    vPowderAt = at.xyz; }`;
const coatSurface = `{ float k = powderHere(); POWDER_ALPHA if (k > 0.) {
      float t = .72 + .5 * pHash(floor(vPowderAt * 31.) + 7.); diffuseColor.rgb = mix(diffuseColor.rgb, uPowderInk * t, k); roughnessFactor = mix(roughnessFactor, 1., k); metalnessFactor *= 1. - k; totalEmissiveRadiance = mix(totalEmissiveRadiance, uPowderInk * t * .12, k); } }
  #include <lights_physical_fragment>`;
const coatFlat = `diffuseColor.rgb = mix(diffuseColor.rgb, uPowderInk, powderHere());
  #include <alphamap_fragment>`;

/* ---- the survey ---- */
const surveyVertex = `attribute float aGrab; attribute vec2 aDue; uniform vec4 uClocks; uniform float uGap; varying float vY, vId;
  void main(){ vec4 p = vec4(position, 1.);
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
    #endif
    p = modelMatrix * p; vY = p.y; vId = aGrab; gl_Position = projectionMatrix * viewMatrix * p;
    float built = uClocks[int(clamp(floor(-modelMatrix[3].z / uGap + .5), 0., 3.))] - aDue.x; if (built < aDue.y * .6) gl_Position = vec4(2., 2., 2., 1.); } // not built yet`;
const surveyFragment = `varying float vY, vId;
  void main(){ float h = floor(clamp((vY - ${LOW.toFixed(1)}) / ${(HIGH - LOW).toFixed(1)}, 0., 1.) * 65535. + .5), id = floor(vId + .5);
    gl_FragColor = vec4(floor(h / 256.), mod(h, 256.), mod(id, 256.), floor(id / 256.) + (gl_FrontFacing ? 0. : 128.)) / 255.; }`;

/* ---- cloud and grains ---- */
const tones = `uniform vec3 uInk; vec3 pigment(float l){ // from the shadow of the cloud to its lit side: always the same red
    l = clamp(l, 0., 1.); return uInk * mix(.3, 1.2, smoothstep(0., .62, l)) + vec3(.42, .022, .02) * smoothstep(.55, 1., l); }`;
const cloudVertex = `attribute vec4 aPuff, aLook; varying vec2 vUv; varying vec4 vLook; varying vec2 vSpin; varying float vWide, vY; uniform vec3 uSun; uniform vec4 uHeart; varying float vSide; varying vec2 vPlane;
  #include <fog_pars_vertex>
  void main(){ vUv = position.xy; vLook = aLook; float c = cos(aLook.x), s = sin(aLook.x); vSpin = vec2(c, s); vWide = aPuff.w;
    vec2 o = position.xy * vec2(aLook.w, 1.) * aPuff.w; o = vec2(o.x * c - o.y * s, o.x * s + o.y * c);
    vec4 mvPosition = viewMatrix * vec4(aPuff.xyz, 1.); mvPosition.xy += o; gl_Position = projectionMatrix * mvPosition;
    vPlane = (mvPosition.xy - (viewMatrix * vec4(uHeart.xyz, 1.)).xy) / uHeart.w; vSide = dot(aPuff.xyz - uHeart.xyz, uSun) / uHeart.w; vY = (transpose(mat3(viewMatrix)) * vec3(o, 0.)).y + aPuff.y;
    #include <fog_vertex>
  }`;
const cloudFragment = `uniform sampler2D uNoise; uniform vec3 uSunSeen; uniform float uTime, uOpen; varying vec2 vUv; varying vec4 vLook; varying vec2 vSpin; varying float vWide, vY, vSide; varying vec2 vPlane; ${tones}
  float fold(vec2 p){ vec2 b = texture2D(uNoise, p * .23 + .37).rg - .5; return texture2D(uNoise, p * .3 + b * .16).r * .72 + texture2D(uNoise, p * .55 + b * .3).g * .28; } // billows all sheets agree on
  #include <fog_pars_fragment>
  void main(){
    float d = 1. - dot(vUv, vUv); if (d <= 0.) discard; vec2 at = vUv * vec2(vLook.w, 1.) * vWide, seed = vec2(vLook.y, fract(vLook.y * 7.13));
    vec2 bend = texture2D(uNoise, at * .11 + seed + uTime * .012).rg - .5;
    float big = texture2D(uNoise, at * .16 + seed.yx + bend * .22).r, fine = texture2D(uNoise, at * vec2(.2, .85) + seed + bend * .3).g, grain = texture2D(uNoise, at * .19 + seed * 3.).b;
    float thick = smoothstep(0., .75, d) * smoothstep(.16, .8, big * .75 + fine * .45) * 1.5 * vLook.z; // how much powder there is
    float a = smoothstep(grain * .85 - .02, grain * .85 + .2, thick) * smoothstep(.04, .24, thick); // thin powder is single grains, not a tint
    a *= .8 * smoothstep(0., .5, vY + .1); if (a < .004) discard;
    vec3 n = vec3(vUv.x * vSpin.x - vUv.y * vSpin.y, vUv.x * vSpin.y + vUv.y * vSpin.x, sqrt(d));
    vec2 q = vPlane / (.3 + .7 * uOpen); float f = fold(q), lit = (f - fold(q + normalize(uSunSeen.xy) * .09)) * 1.25; // which way the folds face
    float l = .5 + .2 * dot(n, uSunSeen) + vSide * .36 + lit + (f - .5) * .5 + (fine - .5) * .22 + (grain - .5) * .24;
    gl_FragColor = vec4(pigment(l), a);
    #include <fog_fragment>
  }`;
const grainVertex = `attribute vec2 aGrain; attribute float aSize; uniform float uPx, uSide; uniform vec3 uSun; uniform vec4 uHeart; varying float vTone, vSeed, vA;
  #include <fog_pars_vertex>
  void main(){ vec4 mvPosition = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;
    float px = aSize * uPx / -mvPosition.z, back = mvPosition.z < (viewMatrix * vec4(uHeart.xyz, 1.)).z ? 1. : 0.;
    if (aSize <= 0. || back != uSide) gl_Position = vec4(2., 2., 2., 1.); // half of them lie behind the cloud
    gl_PointSize = max(px, 1.5) + .5; vA = min(1., px / 1.5); vA *= sqrt(vA); vSeed = aGrain.y; vTone = aGrain.x + .22 * clamp(dot(position - uHeart.xyz, uSun) / uHeart.w, -1., 1.); gl_Position.z -= .0004 * gl_Position.w;
    #include <fog_vertex>
  }`;
const grainFragment = `varying float vTone, vSeed, vA; ${tones}
  #include <fog_pars_fragment>
  void main(){ vec2 p = gl_PointCoord * 2. - 1.; float t = atan(p.y, p.x) + vSeed * 40., r = .78 + .14 * sin(t * 2. + vSeed * 9.) + .1 * sin(t * 5. + vSeed * 23.); // no two alike, none round
    float a = (1. - smoothstep(r - .3, r + .05, length(p))) * vA; if (a < .02) discard;
    gl_FragColor = vec4(pigment(vTone - (p.x + p.y) * .16), a);
    #include <fog_fragment>
  }`;

/** Tileable noise: r clouds, g wisps, b grain. */
function noiseMap() {
  const N = 256, rnd = random(7), data = new Uint8Array(N * N * 4), f = [new Float32Array(N * N), new Float32Array(N * N)];
  [[4, 6], [16, 4]].forEach(([first, octaves], c) => {
    let amp = 0.5; for (let o = 0, n = first; o < octaves && n < N; o++, n *= 2, amp *= 0.55) {
      const g = Float32Array.from({ length: n * n }, rnd), s = n / N;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * s, v = y * s, i = u | 0, j = v | 0, a = smooth(0, 1, u - i), b = smooth(0, 1, v - j), i1 = (i + 1) % n, j1 = (j + 1) % n; f[c][y * N + x] += amp * (mix(mix(g[j * n + i], g[j * n + i1], a), mix(g[j1 * n + i], g[j1 * n + i1], a), b) - 0.5); }
    }
  });
  for (let i = 0; i < N * N; i++) { data[i * 4] = 255 * clamp01(0.5 + f[0][i] * 1.25); data[i * 4 + 1] = 255 * clamp01(0.5 + f[1][i] * 1.4); data[i * 4 + 2] = 255 * rnd(); data[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(data, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/** A crumb of pressed pigment: broken, not round. */
function crumb(seed) {
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, rnd = random(seed), v = new THREE.Vector3(), cuts = Array.from({ length: 9 }, () => [new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), 0.5 + rnd() * 0.4]), w = Array.from({ length: 6 }, () => rnd() * 6);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); for (const [n, d] of cuts) { const over = v.dot(n) - d; if (over > 0) v.addScaledVector(n, -over * 0.9); }
    v.multiplyScalar(1 + 0.1 * Math.sin(v.x * 7 + w[0]) * Math.sin(v.y * 8 + w[1]) + 0.08 * Math.sin(v.y * 15 + w[2]) * Math.sin(v.z * 14 + w[3]) + 0.05 * Math.sin(v.z * 27 + w[4]) * Math.sin(v.x * 25 + w[5])); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}

export function createPowder(gl, canvas, camera, scene, grab, cube, clocks, gap, low) {
  const ink = cube.material, id = cube.geometry.attributes.aGrab.array[0], self = grab.things[id];
  const GRAINS = low ? 12000 : 22000, CRUMBS = low ? 360 : 720, PUFFS = low ? 110 : 190, ALL = GRAINS + CRUMBS, KINDS = 3;
  const rnd = (a = 0, b = 1) => a + Math.random() * (b - a), bell = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;

  /* ---- shaders shared with the scene ---- */
  const tops = new THREE.DataTexture(new Uint16Array(CELLS * CELLS * 2), CELLS, CELLS, THREE.RGFormat, THREE.HalfFloatType), dust = new THREE.DataTexture(new Uint8Array(CELLS * CELLS * 2), CELLS, CELLS, THREE.RGFormat); dust.unpackAlignment = 1; dust.magFilter = dust.minFilter = THREE.LinearFilter; tops.needsUpdate = dust.needsUpdate = true;
  const surface = { uTops: { value: tops }, uDust: { value: dust }, uField: { value: new THREE.Vector3(0, 0, 1) }, uCoat: { value: 0 }, uPowderInk: { value: new THREE.Color() }, uMoves: { value: 0 }, uMoveId: { value: new Float32Array(MOVES) }, uMoveBack: { value: Array.from({ length: MOVES }, () => new THREE.Matrix4()) } };
  const plain = ink.onBeforeCompile, inkKey = ink.customProgramCacheKey(), crumbInk = ink.clone(), sheetInk = ink.clone(); for (const x of [crumbInk, sheetInk]) { x.onBeforeCompile = ink.onBeforeCompile; x.customProgramCacheKey = ink.customProgramCacheKey; x.roughness = 1; }
  crumbInk.onBeforeCompile = (s, r) => { // porous, and paler where it broke
    plain.call(crumbInk, s, r); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vCrumbAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvCrumbAt = position + float(gl_InstanceID) * 3.7;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vCrumbAt; ${hash}`).replace("#include <lights_physical_fragment>", `{ float n = pNoise(vCrumbAt * 3.4) * .5 + pNoise(vCrumbAt * 9.) * .5; diffuseColor.rgb *= .35 + 1.3 * n; vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); vec3 g = dFdx(n) * cross(dy, normal) + dFdy(n) * cross(normal, dx); float det = dot(dx, cross(dy, normal)); normal = normalize(abs(det) * normal - sign(det) * g * .16); }\n#include <lights_physical_fragment>`);
  }; crumbInk.customProgramCacheKey = () => `crumb ${inkKey}`;
  const seen = new Set([ink]);
  const patch = (x, floor) => {
    if (seen.has(x) || x.isShaderMaterial) return; seen.add(x); const before = x.onBeforeCompile, key = x.customProgramCacheKey();
    x.onBeforeCompile = (s, r) => {
      before.call(x, s, r); Object.assign(s.uniforms, surface);
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vPowderAt; uniform int uMoves; uniform float uMoveId[${MOVES}]; uniform mat4 uMoveBack[${MOVES}];`).replace("#include <project_vertex>", coatVertex);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${coat}`); s.fragmentShader = x.isMeshBasicMaterial ? s.fragmentShader.replace("#include <alphamap_fragment>", coatFlat) : s.fragmentShader.replace("#include <lights_physical_fragment>", coatSurface.replace("POWDER_ALPHA", floor ? "if (k <= 0.) discard; diffuseColor.a = k;" : ""));
    };
    x.customProgramCacheKey = () => `powder${floor ? " floor" : ""} ${key}`;
  };
  /** Lets powder lie on everything in a group. */
  const prepare = (group) => group.traverse((mesh) => { if (mesh.isMesh) patch(mesh.material); });

  // the cube comes together grain by grain; whole, its shader changes nothing
  const whole = { value: 1 };
  ink.onBeforeCompile = (s, r) => {
    plain.call(ink, s, r); s.uniforms.uWhole = whole; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vCubeAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvCubeAt = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uWhole; varying vec3 vCubeAt; ${hash}`).replace("#include <alphamap_fragment>", "if (uWhole < 1. && pNoise(vCubeAt * 5. + 9.) * .5 + pHash(floor(vCubeAt * 16.)) * .5 >= uWhole) discard;\n#include <alphamap_fragment>");
  };
  ink.customProgramCacheKey = () => `whole ${inkKey}`;

  /* ---- what is drawn ---- */
  // the floor itself is only shadow: a clear sheet on it takes the powder
  sheetInk.transparent = true; sheetInk.depthWrite = false; patch(sheetInk, true);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), sheetInk); sheet.receiveShadow = true; sheet.renderOrder = 20; sheet.position.y = 0.03; scene.add(sheet);

  const kinds = Array.from({ length: KINDS }, (_, i) => { const m = new THREE.InstancedMesh(crumb(11 + i), crumbInk, Math.ceil(CRUMBS / KINDS)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; for (let j = 0; j < m.count; j++) m.setColorAt(j, new THREE.Color().setScalar(rnd(0.3, 1))); scene.add(m); return m; });

  const noise = noiseMap(), shared = { uInk: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(-15, 34, 13).normalize() }, uSunSeen: { value: new THREE.Vector3() }, uHeart: { value: new THREE.Vector4(0, 0, 0, 1) }, uTime: { value: 0 }, uOpen: { value: 0 }, uPx: { value: 1 }, uNoise: { value: noise } };
  const shader = (vertexShader, fragmentShader, extra) => { const x = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog), fog: true, transparent: true, depthWrite: false, toneMapped: false }); Object.assign(x.uniforms, shared, extra); return x; };
  const puffs = new THREE.InstancedBufferGeometry(); puffs.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); puffs.setIndex([0, 1, 2, 0, 2, 3]); puffs.instanceCount = PUFFS;
  const aPuff = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4).setUsage(THREE.DynamicDrawUsage), aLook = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4).setUsage(THREE.DynamicDrawUsage); puffs.setAttribute("aPuff", aPuff); puffs.setAttribute("aLook", aLook);
  const cloud = new THREE.Mesh(puffs, shader(cloudVertex, cloudFragment)); cloud.frustumCulled = false; cloud.renderOrder = 31; scene.add(cloud);
  const speck = new THREE.BufferGeometry(), at = new Float32Array(ALL * 3), aAt = new THREE.BufferAttribute(at, 3).setUsage(THREE.DynamicDrawUsage), shown = new Float32Array(ALL), aSize = new THREE.BufferAttribute(shown, 1).setUsage(THREE.DynamicDrawUsage), aGrain = new THREE.BufferAttribute(new Float32Array(ALL * 2), 2);
  speck.setAttribute("position", aAt); speck.setAttribute("aSize", aSize); speck.setAttribute("aGrain", aGrain); speck.setDrawRange(0, GRAINS);
  const specks = [1, 0].map((side) => { const p = new THREE.Points(speck, shader(grainVertex, grainFragment, { uSide: { value: side } })); p.frustumCulled = false; p.renderOrder = side ? 30 : 32; scene.add(p); return p; });
  const drawn = [sheet, cloud, ...specks, ...kinds];

  /* ---- what is around: the scene from above, once whole, and once cut open just over the cube (for what stands under a roof) ---- */
  const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, HIGH - LOW + 2); eye.up.set(0, 0, -1);
  const plan = new THREE.WebGLRenderTarget(CELLS, CELLS, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  const surveyInk = new THREE.ShaderMaterial({ vertexShader: surveyVertex, fragmentShader: surveyFragment, side: THREE.DoubleSide, blending: THREE.NoBlending, toneMapped: false, uniforms: { uClocks: { value: clocks }, uGap: { value: gap } } });
  const under1 = new Float32Array(CELLS * CELLS), top = new Float32Array(CELLS * CELLS), whose1 = new Uint16Array(CELLS * CELLS), whoseTop = new Uint16Array(CELLS * CELLS), field = { x: 0, z: 0, size: 1, ready: false, turn: 0 }, first = new Map(), clear = new THREE.Color();
  const survey = async (centre, size, cut) => {
    const turn = ++field.turn, hidden = [], { background, overrideMaterial } = scene, alpha = gl.getClearAlpha(), auto = gl.shadowMap.autoUpdate, target = gl.getRenderTarget(); gl.getClearColor(clear);
    Object.assign(field, { x: centre.x, z: centre.z, size, ready: false }); first.clear(); surface.uField.value.set(centre.x, centre.z, size);
    scene.traverseVisible((o) => { if (o !== scene && (o === cube || drawn.includes(o) || ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && (!o.isMesh || !o.geometry.attributes.aGrab || o.material.transparent || o.material.isShaderMaterial)))) hidden.push(o); });
    hidden.forEach((o) => { o.visible = false; }); scene.background = null; scene.overrideMaterial = surveyInk; gl.shadowMap.autoUpdate = false; gl.setClearColor(0, 0); gl.setRenderTarget(plan);
    Object.assign(eye, { left: -size / 2, right: size / 2, top: size / 2, bottom: -size / 2 }); eye.updateProjectionMatrix(); const reads = [];
    try {
      for (const y of [HIGH, cut]) { eye.position.set(centre.x, y, centre.z); eye.lookAt(centre.x, y - 1, centre.z); eye.updateMatrixWorld(); gl.setRenderTarget(plan); gl.clear(); gl.render(scene, eye); reads.push(gl.readRenderTargetPixelsAsync(plan, 0, 0, CELLS, CELLS, new Uint8Array(CELLS * CELLS * 4))); }
    } finally { hidden.forEach((o) => { o.visible = true; }); scene.background = background; scene.overrideMaterial = overrideMaterial; gl.shadowMap.autoUpdate = auto; gl.setClearColor(clear, alpha); gl.setRenderTarget(target); }
    for (const t of grab.things) if (t && t !== self && Math.abs(t.root.matrixWorld.elements[14] - centre.z) < gap) { const f = grab.frame(t); if (Math.abs(f.determinant()) > 1e-9) first.set(t.id, f.clone().invert()); }
    let a, b; try { [a, b] = await Promise.all(reads); } catch { return; } if (turn !== field.turn) return; // no survey: the powder falls to the floor
    const height = (d, i) => Math.max(0, LOW + ((d[i] * 256 + d[i + 1]) / 65535) * (HIGH - LOW)), t = tops.image.data;
    for (let i = 0; i < CELLS * CELLS; i++) {
      const j = i * 4; top[i] = height(a, j); whoseTop[i] = a[j + 2] + (a[j + 3] & 127) * 256; const inside = b[j + 3] > 127; // cut through something solid
      under1[i] = inside ? top[i] : height(b, j); whose1[i] = inside ? whoseTop[i] : b[j + 2] + (b[j + 3] & 127) * 256; t[i * 2] = THREE.DataUtils.toHalfFloat(under1[i]); t[i * 2 + 1] = THREE.DataUtils.toHalfFloat(top[i]);
    }
    tops.needsUpdate = true; field.ready = true;
  };
  const cell = (x, z) => { const i = Math.floor(((x - field.x) / field.size + 0.5) * CELLS), j = Math.floor(((field.z - z) / field.size + 0.5) * CELLS); return i < 0 || j < 0 || i >= CELLS || j >= CELLS ? -1 : j * CELLS + i; };

  /* ---- the powder: grains first, crumbs after them ---- */
  const FLY = 0, LIES = 1, BACK = 2, HOME = 3;
  const speed = new Float32Array(ALL * 3), base = new Float32Array(ALL * 3), goal = new Float32Array(ALL * 3), drag = new Float32Array(ALL), fall = new Float32Array(ALL), wide = new Float32Array(ALL), wait = new Float32Array(ALL), age = new Float32Array(ALL), state = new Uint8Array(ALL), owner = new Uint16Array(ALL);
  const spin = new Float32Array(CRUMBS * 4), turnAt = new Float32Array(CRUMBS), stretch = new Float32Array(CRUMBS * 3), puff = Array.from({ length: PUFFS }, () => ({ at: new THREE.Vector3(), v: new THREE.Vector3() })), order = [...puff];
  let on = false, t = 0, began = null, home = REST, k = 1, reach = REACH, arrived = 0, dusty = false;
  const here = new THREE.Vector3(), heart = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), F = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), now = new THREE.Matrix4(), moved = new Map();
  const edge = () => Math.cbrt(cube.scale.x * cube.scale.y * cube.scale.z);

  const pop = () => {
    if (on) return; on = true; t = 0; began = null; home = REST; arrived = 0; dusty = false; moved.clear(); dust.image.data.fill(0); dust.needsUpdate = true; surface.uCoat.value = 1; surface.uMoves.value = 0;
    here.copy(cube.position); grab.carry(self, here); heart.copy(here); k = Math.min(3, Math.max(0.75, edge() / UNIT)); reach = REACH * Math.pow(k, 0.6);
    survey(here, reach * 4.2, here.y + 0.3 * edge()).catch(() => {});
    camera.matrixWorld.extractBasis(R, U, F); const flip = Math.random() < 0.5 ? -1 : 1, roll = rnd(-0.22, 0.22), room = clamp01(here.y / (reach * 0.8));
    const plumes = PLUMES.map(([x, y, long, width, cloudy, grainy, crumby]) => {
      const a = Math.atan2(y, x * flip) + roll + rnd(-0.1, 0.1); let up = Math.sin(a); if (up < 0) up *= mix(0.12, 1, room); // close to the ground it is thrown along it
      const dir = new THREE.Vector3().addScaledVector(R, Math.cos(a)).addScaledVector(U, up + 0.12).addScaledVector(F, bell() * 0.55); dir.normalize();
      return { dir, long: long * rnd(0.85, 1.12), width, cloudy, grainy, crumby, threads: Array.from({ length: 14 }, () => new THREE.Vector3(bell(), bell(), bell()).multiplyScalar(width * 1.25).add(dir)), angle: Math.atan2(dir.dot(U), dir.dot(R)) };
    });
    const pickBy = (key) => { const sum = plumes.reduce((a, p) => a + p[key], 0); return () => { let r = Math.random() * sum; for (const p of plumes) if ((r -= p[key]) <= 0) return p; return plumes[0]; }; }, grainy = pickBy("grainy"), crumby = pickBy("crumby"), cloudy = pickBy("cloudy"), e = edge() * 0.5;
    for (let i = 0; i < ALL; i++) {
      const j = i * 3, big = i >= GRAINS, c = i - GRAINS, x = big ? Math.pow(Math.random(), 5) : Math.pow(Math.random(), 5), p = (big ? crumby : grainy)(); let far;
      if (Math.random() < (big ? 0.22 : 0.17)) { v.set(bell(), bell() + 0.15, bell()).normalize(); if (v.y < 0) v.y *= mix(0.2, 1, room); far = reach * rnd(0.3, 1.45); } // some goes anywhere
      else { const th = p.threads[(Math.random() * p.threads.length) | 0]; v.set(bell(), bell(), bell()).multiplyScalar(p.width * (big ? 1.2 : rnd(0.15, 0.95))).add(th).normalize(); far = reach * p.long * (big ? rnd(0.35, 1.25) : Math.pow(Math.random(), 0.62) * 1.08); }
      wide[i] = (big ? mix(0.03, 0.19, x) : mix(0.02, 0.075, x)) * Math.pow(k, 0.5); drag[i] = big ? mix(3.4, 1.9, x) : mix(7, 3.6, x) * rnd(0.85, 1.15); fall[i] = big ? 9.5 : mix(0.75, 2.6, Math.sqrt(x)) * drag[i] * rnd(0.8, 1.25);
      const push = far * drag[i] * (big ? 0.85 : 1); for (let a = 0; a < 3; a++) { const o = rnd(-e, e); at[j + a] = here.getComponent(a) + o; speed[j + a] = v.getComponent(a) * push; } if (big) speed[j + 1] += 1.6;
      state[i] = FLY; age[i] = 0; wait[i] = rnd(0, SPREAD); owner[i] = 0; shown[i] = big ? 0 : wide[i]; aGrain.array[i * 2] = clamp01(0.55 + bell() * 0.4); aGrain.array[i * 2 + 1] = Math.random();
      const side = (Math.random() * 3) | 0; for (let a = 0; a < 3; a++) goal[j + a] = a === side ? (Math.random() < 0.5 ? -0.5 : 0.5) : rnd(-0.5, 0.5); // its place on the cube
      if (big) { v.set(bell(), bell(), bell()).normalize(); spin.set([v.x, v.y, v.z, rnd(3, 14)], c * 4); turnAt[c] = rnd(0, 6); stretch.set([rnd(0.7, 1.25), rnd(0.6, 1.05), rnd(0.7, 1.25)], c * 3); }
    }
    aGrain.needsUpdate = true;
    puff.forEach((o, i) => { // the heart of the cloud, and along each plume
      const core = i < PUFFS * 0.24, p = cloudy(), f = core ? rnd(0, 0.3) : Math.pow(Math.random(), 0.75);
      if (core) v.set(bell(), bell() * 0.8 + 0.15, bell()).normalize(); else v.set(bell(), bell(), bell()).multiplyScalar(p.width * 0.75).add(p.dir).normalize();
      o.far = reach * (core ? f : p.long * f); o.at.copy(here); o.drag = rnd(5, 7); o.v.copy(v).multiplyScalar(o.far * o.drag); o.angle = core ? rnd(0, 6.28) : p.angle + bell() * 0.25; o.aspect = core ? rnd(1, 1.25) : mix(1.25, 2, f); o.seed = Math.random();
      o.wide = reach * (core ? rnd(0.2, 0.31) : mix(0.21, 0.12, f) * (0.65 + p.width * 2.2)); o.thick = core ? rnd(0.8, 1.05) : mix(1.05, 0.34, f * f) * rnd(0.75, 1.1); o.life = rnd(1.5, 3.1) * (core ? 1.05 : 1); o.sink = rnd(0.15, 0.55);
    });
    shared.uHeart.value.set(here.x, here.y, here.z, reach); whole.value = 0; cube.layers.set(1); drawn.forEach((o) => { o.visible = true; }); // out of sight, and of the cursor's reach
    sheet.position.x = here.x; sheet.position.z = here.z; sheet.scale.set(field.size, 1, field.size);
  };

  const settle = (i, c, upper, x, y, z, onTop) => {
    const j = i * 3, whom = c < 0 ? 0 : (upper ? whoseTop : whose1)[c]; state[i] = LIES; owner[i] = first.has(whom) ? whom : 0; if (owner[i] && !moved.has(whom)) moved.set(whom, { still: true, by: new THREE.Matrix4() });
    base[j] = at[j] = x; base[j + 1] = at[j + 1] = y; base[j + 2] = at[j + 2] = z;
    if (!onTop || c < 0) return; const d = dust.image.data, cx = c % CELLS, cy = (c / CELLS) | 0, n = i >= GRAINS ? 1 : 2, amount = (low ? 13 : 7) * (i >= GRAINS ? 4 : 1); dusty = true; // it leaves dust around it
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const X = cx + a, Y = cy + b, far = a * a + b * b; if (X < 0 || Y < 0 || X >= CELLS || Y >= CELLS || far > n * n + 1) continue; const o = (Y * CELLS + X) * 2 + (upper ? 1 : 0); d[o] = Math.min(255, d[o] + amount / (1 + far * 0.7)); }
  };
  const fly = (i, dt, sink) => {
    const j = i * 3, big = i >= GRAINS, slow = Math.exp(-drag[i] * dt), x0 = at[j], y0 = at[j + 1], z0 = at[j + 2]; let vx = speed[j] * slow, vy = speed[j + 1] * slow - fall[i] * sink * ((1 - slow) / drag[i]), vz = speed[j + 2] * slow;
    let x = x0 + vx * dt, y = y0 + vy * dt, z = z0 + vz * dt;
    if (!big) { const a = 0.55 * dt * smooth(0.1, 0.8, t); x += a * Math.sin(y0 * 1.9 + z0 * 0.8 + t * 1.1); z += a * Math.sin(x0 * 1.7 + y0 * 0.9 - t * 0.9); y += a * 0.45 * Math.sin(x0 * 2.3 - z0 * 1.4 + t * 0.7); } // the air it stirred up
    const r = big ? wide[i] * 0.45 : 0.02; let c = -1, h = 0, upper = false;
    if (field.ready && (c = cell(x, z)) >= 0) { upper = top[c] > under1[c] && y0 >= top[c]; h = upper ? top[c] : under1[c]; }
    if (y <= h + r) {
      const c0 = c < 0 ? -1 : cell(x0, z0), h0 = c0 < 0 ? 0 : upper ? top[c0] : under1[c0];
      if (h > 0 && y0 < h0 - 0.02) { if (y <= r) { settle(i, -1, false, x, r, z, false); return; } } // it set off inside something: on through it
      else if (h - y > 0.14 + Math.max(0, -vy) * dt && h > h0 + 0.1) { // a wall
        if (Math.random() < (big ? 0.03 : t < 0.45 ? 0.1 : 0.3)) { settle(i, c, upper, x0, y0, z0, false); return; } vx *= -0.18; vz *= -0.18; x = x0; z = z0; y = Math.max(y, h0 + r);
      } else if (!big && t < 0.45 && Math.random() < 0.8) { y = h + r; vy *= -rnd(0.15, 0.6); vx *= 1.1; vz *= 1.1; // blown off again by the burst itself
      } else if (big && vy < -1.6) { y = h + r; vy *= -0.28; vx *= 0.5; vz *= 0.5; spin[(i - GRAINS) * 4 + 3] *= 0.5; } // crumbs bounce
      else { settle(i, c, upper, x, h + r, z, true); return; }
    }
    at[j] = x; at[j + 1] = y; at[j + 2] = z; speed[j] = vx; speed[j + 1] = vy; speed[j + 2] = vz;
  };

  const finish = () => { on = false; whole.value = 1; cube.layers.set(0); surface.uCoat.value = 0; surface.uMoves.value = 0; drawn.forEach((o) => { o.visible = false; }); };
  /** After the cube has been put in its place for this frame. `u`: the place on the flight. */
  const step = (dt, u) => {
    if (!on) return; t += dt; began ??= u; here.copy(cube.position); grab.carry(self, here);
    if (Math.abs(u - began) > 0.25) home = Math.min(home, t); // the camera is flying on: gather at once
    const dark = ink.emissiveIntensity > 0.3; shared.uInk.value.copy(ink.color).multiplyScalar(dark ? 0.66 : 1.5); shared.uInk.value.g *= dark ? 0.3 : 0.6; shared.uInk.value.b *= dark ? 0.4 : 0.7; /* the night red leans to orange once it is a cloud */ surface.uPowderInk.value.copy(shared.uInk.value).multiplyScalar(dark ? 0.85 : 0.72);
    for (const x of [crumbInk, sheetInk]) { x.emissive.copy(shared.uInk.value); x.emissiveIntensity = ink.emissiveIntensity * 0.4; } crumbInk.color.copy(shared.uInk.value); sheetInk.color.copy(surface.uPowderInk.value);
    shared.uTime.value = t; shared.uOpen.value = 1 - Math.exp(-t * 6.5) + t * 0.03; shared.uSunSeen.value.copy(shared.uSun.value).transformDirection(camera.matrixWorldInverse); shared.uPx.value = camera.projectionMatrix.elements[5] * 0.5 * gl.domElement.height;

    // objects with powder on them, where they are off the place they had at the burst
    let moves = 0; for (const [which, o] of moved) {
      const thing = grab.things[which]; now.copy(grab.frame(thing)); o.by.multiplyMatrices(now, first.get(which));
      if (thing.on) { grab.carry(thing, w.set(0, 0, 0)); m.identity(); for (let a = 0; a < 3; a++) { grab.carry(thing, v.set(+(a === 0), +(a === 1), +(a === 2))).sub(w); m.elements.set([v.x, v.y, v.z], a * 4); } m.setPosition(w); o.by.premultiply(m); }
      const E = o.by.elements; o.still = Math.abs(E[12]) + Math.abs(E[13]) + Math.abs(E[14]) + Math.abs(E[0] - 1) + Math.abs(E[5] - 1) + Math.abs(E[1]) + Math.abs(E[2]) + Math.abs(E[6]) < 1e-4 || Math.abs(o.by.determinant()) < 1e-6;
      if (!o.still && moves < MOVES) { surface.uMoveId.value[moves] = which; surface.uMoveBack.value[moves++].copy(o.by).invert(); }
    } surface.uMoves.value = moves;

    const sink = smooth(0.12, 0.7, t) * (1 + Math.max(0, t - 1.4) * 0.55), going = t - home; m.compose(here, cube.quaternion, cube.scale); const C = m.elements; let back = 0;
    for (let i = 0; i < ALL; i++) {
      const j = i * 3; let s = state[i]; if (s === HOME) { back++; continue; }
      if (s === FLY) fly(i, dt, i >= GRAINS ? 1 : sink); else if (s === LIES && owner[i]) { const o = moved.get(owner[i]); if (!o.still) { const E = o.by.elements, x = base[j], y = base[j + 1], z = base[j + 2]; at[j] = E[0] * x + E[4] * y + E[8] * z + E[12]; at[j + 1] = E[1] * x + E[5] * y + E[9] * z + E[13]; at[j + 2] = E[2] * x + E[6] * y + E[10] * z + E[14]; } }
      if (going > wait[i] && s !== BACK) { s = state[i] = BACK; age[i] = 0; base[j] = at[j]; base[j + 1] = at[j + 1]; base[j + 2] = at[j + 2]; }
      if (s !== BACK) { if (i < GRAINS) shown[i] = wide[i]; continue; }
      age[i] += dt; const f = Math.min(1, age[i] / LIFT), a = f * f * (3 - 2 * f), g = goal[j], g1 = goal[j + 1], g2 = goal[j + 2], swirl = Math.sin(f * Math.PI) * 0.5 * k, turn = i * 2.4 + f * 5; // lifted by a breath of air, and round into its place
      at[j] = mix(base[j], C[0] * g + C[4] * g1 + C[8] * g2 + C[12], a) + swirl * Math.cos(turn); at[j + 1] = mix(base[j + 1], C[1] * g + C[5] * g1 + C[9] * g2 + C[13], a) + swirl * (1.3 + 0.6 * Math.sin(i)); at[j + 2] = mix(base[j + 2], C[2] * g + C[6] * g1 + C[10] * g2 + C[14], a) + swirl * Math.sin(turn);
      shown[i] = wide[i] * (1 - 0.55 * a); if (f >= 1) { state[i] = HOME; shown[i] = 0; }
    }
    aAt.needsUpdate = aSize.needsUpdate = true; if (dusty) { dust.needsUpdate = true; dusty = false; } surface.uCoat.value = 1 - smooth(0, SPREAD + 0.2, going);

    for (let c = 0; c < CRUMBS; c++) {
      const i = GRAINS + c, j = i * 3, s = state[i], size = s === HOME ? 0 : wide[i] * (s === BACK ? 1 - 0.8 * smooth(0, 0.9, age[i] / LIFT) : 1), kind = kinds[c % KINDS]; if (s !== LIES) turnAt[c] += spin[c * 4 + 3] * dt * (s === BACK ? 0.5 : Math.exp(-t * 0.8));
      q.setFromAxisAngle(v.set(spin[c * 4], spin[c * 4 + 1], spin[c * 4 + 2]), turnAt[c]); kind.setMatrixAt((c / KINDS) | 0, now.compose(w.set(at[j], at[j + 1], at[j + 2]), q, s3.set(stretch[c * 3], stretch[c * 3 + 1], stretch[c * 3 + 2]).multiplyScalar(size)));
    } kinds.forEach((x) => { x.instanceMatrix.needsUpdate = true; });

    cloud.visible = t < 3.6; if (cloud.visible) {
      for (const o of puff) { const slow = Math.exp(-o.drag * dt); o.v.multiplyScalar(slow); o.at.addScaledVector(o.v, dt); o.at.y -= o.sink * dt * smooth(0.4, 1.6, t); o.deep = v.copy(o.at).applyMatrix4(camera.matrixWorldInverse).z; }
      order.sort((a, b) => a.deep - b.deep).forEach((o, i) => { const grown = 1 - Math.exp(-t * o.drag * 1.1); aPuff.array.set([o.at.x, o.at.y, o.at.z, o.wide * (0.12 + 0.88 * grown + 0.13 * t)], i * 4); aLook.array.set([o.angle, o.seed, o.thick * (1 - smooth(0.25, 1, t / o.life)) * (1 - smooth(0, 0.3, going)), o.aspect], i * 4); });
      aPuff.needsUpdate = aLook.needsUpdate = true;
    }

    arrived = back / ALL; if (arrived > 0.02) { cube.layers.set(0); whole.value = Math.min(0.999, smooth(0.02, 0.9, arrived)); } if (back === ALL) finish();
  };

  /* ---- a click, or a tap: pressed and let go on the cube without dragging it ---- */
  const press = { x: 0, y: 0, hit: false };
  const under = (e) => {
    if (grab.held === self) return true; const r = canvas.getBoundingClientRect(), hit = grab.pick(e.clientX, e.clientY); if (hit?.t === self) return true;
    v.copy(cube.position).project(camera); if (v.z > 1) return false; const px = Math.hypot(r.left + ((v.x + 1) / 2) * r.width - e.clientX, r.top + ((1 - v.y) / 2) * r.height - e.clientY);
    return px < (e.pointerType === "touch" ? NEAR.touch : NEAR.mouse) && !(hit && hit.d < camera.position.distanceTo(cube.position) - 0.5); // not through something in front of it
  };
  const down = (e) => { press.hit = !on && e.isPrimary && e.button === 0 && under(e); press.x = e.clientX; press.y = e.clientY; };
  const click = (e) => { if (press.hit && Math.hypot(e.clientX - press.x, e.clientY - press.y) < STILL) pop(); press.hit = false; };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("click", click);
  return {
    pop, step, prepare, get on() { return on; }, get time() { return t; },
    count: () => { const n = [0, 0, 0, 0]; state.forEach((s) => n[s]++); return { flying: n[0], lying: n[1], returning: n[2], home: n[3], onObjects: owner.reduce((a, o) => a + (o ? 1 : 0), 0), surveyed: field.ready }; },
    /** After the first drawing: everything is on the graphics card, the first survey included. */
    rest() { if (on) return; survey(cube.position, REACH * 4.2, cube.position.y + 0.1).catch(() => {}); finish(); },
    dispose() { field.turn++; canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("click", click); [tops, dust, noise, plan, surveyInk, crumbInk, sheetInk, cloud.material, ...specks.map((x) => x.material)].forEach((x) => x.dispose()); },
  };
}
