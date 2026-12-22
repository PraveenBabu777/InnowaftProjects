/* ALL WORDS ON THE EXPEDITION PAGE. Edit freely; nothing here touches the 3D scene.
 * Anything in [square brackets] is a placeholder waiting for real information.
 * Section ids match the stops in data/mountainWaypoints.js. */
const project = (id, title, category, description, image, alt) => ({
  id, title, category, description, alt,
  role: "[Your role]",
  image: `${import.meta.env.BASE_URL}projects/${image}`,
  href: `${import.meta.env.BASE_URL}#project/${id}`, // the existing case-study page
});

export const profile = {
  name: ["[Your", "Name]"], // one entry per line
  shortName: "[Your Name]",
  title: "UI/UX Designer and Product Designer",
  statement: "I design digital products that help people find their way, one clear step at a time.",
  primaryCta: "Explore my journey",
  secondaryCta: "View my work",
};

export const sections = [
  { id: "summit", mountain: "The Summit", nav: "Home" },
  { id: "climb", mountain: "The Climb", nav: "About" },
  { id: "toolkit", mountain: "The Toolkit", nav: "Skills" },
  { id: "expedition", mountain: "The Expedition", nav: "Experience" },
  { id: "achievements", mountain: "The Achievements", nav: "Projects" },
  { id: "beyond", mountain: "Beyond the Summit", nav: "Contact" },
];

export const about = {
  heading: "About me",
  intro: "[A two-sentence introduction: who you are, and the kind of products you design.]",
  facts: [
    ["Background", "[Your professional background: industries, teams and the products you have worked on.]"],
    ["Education", "[Degree or course], [institution], [year]"],
    ["Philosophy", "[What you believe good design does, in your own words.]"],
    ["The way here", "[How you found your way into UI/UX design.]"],
  ],
};

export const skills = {
  heading: "Skills",
  groups: [
    ["Shape", ["UI/UX Design", "Product Design", "Design Systems"]],
    ["Test", ["Wireframing", "Prototyping", "Figma"]],
    ["Bring to life", ["Interaction Design", "Motion Design", "Front-end collaboration"]],
  ],
};

/* oldest first: each role stands a step higher than the one before */
export const experience = {
  heading: "Experience",
  roles: [
    { company: "[First company]", position: "[Position]", duration: "[Start] to [end]", work: "[What you were responsible for.]", achievement: "[One result you are proud of.]" },
    { company: "[Second company]", position: "[Position]", duration: "[Start] to [end]", work: "[What you were responsible for.]", achievement: "[One result you are proud of.]" },
    { company: "[Current company]", position: "[Position]", duration: "[Start] to now", work: "[What you are responsible for.]", achievement: "[One result you are proud of.]" },
  ],
};

export const projects = {
  heading: "Selected projects",
  cta: "View case study",
  items: [
    project("sri-venkateswara-sweets", "Sri Venkateshwara Sweets", "E-commerce website", "A heritage sweet brand from Kolar, est. 1956, now selling its handcrafted Mysore Pak online.", "SVS.webp", "Sri Venkateshwara Sweets e-commerce website"),
    project("fixnest", "Ecohomely", "Home services app", "A home services marketplace connecting homeowners with trusted local professionals.", "fixnest.webp", "Ecohomely home services marketplace app"),
    project("calm-corner", "Heed", "Wellness app", "A privacy-first emotional wellness platform connecting people with therapists and peer listeners.", "calm-corner.webp", "Heed emotional wellness app"),
    project("studynook", "EAMCET Prep", "Education app", "Adaptive EAMCET preparation with chapter-wise practice, real-exam mocks and deep analytics.", "studynook.webp", "EAMCET Prep exam preparation app"),
    project("innowaft-orbit", "Innowaft Orbit", "Dashboard web app", "A web dashboard from the Innowaft portfolio.", "orbit.webp", "Innowaft Orbit dashboard on a laptop"),
  ],
};

export const contact = {
  heading: ["The next peak", "is yours."],
  body: "Have a product that needs a clear route? Tell me where you want to go.",
  cta: "Start a conversation",
  email: "", // e.g. "you@example.com"; until it is set, the page shows a placeholder and no link
  linkedin: "", // full profile URL
  copyright: `© ${new Date().getFullYear()} [Your Name]`,
};
