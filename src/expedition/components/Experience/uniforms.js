import { Color, Vector2, Vector3, Vector4 } from "three";
import info from "../../data/terrain.json";

/* One set of light and air, shared by reference between every material in the scene. */
export const air = {
  uSun: { value: new Vector3(1, 0.5, 0.3).normalize() },
  uSunColor: { value: new Color() }, uZenith: { value: new Color() }, uHorizon: { value: new Color() }, uAmbient: { value: new Color() },
  uHaze: { value: 0.02 }, uTime: { value: 0 },
};
export const view = { uCover: { value: 0 }, uScrim: { value: new Vector4(0, 0, 0, 1) }, uVeil: { value: 0 }, uFade: { value: 0 }, uExposure: { value: 1 }, uVeilColor: { value: new Color() }, uShade: { value: new Color() }, uCloudSize: { value: new Vector2() } };

// linear light: morning → golden hour → last light
const KEYS = [
  { at: 0, elev: 33, sun: [3.3, 3.12, 2.85], zenith: [0.010, 0.040, 0.105], horizon: [0.20, 0.36, 0.53], ambient: [0.17, 0.30, 0.55], haze: 0.05, exposure: 0.86 },
  { at: 0.5, elev: 21, sun: [3.5, 2.75, 2.0], zenith: [0.014, 0.044, 0.11], horizon: [0.38, 0.42, 0.52], ambient: [0.19, 0.30, 0.58], haze: 0.056, exposure: 0.88 },
  { at: 1, elev: 9.5, sun: [4.3, 2.0, 0.85], zenith: [0.035, 0.075, 0.19], horizon: [0.95, 0.50, 0.32], ambient: [0.22, 0.25, 0.50], haze: 0.066, exposure: 0.84 },
];
const az = (info.sunAzimuth * Math.PI) / 180;
export function setTimeOfDay(gold) {
  const i = gold < 0.5 ? 0 : 1, a = KEYS[i], b = KEYS[i + 1], t = Math.min(1, Math.max(0, (gold - a.at) / (b.at - a.at)));
  const mix = (p, q) => p + (q - p) * t;
  const e = (mix(a.elev, b.elev) * Math.PI) / 180;
  air.uSun.value.set(Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e));
  for (const [u, k] of [["uSunColor", "sun"], ["uZenith", "zenith"], ["uHorizon", "horizon"], ["uAmbient", "ambient"]]) air[u].value.setRGB(mix(a[k][0], b[k][0]), mix(a[k][1], b[k][1]), mix(a[k][2], b[k][2]));
  air.uHaze.value = mix(a.haze, b.haze);
  view.uExposure.value = mix(a.exposure, b.exposure);
  view.uShade.value.setRGB(0.24 + 0.10 * gold, 0.36 - 0.06 * gold, 0.56 - 0.10 * gold);
  view.uVeilColor.value.copy(air.uHorizon.value).multiplyScalar(0.55).addScalar(0.5);
}
setTimeOfDay(0);
