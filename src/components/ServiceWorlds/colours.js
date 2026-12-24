/* The natural colours of the objects. At rest nothing of them is seen: the worlds keep the plaster or graphite
   of kit.js, and an object shows its colours only while the cursor is on it (bloom.js).
   `Build.as(name)` and `userData.ink` say which part has which colour; what is not named goes by its material. */
import * as THREE from "three";
import { BLACK } from "./kit";

const COLOURS = {
  // land and buildings
  stone: 0xc2ab88, moss: 0x86a45c, leaf: 0x6b9152, trunk: 0x80583a, soil: 0x8a6243, cloud: 0xa9cbe6,
  castle: 0xd1b07a, roof: 0xa3543f, wood: 0x8b5e3a, timber: 0xc09058, arch: 0x857aa8, step: 0xd6c6a8,
  brick: 0xb8694c, sand: 0xd9bd8c, teal: 0x4f9390, slate: 0x64809c, trim: 0xefe6d6, window: 0x35566e,
  // materials
  steel: 0xa9b4bf, copper: 0xc07a4a, gold: 0xcfa04a, rubber: 0x2b2e36, hole: 0x33363d, fabric: 0x4d5f78, leather: 0x9a6540, card: 0x24384f,
  display: 0x14243a, glass: 0x1b3350, glow: 0x8fe0ea, dim: 0x4d8aa0, mark: 0xf0d79a, veil: 0x7fd0dc, beam: 0x6fc4d6, line: 0x4fa3b5, pale: 0xe9e2d6,
  // things
  blue: 0x4a6d9c, red: 0xb3503f, green: 0x5d9562, yellow: 0xd3a94a, orange: 0xcb7a4a, violet: 0x8474ab, mint: 0x72cf9d, amber: 0xd29a4c, white: 0xf5f1ea, server: 0x3d506b, drum: 0x4682a6,
};
/** The ground of each world has its own stone. */
const STONES = [0xc9b088, 0x9fb0bd, 0xaeaab8, 0xc9b69e, 0xc2ab88];
const BY_MATERIAL = { body: "stone", pale: "pale", mid: "soil", dark: "rubber", cloth: "fabric", metal: "steel", screen: "glass", gloss: "glass", line: "line", ink: "mark", soft: "line", onScreen: "glow", onScreenSoft: "dim", card: "card", glass: "veil", edge: "veil", halo: "beam" };

const cache = new Map(), linear = (hex) => { if (!cache.has(hex)) cache.set(hex, new THREE.Color(hex)); return cache.get(hex); };
const named = (name, world) => { const hex = name === "stone" ? STONES[world] ?? COLOURS.stone : COLOURS[name]; if (import.meta.env.DEV && hex == null) console.warn(`[colours] no colour "${name}"`); return linear(hex ?? COLOURS.stone); };

/** One part of a Build. Displays, rubber and holes keep their own colour, unless `Build.as(name, true)`. */
export function partColour(out, [name, always], tone, world) {
  const own = always || tone > 0.55 ? null : tone <= BLACK ? "display" : tone < 0.35 ? "rubber" : "hole";
  return out.copy(named(own ?? name ?? "stone", world)).multiplyScalar(own || tone < 0.35 ? 1 : 0.5 + 0.5 * tone);
}
/** Any other mesh: by its `userData.ink`, that of a parent, or its material. */
export function inkOf(mesh, M) {
  for (let o = mesh; o; o = o.parent) if (o.userData.ink) return o.userData.ink;
  return BY_MATERIAL[Object.keys(BY_MATERIAL).find((k) => M[k] === mesh.material)];
}
export const inkColour = (out, name, world) => out.copy(named(name, world));
