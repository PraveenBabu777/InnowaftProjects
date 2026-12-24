import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { whenRevealed } from "../../loading/readiness";
import { glideTo } from "../../scroll/smoothScroll";
import { coverBackground } from "../fluid/backgroundCover";
import { finale, services } from "./content";
import { createWordSmoke } from "./wordSmoke";
import "./ServiceWorlds.css";

/* Home, after the hero: the four services, each a full screen with its own 3D world. The screen
 * stays put (sticky) while the page scrolls past it natively; the scroll position alone says
 * where the camera is on its flight through the worlds (stage.js). Nothing snaps and nothing is
 * held: around each service the flight slows to a stop by itself, so a page left anywhere near
 * a service shows it well framed. After the last one the flight goes on to a line of words on the ground
 * (groundWords.js), which the scroll then turns to dust. */

const STEP = 1.3; // screens of scrolling from one service to the next
const REST = 0.15; // share of a step, at both ends, in which the camera stands still
const WORDS_READ = 0.35, WORDS_GONE = 1.7; // screens the words on the ground stay, and in which they turn to dust
const TAIL = 0.1; // screens the bare ground stays
const WORLDS_SCREENS = 1 + 4 * STEP + WORDS_READ + WORDS_GONE + TAIL;

const clamp = (v) => Math.min(1, Math.max(0, v));
const glide = (t) => t * t * t * (t * (6 * t - 15) + 10);
/** Scrolled distance in screens → place on the flight. Below 0 the section is still rising into view. */
function placeOf(screens) {
  if (screens <= 0) return Math.max(-1, screens);
  const p = Math.min(4, screens / STEP), i = Math.min(3, Math.floor(p)); // 4: above the words
  if (p === 4) return 4 + clamp((screens - 4 * STEP - WORDS_READ) / WORDS_GONE);
  return i + glide(clamp((p - i - REST) / (1 - REST * 2)));
}

/* Two sets of scenery for the same section, in the same colours: v1 the first worlds, v2 the detailed models (default).
 * The switch at the bottom right changes it and it is remembered; ?worlds=v1 in the link opens one. */
const STAGES = { v1: () => import("../ServiceWorldsV1/stage"), v2: () => import("./stage") };
const DEFAULT = "v2", KEY = "service-worlds";
const firstVersion = () => {
  let v = new URLSearchParams(location.search).get("worlds"); try { v ??= localStorage.getItem(KEY); } catch { /* private mode */ }
  return Object.hasOwn(STAGES, v ?? "") ? v : DEFAULT;
};

export const canShowWorlds = () => {
  if (new URLSearchParams(location.search).has("nowebgl")) return false;
  try { const gl = document.createElement("canvas").getContext("webgl2"); gl?.getExtension("WEBGL_lose_context")?.loseContext(); return !!gl; } catch { return false; }
};

