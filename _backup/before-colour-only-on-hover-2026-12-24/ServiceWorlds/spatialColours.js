/* The colours of the AR / VR world, which it shows all the time (colours.js): warm speckled concrete, a white and
   black headset over a slate stage with blue light, orange measuring rings, dark panes with blue and teal marks,
   golden timber, red brick and fresh green. [colour, material]; "none" on unlit parts reads as light. */
export const SPATIAL = {
  // bases and buildings
  stone: [0xb3a491, "concrete"], step: [0xc4b59f, "concrete"], arch: [0xa69784, "concrete"], timber: [0xcf9238, "wood"], oak: [0xb27a40, "wood"], brick: [0xb14c33, "brickwork"],
  // green and sky
  moss: [0x688f24, "turf"], leaf: [0x467c1b, "foliage"], leafLight: [0x659b28, "foliage"], leafDeep: [0x2f6212, "foliage"], trunk: [0x74482b, "bark"], cloud: [0xf5f6f8, "vapour"],
  // devices
  pale: [0xf2efe9, "satin"], white: [0xf2efe9, "satin"], graphite: [0x26272b, "satin"], steel: [0x5b6472, "satin"], fabric: [0x37393d, "fabric"], rubber: [0x1c1d20, "rubber"], hole: [0x4a4138, "rubber"], glass: [0x07080a, "glass"], display: [0x07080a, "glass"], line: [0x6d7784, "none"],
  disc: [0x4d5a6e, "satin"], discTop: [0x8c9fbd, "satin"], core: [0x1f2631, "satin"],
  // light
  neon: [0x1e93ff, "none"], seam: [0xdcefff, "none"], seamBlue: [0x86c8ff, "none"], amber: [0xffc058, "none"], copper: [0xeaa548, "satin"], beam: [0xc9d2dc, "none"], mirror: [0xb9c6d3, "none"], veil: [0xd5dbe2, "none"], mark: [0xf4f6f8, "none"],
  orange: [0xf2680a, "satin"], gold: [0xe8b04a, "none"], teal: [0x17818c, "satin"],
  // panes
  navy: [0x06121b, "glass"], glow: [0xf3f8fb, "none"], bar: [0x37a9ff, "none"], dim: [0x7fb4cc, "none"], contour: [0x5fcbd8, "none"], dial: [0x2fd3bd, "none"], violet: [0xa27be0, "none"],
};
