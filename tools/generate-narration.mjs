#!/usr/bin/env node
/**
 * Pre-render the guided-tour narration (src/tour/narration.js) with a natural TTS voice.
 *
 *   npm run narration            (reads the keys from .env.local, which is never committed or deployed)
 *   ELEVENLABS_API_KEY=… ELEVENLABS_VOICE_ID=… node tools/generate-narration.mjs
 *   OPENAI_API_KEY=… node tools/generate-narration.mjs --provider openai
 *
 * Options:  --provider elevenlabs|openai   (default: whichever key is set, ElevenLabs first)
 *           --only <project-id>            render one project
 *           --force                        re-render even when cached
 *           --budget <characters>          stop before going over this many characters (whole
 *                                          projects only, in page order; run again later for the rest)
 *
 * Output: public/narration/<project>/<n>.mp3 + public/narration/manifest.json. A chapter is
 * rendered again only when its text (or the voice) changed: everything else is cached, so
 * the voice service is called once per chapter, not per visitor. The site plays only files
 * whose hash matches the current text; the rest are shown as captions.
 *
 * Keys are read from the environment only (never commit them, never put them in the site).
 * Voice direction: a calm, warm creative director presenting the work — not an advert.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { NARRATION, textHash } from "../src/tour/narration.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "narration");
const manifestPath = join(outDir, "manifest.json");

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const force = args.includes("--force");
const only = opt("only");
const budget = opt("budget") ? Number(opt("budget")) : Infinity;
const provider = opt("provider") || (process.env.ELEVENLABS_API_KEY ? "elevenlabs" : process.env.OPENAI_API_KEY ? "openai" : null);

const DIRECTION =
  "Speak as a calm, warm creative director personally walking a visitor through the studio's work. " +
  "Conversational and confident, unhurried, natural pauses between ideas. Not an advert, not dramatic.";

const PROVIDERS = {
  elevenlabs: {
    key: "ELEVENLABS_API_KEY",
    voice: () => process.env.ELEVENLABS_VOICE_ID,
    model: process.env.ELEVENLABS_MODEL || "eleven_multilingual_v2",
    async render(text, voice) {
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_96`, {
        method: "POST",
        headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, "content-type": "application/json", accept: "audio/mpeg" },
        body: JSON.stringify({
          text,
          model_id: this.model,
          voice_settings: { stability: 0.55, similarity_boost: 0.75, style: 0.15, use_speaker_boost: true },
        }),
      });
      if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${(await r.text()).slice(0, 200)}`);
      return Buffer.from(await r.arrayBuffer());
    },
  },
  openai: {
    key: "OPENAI_API_KEY",
    voice: () => process.env.OPENAI_TTS_VOICE || "sage",
    model: process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts",
    async render(text, voice) {
      const r = await fetch("https://api.openai.com/v1/audio/speech", {
        method: "POST",
        headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "content-type": "application/json" },
        body: JSON.stringify({ model: this.model, voice, input: text, instructions: DIRECTION, response_format: "mp3" }),
      });
      if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 200)}`);
      return Buffer.from(await r.arrayBuffer());
    },
  },
};

const P = PROVIDERS[provider];
if (!P) {
  console.error("No TTS provider configured. Set ELEVENLABS_API_KEY + ELEVENLABS_VOICE_ID, or OPENAI_API_KEY.");
  process.exit(1);
}
if (!process.env[P.key]) {
  console.error(`${P.key} is not set.`);
  process.exit(1);
}
const voice = P.voice();
if (!voice) {
  console.error("No voice selected (ELEVENLABS_VOICE_ID / OPENAI_TTS_VOICE).");
  process.exit(1);
}
const voiceTag = `${provider}:${P.model}:${voice}`;

let manifest = { voice: null, projects: {} };
try {
  manifest = JSON.parse(await readFile(manifestPath, "utf8"));
} catch {
  /* first run */
}
manifest.projects ||= {};

let rendered = 0, cached = 0, spent = 0;
const skipped = [];
for (const [id, beats] of Object.entries(NARRATION)) {
  if (only && id !== only) continue;
  const prev = manifest.projects[id]?.beats || [];
  // characters this project still needs (cached chapters cost nothing)
  const need = beats.reduce((n, b, i) => (!force && prev[i]?.hash === textHash(b.text) && prev[i]?.voice === voiceTag ? n : n + b.text.length), 0);
  if (spent + need > budget) {
    skipped.push(id);
    continue;
  }
  spent += need;
  const next = [];
  await mkdir(join(outDir, id), { recursive: true });
  for (let i = 0; i < beats.length; i++) {
    const hash = textHash(beats[i].text);
    const src = `${id}/${i}.mp3`;
    if (!force && prev[i]?.hash === hash && prev[i]?.voice === voiceTag) {
      next.push(prev[i]);
      cached++;
      continue;
    }
    process.stdout.write(`  ${src} … `);
    const audio = await P.render(beats[i].text, voice);
    await writeFile(join(outDir, src), audio);
    next.push({ src, hash, voice: voiceTag });
    rendered++;
    console.log(`${Math.round(audio.length / 1024)} KB`);
  }
  manifest.projects[id] = { beats: next };
  manifest.voice = voiceTag;
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n"); // saved as it goes: a failure keeps what's done
}
console.log(`Done: ${rendered} rendered (${spent} characters), ${cached} cached. Voice: ${voiceTag}`);
if (skipped.length) console.log(`Over budget, left as captions for now: ${skipped.join(", ")}`);
