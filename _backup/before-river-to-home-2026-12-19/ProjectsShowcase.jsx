import { useEffect, useRef, useState } from "react";
import "./ProjectsShowcase.css";
import { useScrollWave } from "../ProjectPage/useScrollWave";
import SmokeTitle from "./SmokeTitle";
import ProjectIndex from "./ProjectIndex";
import BackToTop from "./BackToTop";
import { preloadAsset } from "../../loading/readiness";
import { openProject } from "../../router/useRoute";
import { useViewport, headerScale } from "../../layout/viewport";

/**
 * Projects: one individual section per project (Figma "Projects Section",
 * 1440 × 1010 each): a centred 1096 × 662 image with the title and tags under
 * its left edge. Sections stack down the page. Images go in /public/projects/.
 * If an image is missing, a labelled placeholder is shown in its place.
 * Each section scales down on narrower screens, like the hero. Images bend with
 * the scroll like the project page images (useScrollWave.js).
 * (The earlier scroll-in "single wave", WaveInImage.jsx, is no longer used here.)
 */
const img = (file) => `${import.meta.env.BASE_URL}projects/${file}`;

/** Edit freely: order = order on the page (alternates left / right). Also used by the
    single project pages (ProjectPage.jsx, opened at #project/<id>). */
/* `more`: extra pictures from innowaft.dev, shown in order in the project page's image tiles
    (tiles beyond the list keep the generated device mockups). */
export const PROJECTS = [
  { id: "sri-venkateswara-sweets", title: "Sri Venkateshwara Sweets", tags: ["E-Commerce", "Website"], image: img("SVS.webp"), alt: "Sri Venkateshwara Sweets e-commerce website", url: "https://kolarsrivenkateshwarasweets.com/", more: [img("SVS-2.webp"), img("SVS-3.webp")] },
  { id: "murmur", title: "AudioMeetings Platform", tags: ["Communication", "Web App"], image: img("murmur.webp"), alt: "AudioMeetings audio-only meeting platform on a laptop" },
  { id: "fixnest", title: "Ecohomely", tags: ["Home Services", "Mobile App"], image: img("fixnest.webp"), alt: "Ecohomely home services marketplace app", url: "https://play.google.com/store/apps/details?id=com.ecohomely.user", urlLabel: "Get it on Google Play", more: [img("fixnest-2.webp")] },
  { id: "calm-corner", title: "Heed", tags: ["Wellness", "Mobile App"], image: img("calm-corner.webp"), alt: "Heed emotional wellness app", url: "https://heedwellness.org/", more: [img("calm-corner-2.webp")] },
  { id: "stitchbook", title: "Clothing Company Operations Software", tags: ["Retail", "Dashboard"], image: img("stitchbook.webp"), alt: "Ramu Clothing Company operations software" },
  { id: "routeline", title: "Bus Tracking Application", tags: ["Transport", "Mobile App"], image: img("routeline.webp"), alt: "Bus Tracking Application for colleges", more: [img("routeline-2.webp")] },
  { id: "nightreel", title: "VStream", tags: ["Streaming", "Website"], image: img("nightreel.webp"), alt: "VStream movie streaming website", url: "https://vstream.digital/" },
  { id: "goldledger", title: "Jewellery Company Operations Software", tags: ["Finance", "Dashboard"], image: img("goldledger.webp"), alt: "SK Jewellery operations and billing dashboard" },
  { id: "forgemart", title: "Technosteer eShop Online Industrial Marketplace", tags: ["E-Commerce", "Website"], image: img("forgemart.webp"), alt: "Technosteer eShop industrial marketplace", url: "https://www.technosteer.in/" },
  { id: "breathewell", title: "ARCA Clinic", tags: ["Healthcare", "Mobile App"], image: img("breathewell.webp"), alt: "ARCA Clinic appointment booking app", url: "https://play.google.com/store/apps/details?id=com.arcaclinic.app", urlLabel: "Get it on Google Play" },
  { id: "kosh-collect", title: "Jetty Nidhi", tags: ["Fintech", "Mobile App"], image: img("kosh-collect.webp"), alt: "Jetty Nidhi financial services app", more: [img("kosh-collect-2.webp")] },
  { id: "studynook", title: "EAMCET Prep App", tags: ["Education", "Mobile App"], image: img("studynook.webp"), alt: "EAMCET Prep exam preparation app", url: "https://play.google.com/store/apps/details?id=com.navaneethlabs.eamcet", urlLabel: "Get it on Google Play", more: [img("studynook-2.webp"), img("studynook-3.webp")] },
  { id: "branchwise", title: "ECET Prep App", tags: ["Education", "Mobile App"], image: img("branchwise.webp"), alt: "ECET Prep engineering exam app", url: "https://play.google.com/store/apps/details?id=com.navaneethlabs.ecet", urlLabel: "Get it on Google Play", more: [img("branchwise-2.webp"), img("branchwise-3.webp")] },
  { id: "handyhive", title: "Gig Engine – Service Discovery Platform", tags: ["Marketplace", "Mobile App"], image: img("handyhive.webp"), alt: "Gig Engine service discovery app", more: [img("handyhive-2.webp")] },
  { id: "innowaft-orbit", title: "Innowaft Orbit", tags: ["Dashboard", "Web App"], image: img("orbit.webp"), alt: "Innowaft Orbit dashboard web app on a laptop", more: [img("orbit-2.webp"), img("orbit-3.webp")] },
  { id: "innowaft-relay", title: "Innowaft Relay", tags: ["Recruitment", "Web App"], image: img("relay.webp"), alt: "Innowaft Relay interview invitation web app on a laptop", more: [img("relay-2.webp"), img("relay-3.webp")] },
  { id: "morphorelay", title: "MorphoRelay", tags: ["Software", "Web App"], image: img("morphorelay.webp"), alt: "MorphoRelay aperture control web app on a laptop" },
  { id: "planet-animora-companion", title: "Planet Animora Companion", tags: ["Gaming", "Web App"], image: img("animora-companion.webp"), alt: "Planet Animora Companion web app on a laptop", more: [img("animora-companion-2.webp"), img("animora-companion-3.webp")] },
];

