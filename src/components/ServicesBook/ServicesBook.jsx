import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { whenRevealed } from "../../loading/readiness";
import { book, wakeBook } from "./bookState";
import { cover, services } from "./bookContent";
import "./ServicesBook.css";

gsap.registerPlugin(ScrollTrigger);
const BookStage = lazy(() => import("./BookStage"));

/* Home, after the service worlds: Innowaft's services as a real book on a table. It opens and turns its
 * pages with the scroll, in both directions; when the scroll stops, the paper stops with it.
 * It has its own pinned screen. That screen lies over the last of the service worlds, which holds
 * still for BOOK_ENTER screens while the book fades in on top of it (`over`, set by HomeScreen);
 * then the ScrollTrigger timeline below runs over the next BOOK_SCROLL screens of the page. */

/* The story, in screens of scrolling. */
const OPEN = 1.45, FIRST = 0.95, TURN = 1, READ = 0.55, END = 0.6;
export const BOOK_ENTER = 0.9; // screens of scrolling that bring the book in
const BOOK_SCROLL = 0.3 + OPEN + FIRST * 0.8 + READ + 3 * (TURN + READ) + END;

const CAPTION_W = 640; // narrower than this the printed text is too small to read comfortably: a caption repeats it

/* Where the camera stands. az / el: direction in radians; w × h: the area that must fit. */
function shots({ w, h }) {
  const tall = w / h < 0.8; // phones and upright tablets: the book fills the width
  return tall
    ? { closed: { az: -0.4, el: 0.86, w: 2.3, h: 2.7, x: 0.72, y: 0.05, z: 0.05 }, lift: { az: -0.25, el: 0.95, w: 3.1, h: 3, x: 0.3, y: 0.25, z: 0 }, title: { az: -0.06, el: 1.1, w: 3.1, h: 2.4, x: 0.1, y: 0.1, z: 0 }, read: { az: 0, el: 1.2, w: 3.24, h: 2.4, x: -0.06, y: 0.08, z: 0 }, end: { az: 0.07, el: 1.08, w: 3.4, h: 2.5, x: -0.06, y: 0.05, z: 0 }, shift: w < CAPTION_W ? 0.07 : 0 }
    : { closed: { az: -0.46, el: 0.8, w: 3.4, h: 3, x: 0.7, y: 0.04, z: 0.06 }, lift: { az: -0.32, el: 0.86, w: 4.2, h: 3.5, x: 0.3, y: 0.32, z: 0.06 }, title: { az: -0.14, el: 1.02, w: 3.8, h: 2.75, x: 0.02, y: 0.08, z: 0.04 }, read: { az: -0.04, el: 1.14, w: 3.6, h: 2.46, x: -0.05, y: 0.08, z: 0.05 }, end: { az: 0.1, el: 0.96, w: 4, h: 3, x: -0.06, y: 0.04, z: 0 }, shift: 0 };
}

function story(vp) {
  const s = shots(vp), tl = gsap.timeline({ paused: true, defaults: { ease: "none" } }), t = book.turns;
  Object.assign(book, { cover: 0, shift: s.shift }); Object.assign(book.view, s.closed); t.forEach((l) => { l.p = 0; });
  let at = 0.3;
  // the camera gives the standing cover room, then leans in to the first page
  tl.to(book.view, { ...s.lift, duration: at + OPEN * 0.45, ease: "sine.inOut" }, 0).to(book.view, { ...s.title, duration: OPEN * 0.55, ease: "sine.inOut" }, at + OPEN * 0.45);
  tl.to(book, { cover: 1, duration: OPEN, ease: "sine.inOut" }, at);
  at += OPEN - FIRST * 0.2; // the title page follows as the cover comes to rest
  tl.to(t[0], { p: 1, duration: FIRST, ease: "sine.inOut" }, at); tl.to(book.view, { ...s.read, duration: FIRST, ease: "sine.inOut" }, at);
  at += FIRST + READ;
  for (let i = 1; i < t.length; i++) {
    tl.to(t[i], { p: 1, duration: TURN, ease: "sine.inOut" }, at);
    // the camera only breathes with the page: a little lower while it stands up, back again to read
    tl.to(book.view, { el: s.read.el - 0.07, az: s.read.az + 0.03, duration: TURN / 2, ease: "sine.inOut" }, at).to(book.view, { el: s.read.el, az: s.read.az, duration: TURN / 2, ease: "sine.inOut" }, at + TURN / 2);
    at += TURN + READ;
  }
  tl.to(book.view, { ...s.end, duration: END, ease: "sine.inOut" }, at);
  return tl;
}
/** Which spread lies open: -1 none, 0 Games … 3 Hybrid Applications. */
const openSpread = () => book.turns.reduce((n, v) => n + (v.p > 0.5 ? 1 : 0), 0) - 1;

