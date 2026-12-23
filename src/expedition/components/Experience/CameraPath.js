import { CatmullRomCurve3, Vector3 } from "three";
import info from "../../data/terrain.json";
import { STOPS, CLEARANCE } from "../../data/mountainWaypoints";

/* Turns data/mountainWaypoints.js into one continuous flight.
 *
 * Progress `c` runs 0 … 2·stops−1: on [2i, 2i+1] the camera drifts at stop i, on
 * [2i+1, 2i+2] it flies to the next one. Position moves by real distance along one spline,
 * with speed easing down into each stop but never to a halt. */
const v = (a) => new Vector3(...a);
const smooth = (t) => t * t * (3 - 2 * t);

function resolve(stop, mobile) {
  const s = mobile && stop.mobile ? { ...stop, ...stop.mobile } : stop;
  const peak = info.peaks[s.peak];
  const point = ({ bearing, dist, y, aim, look }) => {
    const a = (bearing * Math.PI) / 180;
    return { pos: new Vector3(peak[0] + Math.cos(a) * dist, y, peak[2] + Math.sin(a) * dist), look: look ? v(look) : new Vector3(peak[0], aim ?? peak[1], peak[2]) };
  };
  return { ...s, a: point(s.from), b: point(s.to) };
}

export function buildCameraPath({ mobile, heightAt }) {
  const stops = STOPS.map((s) => resolve(s, mobile));
  const pos = [], look = [], keyOf = []; // keyOf[i] = index of the stop's first control point
  stops.forEach((s, i) => {
    keyOf.push(pos.length);
    const mid = s.a.pos.clone().add(s.b.pos).multiplyScalar(0.5), peak = info.peaks[s.peak];
    // keep the drift an arc around the summit, not a chord
    const r = (s.a.pos.distanceTo(s.a.look) + s.b.pos.distanceTo(s.b.look)) / 2;
    if (!s.from.look) { const d = new Vector3(mid.x - peak[0], 0, mid.z - peak[2]); d.setLength(Math.sqrt(Math.max(1, r * r - (mid.y - s.a.look.y) ** 2))); mid.x = peak[0] + d.x; mid.z = peak[2] + d.z; }
    pos.push(s.a.pos, mid, s.b.pos);
    look.push(s.a.look, s.a.look.clone().lerp(s.b.look, 0.5), s.b.look);
    const next = stops[i + 1];
    if (next) for (const p of s.via ?? []) { pos.push(v(p)); look.push(null); }
  });
  const curve = new CatmullRomCurve3(pos, false, "centripetal");
  const last = pos.length - 1;
  // in flight the gaze follows the direction of travel, easing towards the next summit
  look.forEach((l, i) => {
    if (l) return;
    const ahead = curve.getTangent(i / last).setY(0).normalize().multiplyScalar(7).add(pos[i]);
    ahead.y = pos[i].y - 0.5;
    let n = i; while (!look[n] || n <= i) n++;
    let p = i; while (keyOf.indexOf(p + 1) < 0 && p < last) p++; // last via before the next stop
    const first = keyOf.includes(i - 3); // leaving: keep half an eye on the mountain as it slides by
    look[i] = first ? ahead.lerp(look[i - 1], 0.5) : ahead.lerp(look[n], i === p ? 0.6 : 0.25);
  });
  // The gaze is splined as heading and pitch, not as a point in space: a point could pass close
  // to the camera and whip it round. Each heading takes the short way from the one before.
  const gaze = look.map((l, i) => { const d = l.clone().sub(pos[i]); return new Vector3(Math.atan2(d.z, d.x), Math.asin(d.y / d.length()), d.length()); });
  for (let i = 1; i <= last; i++) gaze[i].x -= Math.round((gaze[i].x - gaze[i - 1].x) / (2 * Math.PI)) * 2 * Math.PI;
  const gazeCurve = new CatmullRomCurve3(gaze, false, "catmullrom", 0.5), g3 = new Vector3();

  const DIV = 1200;
  curve.arcLengthDivisions = DIV;
  const lengths = curve.getLengths(DIV), total = lengths[DIV];
  const lenAt = (i) => { const x = (i / last) * DIV, k = Math.min(DIV - 1, x | 0); return lengths[k] + (lengths[k + 1] - lengths[k]) * (x - k); };
  const marks = stops.flatMap((_, i) => [lenAt(keyOf[i]), lenAt(keyOf[i] + 2)]);

  // terrain following: how much the path must be raised, spread wide so it reads as a climb
  const M = 800, need = new Float32Array(M + 1), lift = new Float32Array(M + 1), p = new Vector3();
  if (heightAt) {
    for (let i = 0; i <= M; i++) {
      curve.getPointAt(i / M, p); let g = 0;
      for (let a = 0; a < 8; a++) for (const r of [0, 0.3]) g = Math.max(g, heightAt(p.x + r * Math.cos(a * 0.785), p.z + r * Math.sin(a * 0.785)));
      need[i] = Math.max(0, g + CLEARANCE - p.y);
    }
    const R = 40, wide = new Float32Array(M + 1);
    for (let i = 0; i <= M; i++) for (let k = -R; k <= R; k++) wide[i] = Math.max(wide[i], need[Math.min(M, Math.max(0, i + k))]);
    for (let i = 0; i <= M; i++) { let s = 0, w = 0; for (let k = -R; k <= R; k++) { const q = 1 - Math.abs(k) / (R + 1); s += q * wide[Math.min(M, Math.max(0, i + k))]; w += q; } lift[i] = s / w; }
  }
  const liftAt = (u) => { const x = u * M, k = Math.min(M - 1, x | 0); return lift[k] + (lift[k + 1] - lift[k]) * (x - k); };

  const mix = (a, b, t) => a + (b - a) * t;
  const max = marks.length - 1;
  return {
    stops, max, total, maxLift: Math.max(...lift),
    /** writes { pos, look, fov, shift, shade, gold, cover, paper } for progress c */
    sample(c, out) {
      c = Math.min(max, Math.max(0, c));
      const seg = Math.min(max - 1, c | 0), f = c - seg, flying = seg % 2 === 1;
      const e = flying ? mix(f, smooth(f), 0.82) : f;
      const u = mix(marks[seg], marks[seg + 1], e) / total;
      const t = curve.getUtoTmapping(u);
      curve.getPoint(t, out.pos); out.pos.y += liftAt(u);
      gazeCurve.getPoint(t, g3);
      out.look.set(Math.cos(g3.x) * Math.cos(g3.y), Math.sin(g3.y), Math.sin(g3.x) * Math.cos(g3.y)).multiplyScalar(Math.max(1, g3.z)).add(out.pos);
      const A = stops[seg >> 1], B = flying ? stops[(seg >> 1) + 1] : A, k = flying ? smooth(f) : 0;
      out.fov = mix(A.fov, B.fov, k) + (flying ? Math.sin(Math.PI * f) * 7 : 0); // wider lens in flight
      for (let i = 0; i < 2; i++) out.shift[i] = mix(A.shift[i], B.shift[i], k);
      // words are gone in mid-flight, so the shade lifts
      const dim = flying ? 1 - Math.sin(Math.PI * f) ** 0.7 : 1;
      for (let i = 0; i < 4; i++) out.shade[i] = mix(A.shade[i], B.shade[i], k) * (i === 2 ? dim : 1);
      out.gold = mix(A.gold, B.gold, k);
      out.cover = mix(A.cover, B.cover, k);
      out.paper = mix(A.paper ?? 0, B.paper ?? 0, flying ? smooth(Math.min(1, Math.max(0, (f - 0.06) / 0.34))) : 0); // the sky comes in as soon as the words have left
      out.flight = flying ? Math.sin(Math.PI * f) : 0;
      return out;
    },
  };
}
export const makeSample = () => ({ pos: new Vector3(), look: new Vector3(), fov: 35, shift: [0, 0], shade: [0, 0, 0, 1], gold: 0, cover: 0, paper: 0, flight: 0 });
