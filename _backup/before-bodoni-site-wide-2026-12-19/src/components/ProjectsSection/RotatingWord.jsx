import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import FluidTextLayer, { LETTER_STAGGER, LETTER_IN, LETTER_OUT } from "./FluidTextLayer";

/**
 * The rotating hero word under WE CRAFT, in Montserrat ExtraBold (800).
 *
 * It is drawn by the same WebGL layer as WE CRAFT (FluidTextLayer), so it warps with the
 * background fluid under the pointer, darkens over the revealed artwork, follows the theme
 * preview and dissolves into smoke on scroll exactly like WE CRAFT.
 *
 * Each word is revealed letter by letter, left → right: every letter fades in with a small
 * upward drift, LETTER_STAGGER (50 ms) after the one before. To change words, the letters
 * fade out the same way (staggered), then the next word is revealed.
 *
 * Without WebGL (or with reduced motion) the same letter-by-letter animation runs on plain
 * DOM letters (none at all with reduced motion). The box is as wide as the widest word, so
 * nothing moves when word lengths differ.
 */
const TIMING = { firstHold: 3.2, hold: 2.6 }; // s: first change after entering; rest between changes
const inMs = (n) => ((n - 1) * LETTER_STAGGER + LETTER_IN) * 1000; // a whole word's reveal
const outMs = (n) => ((n - 1) * LETTER_STAGGER + LETTER_OUT) * 1000; // … and departure

const enteredAt = { t: 0 };
if (typeof window !== "undefined") {
  if (window.__innowaftEntered) enteredAt.t = performance.now();
  else window.addEventListener("innowaft:entered", () => { enteredAt.t = performance.now(); }, { once: true });
}

export default function RotatingWord({ words, width, height, className = "", introDelay = 0.25 }) {
  const boxRef = useRef(null);
  const sourceRef = useRef(null);
  const targets = useMemo(() => [sourceRef], []);
  // shared with the WebGL layer: which word version is in the DOM, and when it arrived / left
  const seq = useRef({ version: 0, inAt: null, outAt: null }).current;
  const [active, setActive] = useState(0);
  const [phase, setPhase] = useState("hidden"); // DOM letters: hidden | in | out
  const [glOn, setGlOn] = useState(false);
  const swapped = useRef(false);

  // the new word is in the DOM now: the WebGL layer repaints it, then its letters come in
  useLayoutEffect(() => {
    seq.version += 1;
    if (swapped.current) {
      seq.inAt = performance.now();
      seq.outAt = null;
      setPhase("in");
    }
  }, [active, seq]);

  useEffect(() => {
    const timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    let idx = 0;
    const start = () => {
      const since = performance.now() - enteredAt.t;
      later(() => {
        seq.inAt = performance.now();
        seq.outAt = null;
        setPhase("in");
      }, Math.max(0, introDelay * 1000 - since));
      if (words.length < 2) return;
      const cycle = () => {
        seq.outAt = performance.now(); // letters leave, left → right
        setPhase("out");
        later(() => {
          idx = (idx + 1) % words.length;
          swapped.current = true;
          setActive(idx); // → layout effect: the next word comes in
          later(cycle, inMs(words[idx].text.length) + TIMING.hold * 1000);
        }, outMs(words[idx].text.length));
      };
      later(cycle, Math.max(0, TIMING.firstHold * 1000 - since));
    };
    if (enteredAt.t) start();
    else window.addEventListener("innowaft:entered", start, { once: true });
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("innowaft:entered", start);
    };
  }, [words, introDelay, seq]);

  const text = words[active].text;
  return (
    <span ref={boxRef} className={`rotating-word ${className}`} style={{ width, height }} aria-hidden="true">
      {/* the text the WebGL layer copies (kept in the page for measuring, never seen itself) */}
      <span ref={sourceRef} className="rotating-word__text rotating-word__source">{text}</span>
      {/* fallback: the same letter-by-letter animation on DOM letters */}
      {!glOn && (
        <span key={active} className={`rotating-word__text rotating-word__letters is-${phase}`}>
          {[...text].map((ch, i) => (
            <span key={i} className="rotating-word__letter" style={{ "--i": i }}>{ch}</span>
          ))}
        </span>
      )}
      <FluidTextLayer
        containerRef={boxRef}
        targets={targets}
        smokeDelay={0}
        letters={seq}
        onReady={() => setGlOn(true)}
      />
    </span>
  );
}
