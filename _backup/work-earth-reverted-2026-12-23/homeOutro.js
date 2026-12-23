/* Home screen closing on scroll: the opening reveal plays backwards as the page scrolls,
   and forwards again when scrolling back up.

   The intro timeline (seconds after the site opens):
     UNCOMMON.   0.0 → 1.8  (letter by letter)
     Design’s    0.8 → 3.4  (handwriting)
     tagline     0.9 → 2.1
   Reversed, an event at time t happens at OUTRO_TOTAL - t, so the handwriting un-writes
   first (from the dot of the i back to the D), the tagline fades meanwhile, and UNCOMMON
   disappears last, from the dot back to the U. Scroll progress 0..1 maps onto that
   reversed timeline. */

export const OUTRO_TOTAL = 3.4; // s: the length of the intro timeline
export const OUTRO_SCROLL = 2.2; // × viewport height of scrolling that closes the whole screen (more = calmer)
/* Second section (HomeWork.jsx): opens in the same pinned screen, only once the hero is gone. */
export const WORK_SCROLL = 1; // × viewport height of scrolling that reveals WORK
export const WORK_HOLD = 0.35; // × viewport height WORK then stays, fully shown, before its O starts to turn
/* The O of WORK turns into the Earth (WorkEarth.jsx), still in the same pinned screen. */
export const EARTH_SCROLL = 2.4; // × viewport height of scrolling the transformation takes
export const EARTH_HOLD = 0.6; // × viewport height the finished globe then stays before the page ends
const OUTRO_EASE = 0.1; // per-60fps-frame catch-up of the animation to the scroll (lower = softer, longer glide)

/* The screen height the layout uses (HomeScreen sets it). Not innerHeight: on phones that grows
   when the toolbar hides, and the end of the reveal would then lie beyond the end of the page. */
let viewH = 0;
export function setOutroViewport(h) {
  viewH = h;
  kick();
}

/** Raw progress straight from the scroll position: 0..1 closes the hero, 1..WORK_END opens WORK,
    EARTH_START..PROGRESS_MAX turns its O into the Earth. */
const WORK_END = 1 + WORK_SCROLL / OUTRO_SCROLL;
const EARTH_START = WORK_END + WORK_HOLD / OUTRO_SCROLL;
const PROGRESS_MAX = EARTH_START + EARTH_SCROLL / OUTRO_SCROLL;
function rawProgress() {
  return Math.min(PROGRESS_MAX, Math.max(0, window.scrollY / ((viewH || window.innerHeight) * OUTRO_SCROLL)));
}

/* The animations do not follow the scroll position directly (wheel and trackpad steps made
   them jump): a smoothed copy of the progress glides after it, frame by frame, and settles
   softly when the scrolling stops. Listeners (the handwriting) are told on every step. */
const smooth = { v: null, at: 0, raf: 0 };
const listeners = new Set();
function step(now) {
  const raw = rawProgress();
  const dt = Math.min(64, now - smooth.at || 16.7);
  smooth.at = now;
  const k = 1 - Math.pow(1 - OUTRO_EASE, dt / 16.667); // frame-rate independent
  smooth.v += (raw - smooth.v) * k;
  if (Math.abs(raw - smooth.v) < 0.0004) smooth.v = raw;
  listeners.forEach((f) => f());
  smooth.raf = smooth.v === raw ? 0 : requestAnimationFrame(step);
}
function kick() {
  if (smooth.v == null) smooth.v = rawProgress();
  if (smooth.raf) return;
  smooth.at = performance.now();
  smooth.raf = requestAnimationFrame(step);
}
if (typeof window !== "undefined") {
  window.addEventListener("scroll", kick, { passive: true });
  window.addEventListener("resize", kick);
}

function smoothed() {
  if (typeof window === "undefined") return 0;
  if (smooth.v == null) smooth.v = rawProgress();
  return smooth.v;
}

/** The hero's close progress (0 = fully revealed, 1 = everything gone), smoothed. */
export function homeOutroProgress() {
  return Math.min(1, smoothed());
}

/** How far WORK has opened (0..1). Same smoothed clock as the closing, so however fast the
    visitor scrolls it never starts before the hero has gone. */
export function workReveal() {
  return Math.min(1, Math.max(0, (smoothed() - 1) / (WORK_END - 1)));
}

/** How far the O of WORK has turned into the Earth (0..1), on the same smoothed clock. */
export function earthProgress() {
  return Math.min(1, Math.max(0, (smoothed() - EARTH_START) / (PROGRESS_MAX - EARTH_START)));
}

/** Calls cb on every step of the smoothed progress; returns an unsubscribe function. */
export function onOutroChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** How far one part has closed (0..1), given when its intro ran ([start, end] in s). */
export function outroOf(start, end) {
  const t = homeOutroProgress() * OUTRO_TOTAL; // time on the reversed timeline
  const a = OUTRO_TOTAL - end; // it starts closing when its intro's end comes round again
  const b = OUTRO_TOTAL - start;
  return Math.min(1, Math.max(0, (t - a) / (b - a)));
}