export default function ServiceWorlds({ vp, live, onFail, hold = 0 }) { // hold: screens the last world stays put while the services book fades in over it
  const root = useRef(null), host = useRef(null), pin = useRef(null), panels = useRef([]), marks = useRef([]), stage = useRef(null), action = useRef(null), smoke = useRef(null), height = useRef(vp.h);
  const [load, setLoad] = useState(false), [version, setVersion] = useState(firstVersion);
  height.current = vp.h;

  const read = useCallback(() => {
    const top = root.current ? root.current.getBoundingClientRect().top : 1e6, screens = -top / height.current;
    return { u: placeOf(screens), inView: screens > -1 && screens < (hold ? WORLDS_SCREENS - 1 + hold : WORLDS_SCREENS) }; // under the book it is out of sight
  }, [hold]);

  // the words travel with the camera and form out of smoke at each service (wordSmoke.js; reduced motion: a
  // plain fade): written straight to the elements, no React render per frame
  const paint = useCallback((u, button) => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, at = Math.max(0, u);
    panels.current.forEach((el, i) => {
      if (!el) return; const d = at - i, a = 1 - glide(clamp((Math.abs(d) - 0.08) / 0.3));
      if (smoke.current) smoke.current.set(i, a <= 0.002 ? 0 : i ? a : a * clamp((u + 0.2) / 0.18)); // the first one waits until the section has nearly risen
      else { el.style.opacity = a.toFixed(3); el.style.visibility = a > 0.002 ? "visible" : "hidden"; }
      el.style.transform = calm ? "" : `translate3d(0, ${(-d * height.current * 0.42).toFixed(1)}px, 0)`;
    });
    const now = Math.round(at); marks.current.forEach((el, i) => { if (!el) return; if (i === now) el.setAttribute("aria-current", "true"); else el.removeAttribute("aria-current"); });
    // the button is painted on the ground; the link lies exactly over it
    const link = action.current; if (!link) return; link.style.visibility = button ? "visible" : "hidden"; if (!button) return;
    const w = pin.current.clientWidth, h = height.current; Object.assign(link.style, { width: `${(button.w * w).toFixed(1)}px`, height: `${(button.h * h).toFixed(1)}px`, transform: `translate3d(${(button.l * w).toFixed(1)}px, ${(button.t * h).toFixed(1)}px, 0)` });
  }, []);

  // fetched once the hero has had its entrance, or as soon as the visitor scrolls: ready before it is reached
  useEffect(() => {
    if (!live) return undefined;
    let timer; const go = () => { clearTimeout(timer); removeEventListener("scroll", go); setLoad(true); };
    whenRevealed().then(() => { timer = setTimeout(go, 4000); if (scrollY > 0) go(); else addEventListener("scroll", go, { passive: true, once: true }); });
    return () => { clearTimeout(timer); removeEventListener("scroll", go); };
  }, [live]);

  useLayoutEffect(() => {
    if (!live || matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const s = smoke.current = createWordSmoke(() => panels.current);
    return () => { smoke.current = null; s.dispose(); };
  }, [live]);

  useEffect(() => {
    if (!live || !load) return undefined;
    let gone = false;
    STAGES[version]().then(({ createStage }) => {
      if (gone) return;
      const s = createStage(host.current, { read, calm: matchMedia("(prefers-reduced-motion: reduce)").matches, onReady: () => { stage.current = s; }, onLost: onFail, onStep: paint });
      cleanup = () => s.dispose();
    }).catch(() => { if (!gone) onFail(); });
    let cleanup = null;
    return () => { gone = true; stage.current = null; cleanup?.(); };
  }, [live, load, version, read, paint, onFail]);

  // while the section covers the page, the artwork behind it rests
  useLayoutEffect(() => {
    if (!live) return undefined;
    let raf = 0;
    const on = () => {
      raf = 0; const top = root.current?.getBoundingClientRect().top ?? 1;
      coverBackground(top <= 0 && !!stage.current); pin.current?.style.setProperty("--rise", clamp(top / height.current).toFixed(3));
      if (!stage.current) paint(read().u);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(on); };
    on(); addEventListener("scroll", kick, { passive: true });
    return () => { cancelAnimationFrame(raf); removeEventListener("scroll", kick); coverBackground(false); };
  }, [live, read, paint, vp.h]);

  const go = (i) => { const el = root.current; if (el) glideTo(el.getBoundingClientRect().top + scrollY + i * STEP * vp.h); };
  const choose = (v) => {
    setVersion(v); try { localStorage.setItem(KEY, v); } catch { /* private mode */ }
    const url = new URL(location.href); if (url.searchParams.has("worlds")) { url.searchParams.set("worlds", v); history.replaceState(history.state, "", url); }
  };
  const panel = (s, i) => (
    <article key={s.id} ref={(el) => { panels.current[i] = el; }} className="worlds__panel">
      <h3 className="worlds__title">{s.title.map((line) => <span key={line}>{line} </span>)}</h3>
      <p className="worlds__text">{s.text}</p>
    </article>
  );

  if (!live) {
    return <section className="worlds worlds--plain" aria-label="Services"><h2 className="worlds__name">Services</h2>{services.map((s, i) => <div key={s.id} className="worlds__page" style={{ minHeight: vp.h }}>{panel(s, i)}</div>)}<div className="worlds__page" style={{ minHeight: vp.h }}><div className="worlds__panel"><h3 className="worlds__title">{finale.title}</h3><p className="worlds__text">{finale.text}</p><a className="worlds__link" href={finale.href}>{finale.action}</a></div></div></section>;
  }
  return (
    <section ref={root} className={`worlds worlds--${version}`} style={{ height: vp.h * (WORLDS_SCREENS + hold) }} aria-label="Services">
      <div ref={pin} className="worlds__pin" style={{ height: vp.h }}>
        <div ref={host} className="worlds__stage" aria-hidden="true" />
        <h2 className="worlds__name">Services</h2>
        {services.map(panel)}
        <div className="worlds__name"><h3>{finale.title}</h3><p>{finale.text}</p></div>
        <a ref={action} className="worlds__action" href={finale.href} aria-label={finale.action} onPointerEnter={() => stage.current?.hover(true)} onPointerLeave={() => stage.current?.hover(false)} onFocus={() => stage.current?.hover(true)} onBlur={() => stage.current?.hover(false)} />
        <nav className="worlds__rail" aria-label="Services">
          {services.map((s, i) => <button key={s.id} ref={(el) => { marks.current[i] = el; }} type="button" onClick={() => go(i)} aria-label={s.title.join(" ")}><span /></button>)}
        </nav>
        <div className="worlds__versions" role="group" aria-label="Version of the 3D worlds">
          {Object.keys(STAGES).map((v) => <button key={v} type="button" aria-pressed={v === version} aria-label={`Version ${v.slice(1)}`} onClick={() => choose(v)}>{v.toUpperCase()}</button>)}
        </div>
      </div>
    </section>
  );
}
