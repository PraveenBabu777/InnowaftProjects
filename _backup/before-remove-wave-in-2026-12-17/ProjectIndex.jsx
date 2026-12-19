import { useEffect, useRef, useState } from "react";
import { audioManager } from "../../audio/audioManager";
import { cachedUrl } from "../../loading/readiness";
import { updateProjectMilestones, leaveProjectMilestones } from "../../theme/projectMilestones";

/* Project index: the small thumbnails on the left. Navigation for the projects already
 * on this page (same data, same order) — never links to other pages.
 *  - appears only after Project 01 has finished its own reveal ("wavein:settled"),
 *    then stays available while the project list is on screen
 *  - the project nearest the middle of the screen is the active thumbnail (a bit larger);
 *    the strip slides so the active one stays centred
 *  - click → smooth scroll to that project's section (#project-NN), same page */
const pad = (i) => String(i + 1).padStart(2, "0");

function scrollToProject(i) {
  const el = document.getElementById(`project-${pad(i)}`);
  if (!el) return;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  // native smooth scroll: the site's wheel smoothing resyncs from the scroll events
  // land with the image near the top and the name + tags comfortably in view (measured, any size)
  const r = el.getBoundingClientRect();
  const cap = el.querySelector(".showcase__caption")?.getBoundingClientRect();
  const extra = cap ? Math.max(0, cap.bottom - r.top - window.innerHeight * 0.8) : 0;
  const top = r.top + window.scrollY + Math.min(extra, r.height * 0.25);
  window.scrollTo({ top, left: 0, behavior: reduce ? "auto" : "smooth" });
}

