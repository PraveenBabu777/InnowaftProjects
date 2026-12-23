import { ATMOSPHERE } from "./common";
/* The cloud sea: a real volume, ray-marched at reduced resolution against the terrain's depth,
   so clouds wrap around ridges and the camera can fly through them. */
export const CLOUD_FRAG = /* glsl */ `
precision highp float; precision highp sampler2D; precision highp sampler3D;
uniform sampler2D tDepth; uniform sampler3D uNoise;
uniform mat4 uInvProj, uCamWorld; uniform vec3 uCam; uniform float uCover, uPaperFrom;
in vec2 vUv; out vec4 outColor;
${ATMOSPHERE}
const float LOW = 0.7, HIGH = 3.5;

float density(vec3 p, bool fine) {
  float h = (p.y - LOW) / (HIGH - LOW);
  if (h < 0.0 || h > 1.0) return 0.0;
  vec3 q = p + vec3(uTime * 0.018, 0.0, uTime * 0.007);
  float big = texture(uNoise, vec3(q.xz * 0.021, 0.35 + uTime * 0.0006)).b;
  float s = texture(uNoise, vec3(q.x, q.y * 1.7, q.z) * 0.095).r;
  // a closed sea low down, thinning to loose towers and wisps above
  float need = mix(0.05, 1.05, smoothstep(0.34, 0.98, h - (big - 0.5) * 1.25 - uCover * 2.0));
  float d = (s - 0.5) * 1.5 + 0.5 - need; // billowing tops, not a flat lid
  // thin banks drifting along the walls, higher and sparser than the sea
  float bank = texture(uNoise, vec3(q.x * 0.16, q.y * 0.55, q.z * 0.16) + vec3(0.4, 0.1, uTime * 0.0010)).b;
  d = max(d, (bank - 0.50 - 0.42 * abs(h - 0.62)) * 0.75);
  if (fine && d > -0.12) {
    vec3 e = vec3(q.x, q.y * 1.3, q.z);
    d -= (1.0 - texture(uNoise, e * 0.43 + uTime * 0.002).g) * 0.26 + (1.0 - texture(uNoise, e * 1.37 - uTime * 0.003).g) * 0.07;
  }
  return clamp(d * 3.2, 0.0, 1.0);
}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

void main() {
  vec4 v = uInvProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 vd = v.xyz / v.w;
  vec3 rd = normalize(mat3(uCamWorld) * vd), ro = uCam;
  vec4 dv = uInvProj * vec4(vUv * 2.0 - 1.0, texture(tDepth, vUv).r * 2.0 - 1.0, 1.0);
  float scene = length(dv.xyz / dv.w);

  float a = (LOW - ro.y) / rd.y, b = (HIGH - ro.y) / rd.y;
  float far = mix(75.0, uPaperFrom + 2.0, step(0.5, uPaper)); // hero: no clouds beyond the summit
  float t0 = max(0.0, min(a, b)), t1 = min(min(max(a, b), scene), far);
  if (t1 <= t0) { outColor = vec4(0.0, 0.0, 0.0, 1.0); return; }

  float mu = dot(rd, uSun);
  float phase = 0.62 + 0.55 * pow(max(mu, 0.0), 6.0) + 0.9 * pow(max(mu, 0.0), 48.0);
  float t = t0, T = 1.0, meanT = 0.0, W = 0.0; vec3 L = vec3(0.0);
  float j = ign(gl_FragCoord.xy);
  t += (0.05 + t0 * 0.016) * j;
  for (int i = 0; i < STEPS; i++) {
    float dt = (0.055 + t * 0.017) * STRIDE;
    if (t > t1 || T < 0.015) break;
    vec3 p = ro + rd * t;
    float d = density(p, t < 30.0);
    if (d > 0.002) {
      d *= smoothstep(0.0, 0.22, scene - t); // soft where cloud meets rock
      float toSun = density(p + uSun * 0.20, false) + density(p + uSun * 0.55, false) * 1.2;
      float h = clamp((p.y - LOW) / (HIGH - LOW), 0.0, 1.0);
      float sun = exp(-toSun * 1.9) * 0.85 + 0.15 * exp(-toSun * 0.5);
      float powder = 1.0 - 0.45 * exp(-d * 5.0);
      vec3 c = uSunColor * sun * phase * powder * 0.30 + (uAmbient * 0.62 + uHorizon * 0.10) * (0.35 + 0.85 * h);
      float op = 1.0 - exp(-d * dt * 9.0);
      L += T * op * c; meanT += T * op * t; W += T * op; T *= 1.0 - op;
    }
    t += dt;
  }
  if (W > 1e-4) {
    // hero: vapour lit from every side by the white page; only its hollows stay grey
    float lum = dot(L, vec3(0.2126, 0.7152, 0.0722)) / W;
    L = mix(L, uSunColor * 0.36 * W * smoothstep(0.05, 0.85, lum + 0.22), 0.85 * uPaper);
    vec4 hz = haze(ro, rd, meanT / W);
    L = mix(L, hz.rgb * W, hz.a);
    float edge = smoothstep(far, far * 0.6, meanT / W); L *= edge; T = mix(1.0, T, edge);
  }
  outColor = vec4(L, T);
}`;

