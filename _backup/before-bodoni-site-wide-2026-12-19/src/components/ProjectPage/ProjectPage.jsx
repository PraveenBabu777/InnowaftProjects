import { useEffect, useRef, useState } from "react";
import "./ProjectPage.css";
import { PROJECTS } from "../ProjectsShowcase/ProjectsShowcase";
import { useSmokeReveal } from "./useSmokeReveal";
import DeviceMockup from "./DeviceMockup";
import GlassScriptTitle from "./GlassScriptTitle";
import SmokeHeadline from "./SmokeHeadline";
import { useScrollWave, snapshotFigure } from "./useScrollWave";
import { openProject, backToProjects } from "../../router/useRoute";
import { PROJECT_DETAILS } from "./projectDetails";
import { cachedUrl } from "../../loading/readiness";
import GuidedTour from "../../tour/GuidedTour";

/**
 * A single project's page, laid out like Immersive Garden's project pages: a centred
 * "Back" link (no site header), a centred title (+ "Launch website" when the project
 * has a `url`), the hero visual, a few paragraphs and the roles, the visuals full width,
 * then a small "Next project" button.
 *
 * All copy here is PLACEHOLDER text generated from the project's category — replace it
 * with the real story. The device mockups are generated (DeviceMockup.jsx).
 */

const pad = (i) => String(i + 1).padStart(2, "0");
const ACCENTS = ["#a00000", "#2f5d50", "#3b4ba8", "#b6651e", "#6b2c70", "#1f6f8b", "#8a6d1f", "#9c2f4f"];
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/* what the product does, per category (placeholder story material) */
const DOMAIN = {
  Gaming: ["a playful world kids want to come back to", "the characters, the levels and the parents' corner"],
  "E-Commerce": ["browsing to checkout in as few steps as possible", "the catalogue, the cart and the order tracking"],
  Communication: ["meetings people can join with one tap", "rooms, invites and the live call"],
  "Home Services": ["booking a trusted professional in minutes", "the services, the booking flow and live job status"],
  Wellness: ["a calm, private way to reach the right therapist", "discovery, booking and the session reminders"],
  Retail: ["running a busy shop from one screen", "orders, measurements and the daily ledger"],
  Transport: ["knowing exactly where the bus is", "live tracking, routes and arrival alerts"],
  Streaming: ["finding tonight's film without scrolling forever", "the catalogue, the player and the watchlist"],
  Finance: ["keeping every account balanced and auditable", "the ledger, the reports and the approvals"],
  Marketplace: ["matching local jobs with local hands", "listings, bids and payments"],
  Healthcare: ["booking and preparing for an appointment", "doctors, slots and the visit history"],
  Fintech: ["collecting daily payments in the field", "the collection route, receipts and the day's summary"],
  Education: ["turning study time into steady progress", "the lessons, the practice tests and the progress view"],
};

function storyFor(p) {
  const [cat, platform] = p.tags;
  const [goal, parts] = DOMAIN[cat] || ["a product people enjoy using", "the core flows"];
  const plat = platform.toLowerCase();
  return {
    brief: `${p.title} came to us for a ${plat} focused on ${goal}. The brief was to keep everything that matters one step away, and to give the product a calm, confident identity of its own.`,
    approach: `We mapped ${parts} into a handful of clear screens, tested them early with real users, and refined the flow until every step earned its place. The visual language stays quiet, so the content leads.`,
    technology: platform === "Mobile App"
      ? "A cross-platform app with a shared design system, offline-friendly data and push notifications, backed by a lightweight API and an admin dashboard."
      : platform === "Dashboard"
      ? "A responsive web dashboard on a component library of our own, with role-based access, exportable reports and real-time updates."
      : "A fast, responsive web build on a modern framework, with a headless CMS for the team and performance tuned for mobile networks.",
    tagline: `A ${plat} built around ${goal}.`,
    headline: `${platform === "Mobile App" ? "Mobile App" : platform === "Dashboard" ? "Dashboard" : platform === "Web App" ? "Web App" : "Website"} Design & Development for ${p.title}`,
    closing: `The result is a product that feels simple on the surface and stays dependable underneath, ready to grow with ${p.title}.`,
    roles: ["Strategy & Concept", "UX/UI", "Art Direction", platform === "Mobile App" ? "App Development" : "Web Development", "QA & Launch"],
    platform,
    cat,
    category: `${cat} · ${platform}`,
    overview: null,
    ...detailsFor(p, cat, platform, goal, parts),
    // real case-study content (projectDetails.js) wins over the placeholder copy
    ...(PROJECT_DETAILS[p.id] || {}),
  };
}

