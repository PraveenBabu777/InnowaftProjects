/* Guided-tour voice: pre-rendered narration files, never generated in the visitor's browser.
 *
 * tools/generate-narration.mjs renders each chapter of src/tour/narration.js with a
 * natural-sounding TTS voice once, saves the audio in public/narration/<project>/<n>.mp3
 * and lists it in public/narration/manifest.json:
 *
 *   { "voice": "…", "projects": { "<id>": { "beats": [{ "src": "<id>/0.mp3", "hash": "…" }, …] } } }
 *
 * A chapter gets audio only when its file is listed AND its hash matches the current text.
 * Anything else (no manifest, no entry, edited text) is shown as captions instead: there is
 * deliberately no fallback to the browser's built-in speech voices. */
import { narrationFor, textHash } from "./narration";
import { cachedUrl } from "../loading/readiness";

const BASE = `${import.meta.env.BASE_URL}narration/`;
export const NARRATION_BASE = BASE;

let manifest = null;
export const loadManifest = () => {
  if (!manifest) {
    manifest = fetch(`${BASE}manifest.json`, { cache: "no-cache" })
      .then((r) => (r.ok && /json/.test(r.headers.get("content-type") || "") ? r.json() : null))
      .catch(() => null);
  }
  return manifest;
};

/** Audio URL per chapter of a project (null where a chapter has no up-to-date audio). */
export async function voiceFor(id) {
  const beats = narrationFor(id);
  const m = await loadManifest();
  const list = m?.projects?.[id]?.beats || [];
  return beats.map((b, i) => {
    const a = list[i];
    return a?.src && a.hash === textHash(b.text) ? cachedUrl(BASE + a.src) : null; // downloaded during the loading screen
  });
}
