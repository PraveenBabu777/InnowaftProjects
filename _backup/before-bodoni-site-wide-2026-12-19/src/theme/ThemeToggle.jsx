import { useEffect, useId, useRef, useState } from "react";
import { theme, setTheme, previewTheme, themeSwitching, onThemeChange } from "./theme";
import { markManualThemeChoice } from "./projectMilestones";
import "./ThemeToggle.css";

/** Moon-and-star icon for Dark mode (moon-star.svg); gradient ids are unique per instance. */
function MoonStar() {
  const uid = useId().replace(/:/g, "");
  const stops = (
    <>
      <stop className="moon-star__s0" />
      <stop className="moon-star__s1" offset="0.326923" />
      <stop className="moon-star__s2" offset="1" />
    </>
  );
  return (
    <svg className="moon-star" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path d="M17.7422 2.25L18.037 3.0466C18.4235 4.09117 18.6167 4.61345 18.9977 4.99445C19.3787 5.37545 19.901 5.56871 20.9456 5.95523L21.7422 6.25L20.9456 6.54477C19.901 6.93129 19.3787 7.12455 18.9977 7.50555C18.6167 7.88655 18.4235 8.40883 18.037 9.4534L17.7422 10.25L17.4474 9.4534C17.0609 8.40883 16.8676 7.88655 16.4866 7.50555C16.1056 7.12455 15.5834 6.93129 14.5388 6.54477L13.7422 6.25L14.5388 5.95523C15.5834 5.56871 16.1056 5.37545 16.4866 4.99445C16.8676 4.61345 17.0609 4.09117 17.4474 3.0466L17.7422 2.25Z" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" stroke={`url(#${uid}a)`} />
      <path d="M21.2422 14.3284C20.0425 14.9689 18.6723 15.3321 17.2173 15.3321C12.4913 15.3321 8.66011 11.5009 8.66011 6.77485C8.66011 5.31986 9.02324 3.94968 9.66382 2.75C5.40984 3.74698 2.24219 7.56513 2.24219 12.1231C2.24219 17.4399 6.55229 21.75 11.8691 21.75C16.4271 21.75 20.2452 18.5824 21.2422 14.3284Z" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" stroke={`url(#${uid}b)`} />
      <defs>
        <linearGradient id={`${uid}a`} x1="17.7422" y1="2.25" x2="17.7422" y2="10.25" gradientUnits="userSpaceOnUse">{stops}</linearGradient>
        <linearGradient id={`${uid}b`} x1="11.7422" y1="2.75" x2="11.7422" y2="21.75" gradientUnits="userSpaceOnUse">{stops}</linearGradient>
      </defs>
    </svg>
  );
}

