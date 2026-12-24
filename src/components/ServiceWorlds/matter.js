/* The surfaces under the plaster: what each material of colours.js looks like close up. Everything is worked out in
   the shader from the place on the part (no pictures to load): changes of the base colour, roughness, metalness, and a
   fine relief that bends the light. Sizes are in units of the worlds; a detail that would be smaller than a
   pixel fades out before it can flicker. bloom.js lays the result over the plaster as far as the smoke has come. */
import * as THREE from "three";

/** The number of a material is its place in this list. */
export const MATTER = ["none", "stone", "ashlar", "brick", "render", "tile", "wood", "bark", "leaf", "grass", "soil", "metal", "paint", "plastic", "rubber", "fabric", "leather", "glass", "ceramic", "vapour",
  "sandstone", "masonry", "shingle", "foliage", "turf", "satin", "gilt",
  "concrete", "brickwork", // the second line: the Games world
  "cement", "rack", "led", // the third: the Business Software world
  "grit"]; // the fourth: the Hybrid Applications world
/** Added to the number: the colour is shown in full, not greyed like daylight does. */
export const FULL = 64;
const GRAINED = new Set(["wood", "metal"].map((k) => MATTER.indexOf(k))); // the grain runs along the part
const REACH = 16; // places are kept as shorts, up to so many units

const box = new THREE.Box3(), size = new THREE.Vector3(), centre = new THREE.Vector3(), scale = new THREE.Vector3(), v = new THREE.Vector3();
/** The place of every vertex on its own part, from the middle of its foot: it stays on the object however that moves. Last number: chance, one per part. */
export function grainOf(mesh, parts, kinds) {
  const p = mesh.geometry.attributes.position, out = new Int16Array(p.count * 4), put = (x) => Math.max(-1, Math.min(1, x / REACH)) * 32767; scale.setFromMatrixScale(mesh.matrixWorld);
  parts.forEach(([from, count], k) => {
    box.makeEmpty(); for (let i = from; i < from + count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).multiply(scale)); box.getSize(size); box.getCenter(centre); centre.y = box.min.y;
    const long = !GRAINED.has(kinds[k]) || (size.y >= size.x && size.y >= size.z) ? 1 : size.x > size.z ? 0 : 2, chance = ((k * 0.618 + mesh.id * 0.37) % 1) * 32767;
    for (let i = from; i < from + count; i++) { const at = v.fromBufferAttribute(p, i).multiply(scale).sub(centre).toArray(); if (long !== 1) [at[1], at[long]] = [at[long], at[1]]; out[i * 4] = put(at[0]); out[i * 4 + 1] = put(at[1]); out[i * 4 + 2] = put(at[2]); out[i * 4 + 3] = chance; }
  });
  return new THREE.BufferAttribute(out, 4, true);
}
export const grainVertex = `
  #ifdef USE_INSTANCING
    vGrain = vec4(position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)), fract(float(gl_InstanceID) * .618 + aGrab * .37));
  #else
    vGrain = vec4(aGrain.xyz * ${REACH.toFixed(1)}, aGrain.w);
  #endif`;

