import { Color, Vector2, Vector3, Vector4 } from "three";
import info from "../../data/terrain.json";

/* One set of light and air, shared by reference between every material in the scene. */
export const air = {
  uSun: { value: new Vector3(1, 0.5, 0.3).normalize() },
  uSunColor: { value: new Color() }, uZenith: { value: new Color() }, uHorizon: { value: new Color() }, uAmbient: { value: new Color() },
  uSnowLight: { value: new Color() }, // light bounced between snowfields: keeps shadows on snow pale
  uSnowSun: { value: 0.47 }, // day: held below white so folds stay visible; moonlight needs no holding back
  uHaze: { value: 0.02 }, uTime: { value: 0 },
  uPaperFrom: { value: 12 },
  uPaper: { value: 0 }, // 1 = the hero: no sky, no far ranges, only the mountain on the page colour
};
export const view = { uCover: { value: 0 }, uScrim: { value: new Vector4(0, 0, 0, 1) }, uVeil: { value: 0 }, uFade: { value: 0 }, uExposure: { value: 1 }, uVeilColor: { value: new Color() }, uShade: { value: new Color() }, uCloudSize: { value: new Vector2() }, uNight: { value: 0 } };

/* 0 = day, 1 = night. Set by theme/expeditionTheme.js; everything below blends by it. */
export const night = { mix: 0 };

// linear light: morning → golden hour → last light
const KEYS = [
  { at: 0, elev: 33, sun: [3.3, 3.12, 2.85], zenith: [0.010, 0.040, 0.105], horizon: [0.20, 0.36, 0.53], ambient: [0.17, 0.30, 0.55], snow: [0.66, 0.72, 0.80], haze: 0.05, exposure: 0.86 },
  { at: 0.5, elev: 21, sun: [3.5, 2.75, 2.0], zenith: [0.014, 0.044, 0.11], horizon: [0.38, 0.42, 0.52], ambient: [0.19, 0.30, 0.58], snow: [0.60, 0.59, 0.67], haze: 0.056, exposure: 0.88 },
  { at: 1, elev: 9.5, sun: [4.3, 2.0, 0.85], zenith: [0.035, 0.075, 0.19], horizon: [0.95, 0.50, 0.32], ambient: [0.22, 0.25, 0.50], snow: [0.56, 0.45, 0.50], haze: 0.066, exposure: 0.84 },
];
// the same three hours by moonlight: neutral charcoal air, silver light from the same side of the sky
const NIGHT = [
  { at: 0, elev: 33, sun: [1.10, 1.19, 1.34], zenith: [0.0075, 0.0088, 0.0118], horizon: [0.021, 0.025, 0.033], ambient: [0.060, 0.070, 0.092], snow: [0.050, 0.058, 0.074], haze: 0.05, exposure: 0.95 },
  { at: 0.5, elev: 25, sun: [1.16, 1.22, 1.34], zenith: [0.0075, 0.0088, 0.0118], horizon: [0.023, 0.026, 0.034], ambient: [0.070, 0.080, 0.104], snow: [0.056, 0.064, 0.080], haze: 0.054, exposure: 0.95 },
  { at: 1, elev: 19, sun: [1.34, 1.36, 1.44], zenith: [0.008, 0.009, 0.012], horizon: [0.028, 0.030, 0.037], ambient: [0.084, 0.094, 0.118], snow: [0.066, 0.074, 0.090], haze: 0.058, exposure: 0.95 },
];
const az = (info.sunAzimuth * Math.PI) / 180;
const lerp = (p, q, t) => p + (q - p) * t;
let hour = 0;
export function setTimeOfDay(gold) {
  hour = gold;
  const i = gold < 0.5 ? 0 : 1, a = KEYS[i], b = KEYS[i + 1], t = Math.min(1, Math.max(0, (gold - a.at) / (b.at - a.at)));
  const na = NIGHT[i], nb = NIGHT[i + 1], n = night.mix;
  const at = (k) => lerp(lerp(a[k], b[k], t), lerp(na[k], nb[k], t), n);
  const channel = (k, c) => lerp(lerp(a[k][c], b[k][c], t), lerp(na[k][c], nb[k][c], t), n);
  const e = (at("elev") * Math.PI) / 180;
  air.uSun.value.set(Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e));
  for (const [u, k] of [["uSunColor", "sun"], ["uZenith", "zenith"], ["uHorizon", "horizon"], ["uAmbient", "ambient"], ["uSnowLight", "snow"]]) air[u].value.setRGB(channel(k, 0), channel(k, 1), channel(k, 2));
  air.uHaze.value = at("haze"); air.uSnowSun.value = lerp(0.47, 1, n);
  view.uExposure.value = at("exposure"); view.uNight.value = n;
  view.uShade.value.setRGB(lerp(0.24 + 0.10 * gold, 0.125, n), lerp(0.36 - 0.06 * gold, 0.135, n), lerp(0.56 - 0.10 * gold, 0.155, n));
  view.uVeilColor.value.copy(air.uHorizon.value).multiplyScalar(0.55).addScalar(lerp(0.5, 0.02, n)); // inside a cloud: white by day, charcoal by night
}
setTimeOfDay(0);
export const NIGHT_SCRIM = 0.28; // by night the shade behind the words reaches further: grey words need it over moonlit snow
/** Runs `draw` with the scene lit for the other theme, then puts the light back. */
export function inLight(mix, draw) {
  const was = night.mix, scrim = view.uScrim.value.w;
  night.mix = mix; setTimeOfDay(hour); view.uScrim.value.w = scrim + NIGHT_SCRIM * (mix - was);
  draw();
  night.mix = was; setTimeOfDay(hour); view.uScrim.value.w = scrim;
}
