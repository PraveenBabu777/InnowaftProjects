/* A section that fills the whole screen with its own picture (ServiceWorlds) can let the artwork
   background rest: it is out of sight, so its simulation and drawing stop until it shows again. */
export const backgroundCover = { on: false };
export function coverBackground(on) {
  if (backgroundCover.on === on) return;
  backgroundCover.on = on;
  if (!on) window.dispatchEvent(new Event("innowaft:redraw"));
}
