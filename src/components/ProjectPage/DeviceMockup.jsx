/* Original, generated device mockups (no stock imagery): a phone, tablet or laptop with
 * a placeholder app screen drawn in the project's accent colour. The screen layout is
 * picked from a seed, so every image on a page differs but stays the same on reload. */
const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const INK = "#1b1717", SOFT = "#ece6e6", LINE = "#d9d2d2", PAPER = "#fbf8f8";

/* screen contents, in a w × h box */
function MobileScreen({ w, h, accent, r }) {
  const rows = 3 + Math.floor(r() * 2), chips = 3 + Math.floor(r() * 2);
  const heroH = h * (0.22 + r() * 0.08);
  let y = 64;
  const out = [];
  out.push(<rect key="bg" width={w} height={h} fill={PAPER} />);
  out.push(<rect key="t1" x={22} y={y} width={w * 0.42} height={14} rx={7} fill={INK} />);
  out.push(<circle key="av" cx={w - 34} cy={y + 7} r={14} fill={accent} opacity={0.85} />);
  y += 34;
  out.push(<rect key="hero" x={22} y={y} width={w - 44} height={heroH} rx={22} fill={accent} />);
  out.push(<rect key="hl1" x={42} y={y + 26} width={(w - 84) * 0.6} height={12} rx={6} fill="#fff" opacity={0.95} />);
  out.push(<rect key="hl2" x={42} y={y + 48} width={(w - 84) * 0.4} height={10} rx={5} fill="#fff" opacity={0.6} />);
  out.push(<rect key="hb" x={42} y={y + heroH - 46} width={92} height={28} rx={14} fill="#fff" />);
  out.push(<circle key="hc" cx={w - 70} cy={y + heroH / 2} r={heroH * 0.28} fill="#fff" opacity={0.16} />);
  y += heroH + 22;
  let x = 22;
  for (let i = 0; i < chips; i++) {
    const cw = 54 + r() * 40;
    if (x + cw > w - 22) break;
    out.push(<rect key={"c" + i} x={x} y={y} width={cw} height={26} rx={13} fill={i === 0 ? INK : SOFT} />);
    x += cw + 8;
  }
  y += 44;
  for (let i = 0; i < rows && y < h - 120; i++) {
    out.push(<rect key={"r" + i} x={22} y={y} width={w - 44} height={74} rx={18} fill="#fff" stroke={LINE} />);
    out.push(<rect key={"ri" + i} x={36} y={y + 13} width={48} height={48} rx={14} fill={accent} opacity={0.18 + r() * 0.3} />);
    out.push(<rect key={"ra" + i} x={96} y={y + 20} width={(w - 150) * (0.5 + r() * 0.4)} height={11} rx={5} fill={INK} opacity={0.85} />);
    out.push(<rect key={"rb" + i} x={96} y={y + 41} width={(w - 150) * (0.3 + r() * 0.3)} height={9} rx={4} fill={INK} opacity={0.3} />);
    y += 88;
  }
  // tab bar
  out.push(<rect key="tab" x={0} y={h - 82} width={w} height={82} fill="#fff" />);
  for (let i = 0; i < 4; i++) {
    const cx = (w / 4) * (i + 0.5);
    out.push(<rect key={"tb" + i} x={cx - 11} y={h - 62} width={22} height={22} rx={7} fill={i === 0 ? accent : LINE} />);
  }
  return out;
}

