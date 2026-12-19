import { Fragment } from "react";

/* Footer text that appears letter by letter out of a soft blur, like the hero
   heading's entrance (each letter fades in, sharpens and settles, left → right).
   The animation runs when an ancestor gets the class "is-in" (SiteFooter.jsx);
   words stay unbroken so wrapped text (the address) still wraps normally. */
export default function BlurLetters({ text, delay = 0, step = 0.018 }) {
  let n = 0;
  const words = text.split(" ");
  return (
    <span className="blur-letters" aria-label={text}>
      {words.map((w, wi) => (
        <Fragment key={wi}>
          <span className="blur-letters__word" aria-hidden="true">
            {w.split("").map((ch, ci) => (
              <span key={ci} className="blur-letters__ch" style={{ "--d": `${(delay + n++ * step).toFixed(3)}s` }}>
                {ch}
              </span>
            ))}
          </span>
          {wi < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </span>
  );
}
