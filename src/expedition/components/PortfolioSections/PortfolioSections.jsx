import { profile, sections, about, skills, experience, contact } from "../../data/portfolioData";
import Section, { Heading } from "./Section";
import Projects from "./Projects";

const name = (id) => sections.find((s) => s.id === id).mountain;
const index = (id) => sections.findIndex((s) => s.id === id);

export default function PortfolioSections({ enabled, goTo }) {
  return (
    <main id="journey">
      <Section id="summit" enabled={enabled} intro={false} label="Home">
        <div className="hero">
          <h1 tabIndex={-1} aria-label={profile.name.join(" ")}>
            {profile.name.map((line) => <span key={line} className="mask" aria-hidden="true"><span className="hero__line">{line}</span></span>)}
          </h1>
          <p className="hero__title hero__fade">{profile.title}</p>
          <p className="hero__statement hero__fade">{profile.statement}</p>
          <div className="actions hero__fade">
            <button type="button" className="button" onClick={() => goTo(1)}>{profile.primaryCta}</button>
            <button type="button" className="link" onClick={() => goTo(index("achievements"))}>{profile.secondaryCta}</button>
          </div>
        </div>
      </Section>

      <Section id="climb" enabled={enabled} label="About">
        <div className="column column--right">
          <Heading mountain={name("climb")}>{about.heading}</Heading>
          <p className="lead" data-r>{about.intro}</p>
          <dl className="facts">
            {about.facts.map(([k, v]) => <div key={k} data-r><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </div>
      </Section>

      <Section id="toolkit" enabled={enabled} label="Skills">
        <div className="column column--wide">
          <Heading mountain={name("toolkit")}>{skills.heading}</Heading>
          <div className="skills">
            {skills.groups.map(([group, list]) => (
              <div key={group} className="skills__group" data-r>
                <h3>{group}</h3>
                <ul>{list.map((s) => <li key={s}>{s}</li>)}</ul>
              </div>
            ))}
          </div>
        </div>
      </Section>

      <Section id="expedition" enabled={enabled} label="Experience">
        <Heading mountain={name("expedition")}>{experience.heading}</Heading>
        <ol className="route">
          {experience.roles.map((r, i) => (
            <li key={r.company + i} style={{ "--step": i }} data-r>
              <p className="route__when">{r.duration}</p>
              <h3>{r.position}</h3>
              <p className="route__company">{r.company}</p>
              <p>{r.work}</p>
              <p className="route__result">{r.achievement}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Projects enabled={enabled} goTo={goTo} index={index("achievements")} mountain={name("achievements")} />

      <Section id="beyond" enabled={enabled} label="Contact">
        <div className="closing">
          <h2 tabIndex={-1} aria-label={contact.heading.join(" ")}>
            {contact.heading.map((l) => <span key={l} className="mask" data-line aria-hidden="true"><span>{l}</span></span>)}
          </h2>
          <p className="lead" data-r>{contact.body}</p>
          <div className="actions" data-r>
            {contact.email ? <a className="button" href={`mailto:${contact.email}`}>{contact.cta}</a> : <span className="button is-placeholder">{contact.cta}</span>}
            {contact.email ? <a className="link" href={`mailto:${contact.email}`}>{contact.email}</a> : <span className="link is-placeholder">[your email]</span>}
            {contact.linkedin ? <a className="link" href={contact.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a> : <span className="link is-placeholder">[LinkedIn]</span>}
          </div>
          <p className="copyright" data-r>{contact.copyright}</p>
        </div>
      </Section>
    </main>
  );
}
