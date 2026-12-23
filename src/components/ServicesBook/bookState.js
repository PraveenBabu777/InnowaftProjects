/* The live position of the book. A plain object: the scroll timeline writes it and the 3D scene
   reads it, so nothing here causes a React render. */
export const book = {
  enter: 0, // 0 out of sight … 1 fully faded in
  cover: 0, // 0 closed … 1 open
  turns: [{ p: 0 }, { p: 0 }, { p: 0 }, { p: 0 }], // each leaf: 0 on the right … 1 on the left
  view: { az: 0, el: 1, w: 2, h: 2, x: 0, y: 0, z: 0 }, // camera: direction (rad), the area to fit, its centre
  shift: 0, // slides the picture up (phones: room for the caption), as a share of the height
};
const wakers = new Set();
export const onBookChange = (fn) => (wakers.add(fn), () => wakers.delete(fn));
export const wakeBook = () => wakers.forEach((fn) => fn());
if (import.meta.env.DEV) window.__book = { book, wake: wakeBook }; // for posing it from the console
