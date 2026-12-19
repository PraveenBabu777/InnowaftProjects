/* The background's cursor-reveal, shared with the hero text layers.
 *
 * FluidBackground renders how much of the artwork is revealed (0..1) into a small,
 * low-resolution map of the screen (only while it matters: Dark mode, hero in view)
 * and puts it on `canvas`. The text layers (FluidTextLayer) upload it as a texture and
 * darken their letters wherever the light artwork shows through behind them, so the
 * text stays readable on the revealed texture.
 * Rows are stored bottom-up (WebGL readPixels order): sample with y = 1 − screenY / height.
 */
export const revealShare = { canvas: null, version: 0, on: false };
