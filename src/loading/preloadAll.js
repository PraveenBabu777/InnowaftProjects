/* Downloads the WHOLE website during the loading screen, so nothing loads after it opens:
 * every project image, every web font, the music and sound effects, and every guided-tour
 * narration clip. Each file counts in the loading percentage by its real size
 * (see preloadAsset in readiness.js); the other loaders (background texture, hero text)
 * report into the same registry. */
import { trackCritical, preloadAsset } from "./readiness";
import { PROJECTS } from "../components/ProjectsShowcase/ProjectsShowcase";
import { AUDIO_SRC, CLICK_SRC, FLOW_SRC } from "../audio/audioManager";
import { NARRATION_BASE, loadManifest } from "../tour/voice";
import robotoFlexUrl from "@fontsource-variable/roboto-flex/files/roboto-flex-latin-standard-normal.woff2?url";

const FONT_KB = 22; // typical latin woff2 face (the browser doesn't expose its byte size)
const CLIP_KB = 140; // typical narration clip, until its real size arrives
const CLIP_GUESS = 48; // clips expected before the manifest arrives (keeps the % steady)

export function preloadAll() {
  // project images (home list, project index, project page hero): downloaded + decoded
  PROJECTS.forEach((p) => preloadAsset(p.image, { name: "project-image", kb: 130, decode: true }));

  // sound: background music, click tap, page-transition flow
  preloadAsset(AUDIO_SRC, { name: "music", kb: 6520 });
  preloadAsset(CLICK_SRC, { name: "sound", kb: 11 });
  preloadAsset(FLOW_SRC, { name: "sound", kb: 174 });

  // every Latin web-font face the stylesheets declare (other scripts' subsets are never used)
  document.fonts.forEach((face) => {
    if (face.status !== "unloaded" || face.family.includes("Loader")) return;
    if (!/U\+0+-0*FF\b/i.test(face.unicodeRange || "")) return;
    const t = trackCritical("font", FONT_KB);
    face.load().catch(() => {}).finally(() => t.done());
  });
  preloadAsset(robotoFlexUrl, { name: "font", kb: 244 }); // footer wordmark (TextPressure, Roboto Flex)

  // guided-tour narration: a placeholder of the expected size until the manifest lists the clips
  const placeholder = trackCritical("narration", CLIP_KB * CLIP_GUESS);
  const manifest = trackCritical("narration-manifest", 6);
  loadManifest()
    .then((m) => {
      const clips = Object.values(m?.projects || {}).flatMap((p) => (p.beats || []).map((b) => b.src)).filter(Boolean);
      clips.forEach((src) => preloadAsset(NARRATION_BASE + src, { name: "narration", kb: CLIP_KB }));
    })
    .finally(() => {
      manifest.done();
      placeholder.cancel();
    });
}