/* the rest of the case study (overview data, challenge, solution, features, apps, impact).
   PLACEHOLDER copy built from the category: replace per project with the real story. */
function detailsFor(p, cat, platform, goal, parts) {
  const h = hash(p.id);
  const mobile = platform === "Mobile App";
  const dash = platform === "Dashboard";
  const tech = mobile
    ? ["Flutter", "Node.js", "Firebase", "Android", "iOS"]
    : dash
    ? ["React", "Node.js", "PostgreSQL", "AWS"]
    : ["React", "Next.js", "Headless CMS", "Vercel"];
  return {
    client: p.title,
    duration: `${2 + (h % 4)} Months`,
    expertise: [
      "Product Strategy",
      "UX/UI Design",
      mobile ? "Cross-Platform App Development" : dash ? "Dashboard Development" : "Web Development",
      "API & Backend",
      `${cat} Solutions`,
      "QA & Launch",
    ],
    tech,
    challenge: `${p.title} needed ${goal}, but the existing process relied on scattered tools and manual steps. Users dropped off between screens, the team had no single view of ${parts}, and the product had to stay fast on everyday devices and patchy networks.`,
    challengeParts: parts,
    solution: `We designed one clear flow around ${parts}, backed by a shared design system and a lightweight API. Role-based access keeps data safe, real-time updates keep everyone in sync, and the ${platform.toLowerCase()} is tuned to load quickly wherever it is used.`,
    features: [
      `A guided flow for ${goal}, with every key action one step away`,
      `Real-time updates across ${parts}`,
      "Role-based access, secure sign-in and an admin panel for the team",
      mobile ? "Push notifications and offline-friendly data" : "Responsive layouts tuned for mobile networks",
      "Reports and analytics to track usage and growth",
    ],
    applications: mobile
      ? [["Customer App", `Lets users handle ${goal} from their phone`], ["Admin Panel", "Lets the team manage content, users and reports"]]
      : dash
      ? [["Staff Dashboard", "Day-to-day operations in one place"], ["Owner View", "Reports, approvals and the big picture"]]
      : [["Public Website", `Brings visitors to ${goal}`], ["Content Admin", "Lets the team update pages without a developer"]],
    platforms: mobile ? ["Android Application", "iOS Application", "Web Admin"] : dash ? ["Web Application", "Tablet", "Desktop"] : ["Website", "Mobile Web", "CMS"],
    impact: [
      [`${40 + (h % 45)}%`, "faster task completion"],
      [`${2 + (h % 8)}x`, "more daily active users"],
      [`${95 + (h % 5)}%`, "uptime since launch"],
    ],
  };
}

/* a project's real extra picture for image tile `k` (ProjectsShowcase `more`), or null so the
   generated device mockups stay in that tile */
const slotPic = (p, k) => (p.more && p.more[k]) || null;

const GAP = "calc(clamp(32px, 6vw, 120px) + clamp(24px, 4vw, 56px))"; /* same gap as challenge paragraph -> image */

/* a visuals tile that bends with the scroll, like the hero image (useScrollWave) */

function WaveShot({ className, waveKey, style, children }) {
  const ref = useRef(null);
  // only tiles within about a screen of view keep a WebGL context (phones cap how many a page may have)
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "100% 0px 100% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useScrollWave(ref, null, waveKey, snapshotFigure, { enabled: near });
  return (
    <figure className={className} style={style} ref={ref}>
      {children}
    </figure>
  );
}

