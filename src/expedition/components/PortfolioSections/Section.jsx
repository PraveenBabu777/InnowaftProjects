import { useEffect, useRef } from "react";
import { useReveals } from "../../hooks/useReveals";

/** One destination: a stretch of page whose words stay in view while the camera drifts. */
export default function Section({ id, className = "", enabled, intro, label, children }) {
  const ref = useRef(null);
  useReveals(ref, { enabled, intro });
  useEffect(() => {
    const el = ref.current, inner = el.firstElementChild;
    const fit = () => {
      const extra = Math.max(0, inner.offsetHeight - window.innerHeight);
      inner.style.setProperty("--top", `${-extra}px`);
      el.style.setProperty("--extra", `${extra}px`);
    };
    const ro = new ResizeObserver(fit);
    ro.observe(inner);
    addEventListener("resize", fit);
    return () => { ro.disconnect(); removeEventListener("resize", fit); };
  }, []);
  return (
    <section ref={ref} id={id} className={`section section--${id} ${className}`} aria-label={label}>
      <div className="section__inner">{children}</div>
    </section>
  );
}
export function Heading({ mountain, children }) {
  return (
    <header className="heading">
      <h2 tabIndex={-1}><span className="mask" data-line><span>{mountain}</span></span></h2>
      <p data-r>{children}</p>
    </header>
  );
}
