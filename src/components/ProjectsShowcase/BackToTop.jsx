import { useEffect, useId, useState } from "react";
import { COMPACT_W, COMPACT_H } from "../../layout/viewport";

/* "Back to top" pill: appears once the visitor has scrolled past the third project,
 * same pill / liquid hover as the header buttons; glides back to the top on click. */
const AFTER = "project-03";

function ArrowUp() {
  const uid = useId().replace(/:/g, "");
  return (
    <svg className="menu-icon back-to-top__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path d="M12 19V5M5.5 11.5L12 5L18.5 11.5" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" stroke={`url(#${uid}g)`} />
      <defs>
        <linearGradient id={`${uid}g`} x1="12" y1="5" x2="12" y2="19" gradientUnits="userSpaceOnUse">
          <stop className="menu-icon__s0" />
          <stop className="menu-icon__s1" offset="0.1875" />
          <stop className="menu-icon__s2" offset="0.5" />
          <stop className="menu-icon__s3" offset="1" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export default function BackToTop() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = document.getElementById(AFTER);
      const vh = window.innerHeight;
      // small screens: the footer's wordmark fills the bottom corner, so the pill steps
      // aside once the footer is coming up (the header logo also leads back to the top)
      const small = window.innerWidth < COMPACT_W || vh < COMPACT_H;
      const foot = small && document.querySelector(".site-footer");
      const footerUp = !!foot && foot.getBoundingClientRect().top < vh * 0.6;
      setShown(!!el && el.getBoundingClientRect().bottom < vh * 0.5 && !footerUp);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <button
      type="button"
      className={`theme-toggle back-to-top${shown ? " is-shown" : ""}`}
      aria-label="Back to the top"
      aria-hidden={!shown}
      tabIndex={shown ? 0 : -1}
      onClick={() => {
        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, left: 0, behavior: reduce ? "auto" : "smooth" });
      }}
    >
      <span className="theme-toggle__icon" aria-hidden="true">
        <ArrowUp />
      </span>
      <span className="theme-toggle__label">Back to top</span>
    </button>
  );
}