export default function ProjectIndex({ projects }) {
  const [ready, setReady] = useState(false); // Project 01 has been introduced
  const [intro, setIntro] = useState(false); // first staggered entrance
  const [onList, setOnList] = useState(false); // the project list is on screen
  const [active, setActive] = useState(0);
  const lock = useRef(null); // { i, until }: keeps the clicked project active while travelling
  const current = useRef(null); // last active project (for the change tap)
  const lastTap = useRef(0);
  const trackRef = useRef(null);
  const itemRefs = useRef([]);

  // reveal after Project 01's image has settled
  useEffect(() => {
    const first = document.getElementById("project-01");
    if (!first) return undefined;
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      setReady(true);
      setIntro(true);
      setTimeout(() => setIntro(false), 1400);
    };
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      // no image animation to wait for: appear once Project 01 is well in view
      const io = new IntersectionObserver(([e]) => e.isIntersecting && (go(), io.disconnect()), { threshold: 0.6 });
      io.observe(first);
      return () => io.disconnect();
    }
    first.addEventListener("wavein:settled", go, { once: true });
    // fallback: scrolled quickly past Project 01 before its image could settle
    const past = () => {
      if (first.getBoundingClientRect().bottom < window.innerHeight * 0.5) go();
    };
    window.addEventListener("scroll", past, { passive: true });
    past();
    return () => {
      first.removeEventListener("wavein:settled", go);
      window.removeEventListener("scroll", past);
    };
  }, []);

  // Continuous strip motion: a fractional position (e.g. 2.4 = 40% of the way from project 03
  // to 04) follows the scroll, smoothed every frame; the strip glides and every thumbnail's
  // size eases with its distance from that position (no steps, no restarting transitions).
  useEffect(() => {
    const H = 48; // slot height (px)
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, cur = null, last = 0;
    // the strip can also be scrolled on its own (wheel / trackpad over it): an offset in
    // slots on top of the page position; any page scroll lets it glide back to the project
    let offset = 0, browsing = false, base = 0;
    const n = projects.length;
    // the strip is display:none on small screens: no per-frame measuring there
    const hiddenStrip = () => !trackRef.current?.offsetParent;
    const target = () => {
      const mid = window.innerHeight / 2;
      const c = [];
      projects.forEach((_, i) => {
        const el = document.getElementById(`project-${pad(i)}`);
        if (el) { const r = el.getBoundingClientRect(); c.push(r.top + r.height / 2); }
      });
      if (!c.length) return 0;
      if (mid <= c[0]) return 0;
      for (let i = 0; i < c.length - 1; i++) {
        if (mid <= c[i + 1]) return i + (mid - c[i]) / (c[i + 1] - c[i] || 1);
      }
      return c.length - 1;
    };
    const apply = (pos) => {
      const track = trackRef.current;
      if (!track) return;
      const boxH = track.parentElement.clientHeight;
      // each slot grows with its thumbnail, so an enlarged thumbnail pushes its neighbours
      // apart instead of covering them
      const hs = [];
      itemRefs.current.forEach((li, i) => {
        if (!li) return;
        const d = Math.abs(i - pos);
        const k = Math.exp(-d * d * 1.1); // 1 at the centre, ~0.33 one slot away, ~0 beyond
        const h = H * (1 + k * 0.44);
        hs[i] = h;
        li.style.setProperty("--k", k.toFixed(3));
        li.style.height = `${h.toFixed(2)}px`;
        li.style.zIndex = String(Math.round(k * 10));
      });
      // centre of a (fractional) position along the stack
      const centre = (i) => {
        let y = 0;
        for (let j = 0; j < i; j++) y += hs[j] || H;
        return y + (hs[i] || H) / 2;
      };
      const i0 = Math.floor(pos), f = pos - i0;
      const c = f > 0 && i0 + 1 < hs.length ? centre(i0) + (centre(i0 + 1) - centre(i0)) * f : centre(i0);
      track.style.transform = `translate3d(0, ${(boxH / 2 - c).toFixed(2)}px, 0)`;
    };
    const tick = (now) => {
      raf = 0;
      if (hiddenStrip()) return;
      base = target();
      if (!browsing) {
        offset *= Math.exp(-Math.min(0.05, (now - last) / 1000 || 0.016) / 0.18); // ease back to the page
        if (Math.abs(offset) < 0.001) offset = 0;
      }
      const t = Math.min(n - 1, Math.max(0, base + offset));
      if (cur == null || reduce) cur = t;
      else {
        const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
        cur += (t - cur) * (1 - Math.exp(-dt / 0.12)); // ~0.12 s glide behind the scroll
        if (Math.abs(t - cur) < 0.001) cur = t;
      }
      last = now;
      apply(cur);
      if (cur !== t || (!browsing && offset !== 0)) raf = requestAnimationFrame(tick); // idle when settled
    };
    const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    const onPageScroll = () => {
      browsing = false; // the page moved: follow the project again
      kick();
    };
    const box = trackRef.current?.parentElement;
    const onWheel = (e) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault(); // the strip scrolls, not the page
      const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1;
      browsing = true;
      offset += (e.deltaY * unit) / (H * 1.6);
      offset = Math.min(n - 1 - base, Math.max(-base, offset)); // stay within the first … last thumbnail
      kick();
    };
    kick();
    box?.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onPageScroll, { passive: true });
    window.addEventListener("resize", kick);
    return () => {
      box?.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onPageScroll);
      window.removeEventListener("resize", kick);
      cancelAnimationFrame(raf);
    };
  }, [projects]);

  // active project + whether the list is on screen (positions measured live: works at any size)
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight, mid = vh / 2;
      const list = document.querySelector(".showcase-list");
      let inList = false;
      if (list) {
        const r = list.getBoundingClientRect();
        inList = r.top < vh * 0.55 && r.bottom > vh * 0.45;
        setOnList(inList);
      }
      let best = 0, bestD = Infinity;
      const bottoms = []; // (also feeds the automatic theme switch every five projects)
      projects.forEach((_, i) => {
        const el = document.getElementById(`project-${pad(i)}`);
        if (!el) return;
        const r = el.getBoundingClientRect();
        bottoms[i] = r.bottom;
        const d = Math.abs(r.top + r.height / 2 - mid);
        if (d < bestD) (bestD = d), (best = i);
      });
      updateProjectMilestones(bottoms, vh);
      const l = lock.current;
      if (l && performance.now() < l.until && best !== l.i) return; // still travelling to the clicked one
      if (l && best === l.i) lock.current = null;
      // tap sound each time a new project image takes over while scrolling through the list
      // (not on load, not for a thumbnail click — that click already tapped)
      const prev = current.current;
      current.current = best;
      if (prev != null && prev !== best && inList) {
        const now = performance.now();
        if (now - lastTap.current > 120) {
          lastTap.current = now;
          audioManager.playClick();
        }
      }
      setActive(best);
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
      leaveProjectMilestones(); // don't leave a half-drawn theme smoke behind
    };
  }, [projects]);

  const shown = ready && onList;
  return (
    <nav
      className={`project-index${shown ? " is-shown" : ""}${intro ? " is-intro" : ""}`}
      aria-label="Project index"
      aria-hidden={!shown}
      style={{ "--active": active }}
    >
      <ol className="project-index__track" ref={trackRef}>
        {projects.map((p, i) => {
          const dist = Math.abs(i - active);
          return (
            <li
              key={p.id}
              ref={(el) => (itemRefs.current[i] = el)}
              className={`project-index__item${dist === 0 ? " is-active" : ""}`}
              style={{ "--i": i }}
            >
              <button
                type="button"
                className="project-index__thumb"
                aria-label={`Project ${pad(i)}: ${p.title}`}
                aria-current={dist === 0 ? "true" : undefined}
                tabIndex={shown ? 0 : -1}
                onClick={() => {
                  lock.current = { i, until: performance.now() + 2500 };
                  current.current = i; // the click already tapped: no second tap on arrival
                  setActive(i);
                  scrollToProject(i);
                }}
              >
                <img src={cachedUrl(p.image)} alt="" loading="lazy" decoding="async" draggable="false" />
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
