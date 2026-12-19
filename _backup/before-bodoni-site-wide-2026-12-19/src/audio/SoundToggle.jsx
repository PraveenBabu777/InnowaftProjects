import { useEffect, useId, useState } from "react";
import { audioManager } from "./audioManager";
import "../theme/ThemeToggle.css";
import "./SoundToggle.css";

const BARS = 5;

/** Sound on/off switch (same pill as the theme toggle).
    Shows a pulsing wave while the audio is actually playing, the music-note icon
    (music-note-01.svg) otherwise. */

// the icon's gradient (top → bottom), from the supplied SVG
function NoteGradient({ id, x1, y1, x2, y2 }) {
  return (
    <linearGradient id={id} x1={x1} y1={y1} x2={x2} y2={y2} gradientUnits="userSpaceOnUse">
      <stop className="sound-note__s0" />
      <stop className="sound-note__s1" offset="0.259615" />
      <stop className="sound-note__s2" offset="0.735577" />
      <stop className="sound-note__s3" offset="1" />
    </linearGradient>
  );
}

function MusicNote() {
  const uid = useId().replace(/:/g, ""); // gradient ids must be unique on the page
  const g = (n) => `url(#${uid}g${n})`;
  return (
    <svg className="sound-note" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path d="M7 9.5C7 10.8807 5.88071 12 4.5 12C3.11929 12 2 10.8807 2 9.5C2 8.11929 3.11929 7 4.5 7C5.88071 7 7 8.11929 7 9.5ZM7 9.5V2C7.33333 2.5 7.6 4.6 10 5" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" stroke={g(0)} />
      <path d="M13 19.5C13 20.8807 11.8807 22 10.5 22C9.11929 22 8 20.8807 8 19.5C8 18.1193 9.11929 17 10.5 17C11.8807 17 13 18.1193 13 19.5Z" strokeWidth="1.5" stroke={g(1)} />
      <path d="M22 18C22 19.1046 21.1046 20 20 20C18.8954 20 18 19.1046 18 18C18 16.8954 18.8954 16 20 16C21.1046 16 22 16.8954 22 18Z" strokeWidth="1.5" stroke={g(2)} />
      <path d="M13 19.4984V10.9984C13 10.0884 13 9.63341 13.2466 9.35087C13.4932 9.06832 13.9938 9.00002 14.9949 8.86343C18.0085 8.45224 20.2013 7.19636 21.3696 6.42776C21.6498 6.24348 21.7898 6.15134 21.8949 6.208C22 6.26466 22 6.43018 22 6.76122V17.9243" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" stroke={g(3)} />
      <path d="M13 13C17.8 13 21 10.6667 22 10" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" stroke={g(4)} />
      <defs>
        <NoteGradient id={`${uid}g0`} x1="6" y1="2" x2="6" y2="12" />
        <NoteGradient id={`${uid}g1`} x1="10.5" y1="17" x2="10.5" y2="22" />
        <NoteGradient id={`${uid}g2`} x1="20" y1="16" x2="20" y2="20" />
        <NoteGradient id={`${uid}g3`} x1="17.5" y1="6.19141" x2="17.5" y2="19.4984" />
        <NoteGradient id={`${uid}g4`} x1="17.5" y1="10" x2="17.5" y2="13" />
      </defs>
    </svg>
  );
}
export default function SoundToggle({ className = "", style }) {
  const [on, setOn] = useState(audioManager.isEnabled());
  const [playing, setPlaying] = useState(audioManager.isPlaying());
  useEffect(() => audioManager.onChange(setOn), []);
  useEffect(() => audioManager.onPlayState(setPlaying), []);
  return (
    <button
      type="button"
      className={`theme-toggle sound-toggle ${className}`}
      style={style}
      role="switch"
      aria-checked={on}
      aria-label={`Sound ${on ? "on" : "off"}`}
      title={on ? "Mute sound" : "Turn sound on"}
      onClick={() => audioManager.setEnabled(!on)}
    >
      <span className={`sound-wave${playing ? " is-playing" : ""}`} aria-hidden="true">
        {Array.from({ length: BARS }, (_, i) => (
          <span key={i} className="sound-wave__bar" style={{ "--i": i }} />
        ))}
        <MusicNote />
      </span>
    </button>
  );
}