export const COMPOSITE_FRAG = /* glsl */ `
precision highp float; precision highp sampler2D;
uniform sampler2D tScene, tDepth, tCloud; uniform mat4 uInvProj;
uniform vec2 uCloudSize; uniform float uTime, uPaper, uNight, uVeil, uFade, uExposure, uAspect; uniform vec3 uVeilColor, uShade;
uniform vec4 uScrim; // direction.xy, strength, softness
#ifdef SMOKE
uniform sampler2D tSmoke; // the theme switch: this picture shows only where the smoke is
#endif
in vec2 vUv; out vec4 outColor;
float lin(vec2 uv) { vec4 v = uInvProj * vec4(0.0, 0.0, texture(tDepth, uv).r * 2.0 - 1.0, 1.0); return -v.z / v.w; }
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main() {
  float show = 1.0;
#ifdef SMOKE
  show = texture(tSmoke, vUv).a; if (show <= 0.0) discard;
#endif
  vec4 sc = texture(tScene, vUv); vec3 c = sc.rgb; float cover = sc.a; // cover < 1: the page shows through (hero only)
  // clouds are low resolution: gather neighbours at a similar depth, so ridges keep their edge
  float z = lin(vUv), W = 0.0; vec4 cl = vec4(0.0);
  vec2 base = floor(vUv * uCloudSize - 0.5);
  for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) {
    vec2 uv = (base + vec2(x, y) + 0.5) / uCloudSize; vec2 o = abs(vUv * uCloudSize - (base + vec2(x, y) + 0.5));
    float w = max(0.0, 1.0 - o.x * 0.5) * max(0.0, 1.0 - o.y * 0.5);
    w *= 1.0 / (0.02 + abs(z - lin(uv)) / z);
    cl += texture(tCloud, uv) * w; W += w;
  }
  cl /= W;
  // hero: clouds are half page, half vapour, so they keep their own soft shading on the white
  float body = mix(1.0, 0.90, uPaper);
  c = c * cl.a + cl.rgb * body; cover = mix(1.0, sc.a * cl.a + (1.0 - cl.a) * body, uPaper);
  cover *= 1.0 - uPaper * smoothstep(0.17, 0.03, vUv.y); // hero: clouds and the foot of the mountain melt into the page
  if (uPaper > 0.0) c /= max(mix(1.0, sc.a * cl.a + (1.0 - cl.a) * body, uPaper), 1e-3);
  c = mix(c, uVeilColor, uVeil); cover = mix(cover, 1.0, uVeil);

  // shade the side the words are on (they are real HTML above the canvas)
  vec2 q = (vUv - 0.5) * 2.0;
  float s = smoothstep(-uScrim.w - 0.3, 0.6, dot(q, uScrim.xy)) * uScrim.z;
  s = max(s, 0.72 * smoothstep(0.20, 0.02, vUv.y));
  s = max(s, 0.42 * smoothstep(0.84, 1.0, vUv.y));
  s *= 1.0 - uPaper;
  c = max(c, 1e-4); c = pow(c, vec3(1.0 - s)) * pow(c / (1.0 + 4.0 * c) * uShade, vec3(s)); // like a mountain's own shadow: detail stays, glare goes

  c = aces(c * uExposure);
  float g = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(g), c, 1.12);
  c *= 1.0 - (1.0 - uPaper) * 0.20 * dot(q * vec2(0.75, 0.6), q * vec2(0.75, 0.6));
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  // hero: a high-key print, white snow with grey shadows; by night the same in silver
  float k = dot(c, vec3(0.2126, 0.7152, 0.0722));
  vec3 print = vec3(mix(min(0.27 + 0.755 * k, 1.0), 0.05 + 0.70 * k, uNight));
  print *= mix(vec3(1.0), mix(vec3(0.965, 0.988, 1.012), vec3(1.0), smoothstep(0.72, 0.97, print.r)), 1.0 - uNight); // day: shadows on snow lean to blue
  c = mix(c, print, uPaper);
  c += (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.018;
  // premultiplied, like the canvas on the page
  outColor = vec4(clamp(c, 0.0, 1.0) * cover * uFade, cover * mix(1.0, uFade, uPaper)) * show;
}`;

