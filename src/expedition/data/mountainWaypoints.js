/* THE JOURNEY. Edit this file to change the flight; nothing else needs to change.
 *
 * Units are kilometres. x = east, z = south, y = altitude. Bearings are degrees around a
 * mountain: 0 = east, 90 = south, 180 = west, 270 = north. The sun stands at bearing 22.
 *
 * Every stop is one portfolio section and one real summit (data/terrain.json, from the bake).
 * While its section is on screen the camera drifts slowly from `from` to `to`:
 *   bearing, dist   where the camera stands, seen from the summit
 *   y               camera altitude
 *   aim             altitude it looks at (the summit's own height if left out)
 *   look            [x, y, z] to look at instead of the summit
 * `fov`   lens, degrees, vertical
 * `shift` where the mountain sits in the frame: [x, y] in half-screens, + is right / up
 * `shade` darkening behind the words: [direction x, y, strength, softness]
 * `gold`  time of day, 0 = clear morning, 1 = last light
 * `cover` height of the cloud sea, about -0.1 to 0.1
 * `paper` 1 = no sky or far ranges: the mountain stands on the page colour, in front of the
 *         hero's grey headline (components/Hero). Left out = 0, a normal sky.
 * `via`   points flown through on the way to the NEXT stop: [x, y, z] (gaze follows the flight).
 *         The path is lifted automatically wherever it would come too close to the ground.
 */
export const CLEARANCE = 0.45; // km above the terrain the camera always keeps

export const STOPS = [
  {
    id: "summit", peak: "summit",
    from: { bearing: 97, dist: 11.2, y: 4.0, aim: 4.35 }, to: { bearing: 88, dist: 9.6, y: 4.1, aim: 4.45 },
    fov: 34, shift: [0.03, -0.2], shade: [-1, 0, 0, 0.12], gold: 0, cover: 0.11, paper: 1,
    via: [[3.8, 3.0, 16.4], [7.2, 2.5, 13.0]],
    mobile: { from: { bearing: 97, dist: 13.5, y: 4.0, aim: 4.1 }, to: { bearing: 90, dist: 12.6, y: 4.1, aim: 4.1 }, fov: 44, shift: [0, 0], shade: [0, -1, 0, 0.5], cover: 0 },
  },
  {
    id: "climb", peak: "climb",
    from: { bearing: 112, dist: 7.4, y: 3.9, aim: 3.7 }, to: { bearing: 68, dist: 6.4, y: 4.2, aim: 3.7 },
    fov: 36, shift: [-0.36, 0.04], shade: [1, 0, 1, 0.2], gold: 0.06, cover: 0.03,
    via: [[15.2, 3.5, 4.2], [14.8, 3.3, -1.0], [11.6, 3.8, -2.8]],
    mobile: { fov: 46, shift: [0, 0.4], shade: [0, -0.7, 0.95, 1.5] },
  },
  {
    id: "toolkit", peak: "toolkit",
    from: { bearing: 32, dist: 7.8, y: 4.6, aim: 3.9 }, to: { bearing: 72, dist: 6.6, y: 4.7, aim: 3.9 },
    fov: 37, shift: [0.38, 0.02], shade: [-1, 0, 1, 0.25], gold: 0.14, cover: 0,
    via: [[-0.4, 3.7, 2.6], [-3.2, 3.5, 4.0]],
    mobile: { fov: 47, shift: [0, 0.4], shade: [0, -0.7, 0.95, 1.5] },
  },
  {
    id: "expedition", peak: "expedition",
    from: { bearing: 62, dist: 8.4, y: 4.5, aim: 4.4 }, to: { bearing: 98, dist: 7.2, y: 4.6, aim: 4.4 },
    fov: 38, shift: [0.1, 0.3], shade: [0, -1, 1, 0.45], gold: 0.26, cover: 0,
    via: [[-14.8, 3.6, 4.0], [-16.6, 2.9, -1.0], [-15.4, 3.2, -4.8]],
    mobile: { fov: 47, shift: [0, 0.4], shade: [0, -0.7, 0.95, 1.5] },
  },
  {
    id: "achievements", peak: "achievements",
    from: { bearing: 116, dist: 7.2, y: 4.3, aim: 3.9 }, to: { bearing: 42, dist: 6.6, y: 4.7, aim: 3.9 },
    fov: 40, shift: [-0.42, 0.16], shade: [-0.75, -0.65, 1, 0.2], gold: 0.48, cover: 0.02,
    via: [[-3.0, 4.2, -11.0], [-3.2, 4.2, -15.6], [-1.6, 4.6, -20.4], [2.2, 5.2, -23.8]],
    mobile: { fov: 48, shift: [0, 0.4], shade: [0, -0.7, 0.95, 1.5] },
  },
  {
    // looks back over every mountain climbed on the way here
    id: "beyond", peak: "beyond",
    from: { bearing: 276, dist: 11.5, y: 5.7, look: [2.4, 3.9, -8] }, to: { bearing: 262, dist: 13, y: 6.3, look: [1.6, 3.9, -6] },
    fov: 40, shift: [0.22, -0.04], shade: [-1, 0, 0.8, 0.15], gold: 1, cover: 0.02,
    mobile: { fov: 52, shift: [0, 0.16], shade: [0, -0.8, 0.7, 0.5] },
  },
];