/* Layout per project (artboard px). Since 2026-12-19 (river journey, RiverJourney.jsx) the
   images are a little smaller and alternate left / right, leaving a channel on the other side
   for the winding river; the river crosses between projects in the gap under each caption.
   (Before: a centred 1096 × 662 image, 1010 tall artboard; backup in
   _backup/before-river-journey-2026-12-19/.) */
const ARTBOARD_H = 880; // image + caption + the gap the river crosses in
const IMAGE_W = 920;
const IMAGE_H = 556; // same 1096:662 shape as before
const IMAGE_TOP = 60;
const SIDE = 172; // margin on the image's own side (the left one keeps room for the thumbnail index)
const imageLeft = (side) => (side === "left" ? SIDE : 1440 - SIDE - IMAGE_W);
const CAPTION_TOP = IMAGE_TOP + IMAGE_H + 20; // 20px under the image

/* Compact layout (phones, small tablets, short screens; see layout/viewport.js): real pixel
   sizes instead of the scaled artboard — the image fills the width minus the river's channel
   (or, in landscape, the height of the screen), the title and tags stay at a readable size
   under its left edge. The cover images are 3:2; portrait phones show a taller crop (PHONE_ASPECT). */
const PHONE_ASPECT = 1.04; // was 1.1 (2026-12-18: a little taller). width / height of the image on portrait phones (higher = shorter)
const PHONE_GAP_TOP = 56; // px above each image on portrait phones (was 44; the river crosses here)
const PHONE_GAP_BOTTOM = 52; // px under each caption's tags on portrait phones (was 36)
/** the river's channel beside each image on compact screens (px) */
const riverChannel = (w) => Math.max(56, Math.min(132, Math.round(w * 0.17)));
function blockLayout(vp, side) {
  if (!vp.compact) {
    const s = vp.scale;
    const left = imageLeft(side);
    return {
      compact: false,
      s,
      height: ARTBOARD_H * s,
      image: { left, top: IMAGE_TOP, width: IMAGE_W, height: IMAGE_H },
      caption: { left, top: CAPTION_TOP },
      // the caption keeps a readable size when the artboard is scaled down a lot
      captionScale: Math.max(1, 0.8 / s),
    };
  }
  const margin = vp.w >= 600 ? 32 : Math.round(20 * headerScale(vp));
  const channel = riverChannel(vp.w);
  const aspect = vp.portrait && vp.w < 600 ? PHONE_ASPECT : 1.42; // was 3/2 (2026-12-18)
  let width = vp.w - 2 * margin - channel;
  // landscape / short screens: the whole image and its caption fit on one screen
  const maxH = vp.h - 120;
  if (width / aspect > maxH) width = Math.round(maxH * aspect);
  const height = Math.round(width / aspect);
  const top = vp.portrait ? PHONE_GAP_TOP : 44;
  const capTop = top + height + 14;
  const left = side === "left" ? margin : vp.w - margin - width;
  return {
    compact: true,
    s: 1,
    height: capTop + 58 + (vp.portrait ? PHONE_GAP_BOTTOM : 40),
    artboardW: vp.w,
    image: { left, top, width, height },
    caption: { left, top: capTop, width },
    captionScale: 1,
  };
}