/* clears the picture where the theme smoke is, before the other theme's picture is added */
export const ERASE_FRAG = /* glsl */ `
precision highp float; uniform sampler2D tSmoke; in vec2 vUv; out vec4 outColor;
void main() { outColor = vec4(0.0, 0.0, 0.0, texture(tSmoke, vUv).a); }`;

export const PLUME_VERT = /* glsl */ `
in vec4 aPeak; // summit x, y, z, length
out vec2 vP; out vec3 vWorld; out float vSeed;
void main() {
  vec3 wind = normalize(vec3(1.0, 0.10, -0.25));
  vec3 view = normalize(cameraPosition - aPeak.xyz);
  vec3 up = normalize(cross(view, wind)); if (up.y < 0.0) up = -up;
  vP = position.xy + 0.5; vSeed = aPeak.x;
  vWorld = aPeak.xyz + wind * (vP.x - 0.03) * aPeak.w + up * (vP.y - 0.36) * aPeak.w * 0.42;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;
export const PLUME_FRAG = /* glsl */ `
precision highp float; precision highp sampler3D;
uniform sampler3D uNoise;
in vec2 vP; in vec3 vWorld; in float vSeed; out vec4 outColor;
${ATMOSPHERE}
void main() {
  float x = clamp(vP.x, 0.0, 1.0), y = vP.y - 0.36 - 0.10 * x;
  float t = uTime * 0.05;
  float n = texture(uNoise, vec3(x * 0.55 - t, vP.y * 0.8, vSeed + t * 0.2)).b * 0.55 + texture(uNoise, vec3(x * 1.5 - t * 2.2, vP.y * 2.6, vSeed)).b * 0.45;
  float width = 0.05 + 0.34 * pow(x, 0.8);
  float a = smoothstep(width, 0.0, abs(y + (n - 0.5) * 0.35 * x));
  a *= smoothstep(0.40, 0.72, n + 0.22 * (1.0 - x)) * smoothstep(0.0, 0.05, x) * pow(1.0 - x, 1.4);
  vec3 toP = vWorld - cameraPosition; float dist = length(toP);
  vec3 c = uSunColor * 0.26 + uAmbient * 0.7;
  vec4 h = haze(cameraPosition, toP / dist, dist);
  outColor = vec4(mix(c, h.rgb, h.a), a * 0.62 * (1.0 - 0.6 * uPaper));
}`;
