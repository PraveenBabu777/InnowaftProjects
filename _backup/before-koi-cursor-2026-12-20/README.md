# Innowaft Projects

Portfolio site for the Innowaft agency: a home page with a hero and a project showcase, plus a
page for each of 15 projects, each with an optional voiced guided tour. Built with React 19,
Vite 8 and WebGL (Three.js and hand-written shaders).

---

# PART 1: READ THIS FIRST (context for any new chat)

This project is worked on through **many separate Claude chats**, one task each, all editing
**this same folder** (`/Users/praveenpb777/Downloads/ProjectsSection`). A new chat has no memory
of the others, so this file is the shared memory. Read Parts 1 to 3 before touching code. Part 4
onwards is the technical reference.

## 1.1 The five rules the owner has set (do not wait to be reminded)

1. **After EVERY change, deploy to Vercel production. Vercel ONLY (since 2026-12-19):** the owner
   said "forget about artifact, just deploy in Vercel". Do **not** republish the Artifact any more
   unless the owner asks for it again. (Before 2026-12-19 the rule was Artifact + Vercel; the
   Artifact's last version is `1797673835-9a16`, so it is now frozen at that state.)
2. **Log every task in the chat log (section 2.3 below)** before you finish: what was asked, what
   you changed, and whether it is live. Also update section 1.3 if the "current state" changed.
   This is what lets the next chat know what happened without missing anything.
3. **Never overwrite or "fix" other chats' work by accident.** Several chats edit this folder in
   parallel. Re-read a file right before editing it, and rebuild right before publishing (the
   build then includes everyone's changes). If a file changed under you, say so.
4. **Reverts are real and common.** The owner often says "revert" or "keep it". Section 3 lists
   what was tried and rolled back. Do not re-introduce those without being asked.
5. **Secrets stay out of chat and out of this file.** The ElevenLabs key lives only in
   `.env.local` (git- and Vercel-ignored). Never read, print or paste it. If the owner pastes a
   key into chat, tell them to rotate it and use `zsh tools/set-elevenlabs-key-dialog.sh`
   (a Mac dialog that saves it without showing it). This is also Capium policy: no secrets, no
   client data in prompts, files or logs.

## 1.2 Where it lives

| Thing | Value |
| --- | --- |
| Project folder | `/Users/praveenpb777/Downloads/ProjectsSection` (not a git repo) |
| Artifact (**no longer updated since 2026-12-19**; private to owner, outside guests were invited) | "Innowaft Projects", slug `7d2e5b84-39de-403e-99a1-fa2d89ab0777`, https://claude.ai/artifact/GTZMbi384VhjPVjgvrFuY2 |
| Older artifact (first preview, no longer updated) | https://claude.ai/artifact/9YTYTn9NyWig5s41AAc21X |
| Vercel project | `projects-section` (linked in `.vercel/`), production https://projects-section-ten.vercel.app (public) |
| Reference site for real content | https://innowaft-projects.web.app/ |
| Node.js | Not on the system PATH. Installed at `/Users/praveenpb777/.local/node/bin` (add it to PATH). No global `vercel` CLI, use `npx vercel@latest`. |

Reference copies of old entry files: `index.example.html`, `src/App.example.jsx`,
`src/main.example.jsx`. They are not used by the build.

## 1.3 Current state (as of 2026-12-09; list images and loading screen updated 2026-12-17)

- **River journey (2026-12-19):** the projects screen (`#projects`) has a winding painted SVG river from the hero to the footer, drawn with the scroll, with a tiny rower boat travelling on it (`src/components/RiverJourney/`). Project images there are smaller (920×556) and alternate left/right around it.

- **Loader wordmark (2026-12-19):** the plaster "Innowaft" logo shows only in a drifting/cursor patch (`REVEAL_BASE = 0`), as before; the "always visible" attempt was reverted the same day.

- **Loading screen (since 2026-12-17):** fixed 3 s (counter 0 → 100 in 3 s, `LOAD_DURATION` in `preloader.js`); only first-screen essentials must be ready, everything else downloads in the background after the site opens.

- **Home:** header (Innowaft logo, sound, theme toggle, menu), hero "WE CRAFT" plus a rotating
  word in **Montserrat ExtraBold, plain text, revealed letter by letter** (drawn by the same
  WebGL layer as "WE CRAFT"), then the project showcase (15 projects) and footer. The hero
  heading sits at the bottom of the first screen on any device.
- **Project page** (`#project/<id>`), top to bottom: Back button (fixed, top centre, instant,
  no transition) → title + "Visit live website" (only on projects with a live link) → hero image
  → **Project Overview** (label left, big paragraph right; no dashed line, no divider lines) →
  mockup → **Challenge** (same layout, with table and mockup) → **Solution** (same layout, with
  table, mockup, and an extra image below) → **Applications** (same layout, platform pills,
  mockup) → pinned "next project" screen (glass-script name, small hint "scroll to navigate to
  the next project") → footer.
  **Removed on purpose:** Key Features, Impact (we delivered), Contact us block, divider lines,
  the old side-by-side "03 The Solution" block. Content is in `projectDetails.js`.
- **Guided tour** on each project page, voiced with ElevenLabs ("George") for **10 of 15**
  projects. The other 5 (ARCA Clinic `breathewell`, Jetty Nidhi `kosh-collect`, EAMCET Prep
  `studynook`, ECET Prep `branchwise`, Gig Engine `handyhive`) have **no voice yet**
  because the free plan ran out; their tour plays silently (on-screen captions were removed on 2026-12-11). See "Tour voice: pending work" below.
- **Fonts: only three** (Anton SC headings, Montserrat titles, Poppins paragraphs), plus Roboto Flex for the footer INNOWAFT wordmark only (since 2026-12-18).
- **Page transition:** liquid-glass wave, 5000 ms, clearing starts as soon as the screen is full. On narrow/touch screens the reveal follows the exact traced outline of the glass's trailing edge (since 2026-12-17).
  On touch screens or screens narrower than 760 px a lighter fade-based version is used.
- **Theme switch (dark/light):** smoke transition. On touch or narrow (<900 px) screens it uses
  the layer-based smoke (the same one used by the automatic theme change while scrolling the
  projects) instead of the View Transitions snapshot.
- **Project images (since 2026-12-17):** all 15 cover images are 2200 px wide (11 originals restored, 3 upscaled from innowaft.dev's 1280 px, PA unchanged).
- **Project list image size (since 2026-12-18):** desktop 1096×662 in the 1440×1010 artboard; phones aspect 1.04, compact tablets 1.42.
- **Project list images (since 2026-12-17):** they bend with the scroll using the **same scroll
  wave as the project page** (`useScrollWave.js`), on every screen size (lighter on phones since 2026-12-17). The old
  scroll-in "single wave" (`WaveInImage.jsx` + `waveGL.js`) is **no longer used** on the list
  (files kept, unused). The project
  index (thumbnail strip) appears once Project 01 is 60% on screen.
- **Mobile (since 2026-12-17):** the scroll wave on images also runs on touch/<900 px, in a
  lighter mode (coarser grid, no MSAA, edges smoothed in the shader, only images near the screen); the background fluid ignores scrolling swipes and pauses while the page moves.
- **Never confirmed on real phones.** Almost every mobile fix was checked only in the browser
  pane's emulator. Treat real-device smoothness as unverified.

## 1.4 How to publish (do this every time)

Run from the project folder with Node on PATH:

```bash
export PATH="/Users/praveenpb777/.local/node/bin:$PATH"
npx vercel@latest deploy --prod --yes         # Vercel runs its own plain `vite build`; this is the only publish step
# (Artifact publishing is OFF since 2026-12-19. If the owner ever asks for it again:
#  `npx vite build --base=./`, then publish the WHOLE dist/ with mode "replace" via publish_files,
#  base_version from get_artifact, shared_live from the artifact's read mode.)
```

Gotchas learned the hard way (the Artifact ones apply only if Artifact publishing is switched back on):

- **Publish the whole `dist/` with `mode: "replace"`**, never a partial patch. A patch once left a
  lazy chunk missing. Chunk file hashes change every build, so regenerate the file list from
  `dist/` right after building; never reuse an old list.
- The artifact has **outside guests**, so the first publish is sometimes held for confirmation.
  Retrying the same call has worked. A **version conflict** means another chat published in the
  meantime: re-read with `get_artifact`, compare, and rebuild; do not blindly overwrite.
- Never publish debug builds to this artifact. Use a separate private one.
- Vercel does **not** update by itself: every change needs a new `deploy --prod`.
- **Cloud chats (claude.ai linked to this Mac) cannot reach Vercel**: their shell is a Linux VM
  whose network blocks `api.vercel.com` and has no Vercel login. There: build in a VM copy of the
  folder (link a Linux `node_modules`, never replace this folder's macOS one), stage `dist/` as a
  tar (`_backup/artifact-build.tar`, overwritten each time) to publish the Artifact, and ask the
  owner to run `npx vercel@latest deploy --prod --yes` in a **new** Terminal tab (not the tab
  running `npm run dev`, which swallows typed commands as Vite shortcuts).
  The owner added `vercel.com` / `api.vercel.com` to the org's allowed domains on 2026-12-17;
  it applies to **new** sessions only. A new chat can then run `npx vercel@latest login` (owner
  approves in the browser, no token in chat) and deploy by itself.
- Verify afterwards: compare artifact files with the local build, and check the Vercel bundle
  contains the change. Say plainly what you could and could not check.
- Dev server: `npm run dev` (port 5173). Several chats may already have servers running; reuse
  the running one instead of starting more.

## 1.5 Tour voice: pending work

The guided-tour voice was recorded on 2026-12-09 for the first 10 projects in page order
(9,169 characters; ElevenLabs Free plan, Multilingual v2, voice "George"). The owner chose to
stay on the Free plan and split the work. After the monthly credit reset (around **2027-01-09**):

```bash
npm run narration -- --budget 9800      # key comes from .env.local; only missing chapters render
```

Then rebuild and publish to both places (section 1.4). Narration text is in `src/tour/narration.js`;
editing a chapter re-renders only that chapter (cached by hash).

## 1.6 Open items and unverified things

- Real-device check (iPhone Safari, Android Chrome) of: page transition, dark-mode smoke, mobile
  scroll smoothness, mobile smoke reveals.
- 5 projects still have no voice (section 1.5).
- Only 9 of 15 projects have a live link; the other 6 (AudioMeetings, Clothing Company
  Operations, Bus Tracking, Jewellery Company Operations, Jetty Nidhi, Gig Engine) show no
  "Visit live website" button by the owner's choice.
- Footer image is still a placeholder; footer links/socials are real since 2026-12-11 (from innowaft.dev). Audio licences unconfirmed.
- **Planet Animora** (`planet-animora`) has no entry in `projectDetails.js`, so its whole page (client, duration, expertise, tech, challenge, solution, applications) is generated template copy from `storyFor()`/`detailsFor()`. It is not on innowaft.dev or innowaft-projects.web.app; needs real content from the owner.
- Project-page device mockups (`DeviceMockup.jsx`) are drawn, not real screenshots.
- Unused leftovers (left in place when asked about): `features`, `impact`, `closing` fields in
  `projectDetails.js` and the `.pp-list` / `pp-impact` CSS.
- The Solution table now shows real facts from `projectDetails.js` (tech stack, platforms, first 3 features) since 2026-12-11; the old Claude-written rows are gone.
- Tools to know: `graphifyy` (a code-knowledge-graph tool) was **not installed** (needs Python
  3.11+, Mac has 3.9; `uv` was suggested; Capium AI policy should be checked first).

---

# PART 2: WHAT HAS BEEN DONE, CHAT BY CHAT

Chat titles are the sidebar titles. Times are 2026-12-07 to 2026-12-09, local. "Live" means
published to the Artifact and Vercel unless noted. Where two chats got the same prompt (a fork
or a retry), they are listed together.

## 2.1 Day 1: 2026-12-07 (setup and first preview)

| Chat | What was asked | What happened |
| --- | --- | --- |
| Preview link | Preview link; make it shareable | Node.js installed under `~/.local/node`; project built and published as the first Artifact (`9YTYTn9…`) |
| pipx install graphifyy (×2) | Install `graphifyy`; why `index.html` opens blank | Not installed (Python too old, no pipx; `uv` proposed). Blank page explained: `index.html` is a Vite entry, run `npm run dev`, never open the file directly. Local dev server started |
| (same chat) | Background hover-reveal not working in localhost like in the artifact | Fixed so the grey-shade texture reveal follows hover locally; footer removed from project pages |
| Scroll-driven liquid-glass typography (2 runs) | Cursive glass-script project names driven by scroll | First run was **reverted** ("revet") and its files deleted; the same brief was run again and **kept**. Result: the glass-script "next project" name at the bottom of project pages (`GlassScriptTitle.jsx`). Published as the artifact `GTZMbi…`; standing rule to publish every change created |

## 2.2 Day 2: 2026-12-08 (the big polishing day)

### Transition, scroll and reveal tuning

| Chat | Asked | Outcome |
| --- | --- | --- |
| Fluid strut fill and close animation | Liquid wave leaves a gap at the top-left corner; close should start right after the fill | Wave now covers all four corners; close starts at 42% (was 54%); duration 5.6 s → 5.0 s. Live |
| Floating word header artifact bug | Artifact must match localhost exactly (header floating word); "next project" fill too fast and sticky; remove arrow on button | Parity fixed, fill slower and smoother, arrow removed. Live |
| Closing delay after perfect liquid transition | Closing still starts late; heading and image should reveal the same way; scroll-wave images snapping back | Close starts immediately after full cover; title/image reveal aligned; images stay bent where the scroll stops (`useScrollWave.js`). Live |
| Glass transition edge smoothing | Edges rough; stutter in screen recordings | Less per-frame work (glass title 1.25×, wave canvases 1.25×, 30 fps when idle). Could not reproduce on the assistant's side |
| Scroll stutter on project screen | Stuck feeling at bottom when scrolling back from "next project" | Pinned section shortened 460vh → 280vh; fill follows scroll faster. Live |
| Project heading/image reveal timing | Reveal after the transition is too slow; add email/phone at bottom | Reveal starts earlier (`SETTLE_AT`). Contact block added (later **removed**, see below) |
| Background hover reveal effect stuck | Background reveal lags and gets stuck | Fixed in `FluidBackground.jsx`: switches to resting mode only once within 6 px of the cursor, follows the cursor tighter. Live |
| Project change mode transition stuck | Opening a project in the middle of the 5-project theme switch leaves a stuck background | Fixed. Live |
| Back button positioning on project screen | Back button must stay fixed at top | `.pp-back` is now `position: fixed`. Live |

### Content, layout and fonts of the project page

| Chat | Asked | Outcome |
| --- | --- | --- |
| Project screen content analysis | Compare with https://innowaft-projects.web.app/ and decide what a project screen needs | Kept the hero; added real data and **real names** for all 15 projects (e.g. AudioMeetings Platform, Ecohomely, Heed, Clothing Company Operations Software, Bus Tracking Application, VStream, Jewellery Company Operations Software, Technosteer eShop, ARCA Clinic, Jetty Nidhi, EAMCET Prep App, ECET Prep App, Gig Engine). Live |
| Project fonts (+ fork) | List fonts; limit to three; show "view live project" only where a link exists | Only Anton SC, Montserrat, Poppins; other fonts uninstalled. Button only on the 9 projects with a link. Live |
| Medium fonts | Make fonts medium; floating word extra bold; remove dashed line; right text a bit bigger | Done (right paragraph 22–28 px at that point). Live |
| Remove left lines, reduce paragraph boldness | Remove the left divider lines; lighten the bold right text | Lines removed; weight 700 → 500. Live |
| Project overview single page | Overview like a given screenshot | Label left (Client, Expertise, Duration as plain text), one large paragraph right. Live |
| Challenge word and paragraph alignment | Challenge styled like Overview; remove left image; add mockup | Same layout as Overview, mockup below. Live |
| Mockup image placement | Mockup between; Solution section like Challenge | Solution section replaces the old "03 The Solution" block; table rows written by Claude. Live |
| Solutions section reordering | Swap sections, add and remove images, shrink big text | Order changed and partly reverted several times; ended with an image under Solution and the big right paragraph at 24 px (min 20 px) for Overview/Challenge/Solution. Live |
| Section redesign: challenge/overview/solution | Restyle "this section" | Misread first (restyled the 3 sections), **reverted**; then restyled **Applications** to match Challenge/Solution. Live |
| Key features section removal | Remove Key Features | Removed, Applications/Impact renumbered. Live |
| Divider lines removal | Remove divider lines in the solution table | Removed. Live |
| Contact us option removal | Remove contact block on project page | Removed. Also: Back button now returns **instantly** (no liquid transition; `backToProjects` in `useRoute.js`). Live |
| Project navigation hint text | Small hint under the next-project name | "scroll to navigate to the next project", lowercase, 11 px, near the bottom. Live |
| Section removal | Remove one section (screenshot) | Removed "05 Impact we Delivered" from all project pages. Live (same chat also had a dark-mode attempt that was reverted, see below) |

### Header, hero word and logo

| Chat | Asked | Outcome |
| --- | --- | --- |
| Header font consistency / Artifact and Vercel publishing sync | The "C" in the changing word looks wrong | Root cause was the typeface generator writing curve points in the wrong order; fixed. (That generator and the 3D word assets were later deleted, see hero typography.) Also the **publish-to-both rule** was stated here. Live |
| SVG floating word replacement (×2), Header floating word SVG (×2), EXPERIENCES.svg 3D removal | Replace the rotating word / loader wordmark with `~/Documents/EXPERIENCES.svg`, remove 3D | Several tries; the loader wordmark and the word swap were **reverted** at the owner's request. The final outcome came from the next row |
| Hero rotating word typography | Rotating word under "WE CRAFT": Montserrat ExtraBold, plain, no effects, letter-by-letter fade-up (50 ms stagger) | Done. Rendered by the same WebGL layer as "WE CRAFT" so it warps with the fluid, dissolves on scroll, follows theme. Old 3D/furry word assets and generators deleted with the owner's yes. Live |
| Inowaft logo in header | Bring back the Innowaft logo in the header | Header shows the Innowaft outlines (24 px tall) instead of the EXPERIENCES wordmark. Live |
| Heading positioning and viewport alignment | Put "WE CRAFT / EXPERIENCES" lower, at the bottom of the first screen, always in view | Positioned from screen height (7% gap, min 32 px), never overlaps the top-right paragraph. Phones unchanged. Live |
| Design frame layout CSS (×2) | Apply a Figma frame (pasted CSS) as a new single-project design | A new layout and fonts were deployed by one chat; the other chat **reverted it** and republished the original ~2 minutes later. The Figma redesign is **not** in the current site |

### Mobile and responsive work

| Chat | Asked | Outcome |
| --- | --- | --- |
| Responsive design polish (+ fork) | Make desktop and mobile feel equally polished (grid, transition, project details, touch) | Own layouts for phones, tablets and landscape; checked at 320, 375, 768, 1024, 1280, 1440 px and 812×375. Desktop unchanged. Live |
| Mobile responsive projects layout | Mobile: heading/para must fade before projects appear; more gap; liquid close like desktop; icon-only header buttons | Done; mobile header Dark/Light and Menu/Close show icons only. Live |
| Mobile project transition background bug / Project transition mobile parity | Old page still visible when closing on mobile; must work exactly like desktop | Mobile path: no SVG filter or per-frame mask, plain fade behind the glass sweep, old page fully removed, shorter. Live |
| Mobile dark mode transition | Dark mode switch on mobile must match desktop | Smaller, constant-size smoke mask (`theme.js`). A later attempt (in "Section removal") was **reverted**; see 2.3 for the final version |
| Mobile scrolling text shrinking | Text shrinks while scrolling on phones; scroll not smooth | Wave effect off on touch/<900 px, background pauses while scrolling, fixes for the address-bar resize. Live |
| Website Vercel deployment | Publish the website on Vercel | First production deploy (`projects-section`; the name must be lowercase). Public production URL above |

## 2.2b Other chats in the sidebar for unrelated projects

"Local UI preview" and "UI code review" belong to other folders (a tailors admin panel and its
UI changes), not this site. Ignore them for this project.

## 2.3 Day 3: 2026-12-09

| Chat | Asked | Outcome |
| --- | --- | --- |
| Vercel link | (1) Vercel link; (2) dark mode switch on mobile jumps with no smoke; (3) more space between projects and taller images on mobile; (4) footer sections vertical on mobile | (2) mobile now uses the layer-based smoke (top-right corner, about 2 s); (3) done; (4) Location, Contact, Links, Socials stacked and centred (items inside Links/Socials stay in one row to fit the screen). Live |
| Project heading/image reveal mobile | Home-list heading and image should smoke-fade in on mobile | Added in `SmokeTitle.jsx` and `WaveInImage.jsx`. Owner clarified they meant the single project screen, said "revert", then "keep it": **kept**. Live |
| Interactive guided project tour | Storytelling tour with auto-scroll and natural voice, **inside each project page** (not one global tour); then voice set-up | Tour built (`src/tour/`); ElevenLabs voice for 10/15 projects (free credits ran out, owner chose to wait for the reset). Live |
| Smoke reveal animation (×2, duplicate) | On a single project page, title and image must reveal as smoke like the earlier animation, not a different effect | The phone-only variant (letters blurring in, image fading from haze) was removed; every screen size now gets the same smoke, with all 64 smoke frames loaded before it starts. Checked at phone width in the emulator; not on a real iPhone. Live |
| Mobile project-list scroll lag | Project list scrolls laggy on mobile; use the GPU | Per-letter `will-change`/blur now only while a title is forming (`is-live`/`is-formed` in `SmokeTitle.jsx` + `ProjectsShowcase.css`); wave canvas on its own GPU layer, 1× and ~2.5× fewer strips on touch (`WaveInImage.jsx`); fluid background canvas 1× on touch (`FluidBackground.jsx`); hidden thumbnail strip no longer measured every frame (`ProjectIndex.jsx`). Live on Vercel + Artifact. Not verified on a real phone: only built, not profiled |
| README documentation for task tracking | Create this README so new chats can understand everything done in every chat | This file |
| Mobile: theme flips by itself after manual switch (2026-12-11) | (1) On mobile the site started dark by itself; (2) after switching theme manually, scrolling flipped it without notice; it should only change at the 5-project boundaries | (1) Theme followed the device's dark mode: now always starts light unless a choice was saved (`index.html`, `theme.js`; system listener removed). (2) On phones the toggle's switch (`layerSwitch` in `theme.js`) never told `projectMilestones.js`, so the manual choice was never adopted and the 5-project pattern kept the old base. Now the switch end notifies listeners, and only a real toggle click (`markManualThemeChoice`, called from `ThemeToggle.jsx`) re-bases the pattern. Tested in a mobile viewport: toggle at project 3, then scroll to the end: switches only after project 5 and 10. Not tested on a real phone |
| Taller hero image on project screen (2026-12-11) | Make the hero image on the single project screen a little taller | `.pp-hero__media` aspect ratio 16:9 → 16:10 in `ProjectPage.css`. Live on Artifact + Vercel. Not checked on a real phone |
| Same hover on every button (2026-12-11) | Every button on the site, including the project page, must have the same hover effect | The liquid hover is now a shared class `liquid-btn` (`src/styles/liquid.css`). Added it to: project-page **Back** (now a pill like Menu/Light-Dark, `ProjectPage.jsx/.css`), guided-tour **Take a guided tour** invite and all tour controls (`GuidedTour.jsx/.css`; old lift/gradient hovers removed, invite halo shrunk to 1.3x so the pill doesn't clip it), and the **menu tabs** HOME/ABOUT US/PROJECTS/CONTACT US (`MenuPanel.jsx/.css`). Click particles also fire on `a.liquid-btn` (`clickBlob.js`). Header buttons, Back to top, Visit live website and entry-screen buttons already had it. Not changed: text links (footer links, logo, project images, the big next-project name). Checked hover in the browser pane (desktop, dark). Live on Artifact (1796982263-c16a) + Vercel. Not checked: light theme, phones |
| Mobile footer acts like a layer (2026-12-11) | On mobile the footer looked like a separate layer over the page; it should merge with the background in reverse (inverse) mode, like desktop | On phones the footer was ~590 px tall on a ~930 px screen, so at the end of the page the inverse band only covered the bottom part and the last project stayed visible above it. `footerLayout` in `SiteFooter.jsx` now makes the footer at least one full screen tall (measured with `100lvh`, so it still fills the screen once the iPhone toolbar hides); the spare height goes half to the smoky top, half to the INNOWAFT wordmark. Desktop unchanged (already screen-height). Checked at 430×932 and 1440×900 in the in-app browser; not on a real iPhone. Live (Artifact + Vercel) |
| Smoother mobile project-list scroll on the GPU (2026-12-11) | The project list still lagged on phones; make it very smooth and run it on the device GPU | New `ProjectsShowcase/waveGL.js`: one shared WebGL context draws each project image's scroll-in wave as a single textured mesh bent in the vertex shader (mipmapped texture on WebGL2, uploaded half a screen before the image enters, freed after it leaves), blitted into the image's own canvas; `WaveInImage.jsx` uses it and keeps the old 2D strip drawing as a fallback when WebGL is missing, and no longer draws images that are far off-screen. Before it was ~170 `drawImage` strips per frame. Also: `powerPreference: "high-performance"` on every WebGL context (fluid background, hero text, glass title, scroll wave, liquid transition, preloader); on touch/narrow screens the per-letter blur on project titles is off (`ProjectsShowcase.css`) and the header logo uses 1 blended layer instead of 4 (`ProjectsSection.css`; desktop unchanged). Checked at 375×812 in the in-app browser: wave renders correctly, no console errors, worst frame 28 → 14 ms (fast Mac, so not a phone number). Live (Artifact `1796986410-c1d9` + Vercel). Not verified on a real phone. Edited while another chat rebuilt `dist/`: rebuilt before publishing |
| Mobile footer reveal laggy (2026-12-11) | On mobile, the footer's smoke reveal stuck and lagged while scrolling; it should be a smooth reveal | Cause: the reveal's scroll distance was read from `innerHeight` every frame, and on phones that changes as the browser toolbar hides/shows, so the pre-rendered smoke frames were thrown away and the mask was generated live (PNG-encoded) on every frame. `SiteFooter.jsx` now uses a fixed height (`100lvh`) for it. On touch screens in the compact layout: smoke mask at 200 px instead of 400 px, only the top text copy is drawn (not the 3 extra blend copies used for the cursor black/white flip), and `SiteFooter.css` drops the per-letter blur (letters still fade and rise). Desktop unchanged (4 copies, blur). Checked at 375×812 and 375×730 in the in-app browser (about 7 ms a frame during the reveal); not on a real phone. Live (Artifact + Vercel) |
| Music dips only while tour voice plays (2026-12-11) | While the guided-tour voice is playing, lower the background score if it is on | Ducking already existed but was tied to the whole tour. Now `tourController.js` ducks the music (`audioManager.duck`, 14% volume, 0.6 s fade) only while a voice clip is actually playing; it comes back up on Pause, Mute, captions-only/silent projects, failed audio, Exit and end. `audioManager.js` unchanged. Build passes; not listened to in a browser. Live (Artifact `1796984183-26a2` + Vercel) |
| Remove tour captions (2026-12-11) | Remove captions while the story plays on a single project page | `GuidedTour.jsx`: the on-screen caption box is gone, and so is the "Captions" chip in the control bar. Voiced projects play voice only; the 5 unvoiced projects now glide through their chapters silently (the text is still announced to screen readers through a hidden live region). Checked on `breathewell` in the in-app browser: tour plays, no caption box, no chip. Live (Artifact + Vercel) |
| Guided tour as one continuous story (2026-12-11) | On a single project page the guide felt like separate parts; make it one continuous flow and remove the "1, 2, 3" stages | `tourController.js` rewritten: no more glide → stop → speak → 650 ms silence → glide per chapter. The narration pieces now play back to back (280 ms breath, next one preloaded) while a "camera" moves the page continuously along a path (heading → its visual → next heading), paced by the narration; it never stops between pieces and never enters the next-project section. `GuidedTour.jsx/.css`: removed the "01 / 05" counter, the chapter names and the previous/next-chapter buttons; the bar now reads "The story of <project>" with Pause, Mute, Exit, and its progress line covers the whole story. Manual scroll still pauses, Resume carries on from the same moment, Replay and Next story kept. Narration text and voice files unchanged (no re-render needed). Edited in parallel with "Remove tour captions" in `GuidedTour.jsx`: both changes are in. Checked in the in-app browser (Ecohomely voiced, ARCA Clinic captions-only): scroll rose steadily 0 → 5914 px with no stops, ended on the last mockup. Voice audio itself not listened to; not checked on a real phone. Live (Artifact v1796982059-fc88 + Vercel) |
| Menu tab hover (2026-12-11) | Remove the liquid hover from the menu items and bring back the old hover | The four menu tabs (`MenuPanel.jsx/.css`) no longer use `liquid-btn`. Hover is now a plain tint: background mixes the page colour 85% with the strong text colour, text turns strong (also on the current PROJECTS tab). Original tab CSS was not in the project, so the exact old hover could not be restored; the owner chose plain tint. Menu clicks no longer fire the liquid click particles (sound still plays). Checked hover in the in-app browser (desktop, light). Live (Artifact `1796982458-2a55` + Vercel). Not checked: dark theme, phones |
| Liquid ripple freezes while scrolling on phones (2026-12-11) | On a project page on mobile, the liquid cursor effect stuck while scrolling and only resumed when scrolling stopped; make it follow the finger | `FluidBackground.jsx`: removed the touch-device throttles that skipped every frame for 160 ms after any scroll event and ignored `touchmove` for 220 ms after a scroll (project pages only; the list page reveal still yields to scrolling; desktop wheel keeps its every-other-frame throttle). Build passes. Live (Artifact `1796982536-64e8` + Vercel). Not checked: on a real phone (could not reproduce touch here), scroll smoothness on low-end devices |
| Mockups from innowaft.dev (2026-12-11) | Extract the project mockup images used on https://innowaft.dev/ and replace ours | innowaft.dev (WebGL, data from Firestore) shows 15 projects with one image each at `/img/<uuid>-thumb-<name>.webp`, **1280 px wide** (no larger version exists, the non-thumb URLs 404). Replaced 14 files in `public/projects/` under the **same filenames** (no code change): SVS, murmur, fixnest, calm-corner, stitchbook, routeline, nightreel, goldledger, forgemart, breathewell, kosh-collect, studynook, branchwise, handyhive. **Planet Animora (`PA.webp`) kept**: it isn't on innowaft.dev; their 15th project "Innowaft Orbit" (HR dashboard) isn't on our site. Old 2200 px images backed up in `_backup/projects-before-innowaft-dev-2026-12-11/` (added `_backup` to `.vercelignore`). Note: new images are lower-res (1280 vs 2200 px) and 3 are 4:3 (ecet, eamcet, ecohomely), all shown with `object-fit: cover`. A parallel chat ("Menu tab hover") published at the same time with the old images; republished the 14 images on top. Live (Artifact `1796982516-b28c`, hashes match local + Vercel). Checked the home list in the in-app browser (desktop); project pages and phones not checked visually |
| Header logo flips with the background (2026-12-11) | The header logo should be black on a white background and white on a black one | The logo now flips **per pixel** against whatever is behind it (page, photos, theme-preview smoke), using the footer's trick: four stacked blended copies (saturation → grey, color-burn + color-dodge → pure black/white, difference with white → flip). They are fixed `<header class="projects__header projects__header--ink…">` layers portalled to `<body>` (`LogoInk` in `SiteHeader.jsx`), because blending can't see past the `.projects` stacking context (z 2); they sit at z 1, just under it, so the real header's logo (letters now transparent; link, focus ring and hover gradient kept) and the open menu stay on top. They share the header's classes, so slide-away, scale and hero-pending hiding follow automatically; `heroReveal.js` now animates every `.projects__header .projects__artboard` (was the first only). `--logo` theme token is no longer used by the header. Checked in the in-app browser (desktop): white on dark page, black on light page, letters turn white where a black project photo passes under them, hover gradient still shows. Live (Artifact `1796982618-7fc6` + Vercel). Other chats edited `MenuPanel.*` and published in the same minutes; their edits are in this build too. Not checked: phones, project pages |
| Tour invite hover on play disc only (2026-12-11) | Remove the hover effect from the whole "Take a guided tour" button and put it only on the play/pause button | `GuidedTour.jsx`: the invite pill no longer has `liquid-btn` (no liquid hover, no text/subtitle recolour). `GuidedTour.css`: only the round play disc reacts on hover (accent red fill, white icon, 1.1x scale, soft ring; also lit on keyboard focus of the pill). The in-tour Pause/Resume/Mute/Exit buttons keep their liquid hover. Build passes. Live (Artifact v1796983213-c98a hashes match local + Vercel). Not checked: visually in a browser, phones |
| "Next story" button misaligned after the tour (2026-12-11) | After the tour ends the Next story button looked misaligned | Cause: on phones (<=600px) the `.gt-btn { width: 36px }` rule overrode `.gt-btn--text { width: auto }`, squashing the pill into a circle with wrapped text. `GuidedTour.css`: buttons `flex: none`, text pill `white-space: nowrap`, mobile `.gt-btn--text` width auto, label `line-height: 1`; new `.gt-btn--trail` puts the arrow after the label. `GuidedTour.jsx`: `Btn` takes a `trailing` prop, used on Next story only (Resume keeps icon first). Checked in the in-app browser at 375px with a mocked ended bar (not the real end of a tour). Live (Artifact `1796983379-9215` + Vercel). Not checked: desktop real end state, Safari |
| Project title/image reveal laggy on mobile (2026-12-11) | On the single project page on phones, the smoke reveal of the project name and hero image lagged; it should be smooth | Cause: every frame swapped in a new data-URL mask on 3 elements (title, live button, hero image) and animated a `blur()` filter on them, which is very slow on the full-width image on phones; the 65 mask frames per element were also PNG-encoded at once on the main thread during the page transition. `useSmokeReveal.js` now draws all frames (96 now, smoother) into ONE tall strip per element, built a few frames at a time between frames, encoded with `toBlob`, set as the mask once; the animation only slides `mask-position`. The blur is desktop only (touch or <900 px: no blur). Same smoke look. Backup of the old hook: `_backup/useSmokeReveal.before-mobile-smooth.js`. Checked at 375x812 in the in-app browser: during the reveal every frame was under 8 ms, none dropped, mask cleared at the end. Live (Artifact `1796983749-7bef` + Vercel). Not checked: a real phone, desktop look after the change |
| Tour "Next story" text replaced by icon (2026-12-11) | The Next story button at the end of the guided tour showed the words "Next story" and an arrow; asked to remove the text and show only a connect icon | `GuidedTour.jsx`: the end-of-tour button shows the next arrow icon only (the existing `arrow` icon; first a link/chain "connect" icon, then switched to the arrow on request). Aria-label and tooltip still read "Next story: <project title>", so it stays accessible. Opens the next project and continues the tour, as before. `GuidedTour.css` untouched (the `gt-btn--trail` / text-pill styles are now unused but harmless). Vite build passed. Live: Artifact `1796983966-8406` (index.html, JS and CSS bundles replaced) and Vercel `projects-section-ten.vercel.app` (deploy ready). Not checked in the browser pane or on a phone. Assumed "connect" meant the chain-link icon, since the request said "nnect". |
| Tour ends on the next project name (2026-12-11) | At the end of the guided tour the page should scroll on until the next project's name is visible | `tourController.js`: new `nextNameY()`; after the last piece (900 ms settle) the tour glides (1.8 s) to just above where the `.pp-next` section pins, so the next project's script name sits centred with its red fill still at 0 (fill only starts once the section passes the top), then ends. The rest of the story still never enters that section. Exit during the glide cancels it. Checked in the in-app browser on ARCA Clinic: ended with "Getty Nidhi" centred, section top at 2 px, fill not started. Live: Artifact `1796983966-8406` (published by a parallel chat from the same source; hashes match local) + Vercel (bundle checked). Not checked: phones, Safari |
| Project images pixelate while scrolling + loader downloads the whole site (2026-12-11) | Images looked pixelated while scrolling; download the entire site before it opens, with the loading % based on what has actually loaded | **Pixelation:** the scroll-in wave canvas on the home list (`WaveInImage.jsx`) drew at 1x on phones and 1.5x on desktop with "low" smoothing; now up to 2x on all devices with `imageSmoothingQuality = "high"` (touch may cost a bit more per frame). The project-page scroll wave (`useScrollWave.js`) drew at max 1.25x; now up to 2x, WebGL2 with mipmaps (`LINEAR_MIPMAP_LINEAR`, falls back to WebGL1), highp sampling. **Whole-site preload:** new `src/loading/preloadAll.js` (started in `preloader.js`) downloads all 15 project images (decoded), every Latin web-font face, the footer variable font, the music + click + flow sounds and all 47 narration clips (~15 MB in total) during the loading screen. Each file is a critical task weighted by its real size (`preloadAsset`/`cachedUrl` in `readiness.js`), so the % = bytes downloaded / bytes of the whole site. The downloaded copies are reused (blob URLs) by `audioManager.js`, `voice.js`, `TextPressure.jsx`, project hero image, `ProjectIndex.jsx` and `ProjectsShowcase.jsx`, so nothing downloads again. Safety timeout raised 30 s → 120 s. Trade-off: first visit now waits for ~15 MB (mostly the 6.5 MB music and 6.7 MB narration). Checked in the in-app browser: all images, sounds, fonts and 47 clips loaded before the entry screen; no console errors; project page waves use WebGL2. Live (Artifact `1796984581-31aa` + Vercel). Not checked: real phones, Retina screens, a slow connection |
| Live-link button on mobile | The "Visit live website" / "Get it on Google Play" button on each project page was not visible on phones | Cause: `ThemeToggle.css` hides every `.theme-toggle__label` under 900px (icon-only header pills) and the launch button has no icon, so it became an empty pill. Fixed in `ProjectPage.css` (`.pp-launch` keeps its label and normal size on small screens). Live on Vercel and Artifact (patched the live CSS file). Not verified on a real phone |
| Applications text smaller (2026-12-11) | On a project page, reduce the size of the Applications heading names ("Student Application.") and the description beside them | `ProjectPage.jsx`: Applications paragraphs get class `pp-app-item`; `ProjectPage.css`: text 15–17px (was 20–24px), bold name 16–18px, line-height 1.45. Other sections unchanged. Live (Artifact `1796985304-90fa` + Vercel). Not checked visually in a browser |
| Wave-in image edges stepped on mobile (2026-12-11) | On phones the scroll-in wave on the home list images had jagged, staircase top/bottom edges; they should be smooth | `WaveInImage.jsx` drew the waving image as vertical strips, each moved up/down as a block; on touch the strips were 10 px wide, so the edges showed 10 px steps. Now strips are 2 px on touch (1.5 px desktop, was 4 px) and the whole draw is clipped to the exact wave curve (anti-aliased path), with each strip 1 px taller top and bottom so no gaps show. Checked at 375x812 in the in-app browser mid-wave: smooth curve, no steps. Live (Artifact `1796985774-6cac` + Vercel). Another chat was publishing at the same time; this build includes its source changes. Not checked: a real phone, frame time on low-end phones (about 4x more draw calls on touch) |
| Wave-in edges still stepped on desktop/tablet (2026-12-11) | Same smooth wave edge on desktop, tablet and all responsive sizes | The `clip()` from the previous fix was not anti-aliased on desktop Chrome (1px stair-steps on the shallow slope). `WaveInImage.jsx` now draws the strips, then keeps only the inside of the wave with a filled path (`destination-in`), which is always anti-aliased. The canvas now always draws at 2x (was screen pixel ratio, so 1x on most desktop monitors), so the edge gets more in-between shades once the browser scales it down. Checked in the in-app browser at 1280x800 and 768x1024 by reading the canvas pixels (edge has partial-alpha shades) and visually at 1280x800. Live (Artifact `1796986001-e758` + Vercel). Not checked: Safari/Firefox, real phones/tablets, frame time with 2x on large 1x monitors |
| Blur reveal on project-list titles (2026-12-11) | Add a blur reveal to the project titles on the home project list | Desktop already had a per-letter blur inside the smoke reveal; phones/<900 px had it switched off for scroll speed. Now on phones the whole title (new `.smoke-title__letters` wrapper in `SmokeTitle.jsx`) blurs as one layer, from 10 px to sharp as it forms (`ProjectsShowcase.css`, follows `--p`, clamped; removed once `is-formed`). Desktop unchanged. Checked at 375x812 in the in-app browser: blur ~11 → 3 → none as the title forms. Another chat published at the same time; rebuilt from current source and published on top. Live (Artifact `1796986666-a696` + Vercel, CSS rule confirmed on Vercel). Not checked: a real phone, scroll smoothness |
| Dummy data check vs innowaft.dev (2026-12-11) | Did we use dummy data anywhere? Extract the needed info from innowaft.dev and update | Found: footer LINKS and SOCIALS all `href="#"`; menu ABOUT US / CONTACT US did nothing; the Solution table (User journey / Visibility / Process / Performance) was the same invented text on every project; Planet Animora's page is all template copy. From innowaft.dev's own page: footer About → innowaft.com/about, Careers → innowaft.com/careers, Contact → mailto, Linkedin/Instagram/Facebook/X → `/innowaft` profiles (new tab); address wording matched to theirs ("Door Number … Second-floor, Revenue Ward Number 31"). `MenuPanel.jsx`: ABOUT US / CONTACT US open innowaft.com/about and /contact in a new tab. `ProjectPage.jsx`: Solution table now "Area / Details" with Tech stack, Platforms and 3 Key features from `projectDetails.js`. `index.html`: meta description + author from innowaft.dev. **Not fixed (no source):** Planet Animora content, drawn device mockups. A direct Firestore query of innowaft.dev's project data was blocked, so only what the page shows was used. Checked in the in-app browser (footer hrefs, table on AudioMeetings, meta). Live (Artifact `1796986507-670a`, applied over a parallel chat's `1796986410-c1d9` after a rebuild + Vercel, bundle checked). Not checked: menu click in browser, phones |

## 2.4 Day 4: 2026-12-17

| Chat | Asked | Outcome |
| --- | --- | --- |
| Run in local / Vercel link (2026-12-17) | Run the project locally; give the Vercel link; local server "not connecting" | No code change. Owner runs `npm run dev` in Terminal; the browser pane (built-in browser) can open the owner's `localhost:5173`. Vercel link: https://projects-section-ten.vercel.app |
| "WE CRAFT" heading red (2026-12-17) | Make the WE CRAFT hero heading red | Set `.projects--v3 .projects__line--we-work` colour to `#ff0000`, then owner said **revert**: back to `var(--text-strong)`, file identical to before. Never published |
| Project-page scroll wave on the project list (2026-12-17) | Give the home project list images the same scroll wave as the single project page | First version kept the scroll-in "wave-in" and added the scroll wave after it settled (one deploy-breaking bug: a deleted `useState` line, fixed before publishing). Owner: "not working properly, remove the existing wave effect". **Final:** list images are a plain `<img>` + `useScrollWave` (`ProjectsShowcase.jsx`), enabled only for images within ~1 screen of view (each wave is one WebGL context; browsers allow ~16). `useScrollWave.js` got an optional 5th arg `{ enabled }` (project page unchanged). `ProjectIndex.jsx`: thumbnail strip now appears when Project 01 is 60% in view (it used to wait for the wave-in `wavein:settled` event). `ProjectsShowcase.css`: `.pp-wave` / `.is-waving` rules for the list. `WaveInImage.jsx` restored to its original and left unused. Backups: `_backup/before-list-scroll-wave-2026-12-17/`, `_backup/before-remove-wave-in-2026-12-17/`. Checked in the browser pane at 1440×900: 15 plain images, 3–4 wave canvases at a time, images bend while scrolling, index strip shows, no console errors. **Artifact `1797485360-6451`** (whole dist, replace; hashes match). **Vercel: live** (owner ran `npx vercel@latest deploy --prod --yes` at 11:05; checked on projects-section-ten.vercel.app at 1440×900: 0 wave-in canvases, list scroll wave canvases present, bundle `index-DqqBWTFi.js`). Not checked: phones (no effect there now), dark mode, project pages after the hook change (only the optional arg was added) |
| Scroll wave on phones (2026-12-17) | "I can't see the wave movement in mobile responsive" | The scroll wave was switched off on purpose for touch/<900 px in `useScrollWave.js`, so phones had no image effect. Now it runs there too, lighter: grid 24x36 (desktop 40x56), no MSAA. `ProjectPage.jsx`: `WaveShot` tiles now only keep a WebGL context within ~1 screen of view (like the list), so a phone never holds more than ~5-6 at once. Desktop unchanged. Backup: `_backup/before-mobile-scroll-wave-2026-12-17/`. Checked in the browser pane at 375x812 with touch emulation: list images bend while scrolling (max 6 canvases, 3 waving), ARCA Clinic page tiles bend (max 5), no horizontal overflow, no console errors. **Artifact `1797486059-506d`** (whole dist, replace). **Vercel: owner to run deploy** (cloud chat has no Vercel login). Not checked: real phone smoothness (this brings back per-frame WebGL redraws on touch, which an earlier chat had turned off for lag) |
| Stepped wave edges on phones (2026-12-17) | Owner's iPhone screenshot: while waving, the image sides looked like pixel stairs; should be smooth | Caused by the previous row's phone mode (no MSAA + 1.5x canvas, upscaled on a 3x iPhone). `useScrollWave.js`: the fragment shader now fades the outermost ~1.5 canvas pixels of the image (`u_aa`, premultiplied), so edges are smooth with or without MSAA, on every device; canvas back to max 2x on phones too (grid stays coarser, MSAA stays off on phones). Backup of the previous hook: `_backup/before-mobile-scroll-wave-2026-12-17/useScrollWave.light-v1.js`. Checked at 375x812 (touch emulation) by reading the wave canvas pixels mid-bend: all 616 edge rows start with a partly transparent pixel (smooth), none hard. **Artifact `1797486410-29c9`**. Vercel: owner to run deploy. Owner confirmed on a real iPhone (Vercel) that the wave now shows on phones. Not checked: smoothness on a real phone after this fix |
| Top-quality project images (2026-12-17) | "Make sure the quality of the images is top notch" | The 1280 px images taken from innowaft.dev on 12-11 were blurry when shown large (hero is ~83vw, so ~2400 device px on Retina). Checked: for **11 projects** the innowaft.dev image is just a downscale of the **2200 px** file we had before (same picture, pixel difference ≤2/255), so those 2200 px originals were put back from `_backup/projects-before-innowaft-dev-2026-12-11/` (SVS, breathewell, calm-corner, forgemart, goldledger, handyhive, kosh-collect, murmur, nightreel, routeline, stitchbook). The other **3** (branchwise/ECET, fixnest/Ecohomely, studynook/EAMCET) only exist at 1280 px (different pictures from our old ones): upscaled to 2200 px with Lanczos 2x + light unsharp mask, WebP q92 (no AI upscaler: GitHub model download was blocked, and AI upscaling can invent letters in screen text). PA.webp was already 2200 px. All 15 are now 2200 px wide; same filenames, no code change. Images total ~2.2 MB (was ~1 MB), so the first-visit loader is ~1.2 MB longer. Rendering path checked (scroll-wave canvas up to 2x, mipmapped WebGL2 texture): nothing lowered quality there. Backup of the 12-17 state: `_backup/before-image-quality-2026-12-17/`. **Artifact `1797486694-5446`** (whole dist, replace; image + JS hashes match the local build). **Vercel: owner to run deploy** (cloud chat). Not checked: visually in a browser after the change, real phones, Retina. The 3 upscaled ones are sharper than before but can't match true 2200 px sources; ask the designer for originals for a real fix |
| Mobile content going out of the frame (2026-12-17) | Owner's iPhone screenshot (Planet Animora page): the Solution mockup and the Area/Details table ran past the right edge; "make sure it is perfect" | Cause: at <=760 px the project-page grids used plain `1fr` tracks. While a tile is mid-wave it gets `overflow: visible` (`.is-waving`), so its content's min width counts, and iOS Safari sizes the laptop mockup SVG (no width attribute) very wide, so the column (and the table under it) grew past the screen and `.pp`'s `overflow-x: clip` cut it off. `ProjectPage.css` (new block at the end): mobile grids `minmax(0, 1fr)`, grid children `min-width: 0`, `.pp-shot`/SVGs capped at their box, phone trio mockups max 30% each, table `table-layout: fixed` + wrapping on phones only. Desktop unchanged (compared mockup and table sizes with the live site at 1440 px). Backup: `_backup/before-mobile-overflow-2026-12-17/`. Checked in the browser pane: reproduced the bug on the live site by forcing a tile into its waving state with wide content (mockup + table stretched to 976 px on a 393 px screen); same test on the fix stays at 373 px; full scroll of Planet Animora and EAMCET Prep at 320 and 393 px with no element past the edge. **Artifact `1797487165-2ba1`** (whole dist, replace). Vercel: owner to run deploy (this chat's Vercel CLI is not logged in). Not checked: a real iPhone |
| Loader logo reveal on desktop and tablet (2026-12-17) | The loading-screen wordmark's drifting reveal existed only on mobile; add the same effect for desktop and tablet | `index.html` (loader wordmark script): the slow drifting reveal patch used to run only on touch screens (`hover: none` / `pointer: coarse`); now it runs on every screen size. On desktop the cursor still reveals too, as a second patch on top of the drift (new `trail()` helper, separate drift position `dpx/dpy`). Reduced motion: no drift, as before. Backup: `_backup/index.before-logo-drift-all-sizes-2026-12-17.html`. Checked in the browser pane at 1024, 768 (tablet) and 375 px (phone): with no mouse input the revealed patch moves across the word at all three; the desktop cursor still reveals; no console errors. Only `index.html` changed in the build (JS/CSS hashes same as the live version). **Artifact `1797487632-bb5f`** (whole dist, replace). Vercel: owner to run deploy (cloud chat). Not checked: real phone/tablet, how the two patches look together to the eye |
| Loading screen takes 3 seconds (2026-12-17) | "The loading screen should take 3 seconds to complete" | Before, the counter followed the real download of the whole site (~15 MB), so its length depended on the connection. Now `src/loading/preloader.js` is timed: the counter runs 0 → 100 in exactly 3 s from navigation (`LOAD_DURATION` 3000), then the sound-choice screen (or the site) follows as before. It waits at 99% only if the first-screen essentials (fonts, React app, background texture, hero text; `ESSENTIAL` in `readiness.js`) are not ready; `SAFETY_TIMEOUT` 120 s → 10 s. Project images, music, sounds and narration keep downloading in the background after the site opens (this changes the 12-11 "download the whole site first" behaviour; a component asking for a file not yet downloaded gets its normal URL). Backup in `_backup/loading-3s-2026-12-17/`. Checked on the dev server: 100% at 3.00 s, entry screen at 3.02 s. Not checked on a slow network or a real phone. Artifact updated (v1797487871-816d); **Vercel not deployed from this cloud chat (not logged in): owner to run `npx vercel@latest deploy --prod --yes`** |
| Dark mode: liquid transition hides the page before the glass edge (2026-12-17) | "In dark mode the liquid transition (opening a project, switching project to project): the content is closing even though the liquid is not closing; it should close along with the liquid edges" | Owner confirmed: old page vanishes **before** the glass edge reaches it. Cause: on narrow (<760 px, e.g. the Claude browser pane) and touch screens the reveal was a clip-path polygon of 96 rays fanned from the bottom-right corner; where the wavy trailing edge folds back, the straight line between two rays cut across the glass, so the project page showed through under glass that had not passed yet (bright dark-mode rim makes it obvious; light mode's soft shadow hid it). Fix in `liquidGlassTransition.js` (`revealClip`): the reveal is now the exact outline of the GPU mask, traced with marching squares (all loops and holes, `clip-path: path(evenodd, …)` in px of the glass canvas). Desktop (pixel mask) path unchanged. Backup: `_backup/before-liquid-contour-2026-12-17/`. Checked in headless Chrome screencasts at 746×640, dark and light, project → next project: old page now stays visible inside the folds up to the rim; no console errors. Not checked: real phone, Safari. **Artifact `1797493430-5edf`** (republished in a later chat after the owner said yes; only `index.html` + the new JS bundle changed, old bundle removed). **Vercel: live** (checked 2026-12-17: the live bundle on projects-section-ten.vercel.app contains the new `path(evenodd…)` reveal, so the owner had deployed it) |
| Is the other chats' work reflected here? (2026-12-17) | Check that changes made in other chats show up locally / live | Local folder had all 12-17 changes. Vercel live already had all of them, including the liquid transition fix (the earlier rows saying "owner to run deploy" are now done). The Artifact was one change behind; republished as `1797493430-5edf` with the liquid transition fix. Not checked: the Artifact page in a browser after this update |
| Deploy to Vercel (2026-12-17) | "deploye in vercel" | Ran `npx vercel@latest deploy --prod --yes` from this Mac: ready at https://projects-section-ten.vercel.app (HTTP 200). Live bundle `index-ChWB-Fsi.js` is the same as before the deploy, so nothing in the source had changed since the owner's last deploy; it includes the liquid transition fix and the 3 s loader. Not checked: the site visually in a browser |


## 2.5 Day 5: 2026-12-18

| Chat | Asked | Outcome |
| --- | --- | --- |
| Taller project list images (2026-12-18) | "Increase the height of the project images a little bit in projects list, just a little bit" | `ProjectsShowcase.jsx`: desktop image 1096×622 → 1096×662 (`IMAGE_H`), caption and block moved down 40 px (`CAPTION_TOP` 775, `ARTBOARD_H` 1010; `.showcase__artboard` height 1010 px in `ProjectsShowcase.css`); portrait phones `PHONE_ASPECT` 1.1 → 1.04; tablets/landscape compact 3:2 → 1.42. Checked on desktop in the in-app browser (image 779×470 at that width, caption under it). Live (Artifact `1797571199-6595` + Vercel). Not checked: phones, tablets |
| Footer INNOWAFT word like innowaft.dev (2026-12-18) | "Analyse https://innowaft.dev footer big INNOWAFT word effect, same in our website, just the word style and cursor effect" | innowaft.dev uses React Bits' original TextPressure: Roboto Flex, every letter hairline-thin and narrow at rest (wght 100, wdth 5), swelling to wght 900 / wdth 200 near the cursor with a linear falloff over half the word width, eased cursor (1/15 per frame), no slant, no idle wave, no click ripple, not stretched vertically. `TextPressure.jsx` rewritten to match (new dependency `@fontsource-variable/roboto-flex`, latin "standard" file with wght+wdth axes, 244 KB, preloaded in `preloadAll.js` instead of the Montserrat variable file); `SiteFooter.jsx` props simplified (no italic/idle/ripple/scale). Our footer colours and inverse-theme layers unchanged. Backup of the old Montserrat version: `_backup/TextPressure.before-innowaft-dev-style-2026-12-18.jsx`. Checked in the in-app browser (783 px wide, light theme): thin at rest, swells under the cursor, no console errors. Live: Artifact `1797576345-c6f4` (whole dist, replace) + Vercel production. Not checked: dark theme, phones/touch, 1440 px desktop |
| Footer columns lower (2026-12-18) | "Bring this content a little bit down" (Location/Contact/Links/Socials) | `SiteFooter.jsx`: new `NUDGE_DOWN` = 40 artboard px (scaled by width, min ×0.5); `footerLayout` adds it to the columns' top and takes the same height from the INNOWAFT wordmark area (never below its minimum), so the footer height is unchanged. Checked in the in-app browser (light theme, ~800 px wide): columns sit clear of the smoke edge. Live: Artifact `1797576557-c613` + Vercel production. Not checked: phones, 1440 px desktop, dark theme |
| INNOWAFT word under the relief (2026-12-18) | "the background gradient layer is coming above the word in footer for INNOWAFT" — the cursor's relief blob tinted/covered the letters | `SiteFooter.jsx`: new 5th layer kind `"word"` (wordmark alone, normal blend, above the four blended copies; the `top` layer is now found by class, not by position). `SiteFooter.css`: `.site-footer__fixed--word` (colour = `var(--bg-primary)`, z-index 2), word hidden in the other 4 layers, columns hidden in the word layer. Backups: `_backup/SiteFooter.before-word-on-top-2026-12-18.*`. Live on Artifact (1797576866-c941) and Vercel. Checked in the dev preview (cursor over the word). Not verified: phones (lite mode gets the word layer too), light-page footer hover. |

## 2.6 Day 6: 2026-12-19

| Chat | Asked | Outcome |
| --- | --- | --- |
| Smoke exit for the loading screen (2026-12-19) | "after loading completes it should smoke fade rather than directly fading, very fast" | First version (a blurred 2D noise canvas clearing centre → edges, Artifact `1797671487-5b76`) was **replaced** the same chat after the owner said it wasn't working properly and to use the hero heading's scroll smoke instead (see next row). |
| Loader exit = hero heading smoke (2026-12-19) | "not working properly, remember the smoke fade when I scroll the heading text on the main screen" — use that same effect | `src/loading/smokeExit.js` rewritten: it compiles the hero's own `SMOKE_GLSL` (`heroSmoke.js`: same noise, patch size, soft edge, drifting wisps) into a WebGL pass that draws 28 dissolve steps into one sprite strip (viewport/4 px per row), saved as a PNG blob ahead of time (`prepareSmokeExit()` 600 ms after load). On exit it is set as the whole `#preloader`'s CSS mask and `mask-position` steps through the rows in `EXIT_DURATION` = 470 ms, so the background, LOADING word, counter, wordmark and the sound-choice screen all break up in patches like the heading. No WebGL → old fade; reduced motion → plain fade; failsafe removal at 1.67 s. `index.html`: `.pl--smoke` now only drops the backdrop blur + failsafe (`.pl__smoke` canvas CSS removed). Checked in the dev preview: mid-frame shows the heading's patchy dissolve over the entry text; real click ran all 28 rows, preloader gone at ~480 ms; return visit also clean; no console errors. Live: Artifact `1797671767-7ec3` (whole dist, replace) + Vercel production. Not checked: dark theme, phones, Safari's `-webkit-mask` |
| Revert loader smoke exit (2026-12-19) | "revert" | First-visit exit in `preloader.js` back to the original (`pl--exit` class, `EXIT_DURATION` 600, removal at 650 ms); smoke import/prepare removed. **Kept** `src/loading/smokeExit.js` and the `.pl--smoke` CSS because another chat's page-change loader (`pageLoader.js`) uses them. Found while testing: the `#preloader { animation: pl-failsafe }` rule out-ranks `.pl--exit`, so the original exit never actually fades (words lift, screen vanishes at 650 ms); left as it was. Checked in the dev preview, no errors. Publishing pending (owner to confirm, since the build would also ship the other chat's in-progress page loader). |
| Loader logo hover gradient stroke (2026-12-19) | "when hovering the logo in the loading screen add the gradient stroke effect, very minute" | `index.html` loader wordmark script: new `strokeL`/`spot` canvases; on hover a ~1px outline of the letters in the EXPERIENCE gradient (#a00000 → #aa0272 → #b64000 → #0e005b; brighter variant in dark mode) shows only in a soft spotlight around the cursor, eases in/out and trails the cursor slightly. Desktop (fine pointer) only. Live on Artifact (shipped in v1797671767, published from the same folder) and Vercel. Not verified: dark mode look. |
| Chrome intro + empty Home + loader on page changes (2026-12-19) — **REVERTED** | Analysed a screen recording (cosmos.so liquid-chrome emblem video). Then: "this is the first thing when I open the website, then redirect to an empty home screen; changing to any other page should show the present loading screen". Owner picked: Innowaft wordmark, Home = header + menu only, loader only for **menu** page changes (projects keep liquid glass), sound choice **after** the intro. | **Reverted the same chat** at the owner's "revert": all of it removed (router, App, menu, header logo, preloader hooks, `index.html` intro/replay CSS + canvas + script, `.home-page` CSS; `public/chrome-intro.js` and `src/loading/pageLoader.js` deleted). Another chat's later changes were kept (loader wordmark `REVEAL_BASE` always visible, preloader plain fade exit). Copies of the reverted files: `_backup/before-revert-chrome-intro-2026-12-19/`. Live on Artifact `1797673659-8a87` + Vercel. |
| Fog forest home opening screen (2026-12-19) | Owner shared a photo of a misty Japanese-style forest magazine cover **as inspiration only** (not to be used, no text copied, composition not reproduced): make the first full-screen (100vh) home screen an original foggy-forest "photograph" background, monochrome, grain, paper texture, depth | New `src/components/FogForest/` (`FogForest.jsx`, `FogForest.css`, `fogForestPaint.js`): the picture is **painted in code** (canvas 2D, fixed seed, no image files): 7 depth layers far → near of original layered-pad pines + thin bare trees, each lighter and more blurred with distance, fog washed between layers and pooled at their feet, a diffused light upper-right, paper mottling, baked grain, vignette. On top: two slow drifting fog bands (CSS, 120 s / 170 s) and moving film grain; the picture fades/settles in on load (1.06 → 1). Both themes painted from the same composition (light = off-white fog/charcoal trees, dark = charcoal fog), cross-faded on `[data-theme]`; second palette painted when idle. Tree count scales with screen shape (fewer on portrait phones); near trees fade at the top so the header stays readable; reduced motion = no drift/grain/zoom. `App.jsx` home: `<section class="home-hero">` (100vh/100svh, z-index 1) with `<FogForest />` before the header; `index.css`: `.home-hero`. Paint ~15–30 ms. Backup: `_backup/before-fog-forest-hero-2026-12-19/`. Checked in the browser pane (1024×768 light + dark, 375×812 phone: hero = 1 screen, no overflow, no console errors). Live: Artifact `1797672831-4f00` (whole dist, replace) + Vercel production (live bundle contains `fog-forest`). Not checked: Safari (uses a low-res blur fallback if canvas `filter` is unsupported), real phones, the theme-switch smoke over the hero |
| Loader logo always visible (2026-12-19) | "the loading screen innowaft logo is not present" | The plaster "Innowaft" wordmark was there, but by design it stayed hidden and showed only through a small drifting/cursor patch, so it looked missing. `index.html` loader wordmark script: new `REVEAL_BASE = 1` (mask alpha = max(REVEAL_BASE, patch)), so the whole word now shows all the time; the drift/cursor reveal only matters again if `REVEAL_BASE` is lowered. Hover gradient stroke unchanged. Backup: `_backup/index.before-logo-always-visible-2026-12-19.html`. Checked in the browser pane: menu PROJECTS replay shows the full word, no console errors. Live: Artifact `1797672920-7f9a` (whole dist, replace) + Vercel production. Not checked: dark theme, phones |
| Loader logo partial again (2026-12-19) | "the logo is completely visible in loading screen, should not be, make it like before" | Reverted the row above: `index.html` `REVEAL_BASE = 0`, so the wordmark shows only in the drifting/cursor patch again. Backup: `_backup/index.before-logo-partial-again-2026-12-19.html`. Live on Vercel production (checked: served HTML has `REVEAL_BASE = 0`). Owner now wants **Vercel only, no Artifact** from here on; the Artifact did get this change once (`1797673835-9a16`) before that instruction. Not checked visually: dark theme, phones |
| Liquid glass + water home screen (2026-12-19) — **REVERTED** | "fill the home screen with liquid glass and make sure it should show a movement of water under liquid glass"; then asked for a transparent, low-colour, whole-screen version (reverted), then "revert" again | Built `WaterGlass.jsx/.css` (WebGL water + full-screen glass pane) on Home, deployed to Vercel, then removed. Files kept in `_backup/water-glass-reverted-2026-12-19/` (to restore: move back to `src/components/HomeScreen/`, re-add the import and `<WaterGlass />` after `<RiverJourney />` in `App.jsx`). Reverted version redeployed to Vercel. |
| Liquid cursor on Home (2026-12-19) | "add the same cursor movement effect to the home screen as well, liquid cursor movement" | The forest hero covered the fixed fluid background, so the liquid never showed on Home. New `src/components/FogForest/ForestLiquid.jsx`: a WebGL canvas inside `.fog-forest__photo` that runs a mirror of the shared fluid sim (`createFluidSim`, input from `fluidState`, same as the headline text) and redraws the painted light/dark forest through the displacement field (`STRENGTH` 2.4 × `DISPLACEMENT`). It fades in only while the water moves (and for ~2.6 s after), then fades out to the plain painted picture, so no GPU work when still. Skipped for reduced motion / no WebGL. `FogForest.jsx` mounts it, `FogForest.css` has `.fog-forest__liquid`. Checked in the browser pane (light and dark, simulated circular mouse motion): trunks bend like liquid, no console errors. Live: Artifact `1797673188-d7ae` (published index.html + new hashed js/css, old two removed; 130 files) + Vercel. Not verified: real trackpad feel, phone (touch input untested), long-run performance |
| Revert fog forest home (2026-12-19) | "revert" (the fog forest opening screen) | `src/App.jsx` and `src/index.css` restored from `_backup/before-fog-forest-hero-2026-12-19/` (identical to before the forest). The whole `src/components/FogForest/` folder, **including the other chat's `ForestLiquid.jsx` liquid cursor**, moved to `_backup/before-fog-forest-hero-2026-12-19/FogForest-reverted/` (not deleted). Home is back to the fixed fluid background + header (its own liquid cursor reveal works there as before). Checked in the browser pane: no `.home-hero`/`.fog-forest`, fluid background present. Live: Artifact `1797673466-932b` (whole dist, replace) + Vercel (live bundle has no `fog-forest`) |
| Thinner loader logo hover stroke, light mode (2026-12-19) | "reduce the cursor stroke in loading screen for the logo a little bit in light mode, keep dark mode same" | `index.html` (loader logo canvas): light-mode hairline `lineWidth` 1 → 0.6 device px (min 0.18) and hover-stroke alpha 0.9 → 0.65; dark unchanged (`dark ? …`, alpha keyed off `builtFor`). Backup `_backup/index.before-light-stroke-thinner-2026-12-19.html`. Live: Artifact `1797673954-4ed5` (index.html only) + Vercel production. Not checked visually |
| Sync projects with innowaft.dev (2026-12-19) | "extract the data from innowaft.dev and add any missing project"; then "remove any project missing from that website" | The site's list is JS-rendered (read it in the browser pane): 18 projects, only a title + image each (no text, links or tags). **Added** Innowaft Orbit (`innowaft-orbit`), Innowaft Relay (`innowaft-relay`), MorphoRelay (`morphorelay`): images downloaded from innowaft.dev and saved as `public/projects/{orbit,relay,morphorelay}.webp`; entries appended to `PROJECTS`; factual-only entries in `projectDetails.js` (no invented numbers; tags are my guesses from the screenshots; client "Innowaft", duration "Not listed"); no narration/voice, no live link. **Removed** "Planet Animora" (website) from `PROJECTS` because the site only has "Planet Animora Companion", a different app; its `narration.js` entry, details and `PA.webp` were left in place (unused). Backups: `_backup/before-add-3-projects-2026-12-19/`. Live on Vercel production only. **Later the same chat:** added "Planet Animora Companion" (`planet-animora-companion`, `public/projects/animora-companion.webp`, tags Gaming / Web App) after the owner OK'd the download; project count is now 18, matching the site. Not checked: dark theme, phones, the guided tour on the new pages (no narration) |
| Extra project images from innowaft.dev (2026-12-19) | "click an image on the link, scroll down in the single project screen: it has more images; download them and put them in each project's screen, keep the rest empty like now" | Clicking the lightbox image on innowaft.dev opens a project page with 1–3 pictures (first = the cover). Downloaded the 17 extras (11 projects) as `public/projects/<name>-2.webp`/`-3.webp` (e.g. `orbit-2`, `SVS-2`, `studynook-3`). `ProjectsShowcase.jsx`: new optional `more: [img(...)]` per project. `ProjectPage.jsx`: `slotPic(p, k)` fills the 5 image tiles in order (overview, challenge, solution, below solution, applications) with real pictures; tiles beyond the list keep the generated device mockups. `ProjectPage.css`: `.pp-shot--image` tiles are 3:2. `useScrollWave.js` `snapshotFigure` now also paints `<img>`s so the scroll wave bends them. Projects with extras: Orbit 2, Companion 2, Ecohomely 1, ECET 2, Heed 1, Bus Tracking 1, Jetty Nidhi 1, EAMCET 2, Sri Venkateshwara Sweets 2, Gig Engine 1, Relay 2; the other 7 have none (all mockups). Backups: `_backup/before-add-3-projects-2026-12-19/`. Live on Vercel production only. Not checked: phones, dark theme, the wave on every tile, tour |
| New home screen from Figma spec (2026-12-19), corrected twice same chat | Pasted Figma CSS "Projects Section" (centred "Tomorrow Starts With What We Build Today.", Montserrat 800 100px #141414, #FFFAFA): "place this as home screen"; then keep the projects screen as before; then "these are 2 different screens": after the loading + sound-choice screens the **Home** screen opens; clicking **Projects** in the menu opens the old projects screen (WE CRAFT hero + list + footer) | (1) First try replaced the WE CRAFT hero: undone, `ProjectsSection.jsx/.css` restored from `_backup/before-tagline-home-2026-12-19/`. (2) Second try stacked Home above the hero on one page: replaced. **Final, three screens via the hash router:** `#` = Home (`App.jsx`: FluidBackground + shared `SiteHeader` + new `src/components/HomeScreen/`, one 100vh centred headline, no scroll), `#projects` = old projects screen (unchanged components), `#project/<id>` = project page. `useRoute.js`: `usePage()`, `showHome()`, `showProjects()`, generic `goTo()`; `backToProjects` (project page Back) now returns to `#projects`. `MenuPanel.jsx`: HOME → Home, PROJECTS → projects screen (liquid-glass transition), gradient tab follows the current screen. `SiteHeader.jsx`: logo click → Home. `heroReveal.js` + `liquid.css`: Home headline fades in after the sound choice. `heroSmoke.js` back to original. Checked at 1440×845: opens on Home after the entry screen, menu → PROJECTS shows WE CRAFT then the list, no real console errors. Vercel: live. Not checked: Back from a project page, phones, dark theme, Safari. **Note:** an old link `#` that used to show the project list now shows Home |
| Loading screen on page changes (2026-12-19) | "These transitions should happen by the loading screen, not the liquid transition" (Home ↔ Projects) | Menu HOME/PROJECTS and the header logo now cover the page with the same LOADING… screen as the first visit (gradient word, 0→100 counter in 3 s, plaster Innowaft wordmark), switch screen underneath, then dissolve with the hero-smoke exit (`smokeExit.js`). New `src/loading/pageLoader.js` (re-added from `_backup/before-revert-chrome-intro-2026-12-19/`, without the chrome intro). `preloader.js`: `createCounter(el)` extracted/exported, captures the loader markup. `index.html`: wordmark script is now reusable `window.__plWordmark(root)`, `.pl--replay` fade-in. `useRoute.js`: `showHome/showProjects` use `pageLoader`. **Unchanged:** opening a project and Back still use the liquid-glass transition. Backups: `_backup/before-page-loader-2026-12-19/`. Checked at 1440×845: loader shown mid-change, then Projects hero; no new console errors. Vercel: live. Not checked: phones, dark theme, Safari, Home via logo from a project page |
| 3D macaw perching on the Home headline (2026-12-19) — **REVERTED** | Photoreal rigged red-and-blue macaw (reference sheet supplied) that appears only after loading, flies in, lands on a letter of the hero headline, grips it and idles (head turns, blinks, breathing, feathers, tail); configurable landing spot; GLB + skeletal animation; lazy load, pause off-screen, WebGL fallback; no layout/typography change | No free licence-clean photoreal rigged macaw exists (all paid: CGTrader, VFX Grace), so **`tools/build-macaw.mjs`** generates `public/models/macaw.glb` (glTF 2.0, ~2.9 MB): 37-joint skeleton (spine/neck/head/jaw/eyelids, 3-bone wings + feather carriers, tail + fan, legs, 2-segment zygodactyl toes), lofted body, ~1,300 feather cards (contour, lesser/median/greater coverts, primaries, secondaries, tail) with procedurally painted feather, normal and roughness textures, hooked beak, eyes. Run `node tools/build-macaw.mjs` to rebuild. Runtime in **`src/components/Macaw/`**: `macawRig.js` (blended skeletal poses: flap/glide/flare/folded wings, tucked/reach/grip legs, look-around, blink lids, breathing, shader feather flutter), `macawStage.js` (transparent WebGL layer over `.home-screen`, world units = CSS px; measures the chosen letter's ink top via Range + canvas metrics; state machine fly → settle (bounce pivoting on the toes) → idle; **glyph mask** so the rump/tail/back toes pass behind the real DOM letters; soft shadow; paused off-screen / hidden tab; reduced-motion = appears perched, fades in), `MacawPerch.jsx` (loads three.js + model only after the loader reveals the site, starts 0.45 s after the headline fade that follows `innowaft:entered`; nothing shown without WebGL), **`macawConfig.js`** (letter = first "T" of Tomorrow, offsetX/Y in em, scale 1.2, rotation 30°, landingAngle, from "auto", timings, shadow). Mounted in `HomeScreen.jsx` (headline ref only). Dev: `?macaw=idle|fly|settle`, `window.__macaw.debugSeek(sec)`, pose lab `/tools/macaw-lab.html`. three.js chunk is lazy (162 KB gz), main bundle unchanged. Live on Vercel (Artifact off). Checked in the in-app browser: desktop 1440, 783 px compact, 375 px mobile, dark theme, full live sequence, production. **Not verified:** real phones, reduced-motion path, low-end GPU frame rate; the model is a high-quality generated feather model, not a photogrammetry scan: a bought GLB can replace it if joint names match (or map them in `BONE_NAMES`). |
| Revert 3D macaw (2026-12-19) | "revert" (the macaw) | `HomeScreen.jsx` restored exactly (no ref, no `MacawPerch`). Files moved, not deleted, to `_backup/macaw-reverted-2026-12-19/` (`Macaw/` runtime, `public-models/macaw.glb`, `tools/build-macaw.mjs`, `tools/macaw-lab.html`). Live on Vercel; checked production: `/models/macaw.glb` 404 and no macaw chunk in the bundle. |
| Home headline font (2026-12-19) | Pasted CSS: "change the font in the home page to this" (Montserrat 900, 100px, line-height 120%, leading-trim both, text-edge cap, #141414) | `src/components/HomeScreen/HomeScreen.css` `.home-screen__headline`: `font-weight` 800 → **900**, `line-height` 100% → **120%**, `font-style: normal`, and `text-box: trim-both cap alphabetic` (the browser equivalent of the draft `leading-trim`/`text-edge`; ignored where unsupported). Montserrat 900 was already loaded in `main.jsx`. Size, position, colour and the 916 px width unchanged. Checked in the dev preview (1024×768, computed weight 900, line-height 120%, no console errors). Live on Vercel production (served CSS contains the new rule). Not checked: phones, dark theme |
| Winding river + rowing boat on the projects screen (2026-12-19) | Pasted design brief + reference picture (a blue ink river with a tiny rower, **inspiration only, not used as an image**): one continuous SVG river through the whole scrolling page (hero → every project → footer), revealed with the scroll (reverses when scrolling up), content on both sides of it, no gaps; a tiny man rowing a boat that starts off-screen, follows the river path and its tangent, ripples, reflection, rowing; responsive | Applied to the **`#projects` screen** (the only scrolling "home" page; Home `#` is one non-scrolling screen). New `src/components/RiverJourney/`: `riverGeometry.js` (centre line built from the real positions of the hero, each image/caption and the footer: S-curves with vertical joints, noise meander, width swell + spreading on bends, then a pass that narrows the water wherever it would come within a gutter of an image/caption; resampled every 4 px; `pointAt`/`lengthAtY` used by the boat), `riverRender.js` (vector painting: ragged banks, deep-blue shading on the outer bank of each bend, pale sheen inside, 28 dashed brush streaks along the current, broken rims, generated grain; cut into 1400 px SVG tiles, each with a reveal mask = fat dashed stroke along the centre line, `pathLength=1`, feathered head), `RiverJourney.jsx` (one rAF loop: reveal front at 80% of the screen, boat at 56% after rowing in from above over the first screen, docks at the river mouth as the footer rises; boat SVG: wooden hull turned to the tangent, upright rower with sculling oar, ripples, speed-based wake, reflection), `RiverJourney.css` (colours as CSS variables, light + dark). `App.jsx`: `<RiverJourney />` on the projects screen. **Layout change:** `ProjectsShowcase.jsx/.css` images now 920×556 (was 1096×662), alternating left/right (`data-side`), artboard 880 tall (was 1010); compact screens: image narrower by a river channel (`riverChannel`), gaps 56/52 (were 44/36). No GSAP (not installed; plain rAF). Backups: `_backup/before-river-journey-2026-12-19/`. Checked in the browser pane at 1024×768, 768×1024, 375×812, light + dark (auto theme near the end): river stays clear of images/captions, boat stays on the water, no console errors, scroll frame time unchanged with the river on/off. Vercel: live (bundle `index-B8YkEEo2.js` has `river-journey`). Not checked: real phones, Safari, very wide screens (>1440), theme-switch smoke over the river |
| River + boat moved to Home (2026-12-19) | "not in projects screen, I want it in the home screen" (the winding river + rowing boat) | **Projects screen back as before the river:** `ProjectsShowcase.jsx/.css` restored from `_backup/before-river-journey-2026-12-19/` (centred 1096×662 images, 1010 artboard); `<RiverJourney />` removed there. **Home (`#`):** `App.jsx` mounts `<RiverJourney />` under the header/headline. `riverGeometry.js`: shared tail split out as `shapeRiver()`; new `measureHome()` (headline's real text-line rects via Range) and `buildHomeRiver()` (Catmull-Rom path). Desktop: in from off the right edge, down the channel right of the headline, across the space under it, out bottom-left. Phones: the headline is almost full width, so the river stays under it (in from the left edge, double bend, out the bottom). `RiverJourney.jsx` is now time-driven (Home doesn't scroll): after `innowaft:entered` the river draws in over 2.6 s, the boat sets off when it is ~45% drawn, rows at 44 px/s (scaled) to off-screen, pauses 2.5 s and loops; reduced motion = drawn river, boat still. Backups: `_backup/before-river-to-home-2026-12-19/`. Checked in the browser pane: 1024×768 (boat rowing, headline clear), 375×812 phone, `#projects` has no river and centred images, no console errors. Live on Vercel production (bundle has `river-journey`). Not checked: dark theme, Safari, real phones, very wide screens |
| Fogged-glass opening + engraved type on Home (2026-12-19) | Pasted brief + "NEW Form STUDIO" image (**composition reference only**, words and metallic texture not used): text centred on screen, editorial serif caps + flowing italic script overlapping, three levels, subtle engraved look in frosted glass, no card/box/extra decoration; text visible on the fog and erased wherever the visitor drags to clear the condensation, revealing the real Home; cold misty glass, no metal | New `src/components/FoggedGlass/` (`FoggedGlass.jsx/.css`), mounted last in the Home branch of `App.jsx` (backup `_backup/before-fogged-glass-2026-12-19/App.jsx`). Fixed layer (z 40: over header, under menu 50): `backdrop-filter` blur/desaturate + cold tint (the Home headline ghosts through), a canvas of frosted speckle + condensation beads, and the words **WE / *Craft* / TOMORROW** (edit `WORDS`) in **Bodoni Moda** caps + **Pinyon Script** (new deps `@fontsource/bodoni-moda`, `@fontsource/pinyon-script`, so the site now has 2 more fonts) with engraved text-shadows. Fog, beads and type share one low-res canvas mask (`destination-out` feathered brush on pointer drag, coalesced events) so the type disappears exactly where wiped. At 55% wiped the rest fades (1.4 s) and the layer unmounts; Enter/Space/Esc clears it for keyboard users. Shows once per page load (not on menu Home ↔ Projects). Dark theme has its own cold-dark tint. Checked in the browser pane: 1024×768 and 375×812, partial wipe reveals crisp Home, auto-clear works, no console errors. Live: Vercel production (live CSS contains `fogged-glass`). Not checked: Safari/iOS real devices, real touch dragging, dark mode on the real dark page |
| Fogged glass restyled to a photo (2026-12-19) | Owner sent a photo of cold condensation on a window (**look reference only, not used as an image**): "fog effect should be like this" | `FoggedGlass.css`: slate-blue glass gradient (light top-left → deep blue-grey bottom), a warm cream light glowing through upper centre-right (3 radial layers), blurred dark shapes behind, backdrop blur 34 px; dark theme has its own darker set. `FoggedGlass.jsx` `paintDrops()`: rewritten to paint dense granular frost straight into ImageData (bright grains, warmer near the light, thickest in a soft diagonal band across the middle, patchy via value noise, thinning at the top/bottom) + scattered larger irregular drops/flakes with lit and shadow rims; fixed a straight-alpha blending bug that made grains dark. Engraved type rim softened for the darker glass. Backup `_backup/before-fog-photo-look-2026-12-19/`. Checked in the browser pane (782×907): look matches the photo, wipe still erases fog + frost + type, repaint ~23 ms. Live: Vercel production. Not checked: dark theme look, phones, Safari |
| No background reveal on Home at all (2026-12-19) | "remove the cursor movement at some time which reveals the background in the home screen only" | The cursor trail was already off on Home (`reveal={false}`), but the **ambient ghost reveals** (brushes that wander and reveal the artwork after ~3 s of mouse stillness, see 504 above) still ran there. `FluidBackground.jsx`: `ambientOn` and the two ambient `wake()` calls now also check `!revealOffRef.current`, so on Home nothing reveals the artwork. List and project pages unchanged. Backup: `_backup/before-home-no-ghost-reveal-2026-12-19/FluidBackground.jsx`. Built OK. Live on Vercel production only (Artifact off). Browser check (2026-12-19, production): inconclusive, because the Home fogged-glass layer covers the artwork and about 10 drags did not clear it (auto-clear needs 55% wiped); the fog wipe itself works. Still not visually confirmed that the still-mouse reveal is gone |
| Bodoni Moda site-wide (2026-12-19) — **REVERTED** | "use it for entire webiste" (the fog screen's font) | Applied, then reverted the same chat at the owner's "revert": all site fonts back to Anton SC / Poppins / Montserrat (`src/` and `index.html` restored from `_backup/before-bodoni-site-wide-2026-12-19/`, `public/fonts/bodoni-moda-latin-400-normal.woff2` removed). Live on Vercel after redeploy. |
| Fogged glass: reveal on release (2026-12-19) | Pasted brief "Reverse Fog Closure" + screenshot: wipe like condensation on cold glass, soft organic edge; on release fog returns from the cleared region's perimeter inward along the drag shape, vapour-like, no opacity fade. Built that first, then the owner said "it closing but it should reveal the background home screen" | `src/components/FoggedGlass/FoggedGlass.jsx` only (CSS untouched). **Final behaviour:** dragging wipes as before; on **release** the clearing spreads **outward from the drag path's shape** (chamfer distance field from the wiped area + two octaves of value noise for an irregular vapour front + a small shimmer along the edge, eased over `REVEAL_MS` 2400 ms) until the whole pane is clear, then the layer is removed and Home stays. Wiping ≥55 % mid-drag and Enter/Space/Esc still fade it as before. The inward "fog returns" version was built and replaced in the same chat (code shape kept: `distanceToFog`, `smoothNoise`). Backup `_backup/before-fog-reverse-closure-2026-12-19/`. Live on Vercel (production bundle checked). Verified in the browser pane on desktop with mouse drags; **not verified:** touch/phone, dark mode, low-end performance (per-frame mask rebuild at 1/4 res). Note: during testing the Home headline showed a serif font, which was another chat's change, not this one. |
| Fogged glass: no drag mark (2026-12-19) | "the space where I have dragged is visible until the fog closes ... the drag mark should not be visible" | `src/components/FoggedGlass/FoggedGlass.jsx` only. Dragging no longer wipes anything (no trail at all); it only records the drag points. On **release** the fog, frost and type clear as a soft irregular vapour blob spreading from the **centre of the drag** (Euclidean distance + the same noise/shimmer front, `REVEAL_MS` 2400 ms) instead of from the drag path's shape; then the layer unmounts. Removed: the 55 %-wiped auto-clear (no longer possible), `CLEAR_AT`, `distanceToFog`. Enter/Space/Esc still clear it. Note: mid-task the whole `src/` was rewritten on disk by something else (another chat?) and wiped the first edit; it was re-applied. Backup `_backup/before-fog-no-drag-mark-2026-12-19/`. Checked in the browser pane (1024×768, scripted pointer drag): no trail while the button is held, blob reveal after release, layer removed, no console errors. Live: Vercel production (Artifact off). Not checked: touch/phone, dark mode |
| 3D relief globe on Home (2026-12-19) | Shared a picture of a white plaster relief globe: "create a 3D object using Three.js and place this at bottom right in home screen" | New `src/components/HomeScreen/ReliefGlobe.jsx/.css`: a Three.js sphere (lazy-loaded `three`) wrapped with the existing `world-relief.webp` (colour + bump map, UV offset/repeat measured so continents land roughly in place), soft top-left light like the reference, slow auto-spin (off for reduced motion), drag to spin with inertia, paused when the tab is hidden, dimmer in dark mode (`theme.mix`). Fixed bottom-right, `clamp(120px, 17vw, 260px)`, fades in once the texture loads. Mounted in `HomeScreen.jsx`. Backup: `_backup/before-relief-globe-2026-12-19/`. Checked in the browser pane at 1024×768 light + dark, no console errors. Live on Vercel production (bundle contains `relief-globe`). Not checked: phones, Safari, the map's exact geographic accuracy (the artwork isn't a true equirectangular map, so far north/south is approximate) |
| Globe rebuilt from NASA data, as in the Figma mockup (2026-12-19) | Pasted a long brief (cut off after section 2) for an exact plaster globe, then a Figma mockup: "i want a 3d globe like this". Owner chose: white-plaster look, large, real NASA elevation map (download OK'd) | **Replaces the small corner globe above.** Data: NASA SRTM/GTOPO30 world elevation (public domain, via Wikimedia Commons) baked by `tools/bake-globe.py` (Pillow/numpy/scipy, run in a scratch venv) into `src/components/HomeScreen/globe-8192.webp` (1.5 MB, desktop) and `globe-4096.webp` (0.5 MB, phones / small GPUs): R = height, G = land mask (ocean = level 12 in the source), B = Voronoi plaster crack lines. `ReliefGlobe.jsx` rewritten: custom shader on a 720×360 sphere (400×200 on phones); land really raised (vertex displacement, `DISPLACE` 2.6 % of radius), per-pixel relief normals, short cast shadows, cracks, paper grain, thin rim; orthographic camera on a full-screen canvas. Placement measured from the mockup: centre at 94 % / 89 % of the screen, radius 43.3 % of the width (`LAYOUT.wide`); portrait screens use `LAYOUT.tall`. Facing longitude 10°E, tilt 0.46 rad, so North America shows on the left, Greenland at the top, Europe on the right and Africa at the bottom right. Light = soft rose plaster, dark = charcoal ocean with silver land. Gentle drift; drag on the globe turns it, then it eases back. `HomeScreen.css`: headline above the canvas (`z-index: 1`, `pointer-events: none`). Not done from the brief: the dark wavy background, glow and contact shadow (the owner chose the plaster look instead; the globe now runs off the screen edge). Checked in the browser pane at 1440×845 light + dark and at 375×812, no console errors. **Gotcha:** the pane's dev server sometimes ran the previous version of the file after an edit, so check the module text before judging a screenshot. Live on Vercel production (bundle contains `globe-8192`). Not checked: real phones, Safari, frame rate on low-end GPUs |
| Remove Home water movement (2026-12-19) | "remove water movement in the home screen" | Hid the boat's animated ripple rings, oar splash and wake in `RiverJourney.css` (river, boat and rower still shown). Backup: `_backup/before-remove-home-water-motion-2026-12-19/`. Live on Vercel (Artifact off). Not verified: visually in a browser; reading "water movement" as these effects is an assumption (the river draw-in and rowing boat still move). |
| Remove Home river (2026-12-19) | "Remove river too" (after the water movement) | Removed `<RiverJourney />` (river + rowing boat) and its import from `App.jsx`; Home is now headline, globe and fogged glass. `src/components/RiverJourney/` files kept but unused. Backup: `_backup/before-remove-home-river-2026-12-19/App.jsx`. Live on Vercel (Artifact off). Not verified: visually in a browser. |
| Remove Home globe (2026-12-20) | "remove globe in the home screen" | Removed `<ReliefGlobe />` and its import from `HomeScreen.jsx`, and the globe-only `z-index`/`pointer-events` on the headline in `HomeScreen.css`. Home is now headline and fogged glass. `ReliefGlobe.jsx/.css`, `globe-*.webp` and `tools/bake-globe.py` kept but unused (no longer in the bundle). Backup: `_backup/before-remove-home-globe-2026-12-20/`. Not deployed to Vercel. |
| Cursor reveal on Home (2026-12-20) | "bring the cursor reveal effect from projects screen to home screen as well" | `App.jsx`: Home's `FluidBackground` no longer has `reveal={false}`, so the cursor trail and live reveal work as on the projects screen. New `ambient` prop in `FluidBackground.jsx` (default `true`); Home passes `ambient={false}` so the still-mouse ghost reveals stay off there, as asked on 2026-12-19. Backup: `_backup/before-home-cursor-reveal-2026-12-20/`. Checked in the browser pane (light, 1211×908): trail reveals the artwork, fades, no ghosts after 10 s still, no console errors. Not checked: dark mode, touch. Not deployed to Vercel. |
| Ghost reveals back on Home (2026-12-20) | "bring goast cursor movement aswell" | **Undoes the 2026-12-19 "No background reveal on Home at all" choice.** `App.jsx`: Home's `FluidBackground` no longer passes `ambient={false}`, so the ghost brushes that wander and reveal the artwork after ~3 s of mouse stillness run on Home too, the same as the projects screen. The `ambient` prop stays in `FluidBackground.jsx` (unused now) to turn them off again. Backup: `_backup/before-home-ghost-reveal-2026-12-20/App.jsx`. Checked in the browser pane (light, 892×1231): with the mouse parked in a corner a ghost reveal appeared under the headline and faded, no console errors. Not checked: dark mode, touch. Not deployed to Vercel. |

---

# PART 3: TRIED AND ROLLED BACK (do not redo unless asked)

- **2026-12-19 · Liquid-chrome first-visit intro + empty Home + loader on menu page changes:** the "Innowaft" wordmark forming from chrome drops (metaball field + WebGL2 chrome shading), an empty Home at `#`, the old home moved to `#projects`, and the loading screen replayed on HOME/PROJECTS menu changes. Built, then reverted by the owner the same chat. Code kept in `_backup/before-revert-chrome-intro-2026-12-19/`.

- Glass-script project names in the **Projects list** (first run) and `GlassTitle.jsx`/`glassField.js`: removed. Glass script remains only for the "next project" name (`GlassScriptTitle.jsx`).
- Full Figma "single project" redesign (WindSong/Manrope/DM Sans/Inter fonts): reverted.
- `EXPERIENCES.svg` as rotating word and as loader wordmark: reverted; loader keeps the 3D Innowaft relief.
- Contact block (email/phone) at the bottom of the next-project screen: removed at the owner's request.
- Liquid transition when pressing **Back**: removed; Back is instant. Opening a project still uses it.
- Smoke exit on the first-visit loading screen (2026-12-19: a 2D noise canvas, then the hero heading's scroll smoke): reverted to the original exit. `smokeExit.js` still exists for the page-change loader.
- Mobile dark-mode "mask only" fix and the first layer-based version: reverted once; the layer-based smoke was asked for again on 2026-12-09 and is now live.
- "WE CRAFT" hero heading in red (2026-12-17): reverted the same minute.
- Project list: scroll-in "wave-in" + project-page scroll wave together (2026-12-17): owner said it
  did not work properly; the wave-in was removed from the list instead (only the scroll wave now).
- "Re-style these three sections like Applications": misunderstanding, reverted. Applications was the one to change.
- Fog forest home opening screen + its liquid cursor (2026-12-19, `FogForest/`): reverted at the owner's request; files kept in `_backup/before-fog-forest-hero-2026-12-19/FogForest-reverted/`.
- Constant "breeze" sway of the Home misty forest (2026-12-19, wind displacement added to `ForestLiquid.jsx` shader, always-on layer): reverted before publishing at the owner's request. Files restored from `_backup/before-fog-breeze-2026-12-19/`.

- 3D macaw flying in and perching on the first "T" of the Home headline (2026-12-19, generated rigged GLB + three.js stage): reverted at the owner's request. Everything kept in `_backup/macaw-reverted-2026-12-19/` (to restore: move `Macaw/` back to `src/components/`, the GLB to `public/models/`, and re-add `<MacawPerch headlineRef={…} />` in `HomeScreen.jsx`).
---

# PART 4: TECHNICAL REFERENCE

## Quick start

Requires **Node.js 20.19+ or 22.12+** (what Vite 8 needs). On this Mac Node is at
`/Users/praveenpb777/.local/node/bin`.

```bash
npm ci          # install exact versions from package-lock.json
npm run dev     # local dev server with hot reload (http://localhost:5173)
npm run build   # production build into dist/
npm run preview # serve the built dist/ locally
npm run lint    # oxlint
npm run narration -- --budget 9800   # render missing tour voice files (needs .env.local key)
```

Do not double-click `index.html`: it is a Vite entry and needs the dev server.

Sub-path or Artifact build: `npx vite build --base=./` (asset URLs use `import.meta.env.BASE_URL`,
so both modes work).

## Pages and routing

A small hash router (`src/router/useRoute.js`) keeps the site a single static page:

| URL | Shows |
| --- | --- |
| `#` (anything else) | Home: header, hero, project showcase, footer |
| `#project/<id>` | That project's page (`<id>` from the `PROJECTS` list) |

Opening a project runs the liquid-glass transition. Back/Forward work, repeat clicks during a
transition are ignored, and the on-page Back button is instant.

## The 18 projects (ids for `#project/<id>`; synced with innowaft.dev 2026-12-19, Planet Animora removed, 4 added: innowaft-orbit, innowaft-relay, morphorelay, planet-animora-companion)

| id | Title | Tags | Live link |
| --- | --- | --- | --- |
| planet-animora | Planet Animora | Gaming, Website | yes |
| sri-venkateswara-sweets | Sri Venkateshwara Sweets | E-Commerce, Website | yes |
| murmur | AudioMeetings Platform | Communication, Web App | no |
| fixnest | Ecohomely | Home Services, Mobile App | Google Play |
| calm-corner | Heed | Wellness, Mobile App | yes |
| stitchbook | Clothing Company Operations Software | Retail, Dashboard | no |
| routeline | Bus Tracking Application | Transport, Mobile App | no |
| nightreel | VStream | Streaming, Website | yes |
| goldledger | Jewellery Company Operations Software | Finance, Dashboard | no |
| forgemart | Technosteer eShop Online Industrial Marketplace | E-Commerce, Website | yes |
| breathewell | ARCA Clinic | Healthcare, Mobile App | Google Play (voice pending) |
| kosh-collect | Jetty Nidhi | Fintech, Mobile App | no (voice pending) |
| studynook | EAMCET Prep App | Education, Mobile App | Google Play (voice pending) |
| branchwise | ECET Prep App | Education, Mobile App | Google Play (voice pending) |
| handyhive | Gig Engine – Service Discovery Platform | Marketplace, Mobile App | no (voice pending) |

The ids are internal placeholders from the original template; the titles are the real names.

## Adding or editing a project

Projects are listed in `PROJECTS` in `src/components/ProjectsShowcase/ProjectsShowcase.jsx`:

```js
{ id: "planet-animora", title: "Planet Animora", tags: ["Gaming", "Website"],
  image: img("PA.webp"), alt: "Planet Animora website", url: "https://planetanimora.com/" },
```

- **`id`**: used in the URL; lowercase with hyphens.
- **`tags`**: `[category, platform]`. The platform (`Website`, `Web App`, `Mobile App`,
  `Dashboard`) decides the page heading and which device mockups are drawn.
- **`image`**: a file in `public/projects/` (WebP recommended).
- **`url`** / **`urlLabel`** (optional): the live link and button text. Without `url`, no
  "Visit live website" button is shown.
- Per-project story and details live in `src/components/ProjectPage/projectDetails.js`; the
  tour's narration is written from it in `src/tour/narration.js` (no invented facts).
- Device mockups are generated by `DeviceMockup.jsx`; replace with real screenshots before launch.

## Project structure

```
public/
  projects/        project cover images (WebP)
  narration/       pre-rendered tour voice (<id>/<n>.mp3) + manifest.json
  sounds/          background music, click tap, transition sound
  fonts/           self-hosted Anton SC
  favicon.svg
src/
  main.jsx         entry: theme, preloader, cursor effects, smooth scroll
  App.jsx          picks home or project page from the route
  router/          hash router + openProject / backToProjects
  transitions/     liquid-glass page transition (View Transitions API + WebGL + SVG filter)
  theme/           light/dark theme, theme switch (smoke), project milestone theme changes
  audio/           music, click sounds, transition sound, sound toggle
  loading/         preloader and entry screen (sound / silent)
  scroll/          smooth scrolling, glideTo() for the tour
  effects/         click blobs (liquid button hover), glass cursor, hero reveal
  layout/          viewport helpers
  tour/            guided tour (controller, UI, narration text, voice manifest reader)
  styles/          liquid button styles, Tailwind entry
  components/
    ProjectsSection/   header, menu, hero text layer, rotating word, Innowaft logo
    ProjectsShowcase/  project list, index, back-to-top, SmokeTitle (WaveInImage/waveGL: unused since 2026-12-17)
    ProjectPage/       project page, scroll wave, smoke reveal, glass-script next title, mockups
    FluidBackground/   WebGL background (fluid on home, ripples on project pages)
    fluid/             fluid and ripple simulations, shared GL helpers
    ParticleCursor/    cursor effect
    SiteFooter/        footer (stacked and centred on phones)
tools/
  generate-narration.mjs         render/cached tour voice (ElevenLabs or OpenAI)
  set-elevenlabs-key(-dialog).sh store the key into .env.local without showing it
  render-facade.py               one-off asset generator
TAILWIND.md        how Tailwind v4 is set up here (tw: prefix, no Preflight)
.vercelignore / .gitignore       keep .env*, node_modules, dist out of deploys
```

## Effects and where to tune them

| Effect | File | Main settings |
| --- | --- | --- |
| Page transition (glass sweep, bottom-right → top-left) | `src/transitions/liquidGlassTransition.js` | `DURATION_FULL` (5000 ms), `LEAD_END` 0.46, `TAIL_START` 0.27, `SETTLE_AT` 0.66, `REFRACT_PX`, `SOUND_GAP` |
| Transition sound | `src/audio/audioManager.js` | `FLOW_VOLUME`, `FLOW_FADE_IN`, `FLOW_FADE_OUT` |
| Loading-screen wordmark reveal (3D relief, partial again since 2026-12-19: `REVEAL_BASE` 0, so only the drifting patch + cursor show it; 1 = whole word always visible) | `index.html` (inline script after `.pl__logo`) | `REVEAL_BASE` 0, `REVEAL_RADIUS` 0.11, `REVEAL_FADE` 1.1 s, drift path `0.38*sin(t*0.37)` / `0.18*sin(t*0.61+1)` |
| Project title + live button smoke reveal | `src/components/ProjectPage/useSmokeReveal.js` | `DURATION`, `MASK_W`, `FRAMES` (96, one sprite strip per element, slid via mask-position); same smoke on all screen sizes; blur desktop only |
| Scroll wave (project hero image and tiles; home list images since 2026-12-17) | `src/components/ProjectPage/useScrollWave.js` | `WAVELENGTH`, `TRAVEL`, `DEPTH`, `SPEED_FULL`; off on touch/<900 px; freezes where scrolling stops |
| Background fluid / ripples | `src/components/fluid/*`, `FluidBackground.jsx` | `RIPPLE_RADIUS`, `RIPPLE_DAMPING`, `REFLECT_GAIN`; pauses while scrolling on touch |
| Loading screen length | `src/loading/preloader.js`, `readiness.js` | `LOAD_DURATION` 3000 ms, `SAFETY_TIMEOUT` 10 s, `ESSENTIAL` task names |
| Theme switch smoke | `src/theme/theme.js` | View Transitions on desktop, layer-based smoke on touch/<900 px |
| Next-project pinned screen | `ProjectPage.css` | pinned height 280vh; hint position `.pp-next__hint` |
| Liquid hover on every button | `src/styles/liquid.css`, `src/effects/clickBlob.js` | add class `liquid-btn` to any new button or link (`theme-toggle` also gives the pill look) |

### Order of events when opening a project

1. The glass flows in from the bottom-right corner and the transition sound starts.
2. Its back edge follows from the same corner, so clearing starts as the screen is filled.
3. The sound fades out `SOUND_GAP` before the title reveal begins.
4. At `SETTLE_AT` the title and the live-site button condense out of the smoke.

## Guided tour (project pages)

Each project page has a floating **Take a guided tour** invitation (bottom centre). Nothing plays
until the visitor clicks it. The tour tells that project's story as **one continuous flow** (no visible stages or chapter
numbers, owner's request 2026-12-11): the narration pieces (hero → overview → challenge →
solution → apps) play back to back, and the page moves smoothly and without stopping through
the matching sections, paced by the narration. It is per
project, **not** one tour across all projects (the owner corrected this on the first day).

| File | What it does |
| --- | --- |
| `src/tour/narration.js` | The story per project, from `projectDetails.js`. Edit here |
| `src/tour/tourController.js` | Timeline: scroll ↔ narration sync, pause on manual scroll, controls |
| `src/tour/GuidedTour.jsx/.css` | Invitation, floating controls (no on-screen captions since 2026-12-11) |
| Tour voice not audible (2026-12-11) | Owner heard no voice on a voiced project | Files, manifest and hashes were fine and narration plays in Chromium (checked on `fixnest`), so the likely cause is a browser blocking `play()` after the Start click's gesture expired (Safari/iOS; the tour fetched and scrolled first). `tourController.js`: `unlockAudio()` now plays a silent clip on two Audio elements synchronously inside the Start click, and those elements are recycled (`recycle`, `pool`) for the narration pieces. Checked in the in-app browser: unlock plays, then chapters 0-2 play in order. Not tested in Safari or on a phone; root cause unconfirmed. Live (Artifact `1796983213-c98a` + Vercel) |
| Next-project name fill, letter by letter (2026-12-11) | On the big script name at the bottom of a project page (e.g. "AudioMeetings Platform" on two lines on phones), the second line started turning red before the first was done; the fill should go letter by letter in reading order | Cause: `GlassScriptTitle.jsx` told the lines apart by a horizontal band, but the script's loops overlap vertically, so tall strokes of line 2 (P swash, l, f) sat in line 1's band and filled early. Now each line is rasterised alone and a per-pixel line-id texture (`uOwn`, unit 1, NEAREST) tells the shader which line owns a pixel. Also tightened the fill front (edge, meniscus, wobble, lower-side bias) so letters fill one after another. Checked at 390x800 on the Sri Venkateshwara Sweets page: at 30% only the first letters of line 1 are red, at 62% line 1 is fully red and line 2 untouched. Live (Artifact `1796983493-838d` + Vercel). Not checked: on a real phone, 3-line names |
| More rainbow edge strokes (2026-12-11) | Make the iridescent rainbow strokes on the background artwork show up more often | `FluidBackground.jsx` tuning only: `RED_TINT_COVERAGE` 0.3 → 0.55 (more of the artwork gets rainbow edges), `RED_TINT_SCALE` 5.0 → 6.5 (more, smaller patches spread around), `RED_EDGE_THRESHOLD` [0.09, 0.16] → [0.07, 0.14] (softer relief edges qualify too). Checked on localhost: visibly more rainbow edges inside the cursor reveal. Live (Artifact `1796984901-68bb` + Vercel). Not checked: dark mode, phone |
| Rainbow strokes lighter (2026-12-11) | The previous change was "too much", make it lighter | `FluidBackground.jsx`: `RED_TINT_STRENGTH` 0.6 → 0.45, `RED_TINT_COVERAGE` 0.55 → 0.42, `RED_TINT_SCALE` 6.5 → 6.0, `RED_EDGE_THRESHOLD` → [0.08, 0.15]. Sits between the original look and the previous change: a bit more frequent than the original, and fainter. Checked on localhost. Live (Artifact `1796985168-c08e` + Vercel). The artifact build also carried another chat's `ProjectPage.css` edit, which was already in the source. Not checked: dark mode, phone |
| Bigger header icons on mobile (2026-12-11) | Make the header icons (theme, menu, sound) a little bigger on mobile only | `src/theme/ThemeToggle.css`: inside the existing `max-width: 899px / max-height: 559px` block, sun/moon/menu icons 16px→20px, sound note/wave 18→22px. Desktop untouched. Built OK; not checked on a real phone. Live (Artifact + Vercel) |
| Home screen: no cursor reveal (2026-12-19) | Remove the background reveal that follows the cursor, on the home screen only | `FluidBackground.jsx`: new prop `reveal` (default `true`); when `false`, `setPointer` returns early, so no trail, live reveal or ripples. `App.jsx`: home renders `<FluidBackground reveal={false} />`. List page and project pages unchanged. Ambient "ghost" reveals (run while the mouse is still) are NOT changed. Built OK; deployed to Vercel only (Artifact not republished, per owner). Not checked in the browser |
| `src/tour/voice.js` | Reads `public/narration/manifest.json` |
| `src/scroll/smoothScroll.js` | `glideTo()` / `cancelGlide()` |
| `tools/generate-narration.mjs` | Renders and caches the voice files |

- **Controls:** "The story of <project>", pause/resume, mute, exit (Esc), one progress line for the whole story. No chapter counter, no previous/next chapter (removed on purpose).
- **Manual scrolling** pauses the tour; *Resume* carries on from the same moment.
- **End:** the page glides on until the next project's name is centred (its red fill not started), then *Replay*, or *Next story*, which opens the next project and continues.
- **Music** steps down during the tour. **Reduced motion:** glides become jumps.
- A chapter plays voice only if its file hash matches the current text; otherwise it plays
  silently on a reading-pace clock (no on-screen captions or chip since 2026-12-11; screen readers still get the text). It never falls back to the browser's built-in voices.
- Keys are read from the environment / `.env.local` only, never committed or sent to the site.

## Sound

- **Background music:** off until "Enter with sound" on the entry screen; toggle in the header.
- **Click taps and transition sound:** always play regardless of the music setting.
- **Transition sound file:** `soundreality-lava-flow-202282.mp3` (first 5.5 s of a 40 s file,
  cut without re-encoding). Confirm the licence of each audio file before launch.

## Browser support and accessibility

- **Page transition:** needs the View Transitions API (current Chrome/Edge, Safari 18+, recent
  Firefox); otherwise the project opens instantly. Touch/narrow screens use the lighter fade.
- **Reduced motion:** transitions, waves and reveals are skipped; transition sound doesn't play.
- **No WebGL:** effects fall back to the plain page.
- **Tested on:** Chromium (browser pane, software rendering and phone emulation) only.

## Browser storage

Display preferences only, never personal data:

| Key | Storage | Value |
| --- | --- | --- |
| `theme` | localStorage | `light` / `dark` |
| `sound` | localStorage | `on` / `off` |
| `innowaft-entry` | sessionStorage | entry-screen choice for this visit |
| `innowaft-return-to` | sessionStorage | where to scroll back to on the project list |

## Tech stack

- **Core:** React 19, Vite 8 (`@vitejs/plugin-react`), oxlint.
- **3D/GL:** Three.js and raw WebGL shaders (fluid, ripple, transition, wave, smoke, hero text).
- **Styling:** Tailwind CSS v4 (prefixed `tw:` classes, no Preflight) alongside plain CSS.
- **Fonts:** Fontsource, SIL Open Font License: Anton SC (headings), Montserrat (titles),
  Poppins (paragraphs).
- **Voice:** ElevenLabs (Multilingual v2, "George"); OpenAI supported by the tool.

---

# PART 5: HOW TO KEEP THIS FILE UP TO DATE

When you finish any task in any chat, in the same turn as publishing:

1. Add a row to the right table in **Part 2** (new date heading if needed): chat title, what was
   asked in the owner's intent (not their typos), what actually changed (file names), whether it
   is live on Artifact and Vercel, and what was **not** verified.
2. If something was undone, add it to **Part 3**. If it changes what the site looks like or
   how it is built, update **1.3**, the relevant Part 4 table, and **1.6** (open items).
3. Never write secrets, tokens, `.env.local` contents, or client personal data here.
4. If two chats edited the same area, say so in the row so the next chat checks the file.

Template:

```
| <chat title> | <what the owner asked> | <what changed, files, live? (Artifact vX / Vercel), not verified: …> |
```
