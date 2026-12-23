/* The printed matter: nine pages and the cover jacket, drawn on canvases that the 3D book wears.
 * A page is laid out on a 1000 × 1400 sheet; the pictures come from public/book (tools/book-art).
 *
 *   1 title page | 2–3 Games, one picture over both pages | 4–5 Business Software | 6–7 AR / VR |
 *   8–9 Hybrid Applications, one picture over both pages */
import { LOGO_PATH, LOGO_VIEWBOX } from "../ProjectsSection/innowaftLogo";
import { CASE_LENGTH, COVER_H, COVER_W, FRONT_START } from "./bookGeometry";
import { cover, services } from "./bookContent";

const W = 1000, H = 1400, M = 84; // sheet and margin
const SANS = '"Montserrat", sans-serif', COVER_FACE = '"Anton SC", Impact, sans-serif';
const BONE = "#efe8dd";
const PAPER = {
  light: { sheet: "#f5f1ea", ink: "#171516", soft: "#6d6661", rule: "rgba(23,21,22,.3)", red: "#a81a0c" },
  dark: { sheet: "#232122", ink: "#efe8dd", soft: "#a29a92", rule: "rgba(239,232,221,.26)", red: "#d8341f" },
};
export const PAGES = 9;
export const THEMED = new Set([1, 4, 7]); // printed on white paper by day, on charcoal by night
const ART = { 2: "games", 3: "games", 5: "software", 6: "arvr", 8: "hybrid", 9: "hybrid" };

const pictures = new Map();
function picture(name) {
  if (!pictures.has(name)) {
    const img = new Image(); img.decoding = "async"; img.src = `${import.meta.env.BASE_URL}book/${name}.webp`;
    pictures.set(name, img.decode().then(() => img));
  }
  return pictures.get(name);
}
let fonts;
export const loadFonts = () => (fonts ??= Promise.all(['400 100px "Anton SC"', '500 40px "Montserrat"', '700 40px "Montserrat"', '800 100px "Montserrat"'].map((f) => document.fonts.load(f, "INNOWAFT Games")))
  .catch(() => {})); // a missing font must not stop the book
/** Everything page n needs before it can be drawn. */
export const pageReady = (n) => Promise.all([loadFonts(), ART[n] && picture(ART[n])]).then(([, img]) => img);

const [LX, LY, LW, LH] = LOGO_VIEWBOX.split(" ").map(Number);
function logo(g, x, y, w, fill) {
  g.save(); g.translate(x, y); g.scale(w / LW, w / LW); g.translate(-LX, -LY); g.fillStyle = fill; g.fill(new Path2D(LOGO_PATH)); g.restore();
  return (w / LW) * LH;
}
const font = (g, weight, size, face = SANS) => { g.font = `${weight} ${size}px ${face}`; };
/** Sets the size at which `text` is exactly `width` wide, and returns it. */
function fit(g, text, width, weight, face = SANS) { font(g, weight, 100, face); const s = (width / g.measureText(text).width) * 100; font(g, weight, s, face); return s; }
function wrap(g, text, x, y, width, lead) {
  let line = "";
  for (const word of text.split(" ")) { const next = line ? `${line} ${word}` : word; if (g.measureText(next).width > width && line) { g.fillText(line, x, y); y += lead; line = word; } else line = next; }
  g.fillText(line, x, y);
  return y + lead;
}
const rule = (g, x0, y0, x1, y1, color, w = 1.6) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
const label = (g, text, x, y, color, align = "left", weight = 700) => { font(g, weight, 23); g.fillStyle = color; g.textAlign = align; g.fillText(text, x, y); g.textAlign = "left"; };

/** Page number on the outside, running title towards the spine. */
function folio(g, n, color) {
  const left = n % 2 === 0;
  label(g, String(n).padStart(2, "0"), left ? M : W - M, H - 62, color, left ? "left" : "right");
  label(g, "Beyond the ordinary", left ? W - M - 20 : M + 20, H - 62, color, left ? "right" : "left", 500);
}
function bleed(g, img, half) { // half: -1 left page of a spread, 1 right page, 0 whole picture
  const iw = half ? img.width / 2 : img.width;
  g.drawImage(img, half > 0 ? iw : 0, 0, iw, img.height, 0, 0, W, H);
}