/* fade-up reveal as sections scroll in (once) */
function useReveal(rootRef, key) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const els = [...root.querySelectorAll(".pp-reveal")];
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      els.forEach((e) => e.classList.add("is-in"));
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => en.isIntersecting && (en.target.classList.add("is-in"), io.unobserve(en.target))),
      { rootMargin: "0px 0px -12% 0px" }
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [rootRef, key]);
}

/* hero visual: starts slightly tilted back and narrower, and flattens to full size as it
   scrolls up into view (scroll-linked, so it follows the scroll both ways) */
function useHeroTilt(ref, key) {
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      const top = el.getBoundingClientRect().top;
      // 0 while its top sits low in the viewport (first screen), 1 once it reaches the upper fifth
      const t = Math.min(1, Math.max(0, (vh * 0.85 - top) / (vh * 0.65)));
      const e = 1 - Math.pow(1 - t, 3);
      el.style.setProperty("--tilt", (1 - e).toFixed(4));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [ref, key]);
}

export default function ProjectPage({ id }) {
  const i = Math.max(0, PROJECTS.findIndex((p) => p.id === id));
  const p = PROJECTS[i];
  const next = PROJECTS[(i + 1) % PROJECTS.length];
  const s = storyFor(p);
  const accent = ACCENTS[hash(p.id) % ACCENTS.length];
  const mobile = s.platform === "Mobile App";
  const rootRef = useRef(null);
  const titleRef = useRef(null);
  const launchRef = useRef(null);
  const heroMediaRef = useRef(null);
  useReveal(rootRef, id);
  useHeroTilt(heroMediaRef, id);
  const heroImgRef = useRef(null);
  useScrollWave(heroMediaRef, heroImgRef, id); // the hero image flexes with the scroll

  // new project: top of the page; the title condenses out of smoke (useSmokeReveal)
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    document.title = `${p.title} — Innowaft`;
    return () => {
      document.title = "Innowaft Projects";
    };
  }, [id, p.title]);
  useSmokeReveal(titleRef, id);
  useSmokeReveal(launchRef, id); // the live-site button condenses out of the smoke with it
  useSmokeReveal(heroMediaRef, id); // the hero image condenses out of the same smoke, at the same moment as the title

  const seed = hash(p.id);
  const back = (e) => {
    e.preventDefault();
    backToProjects(pad(i));
  };

  return (
    <article className="pp" ref={rootRef} style={{ "--pp-accent": accent }} aria-labelledby="pp-title">
      {/* hero: Back, the title, the launch link, then the visual */}
      <header className="pp-hero">
        <a href="#" className="theme-toggle liquid-btn pp-back" onClick={back}><span>Back</span></a>
        <div className="pp-hero__text">
          <h1 id="pp-title" className="pp-title" ref={titleRef}>
            <SmokeHeadline text={s.headline} />
          </h1>
          {/* live site: shown only for projects that have a `url` in ProjectsShowcase.jsx (PROJECTS). */}
          {p.url && (
            <a
              ref={launchRef}
              className="theme-toggle pp-launch"
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="theme-toggle__label">{p.urlLabel || "Visit live website"}</span>
            </a>
          )}
        </div>
      </header>
      <figure className="pp-hero__media" ref={heroMediaRef}>
        <img ref={heroImgRef} src={cachedUrl(p.image)} alt={p.alt} />
      </figure>

      {/* ---- below the hero: overview data, then image / text rows ---- */}

      {/* 01 overview: client, expertise, duration, stack + the intro */}
      <section className="pp-text" aria-labelledby="pp-overview">
        <div className="pp-facts pp-reveal">
          <p className="pp-eyebrow" id="pp-overview">Project Overview</p>
          <dl>
            <div><dt>Client</dt><dd>{s.client}</dd></div>
            <div><dt>Expertise</dt><dd>{s.expertise.join(", ")}</dd></div>
            <div><dt>Duration</dt><dd>{s.duration}</dd></div>
          </dl>
        </div>
        <div className="pp-text__body pp-reveal">
          <p>{(s.overview || [s.brief])[0]}</p>
        </div>
      </section>

      {/* full-width visual */}
      <section className="pp-media" aria-label="Project visuals">
        <WaveShot waveKey={id} className={`pp-shot pp-reveal${slotPic(p, 0) ? " pp-shot--image" : ""}`}>
          {slotPic(p, 0) ? <img src={cachedUrl(slotPic(p, 0))} alt={`${p.title}, image ${2}`} decoding="async" /> : mobile ? (
            <div className="pp-trio">
              <DeviceMockup type="phone" accent={accent} seed={seed + 1} label={`${p.title} app screen`} />
              <DeviceMockup type="phone" accent={accent} seed={seed + 2} label={`${p.title} app screen`} />
              <DeviceMockup type="phone" accent={accent} seed={seed + 3} label={`${p.title} app screen`} />
            </div>
          ) : (
            <DeviceMockup type="laptop" accent={accent} seed={seed + 1} label={`${p.title} on a laptop`} />
          )}
        </WaveShot>
      </section>

      {/* challenge: same layout as the overview (label left, paragraph right), table below */}
      <section className="pp-text" aria-labelledby="pp-challenge" style={{ paddingBottom: 0 }}>
        <div className="pp-facts pp-reveal">
          <p className="pp-eyebrow" id="pp-challenge">Challenge</p>
        </div>
        <div className="pp-text__body pp-reveal">
          <p>{s.challenge}</p>
        </div>
        <WaveShot waveKey={id} className={`pp-shot pp-challenge-shot pp-reveal${slotPic(p, 1) ? " pp-shot--image" : ""}`}>
          {slotPic(p, 1) ? <img src={cachedUrl(slotPic(p, 1))} alt={`${p.title}, image ${3}`} decoding="async" /> : mobile ? (
            <div className="pp-trio">
              <DeviceMockup type="phone" accent={accent} seed={seed + 8} label={`${p.title} app screen`} />
              <DeviceMockup type="phone" accent={accent} seed={seed + 9} label={`${p.title} app screen`} />
              <DeviceMockup type="phone" accent={accent} seed={seed + 10} label={`${p.title} app screen`} />
            </div>
          ) : (
            <DeviceMockup type="laptop" accent={accent} seed={seed + 8} label={`${p.title} challenge mockup`} />
          )}
        </WaveShot>
      </section>

      {/* solution: same layout as the challenge (label left, paragraph right, mockup, table) */}
      <section className="pp-text" aria-labelledby="pp-solution" style={{ paddingTop: GAP, paddingBottom: 0 }}>
        <div className="pp-facts pp-reveal">
          <p className="pp-eyebrow" id="pp-solution">Solution</p>
        </div>
        <div className="pp-text__body pp-reveal">
          <p>{s.solution}</p>
        </div>
      </section>

      <section className="pp-text" aria-label="Solution details" style={{ paddingTop: 0, paddingBottom: 0 }}>
        <WaveShot waveKey={id} className={`pp-shot pp-challenge-shot pp-reveal${slotPic(p, 2) ? " pp-shot--image" : ""}`} style={{ gridRow: 1, marginTop: GAP }}>
          {slotPic(p, 2) ? <img src={cachedUrl(slotPic(p, 2))} alt={`${p.title}, image ${4}`} decoding="async" /> : mobile ? (
            <div className="pp-trio">
              <DeviceMockup type="phone" accent={accent} seed={seed + 5} label={`${p.title} app screen`} />
              <DeviceMockup type="phone" accent={accent} seed={seed + 11} label={`${p.title} app screen`} />
              <DeviceMockup type="phone" accent={accent} seed={seed + 12} label={`${p.title} app screen`} />
            </div>
          ) : (
            <DeviceMockup type="laptop" accent={accent} seed={seed + 5} label={`${p.title} solution mockup`} />
          )}
        </WaveShot>
        <div className="pp-table-wrap pp-reveal" style={{ gridRow: 2 }}>
          <table className="pp-table">
            <thead>
              <tr><th scope="col">Area</th><th scope="col">Details</th></tr>
            </thead>
            <tbody>
              {/* real project facts (projectDetails.js), not generic copy */}
              <tr><td>Tech stack</td><td>{s.tech.join(", ")}</td></tr>
              <tr><td>Platforms</td><td>{s.platforms.join(", ")}</td></tr>
              {(s.features || []).slice(0, 3).map((f, i) => (
                <tr key={i}><td>{i === 0 ? "Key features" : ""}</td><td>{f}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* image below the solution */}
      <section className="pp-text" aria-label="Solution preview" style={{ paddingTop: 0 }}>
        <WaveShot waveKey={id} className={`pp-shot pp-challenge-shot pp-reveal${slotPic(p, 3) ? " pp-shot--image" : ""}`} style={{ gridRow: 1, marginTop: GAP }}>
          {slotPic(p, 3) ? <img src={cachedUrl(slotPic(p, 3))} alt={`${p.title}, image ${5}`} decoding="async" /> : mobile ? (
            <div className="pp-trio">
              <DeviceMockup type="phone" accent={accent} seed={seed + 13} label={`${p.title} app screen`} />
              <DeviceMockup type="phone" accent={accent} seed={seed + 14} label={`${p.title} app screen`} />
              <DeviceMockup type="phone" accent={accent} seed={seed + 15} label={`${p.title} app screen`} />
            </div>
          ) : (
            <DeviceMockup type="laptop" accent={accent} seed={seed + 13} label={`${p.title} solution preview`} />
          )}
        </WaveShot>
      </section>

      {/* 04 applications: same layout as challenge / solution (label left, text right, visual below) */}
      <section className="pp-text" aria-labelledby="pp-apps" style={{ paddingTop: GAP, paddingBottom: 0 }}>
        <div className="pp-facts pp-reveal">
          <p className="pp-eyebrow" id="pp-apps">Applications</p>
        </div>
        <div className="pp-text__body pp-reveal">
          {s.applications.map(([name, what]) => (
            <p key={name} className="pp-app-item" style={{ marginBottom: "0.9em" }}><strong>{name}.</strong> {what}</p>
          ))}
          <ul className="pp-tags" aria-label="Platform availability" style={{ marginTop: 32 }}>
            {s.platforms.map((x) => <li key={x}>{x}</li>)}
          </ul>
        </div>
        <WaveShot waveKey={id} className={`pp-shot pp-challenge-shot pp-reveal${slotPic(p, 4) ? " pp-shot--image" : ""}`} style={{ gridRow: 2, marginTop: GAP }}>
          {slotPic(p, 4) ? <img src={cachedUrl(slotPic(p, 4))} alt={`${p.title}, image ${6}`} decoding="async" /> : <DeviceMockup type={mobile ? "tablet" : "laptop"} accent={accent} seed={seed + 7} label={`${p.title} admin`} />}
        </WaveShot>
      </section>

      {/* next project: just a small button */}
      {/* next project: its name in liquid-glass script, pinned while the scroll fills it with red
          (GlassScriptTitle); once full it opens the next project. Also a normal link. */}
      <nav className="pp-next" aria-label="Next project" key={id}>
        <div className="pp-next__stick">
          <a
            className="pp-next__link"
            href={`#project/${next.id}`}
            aria-label={`Next project: ${next.title}`}
            onClick={(e) => {
              e.preventDefault();
              openProject(next.id);
            }}
          >
            <GlassScriptTitle text={next.title} onComplete={() => openProject(next.id)} />
          </a>
          <p className="pp-next__hint" aria-hidden="true">scroll to navigate to the next project</p>
        </div>
      </nav>

      {/* "Take a guided tour" of this project (floating; nothing plays until it is started) */}
      <GuidedTour key={`tour-${p.id}`} project={p} next={next} />
    </article>
  );
}
