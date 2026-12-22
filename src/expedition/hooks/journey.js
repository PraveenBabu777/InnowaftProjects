/* Live state of the flight. A plain object on purpose: it changes every frame, and the render
   loop reads it directly, so nothing here ever causes a React render. */
export const journey = {
  c: 0, // where the scroll says the camera should be (see CameraPath.js)
  shown: 0, // where the camera is: follows c, softened
  cut: false, // true for one frame: jump there instead of flying
  veil: 0, // white-out while passing through cloud on a long jump
  fade: 0, // black → scene at the start
  lastActive: 0, // time of the last scroll or pointer move
  ready: false,
};
if (import.meta.env.DEV) window.__journey = journey; // for tuning views from the console