const draw = {
  1(g, _, c) {
    logo(g, M + 20, 96, 250, c.ink);
    font(g, 500, 25); g.fillStyle = c.soft; g.textAlign = "right"; g.fillText("Services", W - M, 128); g.textAlign = "left";
    let y = 470; g.fillStyle = c.ink; font(g, 800, 118);
    for (const l of ["Beyond", "the", "ordinary"]) { g.fillText(l, M + 14, y); y += 116; }
    g.fillStyle = c.red; g.fillRect(M + 20, y - 40, 96, 9);
    y = 968;
    for (const s of services) {
      rule(g, M + 20, y - 46, W - M, y - 46, c.rule);
      font(g, 700, 32); g.fillStyle = c.ink; g.fillText(s.title, M + 20, y); font(g, 500, 32); g.fillStyle = c.soft; g.textAlign = "right"; g.fillText(String(s.page).padStart(2, "0"), W - M, y); g.textAlign = "left";
      y += 74;
    }
    label(g, "01", W - M, H - 62, c.soft, "right");
  },
  2(g, img) {
    bleed(g, img, -1);
    const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, "rgba(12,3,3,.5)"); s.addColorStop(0.36, "rgba(12,3,3,.06)"); s.addColorStop(0.62, "rgba(12,3,3,.12)"); s.addColorStop(1, "rgba(12,3,3,.78)"); g.fillStyle = s; g.fillRect(0, 0, W, H);
    g.fillStyle = BONE; const size = fit(g, services[0].lines[0], W - M - 96, 800); g.fillText(services[0].lines[0], M - size * 0.05, 100 + size * 0.74);
    font(g, 500, 47); wrap(g, services[0].text, M, 1062, 700, 64);
    folio(g, 2, "rgba(239,232,221,.8)");
  },
  3(g, img) { bleed(g, img, 1); folio(g, 3, "rgba(239,232,221,.8)"); },
  4(g, _, c) {
    // a strict grid: four columns, everything hangs from them
    const col = (W - M * 2 - 20) / 4; for (let i = 0; i <= 4; i++) rule(g, M + i * col, 92, M + i * col, H - 130, c.rule, 2);
    g.fillStyle = c.sheet; g.fillRect(M - 6, 300, W - M * 2, 400);
    g.fillStyle = c.ink; const size = fit(g, services[1].lines[1], W - M * 2 - 44, 800); services[1].lines.forEach((l, i) => g.fillText(l, M - size * 0.05, 440 + i * size * 0.98));
    rule(g, M, 440 + size * 1.42, W - M - 20, 440 + size * 1.42, c.ink, 5);
    g.fillStyle = c.red; g.fillRect(M, 92, col, 26);
    g.fillStyle = c.sheet; g.fillRect(M + col - 4, 850, col * 3 + 10, 280);
    g.fillStyle = c.ink; font(g, 500, 45); wrap(g, services[1].text, M + col + 20, 910, col * 3 - 20, 62);
    folio(g, 4, c.soft);
  },
  5(g, img) { bleed(g, img, 0); folio(g, 5, "rgba(239,232,221,.7)"); },
  6(g, img) { bleed(g, img, 0); folio(g, 6, "rgba(239,232,221,.8)"); },
  7(g, _, c) {
    // the title sits in the same frame the headset is looking through
    const x0 = M + 24, x1 = W - M, y0 = 300, y1 = 742, k = 62; g.strokeStyle = c.red; g.lineWidth = 6;
    for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { g.beginPath(); g.moveTo(x + sx * k, y); g.lineTo(x, y); g.lineTo(x, y + sy * k); g.stroke(); }
    const w = x1 - x0 - 84; g.fillStyle = c.ink; const a = fit(g, services[2].lines[0], w, 800); g.fillText(services[2].lines[0], x0 + 42 - a * 0.02, y0 + 66 + a * 0.72);
    fit(g, services[2].lines[1], w, 800); g.fillText(services[2].lines[1], x0 + 42, y1 - 66);
    font(g, 500, 45); wrap(g, services[2].text, x0, 880, 740, 62);
    folio(g, 7, c.soft);
  },
  8(g, img) {
    bleed(g, img, -1); g.fillStyle = BONE; const s = fit(g, services[3].lines[0], W - M - 90, 800); g.fillText(services[3].lines[0], M - s * 0.05, 330);
    folio(g, 8, "rgba(239,232,221,.85)");
  },
  9(g, img) {
    bleed(g, img, 1); g.fillStyle = BONE; fit(g, services[3].lines[1], W - M - 90, 800); g.fillText(services[3].lines[1], 90, 330);
    font(g, 500, 45); wrap(g, services[3].text, 92, 432, 740, 62);
    folio(g, 9, "rgba(239,232,221,.85)");
  },
};

