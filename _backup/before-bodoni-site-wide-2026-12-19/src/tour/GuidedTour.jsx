import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import "./GuidedTour.css";
import { TourController } from "./tourController";
import { openProject } from "../router/useRoute";
import { transitionSettled } from "../transitions/liquidGlassTransition";

/* "Take a guided tour" on a project page: a small floating invitation (bottom centre) that,
 * once clicked, becomes the tour's controls (no on-screen captions). Nothing plays until the visitor
 * starts it. The page itself is untouched: this sits on top of it, fixed. */

const CONTINUE_KEY = "innowaft-tour-continue"; // "Next story": start the next project's tour on arrival
const REVEAL_DELAY = 1600; // ms after the page has settled (title condensed) before the invitation shows

const Icon = {
  play: <path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="7" y="5.5" width="3.4" height="13" rx="1" fill="currentColor" stroke="none" />
      <rect x="13.6" y="5.5" width="3.4" height="13" rx="1" fill="currentColor" stroke="none" />
    </>
  ),
  sound: <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4v-5ZM15.5 9.2a4 4 0 0 1 0 5.6M18 7a7 7 0 0 1 0 10" />,
  muted: <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4v-5ZM16 9.5l5 5M21 9.5l-5 5" />,
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  replay: <path d="M5 12a7 7 0 1 0 2.1-5M5 4.5V8h3.5" />,
  arrow: <path d="M5 12h13M13 6.5 18.5 12 13 17.5" />,
};
const Svg = ({ name }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {Icon[name]}
  </svg>
);

function Btn({ icon, label, onClick, primary, trailing, children }) {
  return (
    <button type="button" className={`liquid-btn gt-btn${primary ? " gt-btn--primary" : ""}${children ? " gt-btn--text" : ""}${trailing ? " gt-btn--trail" : ""}`} aria-label={children ? undefined : label} title={label} onClick={onClick}>
      <Svg name={icon} />
      {children}
    </button>
  );
}

export default function GuidedTour({ project, next }) {
  const [tour] = useState(() => new TourController(project));
  const s = useSyncExternalStore(tour.subscribe, tour.getState);
  const [ready, setReady] = useState(false); // page settled: the invitation may appear
  const [nearNext, setNearNext] = useState(false); // the "next project" section is on screen
  const barRef = useRef(null);

  // stop everything when leaving the page (or this project)
  useEffect(() => () => tour.exit(), [tour]);

  // appear once the page transition has settled and the title has condensed
  useEffect(() => {
    let t = 0;
    const go = () => (t = setTimeout(() => setReady(true), REVEAL_DELAY));
    if (transitionSettled()) go();
    else window.addEventListener("innowaft:transition-settled", go, { once: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener("innowaft:transition-settled", go);
    };
  }, []);

  // "Next story" from the previous project's tour: continue here
  useEffect(() => {
    if (!ready) return;
    let flag = null;
    try {
      flag = sessionStorage.getItem(CONTINUE_KEY);
      if (flag) sessionStorage.removeItem(CONTINUE_KEY);
    } catch {
      /* storage unavailable */
    }
    if (flag === project.id) tour.start();
  }, [ready, project.id, tour]);

  // step aside while the next-project title fills (it is its own scroll-driven control)
  useEffect(() => {
    const el = document.querySelector(".pp-next");
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => setNearNext(e.isIntersecting), { rootMargin: "0px 0px -35% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // story progress line (written straight to the style: no re-render per frame)
  useEffect(() => tour.onProgress((f) => barRef.current?.style.setProperty("--gt-p", f.toFixed(4))), [tour]);

  if (!tour.available) return null;
  const idle = s.status === "idle";
  const captionsOnly = s.mode === "captions";

  return (
    <div className={`gt${idle && (!ready || nearNext) ? " gt--hidden" : ""}`} role="region" aria-label="Guided tour" data-scroll-keep>
      {idle ? (
        <button type="button" className="gt-invite" onClick={() => tour.start()} tabIndex={ready && !nearNext ? 0 : -1}>
          <span className="gt-invite__disc" aria-hidden="true">
            <Svg name="play" />
          </span>
          <span className="gt-invite__text">
            <span className="gt-invite__title">Take a guided tour</span>
            <span className="gt-invite__sub">Discover the stories behind our work.</span>
          </span>
        </button>
      ) : (
        <>
          {/* no on-screen captions while the story plays; screen readers still get the text when there is no voice */}
          {captionsOnly && s.caption && s.status !== "ended" && (
            <p className="visually-hidden" aria-live="polite">
              {s.caption}
            </p>
          )}

          <div className={`gt-bar gt-bar--${s.status}`} ref={barRef}>
            {s.status === "ended" ? (
              <>
                <span className="gt-msg">
                  That's the story of <strong>{project.title}</strong>.
                </span>
                <Btn icon="replay" label="Replay the tour" onClick={() => tour.replay()} />
                <Btn
                  icon="arrow"
                  label={`Next story: ${next.title}`}
                  primary
                  onClick={() => {
                    try {
                      sessionStorage.setItem(CONTINUE_KEY, next.id);
                    } catch {
                      /* storage unavailable */
                    }
                    tour.exit();
                    openProject(next.id);
                  }}
                />
                <Btn icon="close" label="Close the tour" onClick={() => tour.exit()} />
              </>
            ) : s.status === "paused" && s.pauseReason !== "user" ? (
              <>
                <span className="gt-msg">{s.pauseReason === "blocked" ? "Tap to start the narration." : "Paused while you explore."}</span>
                <Btn icon="play" label="Resume the tour" primary onClick={() => tour.resume()}>
                  <span className="gt-btn__label">Resume</span>
                </Btn>
                <Btn icon="close" label="Exit the tour" onClick={() => tour.exit()} />
              </>
            ) : (
              <>
                <span className="gt-where">
                  <span className="gt-label">
                    The story of <strong>{project.title}</strong>
                  </span>
                </span>
                <Btn icon={s.status === "paused" ? "play" : "pause"} label={s.status === "paused" ? "Resume" : "Pause"} primary onClick={() => tour.togglePause()} />
                {!captionsOnly && (
                  <Btn icon={s.muted ? "muted" : "sound"} label={s.muted ? "Unmute narration" : "Mute narration"} onClick={() => tour.toggleMute()} />
                )}
                <Btn icon="close" label="Exit the tour" onClick={() => tour.exit()} />
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
