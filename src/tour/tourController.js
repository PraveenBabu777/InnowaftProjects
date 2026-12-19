/* Guided tour of one project page: ONE continuous story, the narration drives the scroll.
 *
 * The story is told as a single flow, with no visible stages. Underneath it is still made of
 * the narration pieces in narration.js (one voice file each), but they play back to back with
 * only a breath between them. The page never stops and starts: a "camera" moves the page
 * smoothly and continuously along a path through the sections (heading → its visual → the next
 * heading …), paced by how far the narration has got. Timing comes from the audio itself;
 * pieces without audio run on a reading-pace clock and are shown as captions.
 *
 * The visitor is always in control:
 *  - wheel, touch-drag, scroll keys or the scrollbar → the tour pauses where it is (audio
 *    and scrolling) and never pulls the page back; Resume carries on from the same moment
 *  - Pause / Resume, Mute, Exit (also Escape)
 *  - only one piece of audio ever plays; exiting stops everything, and the tour can be
 *    started again
 */
import { glideTo, cancelGlide } from "../scroll/smoothScroll";
import { audioManager } from "../audio/audioManager";
import { narrationFor } from "./narration";
import { voiceFor } from "./voice";

const READ_WPS = 2.6; // captions-only pace: words per second (a calm narrator's speed)
const MIN_BEAT_MS = 3500;
const BREATH_MS = 280; // a narrator's breath between two pieces of the story (no silence gap)
const VISUAL_AT = 0.62; // how far into a piece the camera reaches that section's visual
const CAMERA_TAU = 0.9; // s: how softly the page follows the story path (higher = softer)
const CAMERA_MAX_SPEED = 900; // px/s: the page never rushes, even across a long gap
const MUTE_KEY = "tour-muted";
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA="; // 0-sample clip
const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

const prefersReduced = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* where each chapter sits on the page (ProjectPage.jsx) */
const section = (id) => document.getElementById(id)?.closest("section");
const TARGETS = {
  hero: { anchor: () => null, visual: () => document.querySelector(".pp-hero__media") },
  overview: { anchor: () => document.getElementById("pp-overview"), visual: () => document.querySelector(".pp-media .pp-shot") },
  challenge: { anchor: () => document.getElementById("pp-challenge"), visual: () => section("pp-challenge")?.querySelector(".pp-shot") },
  solution: {
    anchor: () => document.getElementById("pp-solution"),
    visual: () => document.querySelector('section[aria-label="Solution details"] .pp-shot'),
  },
  apps: { anchor: () => document.getElementById("pp-apps"), visual: () => section("pp-apps")?.querySelector(".pp-shot") },
};

// where the element will sit once its fade-up reveal (.pp-reveal, translateY) has finished
const revealShift = (el) => {
  const r = el.closest(".pp-reveal");
  if (!r) return 0;
  const t = getComputedStyle(r).transform;
  if (!t || t === "none") return 0;
  try {
    return new DOMMatrixReadOnly(t).m42;
  } catch {
    return 0;
  }
};
const absTop = (el) => el.getBoundingClientRect().top + window.scrollY - revealShift(el);
// never scroll into the "next project" section: filling it opens the next project
const maxY = () => {
  const next = document.querySelector(".pp-next");
  const doc = document.documentElement.scrollHeight - window.innerHeight;
  return Math.max(0, next ? Math.min(doc, absTop(next) - window.innerHeight * 0.92) : doc);
};
const clampY = (y) => Math.max(0, Math.min(maxY(), y));
// the closing shot: the next project's name pinned in the middle of the screen. Its red fill
// only starts once the section scrolls past the top, so stopping just short of that is safe.
const nextNameY = () => {
  const next = document.querySelector(".pp-next");
  if (!next) return null;
  const doc = document.documentElement.scrollHeight - window.innerHeight;
  return Math.max(0, Math.min(doc, absTop(next) - 2));
};

function anchorY(key) {
  const el = TARGETS[key]?.anchor();
  if (!el) return 0; // hero: the top of the page (title + hero image)
  return clampY(absTop(el) - window.innerHeight * 0.16);
}
function visualY(key) {
  const el = TARGETS[key]?.visual();
  if (!el) return null;
  const vh = window.innerHeight;
  const h = el.getBoundingClientRect().height;
  // centred when it fits, otherwise its top just under the fixed Back link
  const y = h < vh * 0.84 ? absTop(el) - (vh - h) / 2 : absTop(el) - vh * 0.1;
  return clampY(y);
}

