import { cachedUrl } from "../loading/readiness";
/* Centralised site audio: ONE HTMLAudioElement for the whole site, playing the
   audio file supplied by the client, unmodified (no generated or substitute sound).
   - Nothing plays before the visitor chooses on the entry screen ("Enter with sound" /
     "Enter silently"). The choice is saved; the header toggle can change it any time.
   - Turning sound OFF pauses it immediately; turning it back ON resumes.
   - Preference is remembered in localStorage ("sound" = "on" | "off"); default off.

   API:
     audioManager.play();            // play / resume (ignored while sound is off)
     audioManager.stop();            // stop and rewind to the start
     audioManager.setEnabled(true);  // sound on  → plays
     audioManager.setEnabled(false); // sound off → silent immediately
*/
const KEY = "sound";
export const AUDIO_SRC = `${import.meta.env.BASE_URL}sounds/x7beatz-movie-bgm-328248.mp3`;
const LOOP = true; // the track repeats while sound is on

const readPref = () => {
  try {
    return localStorage.getItem(KEY) !== "off"; // default: on
  } catch {
    return true;
  }
};

let duckLevel = 1; // music volume multiplier (lowered while the guided tour narrates)
let el = null; // created lazily, so nothing downloads until sound is actually used
const getEl = () => {
  if (!el) {
    el = new Audio(cachedUrl(AUDIO_SRC)); // downloaded during the loading screen
    el.preload = "auto";
    el.loop = LOOP;
    el.volume = duckLevel;
    const emit = () => playListeners.forEach((fn) => fn(!el.paused));
    ["play", "playing", "pause", "ended"].forEach((ev) => el.addEventListener(ev, emit));
  }
  return el;
};

const listeners = new Set();
const playListeners = new Set(); // actual playback state (playing / not playing)
let enabled = readPref();

