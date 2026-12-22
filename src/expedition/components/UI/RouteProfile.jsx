import { useCallback, useMemo, useRef } from "react";
import { sections } from "../../data/portfolioData";
import { useScrollProgress } from "../../hooks/useScrollProgress";
import { buildCameraPath } from "../Experience/CameraPath";
import { STOPS } from "../../data/mountainWaypoints";
import info from "../../data/terrain.json";

/* Progress, section indicator and navigation in one: the elevation profile of the six
   summits, cut from the same terrain the camera flies over. It fills in as you travel. */
const W = 1000, H = 100;
function profileOf(heightAt) {
  const { max } = buildCameraPath({ mobile: false }), pts = [];
  for (let i = 0; i <= 260; i++) {
    // the skyline of the six summits, side by side: each is a real west-east section through its top
    const c = (i / 260) * max;
    let y = 0;
    STOPS.forEach((s, k) => { const [x, , z] = info.peaks[s.peak], d = c - (2 * k + 0.5); if (Math.abs(d) < 1.6) y = Math.max(y, heightAt(x + d * 4.6, z)); });
    pts.push([(i / 260) * W, y]);
  }
  const path = { max };
  const top = Math.max(...pts.map((p) => p[1])), low = Math.min(...pts.map((p) => p[1]));
  return { d: pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${(H - 4 - ((y - low) / (top - low)) * (H - 14)).toFixed(1)}`).join(""), stops: sections.map((_, i) => (2 * i + 0.5) / path.max) };
}

export default function RouteProfile({ active, goTo, heightAt }) {
  const { d, stops } = useMemo(() => profileOf(heightAt), [heightAt]);
  const clip = useRef(null), dot = useRef(null), line = useRef(null);
  useScrollProgress(useCallback((p) => {
    clip.current?.setAttribute("width", (p * W).toFixed(1));
    if (dot.current) dot.current.style.left = `${p * 100}%`;
    line.current?.setAttribute("aria-valuenow", Math.round(p * 100));
  }, []));
  const last = sections.length - 1;
  return (
    <aside className="route-bar" aria-label="Journey">
      <p className="route-bar__name" aria-live="polite"><span key={active}>{sections[active].mountain}</span></p>
      <div className="route-bar__map" ref={line} role="progressbar" aria-label="Journey progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <clipPath id="travelled"><rect ref={clip} x="0" y="0" width="0" height={H} /></clipPath>
          <path className="route-bar__line" d={d} />
          <path className="route-bar__line is-done" d={d} clipPath="url(#travelled)" />
        </svg>
        <i ref={dot} />
      </div>
      <div className="route-bar__stops">
        {stops.map((x, i) => <button key={sections[i].id} type="button" style={{ left: `${x * 100}%` }} aria-label={`Go to ${sections[i].mountain}, ${sections[i].nav}`} aria-current={i === active ? "location" : undefined} onClick={() => goTo(i)}><span>{sections[i].nav}</span></button>)}
      </div>
      <div className="route-bar__step">
        <button type="button" aria-label="Previous mountain" disabled={active === 0} onClick={() => goTo(active - 1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 13l6-6 6 6" /></svg></button>
        <button type="button" aria-label="Next mountain" disabled={active === last} onClick={() => goTo(active + 1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 7l6 6 6-6" /></svg></button>
      </div>
    </aside>
  );
}