/** Draws page n; `img` is what pageReady(n) gave. */
export function drawPage(n, theme, width, img) {
  const c = document.createElement("canvas"); c.width = width; c.height = Math.round((width * H) / W);
  const g = c.getContext("2d"), p = PAPER[theme]; g.scale(width / W, width / W);
  g.fillStyle = p.sheet; g.fillRect(0, 0, W, H); g.textBaseline = "alphabetic";
  draw[n](g, img, p);
  // the page darkens as it dives into the spine
  const left = n % 2 === 0, s = g.createLinearGradient(left ? W : 0, 0, left ? W - 150 : 150, 0), k = theme === "dark" || ART[n] ? 0.62 : 0.4;
  s.addColorStop(0, `rgba(10,6,5,${k})`); s.addColorStop(0.18, `rgba(10,6,5,${k * 0.48})`); s.addColorStop(0.5, `rgba(10,6,5,${k * 0.14})`); s.addColorStop(1, "rgba(10,6,5,0)");
  g.fillStyle = s; g.fillRect(0, 0, W, H);
  return c;
}

/* ---- the cover, unrolled: back board, spine, front board ---- */
const noise = (g, w, h, amount) => { const d = g.getImageData(0, 0, w, h), a = d.data; for (let i = 0; i < a.length; i += 4) { const n = (Math.random() - 0.5) * amount; a[i] += n; a[i + 1] += n; a[i + 2] += n; } g.putImageData(d, 0, 0); };
export function drawJacket(width) {
  const c = document.createElement("canvas"), k = width / CASE_LENGTH; c.width = width; c.height = Math.round(COVER_H * k);
  const g = c.getContext("2d", { willReadFrequently: true }); g.scale(k, k); // from here on: the book's own units
  g.fillStyle = "#1b1a1a"; g.fillRect(0, 0, CASE_LENGTH, COVER_H);
  const spine = (COVER_W + FRONT_START) / 2, f = FRONT_START;
  // red cloth on the spine, running out into the black boards
  const r = g.createLinearGradient(f - 0.02, 0, f + 0.86, 0.3); r.addColorStop(0, "#96180d"); r.addColorStop(0.16, "#8d170d"); r.addColorStop(0.42, "rgba(112,20,12,.62)"); r.addColorStop(0.7, "rgba(70,18,13,.24)"); r.addColorStop(1, "rgba(27,26,26,0)");
  g.fillStyle = r; g.fillRect(f - 0.02, 0, 1.6, COVER_H);
  g.fillStyle = "#96180d"; g.fillRect(COVER_W - 0.03, 0, f - COVER_W + 0.02, COVER_H);
  const b = g.createLinearGradient(COVER_W - 0.03, 0, COVER_W - 0.6, 0); b.addColorStop(0, "#96180d"); b.addColorStop(1, "rgba(27,26,26,0)"); g.fillStyle = b; g.fillRect(COVER_W - 0.6, 0, 0.571, COVER_H);
  // title: big condensed capitals that sink into the board
  const tw = 0.86, x = f + COVER_W - 0.13 - tw; let y = 0.86;
  const fade = g.createLinearGradient(0, 0.62, 0, 1.62); fade.addColorStop(0, "#d9d2c6"); fade.addColorStop(0.45, "#b9b1a5"); fade.addColorStop(1, "#5a5550");
  g.fillStyle = fade; g.textBaseline = "alphabetic";
  const text = (t, px, py, size, face, weight) => { g.save(); g.translate(px, py); g.scale(size / 100, size / 100); g.font = `${weight} 100px ${face}`; g.fillText(t, 0, 0); g.restore(); };
  const measure = (t, face, weight) => { g.font = `${weight} 100px ${face}`; return g.measureText(t).width; };
  const size = (tw / measure(cover.title[2], COVER_FACE, 400)) * 100;
  // (drawn on its own layer so one gradient runs through all three lines)
  const layer = document.createElement("canvas"); layer.width = c.width; layer.height = c.height; const q = layer.getContext("2d"); q.scale(k, k);
  for (const line of cover.title) { q.save(); q.translate(x, y); q.scale(size / 100, size / 100); q.font = `400 100px ${COVER_FACE}`; q.fillText(line, 0, 0); q.restore(); y += size * 0.96; }
  q.globalCompositeOperation = "source-in"; q.fillStyle = fade; q.fillRect(0, 0, CASE_LENGTH, COVER_H);
  g.drawImage(layer, 0, 0, CASE_LENGTH, COVER_H);
  g.fillStyle = "#a39c92"; for (const line of cover.subtitle) { text(line, x + 0.004, y, 0.062, SANS, 500); y += 0.076; }
  logo(g, x + 0.004, COVER_H - 0.19, 0.36, "#a92414");
  g.save(); g.translate(spine, COVER_H - 0.6); g.rotate(Math.PI / 2); logo(g, 0, -0.035, 0.4, "#e6ded2"); g.restore();
  noise(g, c.width, c.height, 7); // print grain; also keeps the gradient from banding
  return c;
}
/** Height of the cloth: fine grain, and the wordmark pressed into the front board. */
export function drawJacketRelief(width) {
  const c = document.createElement("canvas"), k = width / CASE_LENGTH; c.width = width; c.height = Math.round(COVER_H * k);
  const g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#8c8c8c"; g.fillRect(0, 0, c.width, c.height);
  g.save(); g.scale(k, k); g.filter = `blur(${width / 2600}px)`; logo(g, FRONT_START + 0.17, 0.2, COVER_W - 0.3, "#3c3c3c"); g.restore();
  noise(g, c.width, c.height, 26);
  return c;
}
/** Endpaper, glued inside the covers: plain red stock, the wordmark once, tone on tone. */
export function drawEndpaper(width) {
  const c = document.createElement("canvas"), k = width / CASE_LENGTH; c.width = width; c.height = Math.round(COVER_H * k);
  const g = c.getContext("2d", { willReadFrequently: true }); g.scale(k, k); g.fillStyle = "#560f09"; g.fillRect(0, 0, CASE_LENGTH, COVER_H);
  g.translate(CASE_LENGTH, 0); g.scale(-1, 1); // seen from the other side of the strip
  logo(g, COVER_W / 2 - 0.34, COVER_H / 2 - 0.06, 0.68, "#74190e");
  noise(g, c.width, c.height, 10);
  return c;
}
export function drawPaperGrain() {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#808080"; g.fillRect(0, 0, 256, 256); noise(g, 256, 256, 70);
  g.globalAlpha = 0.12; for (let i = 0; i < 260; i++) { g.strokeStyle = i % 2 ? "#fff" : "#000"; g.beginPath(); const x = Math.random() * 256, y = Math.random() * 256; g.moveTo(x, y); g.lineTo(x + Math.random() * 14 - 7, y + Math.random() * 14 - 7); g.stroke(); }
  return c;
}
/** The stack of paper seen from its side. */
export function drawEdges() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 128; const g = c.getContext("2d"); g.fillStyle = "#f3ede2"; g.fillRect(0, 0, 512, 128);
  for (let y = 0; y < 128; y += 2) { const v = 178 + Math.random() * 70; g.fillStyle = `rgba(${v},${v - 6},${v - 16},${0.35 + Math.random() * 0.5})`; g.fillRect(0, y, 512, 1); if (Math.random() < 0.12) { g.fillStyle = "rgba(70,60,52,.45)"; g.fillRect(Math.random() * 200, y, 200 + Math.random() * 300, 1); } }
  return c;
}
/** The table: honed stone with faint clouds and scuffs. */
export function drawStone() {
  const S = 1024, c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#e2e2e2"; g.fillRect(0, 0, S, S);
  const wrapAt = (x, y, r, paint) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx + r > 0 && x + dx - r < S && y + dy + r > 0 && y + dy - r < S) paint(x + dx, y + dy); };
  for (let i = 0; i < 70; i++) { const r = 60 + Math.random() * 190, v = Math.random() < 0.5 ? 255 : 150; wrapAt(Math.random() * S, Math.random() * S, r, (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${v},${v},${v},.13)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }); }
  for (let i = 0; i < 240; i++) { let x = Math.random() * S, y = Math.random() * S; g.fillStyle = `rgba(255,255,255,${0.03 + Math.random() * 0.07})`; for (let k = 0; k < 14; k++) { x += Math.random() * 16 - 8; y += Math.random() * 16 - 8; const r = 1 + Math.random() * 7; wrapAt(x, y, r, (a, b) => { g.beginPath(); g.ellipse(a, b, r, r * 0.6, k, 0, 7); g.fill(); }); } }
  noise(g, S, S, 12);
  return c;
}