class Safe extends Component { // the 3D part failed to load or to start: show the words instead
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export const canShowBook = () => {
  if (new URLSearchParams(location.search).has("nowebgl")) return false;
  try { const gl = document.createElement("canvas").getContext("webgl2"); gl?.getExtension("WEBGL_lose_context")?.loseContext(); return !!gl; } catch { return false; }
};

export default function ServicesBook({ vp, live, onFail, over }) {
  const root = useRef(null), section = useRef(null), [load, setLoad] = useState(false), [ready, setReady] = useState(false), [spread, setSpread] = useState(-1);
  const phone = vp.w < CAPTION_W && vp.w / vp.h < 0.8;

  // fetched after the hero has had its entrance, or as soon as the visitor starts to scroll
  useEffect(() => {
    if (!live) return undefined;
    let timer; const go = () => { clearTimeout(timer); removeEventListener("scroll", go); setLoad(true); };
    whenRevealed().then(() => { timer = setTimeout(go, 4500); if (scrollY > 0) go(); else addEventListener("scroll", go, { passive: true, once: true }); });
    return () => { clearTimeout(timer); removeEventListener("scroll", go); };
  }, [live]);

  // coming in
  useEffect(() => {
    if (!live) return undefined;
    const update = () => {
      const el = section.current, p = book.enter; if (!el) return;
      el.toggleAttribute("data-open", p > 0); // not a class: React rewrites className when the book becomes ready
      // first the last world goes into the page colour, then the book comes out of it: never two pictures at once
      el.style.setProperty("--veil", Math.min(1, p / 0.42).toFixed(4));
      el.style.setProperty("--in", Math.min(1, Math.max(0, (p - 0.42) / 0.5)).toFixed(4));
      wakeBook();
    };
    const tween = gsap.fromTo(book, { enter: 0 }, { enter: 1, ease: "none", onUpdate: update, scrollTrigger: { trigger: root.current, start: "top top", end: `+=${vp.h * BOOK_ENTER}`, scrub: 0.4 } });
    update();
    return () => { tween.scrollTrigger?.kill(); tween.kill(); };
  }, [vp.w, vp.h, live, over]);

  // the scroll turns the pages
  useEffect(() => {
    if (!live) return undefined;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tl = story(vp), where = { trigger: root.current, start: `top top-=${vp.h * BOOK_ENTER}`, end: `+=${vp.h * BOOK_SCROLL}` };
    const show = () => { setSpread(openSpread()); wakeBook(); };
    let trigger;
    if (calm) { // no movement: the book is simply open at the page the scroll has reached
      const stops = [[0, 0]]; let at = 0.3 + OPEN + FIRST * 0.8 + 0.01; // [scrolled this far, show this moment]
      for (let i = 0; i < 4; i++) { stops.push([i ? at - TURN / 2 : 0.7, at]); at += TURN + READ; }
      const jump = (self) => { const now = self.progress * BOOK_SCROLL; tl.time(stops.filter(([from]) => from <= now).pop()[1]); show(); };
      trigger = ScrollTrigger.create({ ...where, onUpdate: jump, onRefresh: jump });
    } else {
      tl.eventCallback("onUpdate", show);
      trigger = ScrollTrigger.create({ ...where, animation: tl, scrub: 0.55 }); // follows the scroll with a soft hand
    }
    show();
    return () => { trigger.kill(); tl.kill(); };
  }, [vp.w, vp.h, live, over]); // eslint-disable-line react-hooks/exhaustive-deps

  const done = useCallback(() => setReady(true), []);
  const now = services[spread];
  return (
    <div ref={root} className="services-book-scroll" style={live ? { height: vp.h * (1 + BOOK_ENTER + BOOK_SCROLL), marginTop: over ? -vp.h * (1 + BOOK_ENTER) : 0 } : undefined}>
    <section ref={section} style={live ? { height: vp.h } : { minHeight: vp.h }} className={`services-book${live ? "" : " services-book--plain"}${ready ? " is-ready" : ""}`} aria-labelledby="services-book-title">
      {live && load && (
        <div className="services-book__stage" aria-hidden="true">
          <Safe onFail={onFail}><Suspense fallback={null}><BookStage onReady={done} onLost={onFail} /></Suspense></Safe>
        </div>
      )}
      {/* phones: the open page in readable type, under the book */}
      {live && phone && (
        <div className={`services-book__caption${now ? " is-on" : ""}`} aria-hidden="true">
          {services.map((s, i) => <div key={s.id} className={i === spread ? "is-on" : ""}><h3>{s.title}</h3><p>{s.text}</p></div>)}
        </div>
      )}
      <div className={live ? "services-book__words" : "services-book__list"}>
        <h2 id="services-book-title">{cover.title.join(" ").toLowerCase().replace(/^./, (c) => c.toUpperCase())}</h2>
        <p>{cover.subtitle.join(" ")}</p>
        <ul>{services.map((s) => <li key={s.id}><h3>{s.title}</h3><p>{s.text}</p></li>)}</ul>
      </div>
    </section>
    </div>
  );
}
