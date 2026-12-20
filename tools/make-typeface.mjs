/* Converts the Home headline's font (Montserrat Black, OFL, from @fontsource/montserrat)
 * into the typeface JSON that three.js's Font class reads, for the 3D bronze headline
 * (src/components/HomeScreen/BronzeHeadline.jsx). Keeps Latin letters, digits and common
 * punctuation. Letter positions (kerning, line breaks) are not stored: the component
 * reads them from the browser's own layout of the HTML headline.
 * Run: node tools/make-typeface.mjs */
import fs from "node:fs";
import opentype from "opentype.js";

const SRC = "node_modules/@fontsource/montserrat/files/montserrat-latin-900-normal.woff";
const OUT = "src/components/HomeScreen/montserrat-black.typeface.json";
const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,'’!?-&:;";

const buf = fs.readFileSync(SRC);
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const r = (v) => Math.round(v);
const glyphs = {};
for (const ch of CHARS) {
  const g = font.charToGlyph(ch);
  let o = "";
  for (const c of g.path.commands) {
    if (c.type === "M") o += `m ${r(c.x)} ${r(c.y)} `;
    else if (c.type === "L") o += `l ${r(c.x)} ${r(c.y)} `;
    else if (c.type === "Q") o += `q ${r(c.x)} ${r(c.y)} ${r(c.x1)} ${r(c.y1)} `;
    else if (c.type === "C") o += `b ${r(c.x)} ${r(c.y)} ${r(c.x1)} ${r(c.y1)} ${r(c.x2)} ${r(c.y2)} `;
  }
  const bb = g.getBoundingBox();
  glyphs[ch] = { ha: r(g.advanceWidth), x_min: r(bb.x1), x_max: r(bb.x2), o: o.trim() };
}
const h = font.tables.head, post = font.tables.post;
const json = {
  glyphs,
  familyName: "Montserrat Black",
  ascender: font.ascender,
  descender: font.descender,
  underlinePosition: post.underlinePosition,
  underlineThickness: post.underlineThickness,
  boundingBox: { xMin: h.xMin, yMin: h.yMin, xMax: h.xMax, yMax: h.yMax },
  resolution: font.unitsPerEm,
  capHeight: font.tables.os2?.sCapHeight,
  original_font_information: { license: "SIL Open Font License 1.1", source: "Montserrat (Julieta Ulanovsky et al.), via @fontsource/montserrat" },
};
fs.writeFileSync(OUT, JSON.stringify(json));
console.log("wrote", OUT, (fs.statSync(OUT).size / 1024).toFixed(1) + " KB");
