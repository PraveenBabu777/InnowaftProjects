// Converts the handwritten words (Rustic Roadway) into SVG outline paths, one per glyph, at the
// page's 250px font size (1 unit = 1px at 250px), plus the pen path of every stroke. Output:
//   "Design’s" (home screen)      src/components/HomeScreen/scriptPaths.generated.js
//   "Solution’s" (Expedition hero) src/expedition/data/heroScript.generated.js
//   node tools/make-script-paths.mjs
import opentype from "opentype.js";
import fs from "node:fs";

const FONT = new URL("../src/components/HomeScreen/RusticRoadway.otf", import.meta.url);
const SIZE = 250;

const buf = fs.readFileSync(FONT);
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const asc = (font.ascender / font.unitsPerEm) * SIZE;
const desc = (font.descender / font.unitsPerEm) * SIZE;
const glyphsOf = (text) => {
const glyphs = [];
font.forEachGlyph(text, 0, 0, SIZE, { kerning: true }, (glyph, x, y, size) => {
  const p = glyph.getPath(x, y, size);
  const bb = p.getBoundingBox();
  glyphs.push({
    ch: String.fromCodePoint(glyph.unicode),
    x: +x.toFixed(2),
    adv: +((glyph.advanceWidth / font.unitsPerEm) * size).toFixed(2),
    bbox: [bb.x1, bb.y1, bb.x2, bb.y2].map((v) => +v.toFixed(2)),
    d: p.toPathData(2),
  });
});
return glyphs;
};
// ---- Pen paths -------------------------------------------------------------------------
// The handwriting reveals the outlines above through a mask of thick strokes that follow each
// letter's centre line, in writing order. The centre lines were traced by eye over the outlines
// (debug page: outlines + pen paths) as points in two screenshot grids, converted to font px here
// and smoothed with a Catmull-Rom spline.
//   VIEW_D: x = (px - 47) / 2.37, y = (py - 708) / 2.37      (D)
//   VIEW_E: x = 300 + (px - 47) / 2.37, y = -200 + (py - 71) / 2.37   (e s i g n)
const VIEW_D = ([x, y]) => [(x - 47) / 2.37, (y - 708) / 2.37];
const VIEW_E = ([x, y]) => [300 + (x - 47) / 2.37, -200 + (y - 71) / 2.37];
const UNITS = (p) => p;
const S_SHIFT = 414.92; // second "s" = first "s" moved right
// snapped to the ridge of each glyph's distance field (centre of the ink), see git log
const S_PTS = [[421.5,-163.7],[416.3,-167.2],[410.4,-168.4],[404.4,-167.4],[398.8,-165],[393.5,-161.9],[388.6,-158.3],[383.8,-154.5],[379.4,-150.1],[376.2,-144.8],[376.5,-138.7],[380.7,-133.9],[386.5,-130.6],[391.9,-126.8],[395.9,-121.9],[396.8,-115.9],[394.7,-110.3],[390.7,-105.8],[385.6,-102.4],[379.8,-99.9],[373.5,-98.5],[367.1,-98.3],[362.2,-101.2],[361.5,-107],[365.1,-112.3],[371,-116.3],[377.8,-119.6],[384.9,-122.8],[392.5,-124.7],[400.2,-125.3],[407.8,-127.8],[415.7,-129.3],[423.6,-130.5],[431.5,-131.6],[439.4,-132.7],[447.3,-133.8]];
// g = index of the glyph the stroke writes: each glyph is revealed only by its own strokes, so a
// stroke never uncovers a chopped piece of a neighbouring letter while it is being written.
const PENS = [
  { id: "D-stem", g: 0, w: 38, pts: [[345,165],[300,235],[200,400],[110,555],[78,640]].map(VIEW_D) },
  { id: "D-bowl", g: 0, w: 38, pts: [[62,480],[50,535],[70,600],[120,650],[190,685],[270,695],[360,680],[450,640],[540,575],[615,490],[665,390],[676,300],[655,215],[600,145],[510,100],[390,82],[270,92],[170,120],[105,155],[95,168]].map(VIEW_D) },
  { id: "e", g: 1, w: 34, pts: [[72,232],[100,214],[135,182],[143,158],[122,142],[85,155],[48,205],[32,250],[48,292],[100,305],[150,298],[200,272],[252,238]].map(VIEW_E) },
  { id: "s", g: 2, w: 28, tight: true, pts: S_PTS },
  { id: "i", g: 3, w: 36, pts: [[440,164],[425,185],[400,225],[380,262],[386,298],[420,314],[470,306],[520,278],[566,226]].map(VIEW_E) },
  { id: "g", g: 4, w: 28, tight: true, pts: [[577.4,-155.5],[571.8,-161.2],[565.3,-165.5],[557.8,-166.7],[550.4,-165.3],[543.6,-162.2],[537.6,-158],[532.2,-153.2],[527.4,-147.8],[523.5,-141.6],[520.6,-134.7],[519.4,-127.2],[521.3,-120],[527.6,-116.1],[535.3,-114.5],[542.7,-116],[549.3,-120.1],[556.5,-122.9],[564.7,-123],[572,-126.4],[576.2,-133.3],[578.5,-139.9],[580.7,-144.6],[582.1,-147.3],[582.4,-147.9],[581.6,-146.4],[580,-143],[578,-137.9],[575.8,-131.7],[572.8,-125.1],[569.6,-118.1],[566.5,-111],[563,-103.9],[559.7,-96.7],[556.2,-89.6],[552.7,-82.6],[549,-75.8],[545.3,-68.9],[541.5,-62.2],[537.6,-55.6],[533.5,-49],[529.2,-42.4],[524.7,-36],[519.8,-29.8],[514.8,-23.8],[509.4,-17.9],[503.8,-12.3],[497.9,-6.9],[491.7,-1.8],[485.2,2.9],[478.3,7.2],[471,10.7],[463.4,13.4],[455.4,15],[447.3,14.8],[439.4,12.9],[432.2,9.1],[426.1,3.9],[421.3,-2.7],[418,-10.1],[416.3,-18.1],[416.2,-26.2],[417.5,-34.3],[420.1,-42.1],[423.7,-49.5],[428.2,-56.3],[433.6,-62.6],[439.4,-68.4],[445.7,-73.5],[452.4,-78.2],[459.3,-82.5],[466.5,-86.3],[474,-89.5],[481.5,-92.4],[489.2,-94.8],[497,-96.9],[504.8,-99],[512.6,-101.1],[520.4,-103.2],[528,-106],[536,-106.6],[544.3,-105.9],[552.6,-104.8],[560.5,-104.5],[567.3,-108.9],[575.1,-110],[583.3,-109.1],[591.5,-108.8],[599.6,-108.6],[607.6,-108.5],[615.6,-108.4]] },
  { id: "n", g: 5, w: 36, pts: [[758,306],[790,268],[830,215],[865,168],[882,152],[870,175],[852,205],[890,180],[935,162],[965,162],[978,180],[962,225],[935,265],[925,295],[945,315],[985,313],[1035,285],[1100,233]].map(VIEW_E) },
  { id: "apostrophe", g: 6, w: 26, pts: [[778,-272],[772,-258],[760,-246]].map(UNITS) },
  { id: "s2", g: 7, w: 28, tight: true, pts: S_PTS.map(([x, y]) => [x + S_SHIFT, y]) },
  { id: "i-dot", g: 3, w: 24, pts: [[467,118],[485,105],[503,92]].map(VIEW_E) },
];
// "Solution’s": i, n, the apostrophe and the last s are the same glyphs as above, moved to their
// place in this word; S, o, l, u and t are traced on the outlines in font px.
const move = (pts, dx) => pts.map(([x, y]) => [x + dx, y]);
const again = (id, g, dx) => { const p = PENS.find((q) => q.id === id); return { ...p, g, pts: move(p.pts, dx) }; };
const O_PTS = [[251,-157],[236,-151],[223,-137],[215.5,-118],[218,-104],[229,-98],[244,-103],[257,-115],[267,-129],[274,-141],[277,-151],[273.5,-161.5],[263.5,-166.5],[253.5,-162],[248.5,-150],[256,-139],[268,-131],[282,-128],[299,-129.3],[319,-133]];
const SOLUTIONS_PENS = [
  { id: "S", g: 0, w: 30, tight: true, pts: [[186,-172],[196,-189],[209,-211],[218.5,-233],[220,-249],[205,-258.5],[180,-254.5],[150,-243.5],[120,-228],[90,-209],[50,-179],[22,-151],[8,-122],[13,-107],[28,-98.5],[50,-93],[75,-87.5],[100,-81],[125,-71.5],[142,-59],[149.5,-44],[146,-29],[133,-17],[110,-8.5],[75,-5.2],[47,-8.5],[22,-19.5],[3,-31]] },
  { id: "o", g: 1, w: 26, tight: true, pts: O_PTS },
  { id: "l", g: 2, w: 32, tight: true, pts: [[418,-287],[389,-250],[352,-200],[333,-172],[320,-150],[311.5,-122],[312,-106],[320,-98],[332,-97.5],[348,-104],[366,-117],[388,-137]] },
  { id: "u", g: 3, w: 28, tight: true, pts: [[411,-161],[400,-153],[388.5,-136],[383,-116],[385,-104],[394,-98.5],[408,-101.5],[422,-110],[436,-122.5],[448,-135],[456,-145]] },
  { id: "u-stem", g: 3, w: 28, tight: true, pts: [[468,-153],[461,-144],[454,-131],[451,-114],[454,-103],[463,-97],[478,-98.5],[495,-106.5],[510,-118.5],[524,-132]] },
  { id: "t", g: 4, w: 32, tight: true, pts: [[634,-307],[627,-299],[591,-250],[560,-200],[532,-150],[522,-122],[521,-106],[525,-97],[531,-97]] },
  { id: "t-bar", g: 4, w: 16, tight: true, pts: [[506,-274],[530,-275.5],[570,-277],[610,-277],[650,-276.5],[690,-274.5],[724,-271]] },
  again("i", 5, 571.17 - 439.21),
  { id: "o2", g: 6, w: 26, tight: true, pts: move(O_PTS, 643.43 - 208.86) },
  again("n", 7, 739.5 - 607.42),
  again("apostrophe", 8, 872.44 - 740.36),
  again("s", 9, 927.37 - 380.37),
  again("i-dot", 5, 571.17 - 439.21),
];
function spline(pts) {
  const f = (v) => +v.toFixed(1);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  let len = 0, prev = pts[0];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
    for (let k = 1; k <= 12; k++) {
      const t = k / 12, u = 1 - t;
      const q = [0, 1].map((a) => u ** 3 * p1[a] + 3 * u * u * t * c1[a] + 3 * u * t * t * c2[a] + t ** 3 * p2[a]);
      len += Math.hypot(q[0] - prev[0], q[1] - prev[1]);
      prev = q;
    }
  }
  return { d, len: +len.toFixed(1) };
}
// The traced centre lines are a little off in places (the tips of the s), so the strokes are drawn
// 1.3x wider than traced: every glyph is then fully covered by its own strokes when they end.
const WIDEN = 1.3;
function write(text, penList, file) {
  const glyphs = glyphsOf(text);
  const pens = penList.map((p) => ({ id: p.id, g: p.g, w: p.tight ? p.w : Math.round(p.w * WIDEN), ...spline(p.pts) }));
  const width = glyphs.reduce((m, g) => Math.max(m, g.x + g.adv), 0);
  fs.writeFileSync(
    new URL(file, import.meta.url),
    `// GENERATED by tools/make-script-paths.mjs — do not edit.\n` +
      `// Outlines of "${text}" in Rustic Roadway at ${SIZE}px; origin = left of the text, y = baseline.\n` +
      `export const SCRIPT_METRICS = ${JSON.stringify({ size: SIZE, width: +width.toFixed(2), ascent: +asc.toFixed(2), descent: +desc.toFixed(2) })};\n` +
      `export const SCRIPT_GLYPHS = ${JSON.stringify(glyphs, null, 1)};\n` +
      `export const SCRIPT_PENS = ${JSON.stringify(pens, null, 1)};\n`
  );
  console.log(glyphs.map((g) => `${g.ch} x=${g.x} bbox=${g.bbox}`).join("\n"), "\nwidth", width);
}
write("Design’s", PENS, "../src/components/HomeScreen/scriptPaths.generated.js");
write("Solution’s", SOLUTIONS_PENS, "../src/expedition/data/heroScript.generated.js");
