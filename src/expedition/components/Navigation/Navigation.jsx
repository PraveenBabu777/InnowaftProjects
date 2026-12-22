import { useEffect, useRef, useState } from "react";
import { profile, sections } from "../../data/portfolioData";

export default function Navigation({ active, goTo }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef(null);
  useEffect(() => {
    const d = dialog.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const go = (i) => { setOpen(false); goTo(i); };
  const links = sections.map((s, i) => (
    <li key={s.id}>
      <a href={`#${s.id}`} aria-current={i === active ? "location" : undefined} onClick={(e) => { e.preventDefault(); go(i); }}>{s.nav}</a>
    </li>
  ));
  return (
    <header className="nav">
      <a className="nav__name" href="#summit" onClick={(e) => { e.preventDefault(); go(0); }}>{profile.shortName}</a>
      <nav className="nav__links" aria-label="Sections"><ul>{links}</ul></nav>
      <button type="button" className="nav__menu" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>Menu</button>
      <dialog ref={dialog} className="sheet" aria-label="Menu" data-lenis-prevent onClose={() => setOpen(false)}>
        <button type="button" className="nav__menu" onClick={() => setOpen(false)}>Close</button>
        <ul>{links}</ul>
      </dialog>
    </header>
  );
}
