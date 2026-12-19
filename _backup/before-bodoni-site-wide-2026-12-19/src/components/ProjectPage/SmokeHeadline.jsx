import { Fragment, useMemo } from "react";

/* The project title's text, split into letters for the touch-device smoke reveal
 * (useSmokeReveal → touchReveal drives --sp 0 → 1 on the <h1>). Each letter has its own
 * start, drift and swirl, so they gather out of soft wisps one after another. Letters are
 * grouped by word so the title still wraps only between words. On desktop --sp is unset,
 * the letters sit still and the mask smoke reveals the whole title as before.
 * Screen readers get the plain text. */
const rand = (i, k) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export default function SmokeHeadline({ text }) {
  const words = useMemo(() => {
    const chars = [...text];
    const n = Math.max(1, chars.length - 1);
    const out = [];
    let cur = null;
    chars.forEach((ch, i) => {
      if (ch === " ") {
        cur = null;
        return;
      }
      if (!cur) out.push((cur = []));
      cur.push({
        ch,
        i,
        s: (0.42 * (i / n) + 0.12 * rand(i, 1)).toFixed(3), // start: loosely left → right
        dx: ((rand(i, 2) - 0.5) * 30).toFixed(1),
        dy: (-6 - rand(i, 3) * 14).toFixed(1),
        r: ((rand(i, 4) - 0.5) * 26).toFixed(1),
      });
    });
    return out;
  }, [text]);

  return (
    <>
      <span className="visually-hidden">{text}</span>
      <span aria-hidden="true">
        {words.map((w, k) => (
          <Fragment key={k}>
            {k > 0 && " "}
            <span className="pp-smoke-word">
              {w.map((l) => (
                <span
                  key={l.i}
                  className="pp-smoke-ch"
                  style={{ "--s": l.s, "--dx": `${l.dx}px`, "--dy": `${l.dy}px`, "--r": `${l.r}deg` }}
                >
                  {l.ch}
                </span>
              ))}
            </span>
          </Fragment>
        ))}
      </span>
    </>
  );
}
