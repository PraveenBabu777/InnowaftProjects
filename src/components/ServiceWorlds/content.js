/* Every word of the services section. The screens, the screen-reader text and the no-WebGL version all use it.
   `world`: the half of a wide screen the 3D world stands in; its words stand in the other one. They take turns. */
export const services = [
  { id: "games", world: "right", title: ["Games"], text: "We develop games for various platforms including mobile, desktop, and web." },
  { id: "software", world: "left", title: ["Business", "Software"], text: "Enterprise software that streamlines operations and boosts productivity." },
  { id: "arvr", world: "right", title: ["AR / VR", "Experiences"], text: "Immersive augmented and virtual reality solutions for enhanced user experiences." },
  { id: "hybrid", world: "left", title: ["Hybrid", "Applications"], text: "We build mobile and desktop apps from one shared codebase." },
];
/* The line printed on the ground after the last service. `wide` / `tall`: how it breaks on wide and upright screens.
   Its full stop is the red cube. */
export const finale = {
  title: "These are the things we do — and many more.",
  wide: ["These are the things", "we do — and many more"],
  tall: ["These are", "the things we", "do — and", "many more"],
  text: "If you can imagine it, we can build it with you.",
  textTall: ["If you can imagine it,", "we can build it with you."],
  action: "Build with us",
  href: "mailto:contact@innowaft.com?subject=Build%20with%20us",
};
