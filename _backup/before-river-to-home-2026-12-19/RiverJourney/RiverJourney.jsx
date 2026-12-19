import { useEffect, useRef } from "react";
import "./RiverJourney.css";
import { measurePage, buildRiver, pointAt, lengthAtY } from "./riverGeometry";
import { prepare, tileSvg, TILE_H } from "./riverRender";

/* =============================================================================
 * The river journey (projects screen, since 2026-12-19).
 *
 * One winding river runs behind the whole projects screen, from a thin source above the
 * hero, through a channel beside every project (the images alternate left / right), across
 * the gap under each caption, into the footer. It is DRAWN as you scroll: the reveal front
 * follows the scroll position (scrolling back un-draws it), never restarting per section.
 *
 * A tiny figure rows a wooden boat down it. The boat starts above the screen, comes in
 * during the first screen of scrolling and then travels with the scroll, always ON the
 * river's centre line (same samples, same page coordinates as the drawing), turned along
 * the current, with ripples, a wake that grows with speed, a soft reflection and an
 * understated sculling stroke. It docks at the river mouth as the footer rises.
 *
 * Geometry: riverGeometry.js · drawing: riverRender.js · styles: RiverJourney.css.
 * Reduced motion: the river is fully drawn and the boat just sits where the scroll puts it.
 * ========================================================================== */

// where things sit on screen (fractions of the viewport height)
const REVEAL_AT = 0.8; // the drawing front, while scrolling
const BOAT_AT = 0.56; // the boat, once it has come in
const BOAT_IN = 0.95; // screens of scrolling over which the boat comes in from above
const FEATHER = 170; // px: soft front of the drawing
const END_FADE = 220; // px: the river fades out into the footer over this distance

