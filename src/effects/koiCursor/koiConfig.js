/* =============================================================================
 * KOI CURSOR: tuning
 *
 * A sculpted pearl-white koi (after the owner's reference image) lives under an
 * invisible water surface that is the page itself. The first mouse movement makes
 * it swim up and break the surface; it then swims after the pointer as the cursor;
 * when the pointer rests it slows, turns down and dives, leaving ripples.
 *
 * Units: CSS pixels. The water surface is the plane z = 0, +z points at the viewer.
 * ========================================================================== */
export const KOI = {
  /* size */
  bodyLength: (w) => (w < 600 ? Math.max(78, w * 0.22) : Math.max(110, Math.min(165, w * 0.1))), // px, snout → base of the tail plume (phones: ~82 px)
  plume: 0.95, // tail plume length, in body lengths (total fish ≈ 1.95 body lengths)

  /* swimming */
  surfaceZ: 11, // px, spine height above the water line while swimming (the whole back is out)
  diveDepth: 150, // px, how deep the fish goes when it dives
  maxSpeed: 1500, // px/s, top speed on very fast mouse movement
  cruiseSpeed: 300, // px/s, top speed on slow mouse movement
  speedGain: 1.25, // extra top speed per px/s of pointer speed
  arrive: 6, // 1/s, how hard the fish closes the gap (speed ≈ gap × this)
  accel: 1600, // px/s², speeding up
  decel: 1500, // px/s², slowing down
  turnRate: 3.4, // rad/s, slowest turning (when nearly still)
  turnPerSpeed: 1 / 110, // extra rad/s of turning per px/s of speed
  hotspotRadius: 5, // px, inside this the snout is "on" the pointer

  /* states */
  idleBeforeDive: 1.7, // s without pointer movement before the fish dives
  emergeSpeed: 240, // px/s, forward speed while coming up
  emergeStart: 1.55, // body lengths behind the pointer where it starts rising (when far away)
  riseRate: 0.62, // vertical px per forward px while rising / diving (≈ 32° climb)
  diveSpeed: 150, // px/s, forward speed while diving away
  diveTurn: 0.55, // rad/s, gentle curve while diving

  /* body wave */
  beatIdle: 0.55, // Hz, tail beat when hovering
  beatPerSpeed: 1 / 170, // extra Hz per px/s
  beatMax: 4.2, // Hz
  waveIdle: 0.028, // body lengths, tail swing when hovering
  wavePerSpeed: 1 / 26000, // extra swing per px/s
  waveMax: 0.085,

  /* water */
  ripple: {
    max: 32, // simultaneous ripples
    speed: 95, // px/s, ring growth
    life: 2.6, // s
    wakeEvery: 0.32, // s, small wake rings at the head while swimming fast
  },
  waterTint: [0.62, 0.72, 0.76], // colour things fade towards under water
  clarity: 15, // px, the fish fades by e every this many px of depth

  /* look */
  shadow: { offset: [6, -9], blur: 2.2, opacity: 0.3, opacityDark: 0.45 }, // short, tight contact shadow
  colors: {
    pearl: "#f5f0e6",
    pearlShade: "#e9e1d3",
    vermilion: "#ec140c",
    red: "#d40f0a",
    crimson: "#7a0508",
  },

  /* pointer targets where the system cursor stays visible (text carets, links, buttons) */
  keepCursorOn: "a, button, input, textarea, select, label, summary, [role='button'], [contenteditable='true']",
};