function sentencesOf(text) {
  const parts = text.match(/[^.!?]+[.!?]+["']?\s*|[^.!?]+$/g) || [text];
  const total = text.length || 1;
  let acc = 0;
  return parts.map((p) => {
    const s = { text: p.trim(), from: acc / total };
    acc += p.length;
    return s;
  });
}
const smooth = (t) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};
const readingMs = (text) => Math.max(MIN_BEAT_MS, (text.split(/\s+/).length / READ_WPS) * 1000 + 900);

export class TourController {
  constructor(project) {
    this.project = project;
    this.beats = narrationFor(project.id).map((b) => ({ ...b, sentences: sentencesOf(b.text) }));
    let muted = false;
    try {
      muted = localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      /* storage unavailable */
    }
    this.state = {
      status: "idle", // idle | starting | playing | paused | ended
      pauseReason: null, // user | scroll | blocked
      index: 0, // which piece of the story is being told (internal; never shown)
      total: this.beats.length,
      muted,
      mode: "unknown", // voice | captions | mixed (some pieces voiced)
      caption: "",
    };
    this.listeners = new Set();
    this.progressFns = new Set();
    this.voice = null; // audio URL per piece (or null)
    this.audios = new Map(); // piece index → HTMLAudioElement (current + the preloaded next)
    this.pool = []; // elements unlocked inside the Start click (Safari only lets those play later)
    this.token = 0; // bumped on every pause / exit / restart: stale async steps stop themselves
    this.raf = 0; // narration clock loop
    this.camRaf = 0; // camera loop
    this.camY = 0;
    this.camLast = 0;
    this.clock = null; // captions-only timing { dur, elapsed, last }
    this.fraction = 0; // 0..1 within the current piece
    this.attached = false;
  }

  // ---- store (useSyncExternalStore) ----
  subscribe = (fn) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getState = () => this.state;
  set(patch) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((fn) => fn());
  }
  /** fn(fraction 0..1 of the WHOLE story), every frame while narrating */
  onProgress(fn) {
    this.progressFns.add(fn);
    return () => this.progressFns.delete(fn);
  }
  emitProgress(f) {
    this.fraction = f;
    const total = this.beats.length || 1;
    const whole = Math.min(1, (this.state.index + f) / total);
    this.progressFns.forEach((fn) => fn(whole));
  }

  get available() {
    return this.beats.length > 0;
  }

  // ---- public controls ----
  async start() {
    if (!this.available) return;
    if (this.state.status !== "idle" && this.state.status !== "ended") return;
    const tok = ++this.token;
    this.unlockAudio(); // must run synchronously inside the click, before any await
    this.set({ status: "starting", index: 0, pauseReason: null, caption: "" });
    if (!this.voice) {
      this.voice = await voiceFor(this.project.id);
      if (tok !== this.token) return;
      const voiced = this.voice.filter(Boolean).length;
      this.set({ mode: voiced === 0 ? "captions" : voiced === this.beats.length ? "voice" : "mixed" });
    }
    this.attach();
    this.preload(0);
    this.preload(1);
    this.fraction = 0;
    this.emitProgress(0);
    // begin at the top of the story (the visitor may have scrolled down before starting)
    await this.glide(this.pathY(0, 0));
    if (tok !== this.token) return;
    this.startCamera();
    this.speak(0, tok, 0);
  }

  /** Play a silent clip on two elements during the visitor's click so the browser lets them narrate later. */
  unlockAudio() {
    while (this.pool.length < 2) {
      const a = new Audio(SILENCE);
      a.preload = "auto";
      this.pool.push(a);
    }
    this.pool.forEach((a) => {
      if (a.dataset.unlocked) return;
      a.dataset.unlocked = "1";
      a.muted = true;
      a.play()?.then?.(() => { a.pause(); a.muted = this.state.muted; }, () => { delete a.dataset.unlocked; });
    });
  }

  pause(reason = "user") {
    const { status } = this.state;
    if (status !== "playing" && status !== "starting") return;
    ++this.token;
    this.stopLoop();
    this.stopCamera();
    cancelGlide();
    this.audios.get(this.state.index)?.pause(); // keeps its position for Resume
    audioManager.duck?.(false); // no voice → music back up
    this.set({ status: "paused", pauseReason: reason });
  }

  async resume() {
    if (this.state.status !== "paused") return;
    const i = this.state.index;
    const tok = ++this.token;
    this.set({ status: "starting", pauseReason: null });
    // back to where the story had the page (the visitor may have scrolled away)
    await this.glide(this.pathY(i, this.fraction));
    if (tok !== this.token) return;
    this.startCamera();
    this.speak(i, tok, this.fraction);
  }

  togglePause() {
    if (this.state.status === "paused") this.resume();
    else this.pause("user");
  }

  replay() {
    if (this.state.status !== "ended") return;
    this.set({ status: "idle" });
    this.start();
  }

  toggleMute() {
    const muted = !this.state.muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    } catch {
      /* storage unavailable */
    }
    this.audios.forEach((a) => (a.muted = muted));
    const cur = this.audios.get(this.state.index);
    audioManager.duck?.(!muted && this.state.status === "playing" && !!cur && !cur.paused);
    this.set({ muted });
  }

  exit() {
    ++this.token;
    this.stopLoop();
    this.stopCamera();
    cancelGlide();
    this.audios.forEach((a) => this.recycle(a));
    this.audios.clear();
    this.detach();
    audioManager.duck?.(false);
    this.set({ index: 0 });
    this.emitProgress(0);
    if (this.state.status !== "idle") this.set({ status: "idle", pauseReason: null, index: 0, caption: "" });
  }

  // ---- the story path: where the page should be at any moment ----
  /** scroll position for piece i at fraction f: its heading → its visual → the next heading */
  pathY(i, f) {
    const key = this.beats[i]?.key;
    const a = anchorY(key);
    const v = Math.max(a, visualY(key) ?? a);
    const nextKey = this.beats[i + 1]?.key;
    // the last piece ends on its visual; the others flow on into the next heading
    const n = nextKey ? Math.max(v, anchorY(nextKey)) : v;
    if (f <= VISUAL_AT) return a + (v - a) * smooth(f / VISUAL_AT);
    return v + (n - v) * smooth((f - VISUAL_AT) / (1 - VISUAL_AT));
  }

  // ---- camera: follows the story path softly, every frame, never stopping between pieces ----
  startCamera() {
    this.stopCamera();
    this.camY = window.scrollY;
    this.camLast = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.1, (now - this.camLast) / 1000);
      this.camLast = now;
      const target = this.pathY(this.state.index, this.fraction);
      if (prefersReduced()) {
        // no drifting motion: only settle at the start of each piece
        if (this.fraction === 0 && Math.abs(target - this.camY) > 2) this.camY = target;
      } else {
        let step = (target - this.camY) * (1 - Math.exp(-dt / CAMERA_TAU));
        const cap = CAMERA_MAX_SPEED * dt;
        step = Math.max(-cap, Math.min(cap, step));
        this.camY += step;
      }
      if (Math.abs(this.camY - window.scrollY) > 0.5) window.scrollTo(0, this.camY);
      this.camRaf = requestAnimationFrame(frame);
    };
    this.camRaf = requestAnimationFrame(frame);
  }

  stopCamera() {
    cancelAnimationFrame(this.camRaf);
    this.camRaf = 0;
  }

  // ---- narration ----
  /** Narrate piece i from `from` (0..1). */
  speak(i, tok, from) {
    const beat = this.beats[i];
    // only this piece's audio may sound; keep the next one preloaded
    this.audios.forEach((a, k) => {
      if (k === i) return;
      a.pause();
      if (k < i || k > i + 1) {
        this.recycle(a);
        this.audios.delete(k);
      }
    });
    this.preload(i + 1);
    const audio = this.voice?.[i] ? this.preload(i) : null;
    this.set({ status: "playing", index: i, caption: this.captionAt(i, from) });
    this.emitProgress(from);
    if (audio && !audio.dataset.failed) {
      audio.muted = this.state.muted;
      audioManager.duck?.(!this.state.muted); // voice is speaking → background music steps back
      if (from === 0) audio.currentTime = 0;
      const play = () => {
        if (tok !== this.token) return;
        if (from > 0 && Number.isFinite(audio.duration) && audio.currentTime === 0) audio.currentTime = from * audio.duration;
        audio.play().catch((err) => {
          if (tok !== this.token) return;
          if (err?.name === "NotAllowedError") this.pause("blocked"); // needs a tap first (autoplay policy)
          else this.fallbackToClock(i, tok, err);
        });
      };
      audio.onended = () => tok === this.token && this.endBeat(i, tok);
      audio.onerror = () => tok === this.token && this.fallbackToClock(i, tok);
      play();
      this.loop(i, tok, () => (Number.isFinite(audio.duration) && audio.duration > 0 ? audio.currentTime / audio.duration : 0));
      return;
    }
    // captions only: a reading-pace clock (no voice → music stays up)
    audioManager.duck?.(false);
    const dur = readingMs(beat.text);
    this.clock = { dur, elapsed: from * dur, last: performance.now() };
    this.loop(i, tok, () => {
      const c = this.clock;
      const now = performance.now();
      c.elapsed += Math.min(100, now - c.last); // a hidden tab doesn't race ahead
      c.last = now;
      return Math.min(1, c.elapsed / c.dur);
    }, true);
  }

  /** the audio for a piece failed: carry on from the same point as captions */
  fallbackToClock(i, tok) {
    const a = this.audios.get(i);
    if (a) a.dataset.failed = "1";
    audioManager.duck?.(false);
    this.stopLoop();
    if (this.state.mode === "voice") this.set({ mode: "mixed" });
    this.speak(i, tok, this.fraction);
  }

  loop(i, tok, readFraction, endsOnClock = false) {
    this.stopLoop();
    const frame = () => {
      if (tok !== this.token) return;
      const f = readFraction();
      this.emitProgress(f);
      const caption = this.captionAt(i, f);
      if (caption !== this.state.caption) this.set({ caption });
      if (endsOnClock && f >= 1) return this.endBeat(i, tok);
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }

  stopLoop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  /** one piece has been told: flow straight on into the next (the camera keeps moving) */
  endBeat(i, tok) {
    this.stopLoop();
    this.emitProgress(1);
    if (i + 1 >= this.beats.length) {
      // let the page settle on the last visual, then glide on until the next project's name shows
      setTimeout(() => {
        if (tok !== this.token) return;
        this.stopCamera();
        const y = nextNameY();
        const done = () => tok === this.token && this.finish();
        if (y == null || y <= window.scrollY) return done();
        this.glide(y, { duration: 1800 }).then(done, done);
      }, 900);
      return;
    }
    setTimeout(() => {
      if (tok !== this.token || this.state.status !== "playing") return;
      this.fraction = 0;
      this.speak(i + 1, tok, 0);
    }, BREATH_MS);
  }

  finish() {
    ++this.token;
    this.stopLoop();
    this.stopCamera();
    this.audios.forEach((a) => a.pause());
    this.detach();
    audioManager.duck?.(false);
    this.set({ status: "ended", pauseReason: null, caption: "" });
  }

  // ---- helpers ----
  captionAt(i, f) {
    const s = this.beats[i]?.sentences || [];
    let cur = s[0];
    for (const x of s) if (f >= x.from) cur = x;
    return cur?.text || "";
  }

  /** stop an element and keep it (already unlocked) for the next piece */
  recycle(a) {
    a.pause();
    a.onended = a.onerror = null;
    a.src = SILENCE; // releases the download
    this.pool.push(a);
  }

  preload(i) {
    const src = this.voice?.[i];
    if (!src) return null;
    let a = this.audios.get(i);
    if (!a) {
      a = this.pool.pop() || new Audio();
      delete a.dataset.failed;
      a.onended = a.onerror = null;
      a.preload = "auto";
      a.src = src;
      a.muted = this.state.muted;
      a.addEventListener("error", () => (a.dataset.failed = "1"));
      this.audios.set(i, a);
    }
    return a;
  }

  glide(y, opts) {
    return glideTo(y, { ...opts, instant: prefersReduced() });
  }

  // ---- the visitor takes over ----
  attach() {
    if (this.attached) return;
    this.attached = true;
    window.addEventListener("wheel", this.onWheel, { passive: true });
    window.addEventListener("touchmove", this.onTouch, { passive: true });
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("pointerdown", this.onPointer);
    document.addEventListener("visibilitychange", this.onVisibility);
  }
  detach() {
    if (!this.attached) return;
    this.attached = false;
    window.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("touchmove", this.onTouch);
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("pointerdown", this.onPointer);
    document.removeEventListener("visibilitychange", this.onVisibility);
  }
  takeOver = () => this.pause("scroll");
  ours = (e) => !!e.target?.closest?.("[data-scroll-keep]");
  onWheel = (e) => {
    if (!this.ours(e) && Math.abs(e.deltaY) > 0) this.takeOver();
  };
  onTouch = (e) => {
    if (!this.ours(e)) this.takeOver();
  };
  onKey = (e) => {
    if (e.key === "Escape") return this.exit();
    if (!SCROLL_KEYS.has(e.key) || this.ours(e) || e.altKey || e.ctrlKey || e.metaKey) return;
    const a = document.activeElement;
    if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
    if (e.key === " " && a && /^(BUTTON|A|SUMMARY)$/.test(a.tagName)) return; // Space presses it
    this.takeOver();
  };
  onPointer = (e) => {
    // grabbing the scrollbar
    if (e.clientX >= document.documentElement.clientWidth) this.takeOver();
  };
  onVisibility = () => {
    if (document.hidden) this.pause("user");
  };
}
