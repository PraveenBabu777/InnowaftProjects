/* ALL WORDS ON THE EXPEDITION PAGE (Innowaft's corporate site). Edit freely; nothing here
 * touches the 3D scene. Section ids match the stops in data/mountainWaypoints.js.
 * Project facts come from components/ProjectPage/projectDetails.js: keep the two in step. */
const project = (id, title, category, platforms, description, image, alt) => ({
  id, title, category, platforms, description, alt,
  image: `${import.meta.env.BASE_URL}projects/${image}`,
  href: `${import.meta.env.BASE_URL}#project/${id}`, // the existing case-study page
});

export const company = {
  name: "Innowaft",
  eyebrow: "BEYOND THE ORDINARY",
  headline: ["INNOVATION", "WITHOUT LIMITS."], // one entry per line
  statement: "We transform ambitious ideas into powerful digital experiences through technology, creativity and engineering.",
  primaryCta: "Explore Our Capabilities",
  secondaryCta: "Let's Work Together",
};

/* place: the name in the route bar; nav: the menu label */
export const sections = [
  { id: "summit", place: "Innowaft", nav: "Home" },
  { id: "climb", place: "About Innowaft", nav: "About" },
  { id: "toolkit", place: "Our Services", nav: "Services" },
  { id: "expedition", place: "Our Approach", nav: "Approach" },
  { id: "achievements", place: "Our Work", nav: "Work" },
  { id: "beyond", place: "Contact", nav: "Contact" },
];

export const about = {
  title: "WHERE IDEAS MEET INNOVATION.",
  label: "About Innowaft",
  intro: "At Innowaft, we combine technology, creativity and engineering to build meaningful digital experiences. From innovative applications to immersive virtual environments, we help businesses turn ambitious ideas into reality.",
};

/* shown below About, on the same mountain */
export const why = {
  title: "WHY BUILD WITH US?",
  label: "Why Innowaft",
  facts: [
    ["Innovation-driven solutions", "We start from the problem and choose the technology that solves it best."],
    ["User-focused experiences", "Every screen and interaction is shaped around the people who will use it."],
    ["Scalable technology", "Architecture planned to grow with your users, data and features."],
    ["Creative engineering", "Design and code are worked out together, so ideas survive the build."],
    ["End-to-end development", "One team from the first conversation to launch."],
  ],
};

export const services = {
  title: "TECHNOLOGY THAT MOVES YOU FORWARD.",
  label: "Our services",
  groups: [
    ["Create", [
      ["Game Development", "Games for mobile, desktop and web, from concept to release."],
      ["Web Development", "Fast, responsive websites and web applications."],
      ["Mobile App Development", "Android and iOS apps people find easy to use."],
    ]],
    ["Advance", [
      ["Enterprise Software Development", "Business software that streamlines everyday operations."],
      ["AR / VR Development", "Augmented and virtual reality for immersive experiences."],
      ["AI & Machine Learning", "Intelligent features that automate work and support decisions."],
    ]],
    ["Connect", [
      ["Hybrid Application Development", "Mobile and desktop apps from one shared codebase."],
      ["CRM & RCM Solutions", "Systems for customer relationships and revenue cycle management."],
    ]],
  ],
};

/* shown below Services, on the same mountain */
export const technology = {
  title: "BUILT FOR THE DIGITAL WORLD.",
  label: "Our technology",
  facts: [
    ["Web", "Websites, web applications and dashboards."],
    ["Mobile", "Apps for Android and iOS phones and tablets."],
    ["Desktop", "Software for Windows, macOS and Linux."],
    ["Cloud", "Cloud-hosted backends, data and real-time services."],
    ["AI", "Machine learning and AI-assisted features."],
    ["AR / VR", "Immersive augmented and virtual reality."],
    ["Games", "Game technologies for mobile, desktop and web."],
  ],
};

/* in order: each stage stands a step higher than the one before */
export const approach = {
  title: "FROM VISION TO EXECUTION.",
  label: "Our approach",
  stages: [
    { step: "01", name: "Discover", summary: "Understand the idea", detail: "We learn your goals, your users and the problem worth solving." },
    { step: "02", name: "Strategize", summary: "Plan the route", detail: "We define the scope, the priorities and the right technology." },
    { step: "03", name: "Design", summary: "Give it shape", detail: "We turn the plan into flows, interfaces and prototypes you can try." },
    { step: "04", name: "Develop", summary: "Build it well", detail: "We engineer, integrate and test the product step by step." },
    { step: "05", name: "Deliver", summary: "Put it to work", detail: "We launch the finished product and hand it over ready to use." },
  ],
};

export const projects = {
  title: "IDEAS TURNED INTO REALITY.",
  label: "Our work",
  cta: "View case study",
  items: [
    project("sri-venkateswara-sweets", "Sri Venkateshwara Sweets", "E-commerce website", "Web", "A heritage sweet brand from Kolar, est. 1956, now selling its handcrafted Mysore Pak online.", "SVS.webp", "Sri Venkateshwara Sweets e-commerce website"),
    project("fixnest", "Ecohomely", "Home services app", "Android, iOS, web admin", "A home services marketplace connecting homeowners with trusted local professionals.", "fixnest.webp", "Ecohomely home services marketplace app"),
    project("calm-corner", "Heed", "Wellness app", "Android, iOS, web", "A privacy-first emotional wellness platform connecting people with therapists and peer listeners.", "calm-corner.webp", "Heed emotional wellness app"),
    project("studynook", "EAMCET Prep", "Education app", "Android, iOS", "Adaptive EAMCET preparation with chapter-wise practice, real-exam mocks and deep analytics.", "studynook.webp", "EAMCET Prep exam preparation app"),
    project("innowaft-orbit", "Innowaft Orbit", "Dashboard", "Web", "A dashboard-style web application, designed and built by Innowaft.", "orbit.webp", "Innowaft Orbit dashboard on a laptop"),
  ],
};

/* as published on innowaft.com (checked 2026-12-22) */
export const contact = {
  title: ["HAVE AN IDEA?", "LET'S MAKE IT REAL."],
  body: "Have a challenge to solve or an idea worth building? Let's create something extraordinary together.",
  primaryCta: ["Start a Project", "mailto:contact@innowaft.com?subject=Start%20a%20project"],
  secondaryCta: ["Contact Us", "https://innowaft.com/contact"],
  details: [
    ["contact@innowaft.com", "mailto:contact@innowaft.com"],
    ["+91 98488 97776", "tel:+919848897776"],
    ["LinkedIn", "https://www.linkedin.com/company/innowaft"],
  ],
  copyright: `© ${new Date().getFullYear()} Innowaft`,
};
