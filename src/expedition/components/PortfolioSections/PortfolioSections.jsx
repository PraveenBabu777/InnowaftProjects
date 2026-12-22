import { company, sections, about, why, services, technology, approach, contact } from "../../data/portfolioData";
import Section, { Heading } from "./Section";
import Projects from "./Projects";

const index = (id) => sections.findIndex((s) => s.id === id);

const Facts = ({ items }) => (
  <dl className="facts">
    {items.map(([k, v]) => <div key={k} data-r><dt>{k}</dt><dd>{v}</dd></div>)}
  </dl>
);
const external = (href) => (href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {});

export default function PortfolioSections({ enabled, goTo }) {
  return (
    <main id="journey">
      <Section id="summit" enabled={enabled} intro={false} label="Home">
        <div className="hero">
          <p className="hero__title hero__fade">{company.eyebrow}</p>
          <h1 tabIndex={-1} aria-label={company.headline.join(" ")}>
            {company.headline.map((line) => <span key={line} className="mask" aria-hidden="true"><span className="hero__line">{line}</span></span>)}
          </h1>
          <p className="hero__statement hero__fade">{company.statement}</p>
          <div className="actions hero__fade">
            <button type="button" className="button" onClick={() => goTo(index("toolkit"))}>{company.primaryCta}</button>
            <button type="button" className="link" onClick={() => goTo(index("beyond"))}>{company.secondaryCta}</button>
          </div>
        </div>
      </Section>

      <Section id="climb" enabled={enabled} label="About">
        <div className="column column--right">
          <Heading title={about.title}>{about.label}</Heading>
          <p className="lead" data-r>{about.intro}</p>
          <div className="follow-on">
            <Heading title={why.title}>{why.label}</Heading>
            <Facts items={why.facts} />
          </div>
        </div>
      </Section>

      <Section id="toolkit" enabled={enabled} label="Services">
        <div className="column column--wide">
          <Heading title={services.title}>{services.label}</Heading>
          <div className="skills">
            {services.groups.map(([group, list]) => (
              <div key={group} className="skills__group" data-r>
                <h3>{group}</h3>
                <ul>{list.map(([s, text]) => <li key={s}>{s}<p>{text}</p></li>)}</ul>
              </div>
            ))}
          </div>
          <div className="follow-on">
            <Heading title={technology.title}>{technology.label}</Heading>
            <Facts items={technology.facts} />
          </div>
        </div>
      </Section>

      <Section id="expedition" enabled={enabled} label="Approach">
        <Heading title={approach.title}>{approach.label}</Heading>
        <ol className="route">
          {approach.stages.map((s, i) => (
            <li key={s.step} style={{ "--step": (2 * i) / (approach.stages.length - 1) }} data-r>
              <p className="route__when">{s.step}</p>
              <h3>{s.name}</h3>
              <p className="route__company">{s.summary}</p>
              <p>{s.detail}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Projects enabled={enabled} goTo={goTo} index={index("achievements")} />

      <Section id="beyond" enabled={enabled} label="Contact">
        <div className="closing">
          <h2 tabIndex={-1} aria-label={contact.title.join(" ")}>
            {contact.title.map((l) => <span key={l} className="mask" data-line aria-hidden="true"><span>{l}</span></span>)}
          </h2>
          <p className="lead" data-r>{contact.body}</p>
          <div className="actions" data-r>
            {[contact.primaryCta, contact.secondaryCta].map(([text, href], i) => <a key={text} className={i ? "link" : "button"} href={href} {...external(href)}>{text}</a>)}
          </div>
          <div className="actions" data-r>
            {contact.details.map(([text, href]) => <a key={text} className="link" href={href} {...external(href)}>{text}</a>)}
          </div>
          <p className="copyright" data-r>{contact.copyright}</p>
        </div>
      </Section>
    </main>
  );
}
