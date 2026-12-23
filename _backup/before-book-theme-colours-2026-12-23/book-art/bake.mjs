/* Renders the book's pictures to public/book/*.webp with headless Chrome.
 * node tools/book-art/bake.mjs [games software arvr hybrid] [--url http://localhost:5174] [--n 220] [--s 1] [--out public/book] */
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(`--${k}`); return i < 0 ? d : args.splice(i, 2)[1]; };
const url = opt("url", "http://localhost:5173"), n = opt("n", 220), s = opt("s", 1), dir = opt("out", "public/book"), names = args.length ? args : ["games", "software", "arvr", "hybrid"];
const chrome = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
mkdirSync(dir, { recursive: true });
for (const art of names) {
  const html = await new Promise((ok, no) => execFile(chrome, ["--headless=new", `--user-data-dir=${mkdtempSync(join(tmpdir(), "book-"))}`, "--dump-dom", "--timeout=240000", `${url}/tools/book-art/index.html?art=${art}&n=${n}&s=${s}`], { maxBuffer: 1 << 28, timeout: 280000 }, (e, o) => (o ? ok(o) : no(e))));
  const m = html.match(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/);
  if (!m) { console.error(`${art}: no picture\n${html.slice(0, 600)}`); process.exitCode = 1; continue; }
  const b = Buffer.from(m[1], "base64"); writeFileSync(join(dir, `${art}.webp`), b); console.log(art, (b.length / 1024).toFixed(0), "KB");
}
