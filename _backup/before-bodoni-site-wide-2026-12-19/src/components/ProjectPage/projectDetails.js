/**
 * Case-study content for each project page (ProjectPage.jsx), keyed by the project id in
 * PROJECTS (ProjectsShowcase.jsx). Taken from the Innowaft portfolio
 * (innowaft-projects.web.app), with the real client and product names.
 *
 * A project with no entry here falls back to placeholder copy built from its category.
 *
 * Fields:
 *   category, client, duration, expertise[], tech[]
 *   tagline            one line under "Project Overview"
 *   overview[]         intro paragraphs
 *   challenge, solution
 *   features[]         Key Features list
 *   applications[]     [name, what it does]
 *   platforms[]        Platform Availability
 *   impact[]           [big value, label] — facts only, no invented numbers
 */
export const PROJECT_DETAILS = {
  "sri-venkateswara-sweets": {
    category: "E-Commerce Website",
    client: "Sri Venkateshwara Sweets",
    duration: "1 Month",
    expertise: ["E-commerce Development", "Full-Stack Development", "UI/UX Design", "Payment Gateway Integration", "Inventory Management", "Shipping & Logistics Integration"],
    tech: ["TypeScript", "React.js", "GSAP", "Node.js", "Express.js", "MongoDB", "Firebase", "Razorpay"],
    tagline: "A heritage sweet brand from Kolar, est. 1956, now selling its handcrafted Mysore Pak online.",
    overview: [
      "Sri Venkateshwara Sweets is a heritage Indian confectionery brand from M.G. Road, Kolar, Karnataka. Established in 1956, it is known for preserving a multi-generational legacy of handmade sweets and savouries, most of all its signature melt-in-the-mouth Mysore Pak.",
      "We built an animation-rich online store with a full admin panel behind it, so the family business can sell, pack and ship across India from one place.",
    ],
    challenge: "Managing end-to-end e-commerce operations for a traditional sweets business was challenging, particularly real-time inventory tracking, order processing, secure payment handling and dynamic courier charge calculations. Keeping stock accurate while synchronising many orders and payment statuses needed careful backend management, and the animation-rich shopping experience had to stay smooth on mobile, tablet and desktop.",
    solution: "We developed a centralised admin dashboard to manage products, inventory, customers, orders and packing. Razorpay with server-side payment verification handles secure transactions, and Shiprocket automates shipping and dynamic courier charges. Backend validations and optimised MongoDB operations keep the data consistent, while responsive React components and tuned GSAP animations keep the experience seamless on every device.",
    features: [
      "Online sweets store with an admin panel for users, orders, payments and in-store stock",
      "Razorpay integration for accepting online payments",
      "Automatic courier charge calculation with Shiprocket integration",
      "Optimised for mobile, tablet and large screens, so the animations stay buttery smooth",
    ],
    applications: [
      ["User Panel", "Customers sign in, add their delivery address and pay online through Razorpay."],
      ["Admin Panel", "Admins and staff manage users, orders, packing, stock, payments and new sweets with quantities."],
    ],
    platforms: ["Web Application"],
    impact: [["1956", "heritage brand, now online"], ["1 Month", "from brief to launch"], ["Razorpay + Shiprocket", "payments and shipping built in"]],
  },

  murmur: {
    category: "SaaS Platform",
    client: "AudioMeetings",
    duration: "2 Months",
    expertise: ["SaaS Development", "Real-Time Audio Communication", "Full-Stack Development", "Multi-Tenant Architecture", "Cloud Application Development", "Cross-Platform App Development", "Audio Streaming Optimization"],
    tech: ["Node.js", "Android", "iOS"],
    tagline: "A cloud-based, audio-only conferencing platform for secure, low-bandwidth, high-quality communication.",
    overview: [
      "AudioMeetings is a cloud-based, audio-only conferencing platform built to deliver secure, low-bandwidth and high-quality communication for educational institutions and enterprises.",
      "Built as a multi-tenant SaaS solution, it enables seamless real-time collaboration with a strong focus on performance, accessibility and data security.",
    ],
    challenge: "Building a reliable, low-bandwidth audio conferencing platform meant keeping real-time audio clear, latency low and connections stable across varying network conditions. Private one-to-one conversations, meeting recordings and advanced host moderation all had to respect participant privacy and data security, and a multi-tenant SaaS architecture had to serve many organisations with a consistent experience on web, Android and iOS.",
    solution: "We developed a cloud-based, multi-tenant audio conferencing platform with optimised unicast audio streaming for stable communication on low bandwidth. Meeting recording, host moderation and private one-to-one conversations improve collaboration, while separate student and teacher apps simplify joining and hosting. Secure access controls and tenant-level data isolation protect each organisation's information across web, Android and iOS.",
    features: [
      "Unicast audio streaming for clear and stable real-time communication",
      "Built-in meeting recording for future reference and compliance",
      "Advanced host moderation controls to manage participants effectively",
      "Private one-to-one conversations within meetings that other participants cannot hear",
      "Optimised for low-bandwidth environments without compromising audio quality",
    ],
    applications: [
      ["Student Application", "Lets students join meetings easily from the app."],
      ["Teacher Application", "Lets teachers host, manage and moderate meetings."],
    ],
    platforms: ["Web Application", "Android Application", "iOS Application"],
    impact: [["2 Months", "from brief to launch"], ["3", "platforms: web, Android, iOS"], ["Multi-tenant", "one platform, many organisations"]],
  },

  fixnest: {
    category: "Mobile Application & Marketplace",
    client: "Ecohomely",
    duration: "Ongoing",
    expertise: ["Mobile App Development", "React Native Development", "Marketplace Development", "UI/UX Design", "Firebase Integration", "Real-Time Updates", "Payment Integration", "Admin Dashboard Development"],
    tech: ["React Native", "Firebase", "Android", "iOS"],
    tagline: "A home services marketplace connecting homeowners with trusted local professionals.",
    overview: [
      "Ecohomely is a digital home services marketplace that connects homeowners with trusted local professionals, including electricians, plumbers, tutors and cleaners.",
      "Designed as a scalable, community-driven two-sided platform, it simplifies service discovery and booking while empowering skilled workers through fair, transparent and commission-free earnings.",
    ],
    challenge: "A scalable two-sided marketplace has to connect customers with reliable providers while keeping booking smooth, pricing transparent and service status live. Provider availability, scheduling, secure payments and zero-commission payouts needed seamless coordination between both sides, alongside multilingual support, trust through ratings and reviews, and management of users, services and pricing across multiple cities.",
    solution: "We built dedicated customer and service provider apps plus a centralised admin web panel. Service discovery, provider profiles, booking, availability management and real-time status updates cover the full journey. Secure payment workflows support transparent pricing and direct zero-commission payouts, and admin modules manage users, partners, services, categories and pricing. React Native and Firebase keep it responsive and scalable on Android and iOS.",
    features: [
      "Browse home and personal services, with professional profiles, ratings and reviews",
      "Instant booking through the app or web portal, with live service tracking",
      "Providers set availability, manage schedules and accept or decline jobs",
      "Instant, zero-commission payouts and a transparent pricing engine",
      "Multilingual interface and an architecture ready for city-wise and category-wise expansion",
    ],
    applications: [
      ["Ecohomely User App", "Customers discover, book and track home services."],
      ["Ecohomely Partner App", "Service providers manage profiles, jobs, schedules and earnings."],
      ["Admin Web Panel", "Central management of users, providers, services, pricing and payments."],
    ],
    platforms: ["Android Application", "iOS Application", "Web Admin Panel"],
    impact: [["0%", "commission on provider earnings"], ["3", "apps in one ecosystem"], ["Live", "real-time service tracking"]],
  },

  "calm-corner": {
    category: "Healthcare & Wellness Platform",
    client: "Heed",
    duration: "Ongoing",
    expertise: ["Healthcare App Development", "Flutter Development", "Real-Time Communication", "UI/UX Design", "Firebase Integration", "Agora SDK Integration", "AI-Powered Matching", "Secure Payment Integration", "Role-Based Access Control"],
    tech: ["Flutter", "Firebase", "Agora", "Android", "iOS"],
    tagline: "A privacy-first emotional wellness platform connecting people with therapists and peer listeners.",
    overview: [
      "Heed is an emotional wellness platform that connects individuals with licensed therapists and trained peer listeners through secure chat, voice and video sessions. Built on privacy, empathy and trust, it offers a safe, judgment-free space for anyone seeking mental health support.",
      "It is architected as a multi-role, privacy-first ecosystem for users, listeners, therapists and multi-level administrators, each with tailored dashboards and access controls, with end-to-end encrypted in-app calling on iOS and Android.",
    ],
    challenge: "A privacy-first wellness platform needs confidential communication between users, therapists and peer listeners, with secure access across many roles. Reliable real-time chat, voice and video with end-to-end encryption demanded careful integration and tuning, while anonymous interactions, AI-assisted matching, multilingual support, scheduling and secure wallet transactions added complexity, all coordinated across several administrative roles.",
    solution: "We developed a cross-platform Flutter app for Android and iOS, with Firebase for backend services and Agora for real-time voice and video. Role-based access covers users, therapists, listeners and administrators. AI-assisted matching, anonymous mode, secure chat, scheduling and a wallet for payments, refunds and earnings sit alongside multilingual support, automated notifications and a wellness resource library, all managed through a central admin ecosystem.",
    features: [
      "AI-assisted matching to therapists and listeners by preference, language and need",
      "End-to-end encrypted chat, voice and video sessions",
      "Anonymous mode so users can get support without revealing their identity",
      "Integrated wallet for session payments, refunds and earnings tracking",
      "Resource library of articles, guided meditations and breathing exercises, with multilingual support",
    ],
    applications: [
      ["User App", "Find a therapist or listener and talk by chat, voice or video, anonymously if preferred."],
      ["Therapist & Listener App", "Manage sessions, availability and earnings."],
      ["Admin Ecosystem", "Super admin, admin and manager roles for moderation, sessions, therapists and payments."],
    ],
    platforms: ["Android Application", "iOS Application", "Website"],
    impact: [["E2E", "encrypted sessions"], ["4", "user roles with tailored dashboards"], ["HIPAA", "aligned security practices"]],
  },

  stitchbook: {
    category: "Business Management Software",
    client: "Ramu Clothing Company",
    duration: "Ongoing",
    expertise: ["Cross-Platform App Development", "Flutter Development", "CRM Development", "Business Process Automation", "Customer Management", "Order Management", "SMS Integration", "Analytics Dashboard Development"],
    tech: ["Flutter", "Web", "Android", "iOS", "Windows", "macOS"],
    tagline: "A custom CRM and operations platform for a tailoring business, on every device from one codebase.",
    overview: [
      "Clothing Company Operations Software is a custom-built operations and customer management platform for Ramu Clothing Company, made to streamline daily workflows in the tailoring business. It brings customer profiles, detailed measurement records, order tracking and automated communication together in one easy-to-use system.",
      "Built with Flutter, it runs on Android, iOS, Windows, macOS and the web, so the team can manage the full order lifecycle, from measurements and stitching stages to delivery, wherever they are.",
    ],
    challenge: "Running tailoring operations by hand made it hard to keep accurate customer records, store detailed body measurements, track stitching progress and follow up on pending payments. Coordinating many orders while delivering on time and keeping customers informed was time-consuming, and the business needed central reporting on orders, revenue and outstanding balances, available on mobile, desktop and web.",
    solution: "We developed a cross-platform CRM and operations solution in Flutter for Android, iOS, Windows, macOS and the web. Central customer management, digital measurement records and end-to-end order tracking streamline the workflow. Automated SMS handles payment confirmations, balance reminders and greetings, analytics dashboards track orders, revenue and pending payments, and role-based access keeps data controlled.",
    features: [
      "Customer profiles with detailed digital measurement records",
      "End-to-end order tracking, from measurements and stitching stages to delivery",
      "Automated SMS for payment confirmations, balance reminders and greetings",
      "Dashboards for daily orders, revenue and outstanding payments",
      "Role-based access control on every platform",
    ],
    applications: [
      ["Staff App", "Records customers, measurements and orders, and moves each order through its stages."],
      ["Owner Dashboard", "Reports on daily orders, revenue and outstanding balances."],
    ],
    platforms: ["Web", "Android", "iOS", "Windows", "macOS"],
    impact: [["5", "platforms from one codebase"], ["Auto", "SMS reminders and confirmations"], ["1", "system for customers, orders and payments"]],
  },

  routeline: {
    category: "Transportation & Fleet Management",
    client: "Bus Tracking Application",
    duration: "Ongoing",
    expertise: ["Transportation Management Software", "Mobile App Development", "Real-Time GPS Tracking", "Firebase Integration", "Live Location Tracking", "Fleet Management", "Push Notifications", "Admin Dashboard Development", "Multi-Tenant Architecture"],
    tech: ["Firebase", "Android", "iOS"],
    tagline: "Real-time college bus tracking, with apps for students and drivers and dashboards for colleges.",
    overview: [
      "The Bus Tracking Application is a smart transportation management system that improves coordination between colleges, drivers and students through real-time connectivity. It delivers live bus tracking, central route management and instant communication to improve safety and efficiency.",
      "Colleges register buses, assign routes and manage drivers in real time, while students track their bus, see live location and ETAs, get instant notifications and report issues from the app.",
    ],
    challenge: "A real-time transport platform needs accurate GPS updates and bus information kept in sync across student, driver, college and admin apps. Reliable ETAs, route and driver management, and instant notifications all depended on efficient real-time synchronisation, and multiple institutions had to be supported with secure, isolated data and dependable performance on mobile and web.",
    solution: "We developed a central bus tracking ecosystem with student and driver mobile apps and web dashboards for colleges and admins. Real-time GPS and Firebase cloud sync provide live locations and ETAs. Route management, bus registration, driver assignment, instant notifications and student issue reporting streamline operations, and a multi-institution architecture keeps each college's data separate.",
    features: [
      "Live bus location and estimated arrival times",
      "Route management, bus registration and driver assignment",
      "Instant push notifications for students",
      "In-app issue reporting from students",
      "Multi-institution architecture with isolated data per college",
    ],
    applications: [
      ["Student App", "Track the assigned bus, see live ETAs, get alerts and report issues."],
      ["Driver App", "Shares live location and route progress."],
      ["College & Admin Dashboards", "Register buses, assign routes and drivers, and monitor operations."],
    ],
    platforms: ["Android Application", "iOS Application", "Web Dashboard"],
    impact: [["Live", "GPS tracking with ETAs"], ["4", "apps and dashboards kept in sync"], ["Multi", "institution, isolated data"]],
  },

  nightreel: {
    category: "OTT & Video Streaming Platform",
    client: "VStream",
    duration: "Ongoing",
    expertise: ["OTT Platform Development", "Video Streaming Solutions", "Backend Development", "Node.js Development", "MongoDB Integration", "Adaptive Video Streaming", "Authentication & Security", "Content Management System", "Admin Dashboard Development"],
    tech: ["Node.js", "MongoDB", "HLS / DASH"],
    tagline: "An on-demand movie streaming platform with adaptive playback and personalised recommendations.",
    overview: [
      "VStream is a web-based, on-demand movie streaming platform built for a smooth, immersive entertainment experience. Users register, explore and stream films from a well-organised library, supported by adaptive streaming and personalised recommendations.",
      "It combines a polished, fully responsive interface with a scalable backend, so performance stays consistent across devices and network conditions.",
    ],
    challenge: "An on-demand streaming platform must play smoothly on every device and network. Adaptive quality, minimal buffering and latency, and secure content delivery all needed careful backend and streaming work, alongside organising a growing library, efficient search and filtering, personalised recommendations, authentication and content administration, all while staying scalable.",
    solution: "We developed a responsive streaming platform on a scalable Node.js and MongoDB backend. Secure authentication, categorised listings, smart search and filtering make content easy to find, and adaptive HLS/DASH streaming keeps playback smooth on variable networks. An admin panel handles uploads, categories and viewership analytics, on a modular architecture built for growing traffic.",
    features: [
      "Adaptive bitrate playback (HLS/DASH) for smooth viewing on any connection",
      "Categorised library with intelligent search and filtering",
      "Personalised content recommendations",
      "Secure authentication and encrypted content delivery",
      "Admin panel for uploads, categories and viewership analytics",
    ],
    applications: [
      ["Viewer Website", "Browse, search and stream films on any device."],
      ["Admin Panel", "Upload and organise content, and track viewership."],
    ],
    platforms: ["Web Application", "Mobile Web"],
    impact: [["HLS / DASH", "adaptive streaming"], ["Any device", "fully responsive playback"], ["Scalable", "built for high concurrency"]],
  },

  goldledger: {
    category: "Jewellery Retail Management Software",
    client: "SK Jewellery",
    duration: "Ongoing",
    expertise: ["Retail Management Software", "Full-Stack Development", "Billing & Accounting Automation", "Node.js Development", "MongoDB Integration", "Financial Analytics", "Dashboard Development", "Role-Based Access Control"],
    tech: ["Node.js", "MongoDB"],
    tagline: "Cloud billing and operations for a jewellery business, with automatic profit and loss.",
    overview: [
      "Jewellery Company Operations Software is a secure, cloud-based retail management platform that lets SK Jewellery handle buy and sell transactions with complete accuracy. Designed for the high-value, precision-driven gold trade, it digitises billing, automates profit and loss, and gives real-time insight from anywhere.",
      "Staff record gold weight, purity, rate and payment mode while the system calculates totals, taxes and margins, and the owner sees daily, weekly and monthly performance at a glance.",
    ],
    challenge: "Jewellery transactions need high accuracy because gold rates move, purity varies and weights must be exact. Manual purchase and sales billing, payment records and profit/loss calculations risked human error and financial discrepancies, and owners needed real-time visibility into transactions, revenue and performance with secure access across users and locations.",
    solution: "We developed a cloud-based jewellery management system on Node.js and MongoDB for purchase, sales and billing. Gold weight, purity, current rates, taxes, payments and profit/loss are calculated automatically to cut manual errors. An owner dashboard shows real-time analytics and daily, weekly and monthly reports, with role-based access, transaction history and central data for secure remote monitoring.",
    features: [
      "Automatic calculation of gold weight, purity, rates, taxes and margins",
      "Purchase and sales billing with complete transaction history",
      "Owner dashboard with daily, weekly and monthly analytics",
      "GST-ready report exports and full audit trails",
      "Role-based access, encryption and automatic backups",
    ],
    applications: [
      ["Billing App", "Staff record buy and sell transactions with automatic totals."],
      ["Owner Dashboard", "Real-time analytics and reports from anywhere."],
    ],
    platforms: ["Web Application", "Cloud-hosted"],
    impact: [["Auto", "profit and loss on every bill"], ["GST", "ready report exports"], ["Full", "audit trail of transactions"]],
  },

  forgemart: {
    category: "Industrial E-commerce Marketplace",
    client: "Technosteer eShop",
    duration: "Ongoing",
    expertise: ["Enterprise E-commerce Development", "Multi-Vendor Marketplace Development", "B2B & B2C Solutions", "Node.js Development", "MongoDB Integration", "Vendor Management Systems", "Payment Integration", "Inventory Management", "Scalable Backend Architecture"],
    tech: ["Node.js", "MongoDB"],
    tagline: "An industrial marketplace for 200,000+ buyers, with OEM-verified products and multi-vendor selling.",
    overview: [
      "Technosteer eShop is a large-scale online industrial marketplace connecting buyers and sellers of machinery, tools and industrial consumables. Built for a customer base of 200,000+ users, it supports both B2B and B2C transactions with a strong focus on authenticity, trust and transparency.",
      "Its key differentiator is OEM verification, which confirms authenticity and builds confidence in safety-critical industrial purchases.",
    ],
    challenge: "A large B2B and B2C industrial marketplace means a diverse catalogue, many vendors and complex order workflows. OEM verification, accurate vendor inventory, secure payments and automated settlements needed robust backend coordination, and the platform had to perform for 200,000+ users through peak-sale traffic while streamlining vendor onboarding, approvals and invoicing.",
    solution: "We developed a scalable multi-vendor marketplace on Node.js and MongoDB. Advanced catalogue management, search, product comparison and secure checkout serve buyers, while vendor dashboards handle onboarding, inventory and orders. OEM-based verification builds buyer confidence, and vendor approval, product verification, invoicing and payouts are automated on optimised backend APIs.",
    features: [
      "Multi-category catalogue with advanced search, comparison and secure checkout",
      "OEM verification for authentic, safety-critical products",
      "Vendor dashboards for onboarding, inventory and order management",
      "Automated approvals, invoicing and vendor payouts",
      "Built to handle high traffic and peak-sale concurrency",
    ],
    applications: [
      ["Buyer Storefront", "B2B and B2C buyers search, compare and order products."],
      ["Vendor Dashboard", "Sellers onboard, list products, manage stock and fulfil orders."],
      ["Admin Console", "Approvals, verification, invoicing and settlements."],
    ],
    platforms: ["Web Application", "Mobile Web"],
    impact: [["200K+", "customers served"], ["B2B + B2C", "in one marketplace"], ["OEM", "verified products"]],
  },

  breathewell: {
    category: "Healthcare & Appointment Booking Platform",
    client: "ARCA Clinic",
    duration: "Ongoing",
    expertise: ["Healthcare App Development", "Appointment Booking Systems", "Node.js Development", "Cross-Platform Mobile Development", "Real-Time Availability Management", "Patient Management Systems", "SMS & Email Integration", "Admin Dashboard Development"],
    tech: ["Node.js", "Android", "iOS"],
    tagline: "Secure clinic appointment booking with real-time doctor availability.",
    overview: [
      "ARCA Clinic is a digital appointment booking and management platform that makes it simple for patients to find a doctor and book, and streamlines daily operations for the clinic.",
      "Patients browse doctors by specialty, see live availability and confirm instantly, while staff manage rosters, calendars and patient records through a role-based admin dashboard.",
    ],
    challenge: "Manual appointment handling made it hard to keep doctor availability accurate, prevent double bookings and coordinate patients across specialties. Real-time slot updates alongside rosters, records and calendars needed efficient backend sync, while sensitive patient data had to stay secure, no-shows had to fall and communication had to stay consistent on Android and iOS.",
    solution: "We developed a cross-platform booking solution with a Node.js backend and dedicated Android and iOS apps. Doctor discovery, specialty search, real-time availability and instant booking serve patients. A role-based admin dashboard manages doctors, schedules, appointments and records, and automated SMS and email confirmations and reminders reduce no-shows, all on secure backend APIs.",
    features: [
      "Doctor profiles with specialty-based search",
      "Real-time slot availability with no double bookings",
      "Instant appointment booking on Android and iOS",
      "Automated SMS and email confirmations and reminders",
      "Role-based admin dashboard for rosters, calendars and patient records",
    ],
    applications: [
      ["Patient App", "Find a doctor, check live slots and book in a few taps."],
      ["Clinic Admin Dashboard", "Manage doctors, schedules, appointments and patient records."],
    ],
    platforms: ["Android Application", "iOS Application", "Web Admin"],
    impact: [["Real-time", "doctor availability"], ["Fewer", "no-shows with auto reminders"], ["0", "double bookings by design"]],
  },

  "kosh-collect": {
    category: "Fintech & Financial Management Platform",
    client: "Jetty Nidhi",
    duration: "Ongoing",
    expertise: ["Fintech Application Development", "Financial Management Software", "Node.js Development", "Android App Development", "Customer Account Management", "Transaction Management", "Field Agent Management", "Role-Based Access Control", "Admin Dashboard Development"],
    tech: ["Node.js", "Android"],
    tagline: "A fintech platform for a Nidhi company: an internal portal, a customer app and tools for field agents.",
    overview: [
      "Jetty Nidhi is a secure financial services platform that digitises the operations of a Nidhi company through an integrated management system and customer mobile app. Staff, customers and field agents work in one ecosystem for account management, service requests and day-to-day operations.",
      "The internal portal handles account openings, deposits, withdrawals, approvals and audit tracking, while the Android app lets customers check balances, raise requests and get instant updates.",
    ],
    challenge: "Digitising a Nidhi company meant handling customer accounts, deposits, withdrawals, approvals and field-agent activity in one system. Financial records had to stay accurate while syncing between the internal portal, the customer app and field agents, with sensitive data kept secure, activity audited, onboarding supported and sync working even on poor connections.",
    solution: "We developed an integrated platform on Node.js with a central management portal and an Android customer app. Digital account management, deposit and withdrawal workflows, transaction tracking and approvals run in one place. Field agents onboard customers and record collections with synced data, and role-based access, dashboards and audit tracking add transparency, on secure APIs tuned for sync.",
    features: [
      "Digital account opening, deposits, withdrawals and approvals",
      "Field-agent tools for onboarding and collections, with offline-friendly sync",
      "Customer app for balances, service requests and instant updates",
      "Role-based access, encrypted communication and full audit tracking",
      "Management dashboards with real-time operational insight",
    ],
    applications: [
      ["Internal Management Portal", "Staff handle accounts, transactions, approvals and audits."],
      ["Customer Android App", "Customers view balances, submit requests and receive updates."],
      ["Field Agent Tools", "Agents onboard customers and record collections in the field."],
    ],
    platforms: ["Web Portal", "Android Application"],
    impact: [["3", "user groups in one system"], ["Audit", "trail on every transaction"], ["Low-signal", "field sync for agents"]],
  },

  studynook: {
    category: "Education & E-Learning Platform",
    client: "EAMCET Prep App",
    duration: "Ongoing",
    expertise: ["EdTech App Development", "Mobile App Development", "Exam Preparation Platforms", "Adaptive Learning Systems", "Assessment & Testing Solutions", "Performance Analytics", "UI/UX Design", "Educational Technology"],
    tech: ["Android", "iOS"],
    tagline: "Adaptive EAMCET preparation with chapter-wise practice, real-exam mocks and deep analytics.",
    overview: [
      "EAMCET Prep App is a mobile-first, adaptive test preparation platform that helps students prepare for EAMCET (Engineering, Agriculture and Medical Common Entrance Test). Developed in-house, it combines structured syllabus coverage, adaptive practice and real-exam simulations.",
      "It covers Mathematics, Physics and Chemistry chapter by chapter, adjusting difficulty to each student's performance.",
    ],
    challenge: "An effective EAMCET prep platform has to organise the full Mathematics, Physics and Chemistry syllabus into structured, chapter-wise learning with realistic exam simulations. Adapting difficulty to each student and keeping results accurate needed efficient data handling, while tracking accuracy, speed, time management and weak areas for many concurrent users in a smooth mobile experience.",
    solution: "We developed a mobile-first app for Android and iOS with structured syllabus coverage and interactive practice. Chapter tests, previous-year papers, timed sets and full-length mocks simulate real exam conditions, and adaptive difficulty personalises learning. Analytics track accuracy, response time, time management and subject-wise strengths, on a scalable, intuitive app.",
    features: [
      "Chapter-wise practice across Mathematics, Physics and Chemistry",
      "Adaptive difficulty based on individual performance",
      "Previous-year papers, timed test sets and full-length mock exams",
      "Analytics on accuracy, speed, time management and error patterns",
      "Scalable cloud backend built for high concurrency",
    ],
    applications: [
      ["Student App", "Practise, take mocks and follow progress subject by subject."],
    ],
    platforms: ["Android Application", "iOS Application"],
    impact: [["3", "subjects, chapter by chapter"], ["Adaptive", "difficulty per student"], ["Real-exam", "mock simulations"]],
  },

  branchwise: {
    category: "Education & E-Learning Platform",
    client: "ECET Prep App",
    duration: "Ongoing",
    expertise: ["EdTech App Development", "Mobile App Development", "Exam Preparation Platforms", "Branch-Specific Learning Systems", "Online Assessment Solutions", "Performance Analytics", "Career Guidance Platforms", "UI/UX Design"],
    tech: ["Android", "iOS"],
    tagline: "Branch-specific ECET preparation for diploma students, with mocks and real-time analytics.",
    overview: [
      "ECET Prep App is a mobile-first, branch-specific preparation platform for diploma graduates seeking lateral entry into second-year engineering through ECET (Engineering Common Entrance Test).",
      "It closes discipline-specific learning gaps with structured practice modules, full-length mock exams and performance analytics tailored to each engineering branch, plus career guidance and peer learning.",
    ],
    challenge: "ECET preparation has to be branch-specific for CSE, ECE, EEE, Mechanical and Civil students. Organising engineering mathematics and core subjects into structured modules with relevant question banks and realistic mocks needed careful content management, along with per-student analytics, personalised resources, career guidance and peer learning in one scalable app.",
    solution: "We developed a mobile-first app for Android and iOS with dedicated modules for each engineering branch. Topic-wise tests, previous-year papers and full-length ECET mocks simulate the real exam, while analytics on accuracy, speed and time management show where to improve. Career guidance and peer learning encourage collaborative preparation in an intuitive, scalable experience.",
    features: [
      "Branch-specific modules for CSE, ECE, EEE, Mechanical and Civil",
      "Topic-wise tests, previous-year papers and full-length ECET mocks",
      "Real-time analytics on accuracy, speed and time management",
      "Career guidance and mentorship resources",
      "Peer groups for community-driven learning",
    ],
    applications: [
      ["Student App", "Branch-specific practice, mocks, analytics and peer learning."],
    ],
    platforms: ["Android Application", "iOS Application"],
    impact: [["5", "engineering branches covered"], ["Full-length", "ECET mock exams"], ["Real-time", "performance analytics"]],
  },

  handyhive: {
    category: "Service Discovery & Marketplace Platform",
    client: "Gig Engine",
    duration: "Ongoing",
    expertise: ["Marketplace Development", "React Native Development", "Location-Based Services", "Map Integration", "Service Discovery Platforms", "Payment Gateway Integration", "Multi-App Development", "Admin Dashboard Development", "Role-Based Access Control"],
    tech: ["React Native", "Android", "iOS"],
    tagline: "Location-based discovery of verified blue-collar professionals, with a paid contact-reveal model.",
    overview: [
      "Gig Engine is a scalable, on-demand platform for discovering verified local professionals such as electricians, plumbers, mechanics and cleaners. A user app, a partner app and an admin dashboard make service discovery transparent and location-based, with a fair monetisation model.",
      "Users find nearby professionals on a map with smart filters and unlock contact details through a paid access model, while professionals onboard themselves and keep all their earnings, with no commission.",
    ],
    challenge: "Location-based discovery means matching users with relevant, verified professionals across places and categories. Accurate nearby search, map-based discovery and smart filtering depended on reliable partner profiles and locations, while a paid contact-reveal model, secure payments and coordinated user, provider and admin operations had to work without commission deductions for professionals.",
    solution: "We developed a React Native ecosystem with user and partner apps and a central admin dashboard. Location-based discovery, maps, smart filters and detailed profiles help users find the right professional, and a paid contact-reveal flow with secure payments unlocks their details. Partners manage profiles, categories, locations and lead visibility, while admins handle users, partners, pricing plans, payments and moderation.",
    features: [
      "Map-based discovery of nearby verified professionals",
      "Smart search filters and detailed professional profiles",
      "Paid contact-reveal with secure payments",
      "Partner app for profiles, categories, locations and lead visibility",
      "Zero commission for professionals, and expansion by city and category",
    ],
    applications: [
      ["User App", "Find nearby professionals on a map and unlock their contact details."],
      ["Partner App", "Professionals onboard and manage profiles, services and leads."],
      ["Admin Dashboard", "Manage users, partners, pricing plans, payments and moderation."],
    ],
    platforms: ["Android Application", "iOS Application", "Web Admin"],
    impact: [["0%", "commission for professionals"], ["3", "apps in one ecosystem"], ["Map", "based local discovery"]],
  },
  "innowaft-orbit": {
    category: "Dashboard Web Application",
    client: "Innowaft",
    duration: "Not listed",
    expertise: ["Web Application Development", "UI/UX Design"],
    tech: ["Web Application"],
    tagline: "A web dashboard from the Innowaft portfolio.",
    overview: [
      "Innowaft Orbit is a web application with a dashboard-style interface, built by Innowaft.",
    ],
    challenge: "Details of this project's brief are not published yet.",
    solution: "A web application designed and built by Innowaft. A fuller case study will follow.",
    features: [
      "Dashboard-style web interface",
      "Responsive layout for laptop and desktop screens",
    ],
    applications: [
      ["Web App", "The dashboard interface, used in the browser."],
    ],
    platforms: ["Web Application"],
    impact: [["Web", "application"], ["Dashboard", "interface"], ["Innowaft", "product"]],
  },

  "innowaft-relay": {
    category: "Recruitment Web Application",
    client: "Innowaft",
    duration: "Not listed",
    expertise: ["Web Application Development", "UI/UX Design"],
    tech: ["Web Application"],
    tagline: "A web app for sending interview invitations.",
    overview: [
      "Innowaft Relay is a web application for sending interview invitations, with a form on one side and a live email preview on the other.",
    ],
    challenge: "Details of this project's brief are not published yet.",
    solution: "A web application designed and built by Innowaft. A fuller case study will follow.",
    features: [
      "Interview invitation form for candidate, role, date and mode",
      "Live email preview before sending",
    ],
    applications: [
      ["Web App", "Compose an interview invitation and preview the email."],
    ],
    platforms: ["Web Application"],
    impact: [["Web", "application"], ["Live", "email preview"], ["Innowaft", "product"]],
  },

  "morphorelay": {
    category: "Software Web Application",
    client: "Innowaft",
    duration: "Not listed",
    expertise: ["Web Application Development", "UI/UX Design"],
    tech: ["Web Application"],
    tagline: "A web app for controlling an aperture setting.",
    overview: [
      "MorphoRelay is a web application with an Aperture Control screen, showing the minimum and maximum aperture side by side with a slider between them.",
    ],
    challenge: "Details of this project's brief are not published yet.",
    solution: "A web application designed and built by Innowaft. A fuller case study will follow.",
    features: [
      "Aperture control with a minimum to maximum slider",
      "Side-by-side minimum and maximum previews",
    ],
    applications: [
      ["Web App", "Adjust and visualise the aperture from minimum to maximum."],
    ],
    platforms: ["Web Application"],
    impact: [["Web", "application"], ["Aperture", "control"], ["Innowaft", "product"]],
  },
  "planet-animora-companion": {
    category: "Gaming Companion Web Application",
    client: "Planet Animora",
    duration: "Not listed",
    expertise: ["Web Application Development", "UI/UX Design"],
    tech: ["Web Application"],
    tagline: "A companion web app for the world of Planet Animora.",
    overview: [
      "Planet Animora Companion is a web app that goes with the Planet Animora game. Its Game Hub and sections such as Records of a Changing World, Audio Logs, Echostones and Aperture Specimens let players explore the game's world.",
    ],
    challenge: "Details of this project's brief are not published yet.",
    solution: "A web application designed and built by Innowaft. A fuller case study will follow.",
    features: [
      "Game Hub with sections for records, presences, audio logs and echostones",
      "Aperture Specimens viewer with a 3D turntable and inspection controls",
    ],
    applications: [
      ["Web App", "Explore the world of Planet Animora alongside the game."],
    ],
    platforms: ["Web Application"],
    impact: [["Web", "application"], ["3D", "specimen viewer"], ["Game", "companion"]],
  },
};