const is = (...names) => names.map((k) => `kind == ${MATTER.indexOf(k)}`).join(" || ");
/** Needs bloomHash and bloomNoise (bloom.js). */
export const matterGLSL = `
  struct Matter { vec3 colour; float rough, metal, high; vec3 glow; };
  float matterPx; vec3 matterAt; // how much of the surface one pixel covers; where chance begins for this part
  float shown(float f){ return 1. - smoothstep(.22, .62, f * matterPx); }
  float grain(vec3 p, float f){ float s = shown(f); return s > 0. ? (bloomNoise(p * f + matterAt) - .5) * s : 0.; } // about -.5 .. .5, f bumps per unit
  float grain(vec3 p, vec3 f, float finest){ float s = shown(finest); return s > 0. ? (bloomNoise(p * f + matterAt) - .5) * s : 0.; }
  /* Stones laid in courses. x: 1 on a stone, 0 in the joint; y: chance per stone */
  vec2 bond(vec2 q, vec2 s, float joint){
    float row = floor(q.y / s.y); q.x += s.x * (.5 * mod(row, 2.) + .13 * sin(row * 5.)); vec2 c = vec2(floor(q.x / s.x), row), f = (q / s - c) * s, d = min(f, s - f);
    float e = min(d.x, d.y), a = max(matterPx, .012); return vec2(mix(.72, smoothstep(joint * .5 - a * .5, joint * .5 + a, e), shown(1.6 / s.y)), bloomHash(vec3(c, 3.) + floor(matterAt)));
  }
  Matter matterOf(int number, vec3 c, vec3 p, vec3 n, float chance){
    int kind = number % 64; Matter m = Matter(c, .8, 0., 0., vec3(0.)); matterAt = chance * vec3(61., 47., 83.); n = abs(n);
    vec2 q = n.y > .7 ? p.xz : n.x > n.z ? p.zy : p.xy; // flat on the face
    float wide = grain(p, .9) + grain(p, 2.3) * .6; // weather: large, soft changes everything has outdoors
    if (${is("stone")}) {
      float mid = grain(p, 5.), fine = grain(p, 17.), pit = smoothstep(.27, .4, grain(p + 9., 12.));
      m.colour *= 1. + wide * .2 + mid * .13 + fine * .2; m.colour *= mix(vec3(1.), vec3(1.03, 1., .95), clamp(wide * 2. + .5, 0., 1.)); m.colour *= 1. - pit * .13;
      m.rough = .9 + mid * .1; m.high = mid * .008 + fine * .007 - pit * .007;
    } else if (${is("ashlar", "brick")}) {
      bool small = ${is("brick")}; vec2 b = bond(q, small ? vec2(.42, .155) : vec2(.62, .31), small ? .03 : .028); float mid = grain(p, 6.), fine = grain(p, 19.);
      m.colour *= 1. + (b.y - .5) * (small ? .34 : .2) + wide * .16 + mid * .14 + fine * .18; m.colour = mix(m.colour, m.colour * (small ? vec3(1.06, .95, .9) : vec3(.96, .98, 1.02)), b.y);
      m.colour = mix(small ? vec3(.45, .41, .36) * (1. + fine * .2) : c * .56, m.colour, b.x); m.rough = .92; m.high = b.x * .016 + mid * .008 + fine * .007;
    } else if (${is("render")}) {
      float mid = grain(p, 7.), fine = grain(p, 21.), rain = grain(p, vec3(5., .5, 5.), 5.) * (1. - n.y);
      m.colour *= 1. + wide * .13 + rain * .13 + mid * .07 + fine * .13; m.rough = .93; m.high = mid * .006 + fine * .009;
    } else if (${is("tile")}) {
      float row = p.y / .2, i = floor(row), f = row - i, k = 18., a = atan(p.z, p.x) / 6.2832 * k + .5 * mod(i, 2.), j = floor(a), w = abs(a - j - .5) * 2., one = bloomHash(vec3(j, i, chance * 9.)), arc = 6.2832 * length(p.xz) / k, near = shown(1.4 / max(arc, .02));
      m.colour *= 1. + ((one - .5) * .34 - smoothstep(.76, 1., w) * .28) * near + wide * .14 + grain(p, 15.) * .2; m.colour *= mix(.72, 1.04, smoothstep(0., .22, f));
      m.rough = .86; m.high = (1. - f) * .03 + (1. - w * w) * .014 * near;
    } else if (${is("wood")}) {
      vec3 w = p + vec3(grain(p, .8), 0., grain(p + 5., .8)) * .22; float ring = grain(w, vec3(9., .55, 9.), 9.), line = grain(w, vec3(26., 1.1, 26.), 22.), pore = smoothstep(.16, .4, grain(w + 3., vec3(34., 3.2, 34.), 26.));
      m.colour *= 1. + (chance - .5) * .14 + ring * .46 + line * .26 - pore * .22 + grain(p, 1.4) * .14; m.colour *= mix(vec3(1.), vec3(1.05, .99, .9), ring + .5); m.rough = .7 - ring * .14; m.high = ring * .008 + line * .008 - pore * .006;
    } else if (${is("bark")}) {
      float rib = grain(p, vec3(11., 2.2, 11.), 11.), fine = grain(p, 18.); m.colour *= 1. + rib * .6 + fine * .22; m.rough = .95; m.high = rib * .035 + fine * .01;
    } else if (${is("leaf")}) {
      float tuft = grain(p, 6.5), leaf = grain(p, 13.), tip = grain(p, 23.); m.colour *= 1. + wide * .3 + tuft * .5 + leaf * .55 + tip * .3;
      m.colour *= mix(vec3(.93, 1., .98), vec3(1.1, 1.02, .82), clamp(tuft + wide + .5, 0., 1.)); m.rough = .84; m.high = tuft * .07 + leaf * .045 + tip * .015;
    } else if (${is("grass")}) {
      float tuft = grain(p, 5.), blade = grain(p, vec3(22., 9., 22.), 20.), dry = smoothstep(-.1, .45, wide + tuft * .4); m.colour *= 1. + tuft * .3 + blade * .46; m.colour = mix(m.colour, m.colour * vec3(1.18, 1.03, .86), dry); m.rough = .95; m.high = tuft * .02 + blade * .022;
    } else if (${is("soil")}) {
      float clod = grain(p, 7.), fine = grain(p, 19.); m.colour *= 1. + wide * .2 + clod * .4 + fine * .34; m.rough = .97; m.high = clod * .026 + fine * .014;
    } else if (${is("metal")}) {
      float brush = grain(p, vec3(30., .8, 30.), 24.), smear = grain(p, 3.1) + wide * .5; m.colour *= 1. + smear * .1 + brush * .1; m.rough = clamp(.4 + smear * .16 + brush * .12, .2, .7); m.metal = .78; m.high = brush * .0016;
    } else if (${is("paint")}) {
      float smear = grain(p, 2.7) + wide * .6, fine = grain(p, 20.), worn = smoothstep(.3, .42, grain(p, 4.2) + grain(p, 15.) * .42); // rubbed thin in a few places, down to the primer
      m.colour *= 1. + smear * .1 + fine * .06; m.colour = mix(m.colour, mix(m.colour, vec3(dot(m.colour, vec3(.3, .6, .1)) * .8 + .1), .7), worn * .55); m.rough = .56 + smear * .12 + worn * .16; m.high = fine * .0025 - worn * .003;
    } else if (${is("plastic")}) {
      float smear = grain(p, 2.4) + wide * .5, fine = grain(p, 24.); m.colour *= 1. + smear * .13 + fine * .16; m.rough = .6 + smear * .2 + fine * .12; m.high = fine * .005;
    } else if (${is("rubber")}) {
      float dust = grain(p, 3.) + wide * .5, fine = grain(p, 22.); m.colour = m.colour * (1. + fine * .2) + max(0., dust) * .016; m.rough = .92; m.high = fine * .004;
    } else if (${is("fabric")}) {
      vec2 t = q * 15., i = floor(t), f = fract(t) - .5; float over = mod(i.x + i.y, 2.), near = shown(13.), thread = (over > .5 ? 1. - 4. * f.x * f.x : 1. - 4. * f.y * f.y) * near, slub = (over > .5 ? bloomHash(vec3(i.x, 1., 2.)) : bloomHash(vec3(i.y, 4., 5.))) - .5;
      m.colour *= 1. + (thread - .6 * near) * .24 + slub * .12 * near + wide * .12 + grain(p, 4.) * .1; m.rough = .98; m.high = thread * .009;
    } else if (${is("leather")}) {
      float fold = grain(p, 4.), pore = abs(grain(p, 14.)) * 2.; m.colour *= 1. + fold * .24 + wide * .2 - (.5 - pore) * .16 * shown(14.); m.rough = .62 + fold * .16; m.high = pore * .009;
    } else if (${is("glass")}) {
      float smear = grain(p, 1.7) + grain(p, vec3(7., 1.6, 3.), 7.) * .5; m.colour *= 1. + wide * .12; m.colour += max(0., smear) * .008; m.rough = .2 + max(0., smear) * .2;
    } else if (${is("ceramic")}) {
      float pool = grain(p, 2.6) + wide * .5, speck = smoothstep(.27, .36, grain(p, 16.)); m.colour *= 1. + pool * .1 - speck * .14; m.rough = .42 + pool * .1; m.high = grain(p, 5.) * .003;
    } else if (${is("vapour")}) {
      m.colour *= 1. + wide * .1 + grain(p, 5.) * .05; m.rough = 1.;
    } else if (${is("sandstone", "masonry")}) { // creased by hand, like clay
      bool wall = ${is("masonry")}; vec2 b = wall ? bond(q, vec2(.6, .33), .05) : vec2(1., .5); vec3 w = p + vec3(grain(p, 1.7), grain(p + 4., 1.7), grain(p + 8., 1.7)) * .7 + b.y * 3.;
      float mid = grain(w, 4.2), fine = grain(p, 15.), crease = (1. - smoothstep(0., .07, abs(grain(w, vec3(5., 7.5, 5.), 8.)))) * shown(9.), pit = smoothstep(.3, .42, grain(p + 9., 11.));
      m.colour *= 1. + wide * .14 + mid * .17 + fine * .15 - crease * .1 - pit * .08 + (b.y - .5) * (wall ? .13 : 0.); m.colour = mix(m.colour, m.colour * vec3(1.02, .985, .93), clamp(.5 + wide * 1.6, 0., 1.));
      m.colour = mix(c * vec3(.56, .5, .43), m.colour, b.x); m.rough = .88; m.high = (wall ? b.x * .034 : 0.) + mid * .03 + fine * .006 - crease * .016 - pit * .003;
    } else if (${is("shingle")}) {
      float row = p.y / .25, i = floor(row), f = row - i, k = 15., a = atan(p.z, p.x) / 6.2832 * k + .5 * mod(i, 2.) + bloomHash(vec3(i, 2., 5.)) * .4, j = floor(a), side = abs(a - j - .5) * 2., one = bloomHash(vec3(j, i, 7.)), gap = smoothstep(.8, .97, side) * shown(2.), lip = 1. - smoothstep(0., .16, f);
      m.colour *= 1. + (one - .5) * .26 + grain(p, 13.) * .16 + wide * .1; m.colour *= 1. - max(gap * .42, lip * .5); m.rough = .62; m.high = (1. - f) * .045 - gap * .02 + (one - .5) * .012 + grain(p, 9.) * .006;
    } else if (${is("foliage")}) {
      float tuft = grain(p, 2.6), vein = grain(p, vec3(15., 6., 15.), 15.); m.colour *= 1. + tuft * .34 + vein * .22; m.colour *= mix(vec3(.9, 1., .9), vec3(1.12, 1.02, .9), clamp(tuft + .5, 0., 1.)); m.rough = .6; m.high = vein * .012;
    } else if (${is("turf")}) {
      float tuft = grain(p, 3.4), blade = grain(p, vec3(19., 5., 19.), 19.); m.colour *= 1. + tuft * .3 + blade * .6; m.colour *= mix(vec3(.88, 1., .85), vec3(1.14, 1.03, .95), clamp(tuft + wide + .5, 0., 1.)); m.rough = .85; m.high = blade * .03;
    } else if (${is("satin")}) { // moulded, with a fine pebbled skin
      float skin = grain(p, 13.) + grain(p + 3., 22.) * .6; m.colour *= 1. + wide * .05 + skin * .06; m.rough = .43 + skin * .1; m.high = skin * .0045;
    } else if (${is("gilt")}) {
      float dent = grain(p, 5.); m.colour *= 1. + dent * .1; m.rough = .34 + dent * .12; m.metal = .35; m.high = dent * .006;
    } else if (${is("cement")}) { // cast smooth: soft clouds, fine sand, a few air holes
      float mid = grain(p, 4.5), fine = grain(p, 20.), pit = smoothstep(.33, .42, grain(p + 9., 13.)), sand = smoothstep(.2, .42, grain(p + 3., 24.));
      m.colour *= 1. + wide * .16 + mid * .1 + fine * .14 - sand * .12 - pit * .16; m.colour *= mix(vec3(1.), vec3(1.015, 1., .98), clamp(wide * 2. + .5, 0., 1.));
      m.rough = .82 + mid * .1; m.high = mid * .005 + fine * .004 - pit * .012;
    } else if (${is("rack")}) { // a black server: a perforated front and lid
      vec2 h = fract(q * 13.) - .5; float skin = grain(p, 22.), hole = (1. - smoothstep(.2, .34, length(h))) * shown(13.), field = smoothstep(-.05, .1, grain(vec3(floor(q * vec2(1.6, .5)), 1.), 1.) + .1);
      hole *= n.y > .7 ? 1. : field; m.colour *= 1. + wide * .1 + skin * .12 - hole * .7; m.rough = .46 + skin * .12 + hole * .3; m.high = skin * .002 - hole * .008;
    } else if (${is("led")}) { // gives light of its own
      m.rough = .5; m.colour = c * .4; m.glow = c * .7;
    }
    if (${is("concrete")}) { // cast, sandy, full of small dark and pale grains (AR / VR)
      float mid = grain(p, 4.5), fine = grain(p, 16.), sand = grain(p + 5., 22.), dark = smoothstep(.2, .32, grain(p + 9., 14.)), pale = smoothstep(.22, .34, grain(p + 17., 12.5)), pit = smoothstep(.34, .42, grain(p + 2., 11.));
      m.colour *= 1. + wide * .12 + mid * .1 + fine * .3 + sand * .34 - dark * .34 + pale * .2 - pit * .24; m.rough = .9; m.high = mid * .012 + fine * .014 + sand * .004 - pit * .014 - dark * .004;
    } else if (${is("brickwork")}) { // red bricks in pale mortar
      vec2 b = bond(q, vec2(.4, .17), .034); float mid = grain(p, 7.), fine = grain(p, 19.);
      m.colour *= 1. + (b.y - .5) * .42 + mid * .2 + fine * .24; m.colour = mix(vec3(.6, .5, .41) * (1. + fine * .2), m.colour, b.x); m.rough = .9; m.high = b.x * .022 + mid * .009 + fine * .008;
    }
    if (${is("grit")}) { // sand-coloured stone, cut smooth: full of small dark and pale grains, with fine pores
      float mid = grain(p, 4.), fine = grain(p, 13.), sand = grain(p + 5., 24.), dark = smoothstep(.17, .32, grain(p + 9., 25.)), pale = smoothstep(.2, .34, grain(p + 17., 21.)), pore = smoothstep(.3, .38, grain(p + 2., 14.));
      m.colour *= 1. + wide * .1 + mid * .12 + fine * .16 + sand * .34 - dark * .26 + pale * .18 - pore * .18; m.rough = .86; m.high = mid * .003 + fine * .004 - pore * .006 - dark * .003;
    }
    m.colour = clamp(mix(vec3(dot(m.colour, vec3(.2126, .7152, .0722))), m.colour, number < 64 ? .74 : 1.), 0., 1.); return m; // the light curve (kit.js) deepens colours: taken back here
  }`;