// Compact: a long title wraps onto more lines, so each block grows by the extra title lines
// (the caption's own size is clamp(17px, 4.6vw, 22px), line-height 1.3; see ProjectsShowcase.css)
// and the gap under the tags stays the same for every project.
function extraTitleHeight(text, L) {
  if (!L.compact) return 0;
  const fs = Math.min(22, Math.max(17, L.artboardW * 0.046));
  const perLine = Math.max(1, Math.floor(L.caption.width / (fs * 0.62)));
  const lines = Math.max(1, Math.ceil(text.length / perLine));
  return Math.ceil((lines - 1) * fs * 1.3);
}

// Every project image is part of the loading screen (preloadAll.js downloads and decodes
// all of them, counted by real size); this just waits for that shared, single download.
function ProjectImage({ src, alt, title, style }) {
  const [failed, setFailed] = useState(false);
  const frameRef = useRef(null);
  const imgRef = useRef(null);
  // only images within about a screen of view get a scroll wave (one WebGL context each)
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "100% 0px 100% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const [url, setUrl] = useState(null); // downloaded bytes (object URL) — never fetched twice
  useEffect(() => {
    let live = true;
    preloadAsset(src, { name: "project-image", kb: 130, decode: true }).then((u) => live && setUrl(u));
    return () => {
      live = false;
    };
  }, [src]);
  // the same scroll wave as the project page images
  useScrollWave(frameRef, imgRef, url, null, { enabled: near && !!url && !failed });
  return (
    <div className="showcase__image" style={style} ref={frameRef}>
      {failed ? (
        <div className="showcase__placeholder" role="img" aria-label={alt}>
          <span>{title}</span>
          <small>Add {src.split("/").pop()} to /public/projects/</small>
        </div>
      ) : !url ? null : (
        <img
          ref={imgRef}
          src={url}
          alt={alt}
          loading="eager"
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

function ProjectBlock({ project, number, layout: L, side }) {
  return (
    <section
      id={`project-${number}`}
      className={`showcase${L.compact ? " showcase--compact" : ""}`}
      data-side={side}
      style={{ height: L.height + extraTitleHeight(`[${number}] ${project.title}`, L) }}
      aria-labelledby={`${project.id}-title`}
    >
      <div
        className="showcase__artboard"
        style={{ width: L.artboardW, height: L.compact ? L.height : undefined, transform: `translateX(-50%) scale(${L.s})` }}
      >
        {/* the image and the title open the project's own page */}
        <a
          className="showcase__open"
          href={`#project/${project.id}`}
          aria-label={`Open project ${project.title}`}
          onClick={(e) => {
            e.preventDefault();
            openProject(project.id);
          }}
        >
          <ProjectImage
            src={project.image}
            alt={project.alt}
            title={project.title}
            style={L.image}
          />
        </a>
        <div className="showcase__caption" style={{ ...L.caption, "--cap": L.captionScale }}>
          <SmokeTitle id={`${project.id}-title`} className="showcase__title" text={`[${number}] ${project.title}`} />
          <ul className="showcase__tags" aria-label="Categories">
            {project.tags.map((t) => (
              <li key={t} className="showcase__tag">
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export default function ProjectsShowcase({ projects = PROJECTS }) {
  const vp = useViewport();
  const layouts = { left: blockLayout(vp, "left"), right: blockLayout(vp, "right") };
  return (
    <div className="showcase-list" aria-labelledby="showcase-heading">
      <h2 id="showcase-heading" className="visually-hidden">
        Selected projects
      </h2>
      {projects.map((p, i) => {
        const side = i % 2 ? "right" : "left"; // alternate, the river winds between them
        return <ProjectBlock key={p.id} project={p} layout={layouts[side]} side={side} number={String(i + 1).padStart(2, "0")} />;
      })}
      <ProjectIndex projects={projects} />
      <BackToTop />
    </div>
  );
}