export const audioManager = {
  isEnabled: () => enabled,
  isPlaying: () => !!el && !el.paused,

  setEnabled(on) {
    enabled = !!on;
    try {
      localStorage.setItem(KEY, enabled ? "on" : "off");
    } catch {
      /* storage unavailable */
    }
    if (enabled) this.play();
    else el?.pause(); // mute immediately (keeps position for resume)
    listeners.forEach((fn) => fn(enabled));
  },

  /** Play / resume the supplied track. Ignored while sound is off. */
  play() {
    if (!enabled) return;
    // rejected without a user gesture (autoplay policy) → wait for the next interaction
    getEl().play()?.catch?.(() => armFirstInteraction());
  },

  stop() {
    if (!el) return;
    el.pause();
    el.currentTime = 0;
  },

  /** Subscribe to real playback state: fn(true) while audio is playing, fn(false) otherwise. */
  onPlayState(fn) {
    playListeners.add(fn);
    return () => playListeners.delete(fn);
  },

  onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

/* Ducking: while the guided tour speaks, the background music steps back (a short fade),
   and comes back up when the narration ends. Doesn't change the on/off preference. */
const DUCKED = 0.14;
let duckRaf = 0;
audioManager.duck = (on) => {
  duckLevel = on ? DUCKED : 1;
  if (!el) return;
  cancelAnimationFrame(duckRaf);
  const from = el.volume, to = duckLevel, t0 = performance.now(), dur = 600;
  const step = (now) => {
    const t = Math.min(1, (now - t0) / dur);
    try {
      el.volume = from + (to - from) * t;
    } catch {
      /* volume is read-only on some mobile browsers */
    }
    if (t < 1) duckRaf = requestAnimationFrame(step);
  };
  duckRaf = requestAnimationFrame(step);
};

/* Sound on: start on the visitor's first interaction (if the load attempt was blocked). */
let armed = false;
function armFirstInteraction() {
  if (armed || typeof window === "undefined") return;
  armed = true;
  const start = (e) => {
    // the sound toggle handles its own click
    if (e.target?.closest?.(".sound-toggle")) return;
    disarm();
    audioManager.play();
  };
  const disarm = () => {
    armed = false;
    window.removeEventListener("pointerdown", start, true);
    window.removeEventListener("keydown", start, true);
    window.removeEventListener("touchend", start, true);
  };
  window.addEventListener("pointerdown", start, true);
  window.addEventListener("keydown", start, true);
  window.addEventListener("touchend", start, true);
}
/* No autoplay on load: sound starts only from a choice on the entry screen, the sound
   toggle, or — when the visitor already chose "with sound" earlier in this session —
   their first click / key press (resumeSaved). */
audioManager.resumeSaved = () => {
  if (enabled) armFirstInteraction();
};

/* =============================================================================
 * Click sound — the supplied water-drop tap, played on every click of a button,
 * toggle or link. Always audible: independent of the music setting (muting the
 * background music does not silence the taps).
 * Web Audio for zero latency and overlapping taps; plain <audio> as a fallback.
 * ========================================================================== */
export const CLICK_SRC = `${import.meta.env.BASE_URL}sounds/alexzavesa-water-drop-tap-3-463592.mp3`;
const CLICK_VOLUME = 0.7;
// what taps when clicked: controls + the project images (the glass "view project" cursor)
const CLICKABLE = 'button, a[href], [role="button"], [role="switch"], [role="link"], [role="menuitem"], [role="tab"], summary, label, select, input[type="checkbox"], input[type="radio"], input[type="button"], input[type="submit"], .showcase__image';

let actx = null, clickBuf = null, clickLoading = null;
const loadClick = () => {
  if (clickLoading) return clickLoading;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return (clickLoading = Promise.resolve(null));
  actx = new AC();
  clickLoading = fetch(cachedUrl(CLICK_SRC))
    .then((r) => r.arrayBuffer())
    .then((b) => new Promise((res, rej) => actx.decodeAudioData(b, res, rej)))
    .then((buf) => (clickBuf = buf))
    .catch(() => null);
  return clickLoading;
};

audioManager.playClick = () => {
  loadClick();
  if (actx && clickBuf) {
    if (actx.state === "suspended") actx.resume().catch(() => {});
    const src = actx.createBufferSource();
    const gain = actx.createGain();
    gain.gain.value = CLICK_VOLUME;
    src.buffer = clickBuf;
    src.connect(gain).connect(actx.destination);
    src.start();
    return;
  }
  // not decoded yet (first ever click) or no Web Audio: a one-off <audio>
  const a = new Audio(cachedUrl(CLICK_SRC));
  a.volume = CLICK_VOLUME;
  a.play()?.catch?.(() => {});
};

/* =============================================================================
 * Transition sound — the supplied lava-flow sample (its first 5.5 s, cut without
 * re-encoding), played only while the liquid-glass page transition runs: it starts with
 * the transition and has faded out 0.5 s before the project title appears. Like the click taps,
 * it is a sound effect, independent of the music setting.
 * ========================================================================== */
export const FLOW_SRC = `${import.meta.env.BASE_URL}sounds/soundreality-lava-flow-202282.mp3`;
const FLOW_VOLUME = 0.55;
const FLOW_FADE_IN = 0.15; // s
const FLOW_FADE_OUT = 0.8; // s, ending exactly at the transition's end

let flowBuf = null, flowLoading = null;
const loadFlow = () => {
  if (flowLoading) return flowLoading;
  flowLoading = loadClick() // shares the click sound's AudioContext
    .then(() => (actx ? fetch(cachedUrl(FLOW_SRC)) : null))
    .then((r) => r && r.arrayBuffer())
    .then((b) => b && new Promise((res, rej) => actx.decodeAudioData(b, res, rej)))
    .then((buf) => (flowBuf = buf || null))
    .catch(() => null);
  return flowLoading;
};

/** Play the flow sound for `durationMs` (fading out at its end). Returns stop(): call it when
 *  the transition finishes or is cut short — the sound never outlives the transition. */
audioManager.playTransition = (durationMs) => {
  loadFlow();
  if (!actx || !flowBuf) return () => {}; // not decoded yet: stay silent rather than start late
  if (actx.state === "suspended") actx.resume().catch(() => {});
  const now = actx.currentTime;
  const end = now + Math.min(durationMs / 1000, flowBuf.duration);
  const src = actx.createBufferSource();
  const gain = actx.createGain();
  src.buffer = flowBuf;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(FLOW_VOLUME, now + FLOW_FADE_IN);
  gain.gain.setValueAtTime(FLOW_VOLUME, Math.max(now + FLOW_FADE_IN, end - FLOW_FADE_OUT));
  gain.gain.linearRampToValueAtTime(0, end);
  src.connect(gain).connect(actx.destination);
  src.start(now);
  src.stop(end + 0.02);
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    const t = actx.currentTime;
    if (t >= end) return; // already finished on its own
    // cut short: a quick fade instead of a click
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + 0.12);
    try {
      src.stop(t + 0.14);
    } catch {
      /* already stopped */
    }
  };
};

if (typeof window !== "undefined") {
  // fetch/decode the small samples early so the first click / transition is instant (they never play on their own)
  const preload = () => {
    loadClick();
    loadFlow();
  };
  if (document.readyState === "complete") preload();
  else window.addEventListener("load", preload, { once: true });
  const target = (e) => {
    const t = e.target?.closest?.(CLICKABLE);
    return t && !t.disabled && t.getAttribute("aria-disabled") !== "true" ? t : null;
  };
  // the sound controls tap on click (after their change)
  const SOUND_CONTROLS = '.sound-toggle, [data-sound]';
  // Mouse / pen: tap on press, so it is heard instantly — before any heavy work the click
  // starts (e.g. the theme switch transition, which keeps the page busy for ~2 s).
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (actx && actx.state === "suspended") actx.resume().catch(() => {}); // unlock early
      if (e.pointerType === "touch" || e.button !== 0) return;
      const t = target(e);
      if (!t || t.closest(SOUND_CONTROLS)) return;
      audioManager.playClick();
    },
    true
  );
  // Touch, keyboard (Enter / Space) and the sound controls: tap on click.
  let lastPointer = "";
  window.addEventListener("pointerup", (e) => (lastPointer = e.pointerType), true);
  window.addEventListener("click", (e) => {
    const t = target(e);
    if (!t) return;
    const byMouse = e.detail > 0 && lastPointer && lastPointer !== "touch";
    if (byMouse && !t.closest(SOUND_CONTROLS)) return; // already tapped on press
    audioManager.playClick();
  });
}
