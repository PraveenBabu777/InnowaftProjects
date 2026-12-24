/* What the objects are really made of. The Games world always shows it, in the bright colours of a toy (GAMES),
   and so does Business Software: grey concrete, black servers, blue light (SOFTWARE). In the others nothing of it is seen at rest: they keep the plaster or graphite of kit.js, and an object shows
   its material only while the cursor is on it (bloom.js; the surfaces: matter.js).
   `Build.as(name)` and `userData.ink` say which part is what; what is not named goes by its material.
   "red/fabric": that colour on another material than its own. */
import * as THREE from "three";
import { BLACK } from "./kit";
import { FULL, MATTER } from "./matter";

/* Muted, slightly greyed colours, as such things have in daylight: [colour, material]. */
const COLOURS = {
  // land and buildings
  stone: [0xb3a895, "stone"], moss: [0x757d50, "grass"], leaf: [0x5f6f43, "leaf"], trunk: [0x6e5846, "bark"], soil: [0x6f5a48, "soil"], cloud: [0xe2e5e7, "vapour"],
  castle: [0xb8a789, "ashlar"], roof: [0x96604f, "tile"], wood: [0x7b5d43, "wood"], timber: [0xb0926c, "wood"], arch: [0x9b9791, "stone"], step: [0xb6afa4, "stone"],
  brick: [0x9d6652, "brick"], sand: [0xc2b08f, "render"], teal: [0x6f8481, "render"], slate: [0x747f87, "render"], trim: [0xd8d2c6, "render"], pipe: [0xd8d2c6, "render"], window: [0x3b464d, "glass"],
  // materials
  steel: [0xb1b2b3, "metal"], copper: [0xb0805f, "metal"], gold: [0xb79a62, "metal"], rubber: [0x2d2d2f, "rubber"], hole: [0x373639, "rubber"], fabric: [0x5a5f66, "fabric"], leather: [0x7c5a43, "leather"], graphite: [0x4a4a4c, "plastic"],
  card: [0x2b333b, "none"], display: [0x15191e, "glass"], glass: [0x1b2126, "glass"], glow: [0xced9d9, "none"], dim: [0x75858a, "none"], mark: [0xdcd0b5, "none"], veil: [0xabbcbf, "none"], beam: [0xb5c3c5, "none"], line: [0x82949a, "none"], pale: [0xdcd8d0, "plastic"],
  // things
  blue: [0x566374, "plastic"], red: [0x964c40, "paint"], green: [0x627a5d, "paint"], yellow: [0xbb9853, "paint"], orange: [0xa67658, "paint"], violet: [0x706a7f, "plastic"], mint: [0x93bda5, "none"], amber: [0xbf9354, "ceramic"], white: [0xe8e4dc, "ceramic"], server: [0x424950, "paint"], drum: [0x627884, "paint"],
};
/* The Games world: sandstone, lawn, red roofs and glossy toys. What is not named here is as above. */
const GAMES = {
  stone: [0xcdb999, "sandstone"], step: [0xd0bd9e, "sandstone"], arch: [0xbfab8e, "sandstone"], castle: [0xd6c5a0, "masonry"], roof: [0xc9201f, "shingle"], window: [0x4a3423, "none"], frame: [0xe2560f, "satin"], wood: [0x8f4f1f, "wood"], timber: [0xc27a34, "wood"], brass: [0xc08a2c, "gilt"],
  moss: [0x568f1f, "turf"], leaf: [0x458c1a, "foliage"], leafLight: [0x65a824, "foliage"], leafDeep: [0x316d12, "foliage"], trunk: [0x7a4a2a, "bark"], soil: [0x5d3a22, "soil"], cloud: [0xf3f5f8, "vapour"],
  blue: [0x2a5c9e, "satin"], graphite: [0x29292b, "satin"], rubber: [0x232325, "rubber"], hole: [0x3a332b, "rubber"], display: [0x262627, "rubber"], steel: [0x66778a, "satin"],
  red: [0xd01a1c, "satin"], green: [0x35a04a, "satin"], yellow: [0xf2b010, "satin"], sky: [0x2f73d6, "satin"], orange: [0xec5f0c, "satin"], leather: [0x74401f, "leather"], gold: [0xe9a30c, "gilt"], box: [0xe8a70c, "satin"], shine: [0xffcf45, "none"], white: [0xf6f3ec, "satin"], trim: [0xe6dcc8, "fabric"],
  mint: [0x4fe3b4, "none"], mark: [0xe4e0d8, "none"], veil: [0xf4f6fa, "none"],
};
/* The Business Software world: concrete, painted office blocks, black racks, and light in blue and amber. */
const SOFTWARE = {
  stone: [0xb9b3aa, "concrete"], step: [0xdcc297, "sandstone"], trim: [0xb4afa7, "concrete"], window: [0x34383b, "none"], pipe: [0xd9a866, "satin"],
  brick: [0xb9613f, "concrete"], sand: [0xd9b878, "concrete"], teal: [0x4f8d90, "concrete"], slate: [0x74797f, "concrete"],
  moss: [0x7fa547, "concrete"], leaf: [0x5f9a2e, "foliage"], trunk: [0x7a4a2a, "bark"], soil: [0x5d3a22, "soil"], cloud: [0xf3f5f8, "vapour"],
  steel: [0xb9babb, "satin"], server: [0x232528, "rack"], core: [0x1b1c1f, "satin"], display: [0x0b131d, "glass"], rubber: [0x232325, "rubber"], hole: [0x37342f, "rubber"],
  drum: [0x1f62a8, "satin"], hub: [0x2f74b8, "satin"], gold: [0xc8921f, "gilt"], red: [0xdc1f18, "satin"], green: [0x2fa03a, "satin"], white: [0xfaf9f5, "none"],
  lime: [0x74b236, "satin"], yellow: [0xf2aa16, "satin"], orange: [0xee7a18, "satin"], flame: [0xe8571a, "satin"], frost: [0xe9dccb, "satin"],
  led: [0x4fc3f7, "led"], ember: [0xff8a1c, "led"], flare: [0xffc53d, "led"], mint: [0x5fe08a, "led"], amber: [0xffb02e, "led"], glow: [0xa9e2ff, "led"], dim: [0x4a86ab, "led"],
};
const OWN = [GAMES, SOFTWARE]; // by world
/** Worlds that show their colours all the time. */
export const isColoured = (world) => !!OWN[world];
/** The ground of each world has its own stone. */
const STONES = [0xb8ac98, 0xa3a5a4, 0xaaa6a1, 0xb5aa9b, 0xb3a895];
const BY_MATERIAL = { body: "stone", pale: "pale", mid: "soil", dark: "graphite", cloth: "fabric", metal: "steel", screen: "glass", gloss: "glass", line: "line", ink: "mark", soft: "line", onScreen: "glow", onScreenSoft: "dim", card: "card", glass: "veil", edge: "veil", halo: "beam" };