/** Sun icon for Light mode (sun-01.svg), in its own colours. */
function Sun() {
  const uid = useId().replace(/:/g, "");
  const stops = (
    <>
      <stop stopColor="#D30E0E" />
      <stop offset="0.317308" stopColor="#B64000" />
      <stop offset="0.668269" stopColor="#0E005B" />
      <stop offset="1" />
    </>
  );
  return (
    <svg className="sun-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path d="M17 12C17 14.7614 14.7614 17 12 17C9.23858 17 7 14.7614 7 12C7 9.23858 9.23858 7 12 7C14.7614 7 17 9.23858 17 12Z" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" stroke={`url(#${uid}a)`} />
      <path d="M12.1247 3.25H11.9997M12.1242 20.75H11.9992M20.75 12.125V12M3.25 12.125V12M18.2752 5.90098L18.1868 5.81259M5.90051 18.275L5.81212 18.1866M18.0987 18.2756L18.187 18.1872M5.72429 5.9012L5.81267 5.81282M12.2497 3.25C12.2497 3.38807 12.1378 3.5 11.9997 3.5C11.8616 3.5 11.7497 3.38807 11.7497 3.25C11.7497 3.11193 11.8616 3 11.9997 3C12.1378 3 12.2497 3.11193 12.2497 3.25ZM12.2492 20.75C12.2492 20.8881 12.1373 21 11.9992 21C11.8611 21 11.7492 20.8881 11.7492 20.75C11.7492 20.6119 11.8611 20.5 11.9992 20.5C12.1373 20.5 12.2492 20.6119 12.2492 20.75ZM20.75 12.25C20.6119 12.25 20.5 12.1381 20.5 12C20.5 11.8619 20.6119 11.75 20.75 11.75C20.8881 11.75 21 11.8619 21 12C21 12.1381 20.8881 12.25 20.75 12.25ZM3.25 12.25C3.11193 12.25 3 12.1381 3 12C3 11.8619 3.11193 11.75 3.25 11.75C3.38807 11.75 3.5 11.8619 3.5 12C3.5 12.1381 3.38807 12.25 3.25 12.25ZM18.3636 5.98937C18.266 6.087 18.1077 6.087 18.01 5.98937C17.9124 5.89174 17.9124 5.73345 18.01 5.63582C18.1077 5.53819 18.266 5.53819 18.3636 5.63582C18.4612 5.73345 18.4612 5.89174 18.3636 5.98937ZM5.9889 18.3634C5.89127 18.461 5.73297 18.461 5.63534 18.3634C5.53771 18.2658 5.53771 18.1075 5.63534 18.0099C5.73297 17.9122 5.89127 17.9122 5.9889 18.0099C6.08653 18.1075 6.08653 18.2658 5.9889 18.3634ZM18.0103 18.364C17.9126 18.2663 17.9126 18.108 18.0103 18.0104C18.1079 17.9128 18.2662 17.9128 18.3638 18.0104C18.4614 18.108 18.4614 18.2663 18.3638 18.364C18.2662 18.4616 18.1079 18.4616 18.0103 18.364ZM5.6359 5.98959C5.53827 5.89196 5.53827 5.73367 5.6359 5.63604C5.73353 5.53841 5.89182 5.53841 5.98945 5.63604C6.08708 5.73367 6.08708 5.89196 5.98945 5.98959C5.89182 6.08722 5.73353 6.08722 5.6359 5.98959Z" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" stroke={`url(#${uid}b)`} />
      <defs>
        <linearGradient id={`${uid}a`} x1="12" y1="7" x2="12" y2="17" gradientUnits="userSpaceOnUse">{stops}</linearGradient>
        <linearGradient id={`${uid}b`} x1="12" y1="3" x2="12" y2="21" gradientUnits="userSpaceOnUse">{stops}</linearGradient>
      </defs>
    </svg>
  );
}

/** Light / Dark switch. Shows the current mode; click (or Enter/Space) switches. */
export default function ThemeToggle({ className = "", style }) {
  const [mode, setMode] = useState(theme.current);
  useEffect(() => onThemeChange((t) => setMode(t.current)), []);
  const dark = mode === "dark";
  const clicked = useRef(false); // after a click, no new preview until the cursor has left once
  return (
    <button
      type="button"
      className={`theme-toggle ${className}`}
      style={style}
      role="switch"
      aria-checked={dark}
      aria-label={`Dark mode ${dark ? "on" : "off"}`}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      // hover (mouse only): a smoke preview of the other theme seeps in from the top-right corner
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse" && !clicked.current) previewTheme(true, e.currentTarget.getBoundingClientRect());
      }}
      onPointerLeave={(e) => {
        // (the switch's own page snapshot fires a leave mid-transition: only a real leave counts)
        if (!themeSwitching()) clicked.current = false;
        if (e.pointerType === "mouse") previewTheme(false);
      }}
      onClick={() => {
        clicked.current = true;
        markManualThemeChoice();
        // the switch spreads from the top-right corner too (carrying on the preview's smoke)
        setTheme(dark ? "light" : "dark", { origin: { x: window.innerWidth, y: 0 } });
      }}
    >
      <span className="theme-toggle__icon" aria-hidden="true">
        {dark ? <MoonStar /> : <Sun />}
      </span>
      <span className="theme-toggle__label">{dark ? "Dark" : "Light"}</span>
    </button>
  );
}
