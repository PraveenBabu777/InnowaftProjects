import { useId } from "react";

/** Menu icon (menu-03.svg) in its own gradient colours; gradient ids are unique per instance. */
function MenuIcon() {
  const uid = useId().replace(/:/g, "");
  const stops = (
    <>
      <stop className="menu-icon__s0" />
      <stop className="menu-icon__s1" offset="0.1875" />
      <stop className="menu-icon__s2" offset="0.5" />
      <stop className="menu-icon__s3" offset="1" />
    </>
  );
  return (
    <svg className="menu-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path d="M10 5H20" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" stroke={`url(#${uid}a)`} />
      <path d="M4 12H20" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" stroke={`url(#${uid}b)`} />
      <path d="M4 19H14" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" stroke={`url(#${uid}c)`} />
      <defs>
        <linearGradient id={`${uid}a`} x1="14.5" y1="4.5" x2="15" y2="6" gradientUnits="userSpaceOnUse">{stops}</linearGradient>
        <linearGradient id={`${uid}b`} x1="12.5" y1="11.5" x2="12" y2="13" gradientUnits="userSpaceOnUse">{stops}</linearGradient>
        <linearGradient id={`${uid}c`} x1="8.5" y1="18.5" x2="9" y2="20" gradientUnits="userSpaceOnUse">{stops}</linearGradient>
      </defs>
    </svg>
  );
}

/** Close (×) icon, drawn in the same stroke style as the menu icon. */
function CloseIcon() {
  return (
    <svg className="menu-icon menu-icon--close" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path d="M6 6L18 18M18 6L6 18" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" stroke="currentColor" />
    </svg>
  );
}

/** "Menu" pill in the header, same look and hover/click effects as the theme toggle.
 *  While the menu is open it stays lit (the hover state) and reads "Close" with a cross. */
export default function MenuButton({ className = "", style, onClick, open = false }) {
  return (
    <button
      type="button"
      className={`theme-toggle menu-button${open ? " is-lit" : ""} ${className}`}
      style={style}
      onClick={onClick}
      aria-label={open ? "Close menu" : "Menu"}
      aria-expanded={open}
      aria-controls="site-menu"
    >
      <span className="theme-toggle__icon" aria-hidden="true">
        {open ? <CloseIcon /> : <MenuIcon />}
      </span>
      <span className="theme-toggle__label">{open ? "Close" : "Menu"}</span>
    </button>
  );
}