const cache = new Map(), linear = (hex) => { if (!cache.has(hex)) cache.set(hex, new THREE.Color(hex)); return cache.get(hex); };
/** Puts the colour into `out` and returns the number of the material. */
export function inkColour(out, name, world) {
  const [plain, other] = (name ?? "stone").split("/"), own = OWN[world]?.[plain], found = own ?? COLOURS[plain], matter = MATTER.indexOf(other ?? (found ?? COLOURS.stone)[1]);
  if (import.meta.env.DEV && (!found || matter < 0)) console.warn(`[colours] no colour or material "${name}"`);
  out.copy(linear(plain === "stone" && !own ? STONES[world] ?? COLOURS.stone[0] : (found ?? COLOURS.stone)[0])); return Math.max(0, matter) + (OWN[world] ? FULL : 0);
}
/** One part of a Build. Displays, rubber and holes keep their own material, unless `Build.as(name, true)`. */
export function partColour(out, [name, always], tone, world) {
  const own = always || tone > 0.55 ? null : tone <= BLACK ? "display" : tone < 0.35 ? "rubber" : "hole", matter = inkColour(out, own ?? name, world);
  out.multiplyScalar(own || tone < 0.35 ? 1 : 0.5 + 0.5 * tone); return matter;
}
/** Any other mesh: by its `userData.ink`, that of a parent, or its material. */
export function inkOf(mesh, M) {
  for (let o = mesh; o; o = o.parent) if (o.userData.ink) return o.userData.ink;
  return BY_MATERIAL[Object.keys(BY_MATERIAL).find((k) => M[k] === mesh.material)];
}
