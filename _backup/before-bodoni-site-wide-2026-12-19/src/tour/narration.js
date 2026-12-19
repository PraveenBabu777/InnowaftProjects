/**
 * Guided-tour narration, one story per project page (#project/<id>).
 *
 * Written from the real case-study content in ProjectPage/projectDetails.js — nothing here
 * goes beyond those facts (no invented clients, results or numbers). Each project is told
 * in short chapters that match the sections of its page, in page order:
 *
 *   hero       the title and the hero image
 *   overview   "Project Overview" and the first visual
 *   challenge  "Challenge" and its visual
 *   solution   "Solution" and its visual
 *   apps       "Applications" (what was delivered) and its visual
 *
 * The tour (useGuidedTour.js) scrolls to each chapter's section, holds it while the chapter
 * is narrated, then moves on. Pure data (no imports), so tools/generate-narration.mjs can
 * read it in Node to pre-render the voice files.
 *
 * Editing a chapter's text makes its cached audio stale (the hash no longer matches); the
 * tour then shows that chapter as captions until the audio is generated again.
 */

export const CHAPTER_LABELS = {
  hero: "Introduction",
  overview: "Overview",
  challenge: "The challenge",
  solution: "Our approach",
  apps: "What we delivered",
};

export const NARRATION = {
  "planet-animora": [
    { key: "hero", text: "Planet Animora is a gaming website, and it's live today at planetanimora.com." },
    {
      key: "overview",
      text: "We're still writing up the full story behind this one. Rather than describe details we can't stand behind yet, we'll let the work speak for itself: the site is live, and the best way to experience it is to explore it yourself.",
    },
  ],

  "sri-venkateswara-sweets": [
    {
      key: "hero",
      text: "Some brands carry decades of trust before they ever go online. Sri Venkateshwara Sweets has been making sweets in Kolar since 1956, and this project was about bringing that legacy online without losing its warmth.",
    },
    {
      key: "overview",
      text: "The family is best known for its melt-in-the-mouth Mysore Pak. Our job was to build an animation-rich online store, with a full admin panel behind it, so they could sell, pack and ship across India from one place.",
    },
    {
      key: "challenge",
      text: "The hard part wasn't the storefront. It was everything behind it: live stock levels, many orders at once, secure payments, and courier charges that change with every delivery. And the animations had to stay smooth on a phone as much as on a desktop.",
    },
    {
      key: "solution",
      text: "So we built one central dashboard for products, stock, customers, orders and packing. Razorpay takes payments, verified on the server, and Shiprocket works out courier charges automatically. Careful validation keeps the numbers right, and tuned GSAP animations keep it feeling effortless.",
    },
    {
      key: "apps",
      text: "Customers get a simple path: sign in, add an address, pay. Staff get one panel for orders, packing, stock and new sweets. A heritage brand, taken from brief to launch in a month.",
    },
  ],

  murmur: [
    {
      key: "hero",
      text: "Not every meeting needs a camera. AudioMeetings is an audio-only conferencing platform, built for schools and businesses that need conversations to stay clear even when the connection isn't.",
    },
    {
      key: "overview",
      text: "It runs as a multi-tenant SaaS, so many organisations share one platform while each keeps its own space, with performance, accessibility and data security at its centre.",
    },
    {
      key: "challenge",
      text: "Real-time audio is unforgiving. Latency has to stay low and the sound has to hold up on weak networks. On top of that came recordings, host moderation and private one-to-one conversations inside a meeting, all without compromising anyone's privacy, on web, Android and iOS.",
    },
    {
      key: "solution",
      text: "We built it around optimised unicast audio streaming for low bandwidth. Recording, moderation and private side conversations sit on top, and tenant-level isolation keeps every organisation's data separate.",
    },
    {
      key: "apps",
      text: "Students get an app that makes joining easy, and teachers get one for hosting and moderating. Three platforms, delivered in two months.",
    },
  ],

  fixnest: [
    {
      key: "hero",
      text: "Finding a good electrician or plumber usually starts with asking around. Ecohomely set out to replace that with a marketplace that connects homeowners with trusted local professionals.",
    },
    {
      key: "overview",
      text: "It's a two-sided, community-driven platform: easier discovery and booking for customers, and fair, transparent, commission-free earnings for the people doing the work.",
    },
    {
      key: "challenge",
      text: "Marketplaces live or die on coordination. Availability, schedules, payments and payouts had to line up between both sides in real time, with ratings to build trust, support for several languages, and a way to manage services and pricing city by city.",
    },
    {
      key: "solution",
      text: "We built separate apps for customers and for providers, plus a central admin panel. Discovery, booking and live status cover the customer's side, while providers manage their availability and get direct, zero-commission payouts. React Native and Firebase keep it responsive on Android and iOS.",
    },
    {
      key: "apps",
      text: "Three apps, one ecosystem, and an architecture that's ready to grow into new cities and new categories.",
    },
  ],

  "calm-corner": [
    {
      key: "hero",
      text: "Asking for help is hard enough. Heed is an emotional wellness platform designed to make that first step feel safe, connecting people with licensed therapists and trained peer listeners.",
    },
    {
      key: "overview",
      text: "Everything here starts from privacy. Users, listeners, therapists and administrators each have their own dashboard and access, and sessions happen over encrypted chat, voice and video.",
    },
    {
      key: "challenge",
      text: "That meant getting real-time calls right with end-to-end encryption, while also supporting anonymous use, AI-assisted matching, multiple languages, scheduling and a wallet, and coordinating all of it across several admin roles.",
    },
    {
      key: "solution",
      text: "We built a cross-platform Flutter app, with Firebase behind it and Agora for voice and video. Matching pairs people by preference, language and need, anonymous mode protects their identity, and a wallet handles payments, refunds and earnings. A library of meditations and breathing exercises rounds it out.",
    },
    {
      key: "apps",
      text: "One app for people looking for support, one for therapists and listeners, and an admin ecosystem holding it all together. Four roles, one calm, trustworthy space.",
    },
  ],

  stitchbook: [
    {
      key: "hero",
      text: "A tailoring business runs on details: a measurement, a fitting date, a balance still owed. This software was built to keep every one of those details in one place for Ramu Clothing Company.",
    },
    {
      key: "overview",
      text: "It brings customer profiles, measurement records, order tracking and automated messages into a single system. And because it's built in Flutter, it runs on Android, iOS, Windows, macOS and the web.",
    },
    {
      key: "challenge",
      text: "Before, a lot of this was done by hand. Records were hard to keep accurate, stitching progress was hard to follow, and chasing payments took time. The business also needed a clear view of orders, revenue and outstanding balances, on any device.",
    },
    {
      key: "solution",
      text: "We built a cross-platform CRM around the way the shop actually works. Measurements are stored digitally, every order moves through its stitching stages to delivery, and text messages go out automatically for payment confirmations, balance reminders and greetings.",
    },
    {
      key: "apps",
      text: "Staff work in their app, and the owner sees daily orders, revenue and pending payments on a dashboard. Five platforms, one codebase.",
    },
  ],

  routeline: [
    {
      key: "hero",
      text: "Every morning, students wait at a stop wondering where the bus is. This application answers that question in real time, for colleges, drivers and students.",
    },
    {
      key: "overview",
      text: "Colleges register buses, assign routes and manage drivers, while students see their bus's live location and arrival time, get instant notifications, and report problems right from the app.",
    },
    {
      key: "challenge",
      text: "The real work was keeping everyone in sync. GPS updates had to flow reliably between the student, driver, college and admin apps, arrival times had to be trustworthy, and several institutions needed to share the platform with their data kept apart.",
    },
    {
      key: "solution",
      text: "We built a connected ecosystem: mobile apps for students and drivers, and web dashboards for colleges and admins, all kept in step through real-time GPS and Firebase. Each college's data stays isolated.",
    },
    {
      key: "apps",
      text: "The driver's app shares the location, the student's app shows it, and the dashboards run the operation. Four pieces, moving as one.",
    },
  ],

  nightreel: [
    {
      key: "hero",
      text: "When you sit down to watch a film, the technology should disappear. VStream is an on-demand movie streaming website built around exactly that idea.",
    },
    {
      key: "overview",
      text: "Viewers sign up, explore a well-organised library and press play, with adaptive streaming and personalised recommendations helping them find something worth watching.",
    },
    {
      key: "challenge",
      text: "Streaming has to work on every device and every connection. That meant adaptive quality with minimal buffering, secure delivery, a growing library that stays easy to search, and a backend that's ready to scale.",
    },
    {
      key: "solution",
      text: "We built it on a scalable Node.js and MongoDB backend, with adaptive HLS and DASH streaming for smooth playback. Smart search and categories make films easy to find, and an admin panel handles uploads, categories and viewership analytics.",
    },
    {
      key: "apps",
      text: "A viewer site that works on any screen, with an admin panel behind it, on an architecture designed for growing traffic.",
    },
  ],

  goldledger: [
    {
      key: "hero",
      text: "In the gold trade, a small error in weight or purity is never small. This platform was built so SK Jewellery could handle every purchase and sale with complete accuracy.",
    },
    {
      key: "overview",
      text: "Staff enter the gold weight, purity, rate and payment mode, and the system works out totals, taxes and margins. The owner sees daily, weekly and monthly performance at a glance, from anywhere.",
    },
    {
      key: "challenge",
      text: "Gold rates move, purity varies and weights must be exact. With billing and profit calculated by hand, there was a real risk of mistakes, and the owner had no live view of how the business was doing.",
    },
    {
      key: "solution",
      text: "We built a cloud-based system on Node.js and MongoDB that calculates weight, purity, rates, taxes and profit automatically on every bill. Role-based access, a complete transaction history and GST-ready reports keep it secure and auditable.",
    },
    {
      key: "apps",
      text: "A billing app for the counter and a dashboard for the owner: accuracy where the money changes hands, and clarity everywhere else.",
    },
  ],

  forgemart: [
    {
      key: "hero",
      text: "When you buy industrial parts, authenticity isn't a nice-to-have. It's a safety question. Technosteer eShop is an online marketplace for machinery, tools and industrial consumables, built with that in mind.",
    },
    {
      key: "overview",
      text: "It serves a customer base of more than two hundred thousand users, for both business and individual buyers, and what sets it apart is OEM verification, which confirms that products are genuine.",
    },
    {
      key: "challenge",
      text: "Scale shaped everything: a diverse catalogue, many vendors, complex orders, accurate inventory, secure payments and settlements, and enough headroom to stay fast through peak sales.",
    },
    {
      key: "solution",
      text: "We built a multi-vendor marketplace on Node.js and MongoDB. Buyers get advanced search, comparison and secure checkout, vendors get dashboards for onboarding, stock and orders, and approvals, invoicing and payouts are automated.",
    },
    {
      key: "apps",
      text: "A storefront for buyers, a dashboard for sellers and a console for the team. Business and individual buyers, in one marketplace.",
    },
  ],

  breathewell: [
    {
      key: "hero",
      text: "Booking a doctor shouldn't mean a phone call and a wait. ARCA Clinic's platform makes it simple for patients to find a doctor and book, and makes the clinic's day easier to run.",
    },
    {
      key: "overview",
      text: "Patients browse doctors by specialty, see live availability and confirm on the spot, while staff manage rosters, calendars and patient records from a role-based dashboard.",
    },
    {
      key: "challenge",
      text: "When appointments were handled by hand, availability drifted, double bookings crept in, and coordinating patients across specialties was hard. Patient data had to stay secure, and no-shows needed to come down.",
    },
    {
      key: "solution",
      text: "We built a Node.js backend with dedicated Android and iOS apps. Real-time slots rule out double bookings, and automatic text and email confirmations and reminders help patients turn up.",
    },
    {
      key: "apps",
      text: "A patient app for booking in a few taps, and an admin dashboard for doctors, schedules, appointments and records.",
    },
  ],

  "kosh-collect": [
    {
      key: "hero",
      text: "A Nidhi company runs on trust and careful records. Jetty Nidhi asked us to bring its operations into one secure digital system, for staff, customers and field agents alike.",
    },
    {
      key: "overview",
      text: "An internal portal handles account openings, deposits, withdrawals, approvals and audits, while an Android app lets customers check their balance, raise requests and get instant updates.",
    },
    {
      key: "challenge",
      text: "Financial records had to stay accurate while moving between the portal, the customer app and agents out in the field, sometimes on poor connections, with sensitive data protected and every action audited.",
    },
    {
      key: "solution",
      text: "We built an integrated platform on Node.js. Accounts, deposits, withdrawals and approvals run in one place, field agents onboard customers and record collections with synced data, and role-based access and audit tracking keep everything transparent.",
    },
    {
      key: "apps",
      text: "A portal for staff, an app for customers and tools for agents. Three groups, one system, and an audit trail on every transaction.",
    },
  ],

  studynook: [
    {
      key: "hero",
      text: "Preparing for an entrance exam is a long road. The EAMCET Prep App, developed in-house, was built to make that road more structured, and a little less daunting.",
    },
    {
      key: "overview",
      text: "It covers Mathematics, Physics and Chemistry chapter by chapter, and adjusts the difficulty to how each student is actually performing.",
    },
    {
      key: "challenge",
      text: "The whole syllabus had to be organised into clear, chapter-wise learning, the practice exams had to feel real, and accuracy, speed and weak areas had to be tracked for many students at once, in a smooth mobile app.",
    },
    {
      key: "solution",
      text: "We built a mobile-first app for Android and iOS with chapter tests, previous-year papers, timed sets and full-length mock exams. Adaptive difficulty personalises the practice, and analytics show students exactly where they stand.",
    },
    {
      key: "apps",
      text: "One student app, three subjects, and practice that adapts as the student improves.",
    },
  ],

  branchwise: [
    {
      key: "hero",
      text: "Diploma graduates moving into engineering through ECET each come from a different branch, with different gaps to close. This app was built around that reality.",
    },
    {
      key: "overview",
      text: "It's a branch-specific preparation platform, with structured practice, full-length mock exams and analytics tailored to each discipline, along with career guidance and peer learning.",
    },
    {
      key: "challenge",
      text: "Computer Science, Electronics, Electrical, Mechanical and Civil students each need their own material. Organising engineering mathematics and core subjects into modules with the right questions and realistic mocks took careful content design.",
    },
    {
      key: "solution",
      text: "We built a mobile-first app for Android and iOS with dedicated modules for every branch, topic-wise tests, previous-year papers and full ECET mocks. Real-time analytics on accuracy, speed and time management show students where to focus.",
    },
    {
      key: "apps",
      text: "Five branches covered, with mentorship and peer groups, so nobody has to prepare alone.",
    },
  ],

  handyhive: [
    {
      key: "hero",
      text: "Finding a reliable mechanic or cleaner nearby can be surprisingly hard. Gig Engine is a platform for discovering verified local professionals, built around where you are.",
    },
    {
      key: "overview",
      text: "Users find nearby professionals on a map with smart filters, and unlock contact details through a paid access model, while professionals onboard themselves and keep everything they earn.",
    },
    {
      key: "challenge",
      text: "Location-based discovery depends on accurate profiles and locations, and the paid contact reveal needed secure payments that worked without taking a commission from the professionals.",
    },
    {
      key: "solution",
      text: "We built a React Native ecosystem: a user app with map-based discovery and detailed profiles, a partner app for managing services and leads, and an admin dashboard for pricing, payments and moderation.",
    },
    {
      key: "apps",
      text: "Three apps, zero commission for professionals, and room to expand city by city.",
    },
  ],
};

/** The chapters for a project (empty when it has no narration). */
export const narrationFor = (id) => NARRATION[id] || [];

/** FNV-1a hash of a chapter's text: the voice files are tagged with it, so edited text is
    never narrated with outdated audio. Same result in the browser and in Node. */
export function textHash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}