function DesktopScreen({ w, h, accent, r }) {
  const out = [];
  out.push(<rect key="bg" width={w} height={h} fill={PAPER} />);
  // sidebar
  out.push(<rect key="sb" width={w * 0.17} height={h} fill={INK} />);
  out.push(<rect key="lg" x={24} y={26} width={w * 0.09} height={14} rx={7} fill={accent} />);
  for (let i = 0; i < 6; i++)
    out.push(<rect key={"sn" + i} x={24} y={80 + i * 38} width={w * (0.07 + r() * 0.05)} height={10} rx={5} fill="#fff" opacity={i === 1 ? 0.9 : 0.3} />);
  const x0 = w * 0.17 + 32, cw = w - x0 - 32;
  out.push(<rect key="tt" x={x0} y={30} width={cw * 0.3} height={18} rx={9} fill={INK} />);
  out.push(<rect key="tb" x={x0 + cw - 120} y={26} width={120} height={28} rx={14} fill={accent} />);
  // KPI cards
  const kw = (cw - 3 * 18) / 4;
  for (let i = 0; i < 4; i++) {
    const kx = x0 + i * (kw + 18);
    out.push(<rect key={"k" + i} x={kx} y={78} width={kw} height={96} rx={16} fill="#fff" stroke={LINE} />);
    out.push(<rect key={"kl" + i} x={kx + 18} y={98} width={kw * 0.4} height={9} rx={4} fill={INK} opacity={0.35} />);
    out.push(<rect key={"kv" + i} x={kx + 18} y={122} width={kw * (0.45 + r() * 0.3)} height={22} rx={8} fill={i === 0 ? accent : INK} />);
  }
  // chart
  const chY = 198, chH = h * 0.42;
  out.push(<rect key="ch" x={x0} y={chY} width={cw * 0.64} height={chH} rx={18} fill="#fff" stroke={LINE} />);
  let d = "";
  const n = 9;
  for (let i = 0; i < n; i++) {
    const px = x0 + 24 + ((cw * 0.64 - 48) * i) / (n - 1);
    const py = chY + chH - 30 - (chH - 80) * (0.2 + 0.7 * r());
    d += (i ? " L" : "M") + px.toFixed(1) + " " + py.toFixed(1);
  }
  out.push(<path key="area" d={`${d} L${x0 + cw * 0.64 - 24} ${chY + chH - 20} L${x0 + 24} ${chY + chH - 20} Z`} fill={accent} opacity={0.12} />);
  out.push(<path key="line" d={d} fill="none" stroke={accent} strokeWidth={4} strokeLinejoin="round" />);
  // donut
  const dx = x0 + cw * 0.64 + 18, dw = cw * 0.36 - 18;
  out.push(<rect key="dn" x={dx} y={chY} width={dw} height={chH} rx={18} fill="#fff" stroke={LINE} />);
  const R = Math.min(dw, chH) * 0.28, cxd = dx + dw / 2, cyd = chY + chH / 2;
  out.push(<circle key="d1" cx={cxd} cy={cyd} r={R} fill="none" stroke={SOFT} strokeWidth={R * 0.38} />);
  out.push(<circle key="d2" cx={cxd} cy={cyd} r={R} fill="none" stroke={accent} strokeWidth={R * 0.38} strokeDasharray={`${2 * Math.PI * R * (0.4 + r() * 0.4)} 9999`} transform={`rotate(-90 ${cxd} ${cyd})`} />);
  // table
  let ty = chY + chH + 22;
  for (let i = 0; i < 5 && ty < h - 30; i++) {
    out.push(<rect key={"tr" + i} x={x0} y={ty} width={cw} height={40} rx={10} fill={i % 2 ? PAPER : "#fff"} stroke={LINE} />);
    out.push(<rect key={"ta" + i} x={x0 + 18} y={ty + 15} width={cw * 0.22} height={10} rx={5} fill={INK} opacity={0.75} />);
    out.push(<rect key={"tc" + i} x={x0 + cw * 0.45} y={ty + 15} width={cw * 0.12} height={10} rx={5} fill={INK} opacity={0.3} />);
    out.push(<rect key={"td" + i} x={x0 + cw - 110} y={ty + 10} width={86} height={20} rx={10} fill={accent} opacity={0.2 + r() * 0.5} />);
    ty += 50;
  }
  return out;
}

/** type: "phone" | "tablet" | "laptop" */
export default function DeviceMockup({ type = "phone", accent = "#a00000", seed = 1, label }) {
  const r = rng(seed * 9973 + type.length);
  if (type === "laptop") {
    const W = 1400, H = 900, sx = 110, sy = 40, sw = 1180, sh = 740;
    return (
      <svg className="device device--laptop" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        <rect x={sx - 22} y={sy - 22} width={sw + 44} height={sh + 44} rx={30} fill="#141212" />
        <svg x={sx} y={sy} width={sw} height={sh} viewBox={`0 0 ${sw} ${sh}`}>
          <DesktopScreen w={sw} h={sh} accent={accent} r={r} />
        </svg>
        <path d={`M40 ${sy + sh + 22} H${W - 40} L${W - 90} ${H - 40} H90 Z`} fill="#bdb6b6" />
        <rect x={W / 2 - 90} y={sy + sh + 22} width={180} height={12} rx={6} fill="#a39b9b" />
      </svg>
    );
  }
  const tablet = type === "tablet";
  const W = tablet ? 860 : 430, H = tablet ? 1160 : 880, b = tablet ? 26 : 16;
  return (
    <svg className={`device device--${type}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <rect width={W} height={H} rx={tablet ? 54 : 66} fill="#141212" />
      <svg x={b} y={b} width={W - 2 * b} height={H - 2 * b} viewBox={`0 0 ${W - 2 * b} ${H - 2 * b}`}>
        <clipPath id={`clip-${type}-${seed}`}>
          <rect width={W - 2 * b} height={H - 2 * b} rx={tablet ? 32 : 52} />
        </clipPath>
        <g clipPath={`url(#clip-${type}-${seed})`}>
          {tablet ? <DesktopScreen w={W - 2 * b} h={H - 2 * b} accent={accent} r={r} /> : <MobileScreen w={W - 2 * b} h={H - 2 * b} accent={accent} r={r} />}
        </g>
      </svg>
      {!tablet && <rect x={W / 2 - 52} y={b + 12} width={104} height={28} rx={14} fill="#141212" />}
    </svg>
  );
}
