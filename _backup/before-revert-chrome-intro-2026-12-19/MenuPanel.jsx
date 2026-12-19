import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./MenuPanel.css";
import { currentPage, goToPage } from "../../router/useRoute";

/* Site menu (Figma "Frame 263"): four stacked tabs at the bottom-right, each 130px tall,
 * growing in length by position (298 · 447 · 566 · 670, the staircase) — in order
 * HOME · ABOUT US · PROJECTS · CONTACT US (gradient = the current page) — Anton SC 80px.
 * Slides in from the right edge as a staircase. */
const ITEMS = [
  { id: "home", label: "HOME", len: 298 },
  { id: "about", label: "ABOUT US", len: 447, href: "https://innowaft.com/about" },
  { id: "projects", label: "PROJECTS", len: 566 },
  { id: "contact", label: "CONTACT US", len: 670, href: "https://innowaft.com/contact" },
];
const CLOSE_MS = 420;

function smoothTo(y) {
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: y, left: 0, behavior: reduce ? "auto" : "smooth" });
}

export default function MenuPanel({ open, onClose, buttonSelector }) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const navRef = useRef(null);

  // mount → next frame "shown" (slide in); close → slide out, then unmount
  useEffect(() => {
    if (open) {
      setMounted(true);
      const r = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
      return () => cancelAnimationFrame(r);
    }
    setShown(false);
    const t = setTimeout(() => setMounted(false), CLOSE_MS);
    return () => clearTimeout(t);
  }, [open]);

  // focus the first item when opened; Esc / click outside closes
  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => navRef.current?.querySelector("button")?.focus({ preventScroll: true }), 120);
    const onKey = (e) => {
      if (e.key === "Escape") {
        onClose();
        document.querySelector(buttonSelector)?.focus({ preventScroll: true });
      }
    };
    const onDown = (e) => {
      if (navRef.current?.contains(e.target) || e.target.closest?.(buttonSelector)) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown, true);
    };
  }, [open, onClose, buttonSelector]);

  const go = (id) => {
    // HOME / PROJECTS are pages: switching plays the loading screen (pageLoader.js).
    // On the page already: just scroll to its top. (Project pages highlight PROJECTS.)
    if (id === "home" || id === "projects") {
      const here = currentPage() === id;
      if (here) smoothTo(0);
      else goToPage(id);
    }
    // ABOUT US / CONTACT US: the real pages on innowaft.com (same links as innowaft.dev)
    const item = ITEMS.find((it) => it.id === id);
    if (item?.href) window.open(item.href, "_blank", "noopener,noreferrer");
    onClose();
  };

  if (!mounted) return null;
  return createPortal(
    <nav
      ref={navRef}
      id="site-menu"
      className={`site-menu${shown ? " is-open" : ""}`}
      aria-label="Site menu"
    >
      <ul className="site-menu__stack">
        {ITEMS.map((it) => ({ ...it, current: it.id === (currentPage() === "home" ? "home" : "projects") })).map((it, i) => (
          <li key={it.id} className="site-menu__row" style={{ "--len": `${it.len}px`, "--i": i }}>
            <button
              type="button"
              className={`site-menu__tab${it.current ? " is-current" : ""}`}
              aria-current={it.current ? "page" : undefined}
              tabIndex={shown ? 0 : -1}
              onClick={() => go(it.id)}
            >
              <span className="site-menu__label">{it.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>,
    document.body
  );
}