export default function RiverJourney() {
  const rootRef = useRef(null);
  const tilesRef = useRef(null);
  const boatRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const tilesEl = tilesRef.current;
    const boat = boatRef.current;
    if (!root || !tilesEl || !boat) return undefined;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const q = (sel) => boat.querySelector(sel);
    const hull = q(".rv-boat__hull");
    const figure = q(".rv-boat__figure");
    const reflection = q(".rv-boat__reflection");
    const oar = q(".rv-boat__oar");
    const blade = q(".rv-boat__blade");
    const arm = q(".rv-boat__arm");
    const wake = q(".rv-boat__wake");
    const scaleG = q(".rv-boat__scale");

    let R = null; // geometry
    let tiles = []; // { el, a, b, masks: [main, soft1, soft2], state }
    let reveal = 0; // current drawn length (px along the river)
    let boatL = 0; // current boat position (px along the river)
    let entered = !!window.__innowaftEntered;
    let raf = 0;
    let last = 0;
    let phase = 0;
    let speed = 0;
    let built = "";

    const build = () => {
      const M = measurePage();
      if (!M) return;
      const key = JSON.stringify([M.vw, M.vh, Math.round(M.footerTop), M.blocks.map((b) => [Math.round(b.img.t), Math.round(b.img.l), Math.round(b.cap.b)])]);
      if (key === built) return;
      built = key;
      const first = !R;
      R = buildRiver(M);
      const P = prepare(R);
      const endFadeFrom = R.footerTop - END_FADE;
      const minY = Math.min(...R.pts.map((p) => p.y));
      const t0 = Math.floor(minY / TILE_H);
      const t1 = Math.floor(R.footerTop / TILE_H);
      let html = "";
      const meta = [];
      for (let t = t0; t <= t1; t++) {
        const tile = tileSvg(P, t, M.vw, endFadeFrom);
        if (!tile) continue;
        html += tile.html;
        meta.push(tile);
      }
      root.style.height = `${Math.ceil(R.footerTop)}px`;
      tilesEl.innerHTML = html;
      const els = [...tilesEl.querySelectorAll(".rv-tile")];
      tiles = meta.map((m, i) => ({
        el: els[i],
        a: R.len[m.a],
        b: R.len[m.b],
        masks: [...els[i].querySelectorAll(".rv-mask")],
        state: "",
      }));
      boat.style.setProperty("--k", String(R.compact ? 0.82 : Math.max(0.9, Math.min(1.1, R.k * 1.1))));
      if (first) {
        const T = targets();
        reveal = reduce ? R.total : entered ? T.reveal : 0;
        boatL = T.boat;
      }
      paint(true);
    };

    const targets = () => {
      const sy = window.scrollY;
      const vh = window.innerHeight;
      const reveal = reduce ? R.total : entered ? Math.min(R.total, lengthAtY(R, sy + vh * REVEAL_AT) + 40) : 0;
      // the boat: above the screen at first, rowing in over the first screen of scrolling
      const t = Math.min(1, sy / (vh * BOAT_IN));
      const e = t * t * (3 - 2 * t);
      const y = sy + vh * (-0.22 + (BOAT_AT + 0.22) * e);
      const dock = lengthAtY(R, R.footerTop - 70 * (R.compact ? 0.8 : R.k)); // the river mouth
      return { reveal, boat: Math.min(dock, Math.max(0, lengthAtY(R, y))) };
    };

    const paintTiles = (force) => {
      for (const t of tiles) {
        let state;
        if (reveal >= t.b) state = "full";
        else if (reveal <= t.a) state = "none";
        else state = "part";
        if (state !== t.state || force) {
          t.el.style.visibility = state === "none" ? "hidden" : "visible";
          t.state = state;
        }
        const span = Math.max(1, t.b - t.a);
        const f = state === "full" ? 1.01 : state === "none" ? 0 : (reveal - t.a) / span;
        const fh = FEATHER / span;
        const set = (el, v) => {
          const d = `${Math.max(0, v).toFixed(5)} 3`;
          if (el.__d !== d) {
            el.__d = d;
            el.setAttribute("stroke-dasharray", d);
          }
        };
        set(t.masks[0], state === "full" ? 1.01 : f - fh);
        set(t.masks[1], state === "full" ? 1.01 : f - fh / 2);
        set(t.masks[2], state === "full" ? 1.01 : f);
      }
    };

    const paintBoat = (dt) => {
      const p = pointAt(R, boatL);
      const deg = (p.angle * 180) / Math.PI;
      boat.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
      hull.setAttribute("transform", `rotate(${deg.toFixed(2)})`);
      // rowing: an easy idle stroke, quicker while travelling
      const travel = Math.min(1, Math.abs(speed) / 260);
      if (!reduce) phase += dt * (1.5 + travel * 4.2);
      const sw = Math.sin(phase);
      const cs = Math.cos(phase);
      // the rower stands toward the stern; screen-upright (the camera looks down at an angle)
      const ca = Math.cos(p.angle), sa = Math.sin(p.angle);
      const sx = -11 * ca, sy = -11 * sa; // stern seat, in screen space (unscaled)
      figure.setAttribute("transform", `translate(${sx.toFixed(2)} ${sy.toFixed(2)}) rotate(${(sw * 4).toFixed(2)})`);
      // reflection: mirrored at the waterline just below the hull (as seen from above at an angle)
      const below = Math.abs(sa) * 25 + Math.abs(ca) * 9;
      reflection.setAttribute("transform", `translate(${(sx * 0.4).toFixed(2)} ${(below + 1).toFixed(2)}) scale(1 -0.7) rotate(${(sw * 4).toFixed(2)})`);
      // the oar: from the hands, back past the stern into the water, sculling side to side
      const hx = sx + 4.5 + sw * 1.6, hy = sy - 17 + cs * 0.8; // hands
      const back = 24, side = 10 + sw * 6;
      // stern direction (-tangent) and the boat's right-hand side (normal)
      const bx = sx - ca * back - sa * side;
      const by = sy - sa * back + ca * side;
      oar.setAttribute("x1", hx.toFixed(2));
      oar.setAttribute("y1", hy.toFixed(2));
      oar.setAttribute("x2", bx.toFixed(2));
      oar.setAttribute("y2", by.toFixed(2));
      const oa = (Math.atan2(by - hy, bx - hx) * 180) / Math.PI;
      blade.setAttribute("transform", `translate(${bx.toFixed(2)} ${by.toFixed(2)}) rotate(${oa.toFixed(1)})`);
      arm.setAttribute("d", `M${(sx + 1.6).toFixed(2)} ${(sy - 19.5).toFixed(2)}L${hx.toFixed(2)} ${hy.toFixed(2)}`);
      wake.style.opacity = (0.15 + travel * 0.75).toFixed(3);
      scaleG.dataset.moving = travel > 0.08 ? "1" : "0";
      // visible only once it is on the page (it starts above the top edge)
      boat.style.visibility = p.y > -60 ? "visible" : "hidden";
    };

    const paint = (force) => {
      if (!R) return;
      paintTiles(force);
      paintBoat(0);
    };

    const tick = (now) => {
      raf = 0;
      if (!R) return;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const T = targets();
      const kR = reduce ? 1 : 1 - Math.exp(-dt * 5.5);
      const kB = reduce ? 1 : 1 - Math.exp(-dt * 4.2);
      reveal += (T.reveal - reveal) * kR;
      const before = boatL;
      boatL += (T.boat - boatL) * kB;
      speed = speed * 0.85 + ((boatL - before) / Math.max(dt, 1e-3)) * 0.15;
      paintTiles(false);
      paintBoat(dt);
      // keep rowing while the boat is on screen; otherwise stop once everything has settled
      const p = pointAt(R, boatL);
      const sy = window.scrollY;
      const onScreen = p.y > sy - 80 && p.y < sy + window.innerHeight + 80;
      const settled = Math.abs(T.reveal - reveal) < 0.5 && Math.abs(T.boat - boatL) < 0.3;
      if (!settled || (onScreen && !reduce && !document.hidden)) raf = requestAnimationFrame(tick);
      else last = 0;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    let buildTimer = 0;
    const rebuild = () => {
      clearTimeout(buildTimer);
      buildTimer = setTimeout(() => {
        build();
        kick();
      }, 120);
    };

    const onEnter = () => {
      entered = true;
      kick();
    };
    build();
    kick();
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", rebuild);
    window.addEventListener("innowaft:entered", onEnter);
    document.addEventListener("visibilitychange", kick);
    const ro = new ResizeObserver(rebuild);
    [".projects", ".showcase-list", ".site-footer"].forEach((s) => {
      const el = document.querySelector(s);
      if (el) ro.observe(el);
    });
    document.fonts?.ready?.then(rebuild);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(buildTimer);
      ro.disconnect();
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", rebuild);
      window.removeEventListener("innowaft:entered", onEnter);
      document.removeEventListener("visibilitychange", kick);
    };
  }, []);

  return (
    <div className="river-journey" ref={rootRef} aria-hidden="true">
      <div className="river-journey__tiles" ref={tilesRef} />
      <div className="rv-boat" ref={boatRef}>
        <svg className="rv-boat__svg" width="240" height="240" viewBox="-120 -120 240 240" focusable="false">
          <defs>
            <g id="rv-figure-shape">
              {/* standing rower, seen from behind and a little above; feet at 0,0 */}
              <path className="rv-boat__legs" d="M-2.6 0 L-2.2 -10.5 L2.2 -10.5 L2.6 0 L1 0 L0 -6 L-1 0 Z" />
              <path className="rv-boat__body" d="M-3.4 -10 C-3.8 -14 -4.2 -17.5 -3.6 -19.6 C-2.2 -20.8 2.2 -20.8 3.6 -19.6 C4.2 -17.5 3.8 -14 3.4 -10 Z" />
              <circle className="rv-boat__head" cx="0" cy="-23" r="2.9" />
            </g>
          </defs>
          <g className="rv-boat__scale" data-moving="0">
            <g className="rv-boat__reflection">
              <use href="#rv-figure-shape" />
            </g>
            {/* ripples and wake ride with the hull's heading */}
            <g className="rv-boat__hull">
              <g className="rv-boat__ripples">
                <ellipse rx="30" ry="17" />
                <ellipse rx="30" ry="17" />
                <ellipse rx="30" ry="17" />
              </g>
              <g className="rv-boat__wake">
                <path d="M-27 -7 Q-48 -12 -74 -24" />
                <path d="M-27 7 Q-48 12 -74 24" />
                <path className="rv-boat__wake-c" d="M-30 0 L-62 0" />
              </g>
              <ellipse className="rv-boat__shadow" cx="3" cy="4" rx="31" ry="12" />
              <path className="rv-boat__shell" d="M30 0 C22 -6.4 10 -10.6 -6 -10.6 L-24 -9.6 Q-27.4 -9 -27.4 -5 L-27.4 5 Q-27.4 9 -24 9.6 L-6 10.6 C10 10.6 22 6.4 30 0 Z" />
              <path className="rv-boat__floor" d="M25 0 C18 -4.6 8 -7.6 -5 -7.6 L-22 -7 Q-24.2 -6.6 -24.2 -4 L-24.2 4 Q-24.2 6.6 -22 7 L-5 7.6 C8 7.6 18 4.6 25 0 Z" />
              <path className="rv-boat__plank" d="M22 -2.2 C14 -5.2 5 -6.4 -6 -6.4 M22 2.2 C14 5.2 5 6.4 -6 6.4" />
              <rect className="rv-boat__seat" x="-17" y="-7.6" width="3.6" height="15.2" rx="0.8" />
              <rect className="rv-boat__seat" x="4" y="-7.2" width="3.4" height="14.4" rx="0.8" />
            </g>
            <line className="rv-boat__oar" />
            <g className="rv-boat__blade">
              <ellipse rx="4.4" ry="1.7" />
              <circle className="rv-boat__splash" r="5" />
            </g>
            <g className="rv-boat__figure">
              <use href="#rv-figure-shape" />
            </g>
            <path className="rv-boat__arm" />
          </g>
        </svg>
      </div>
    </div>
  );
}
