/* Automatic Light / Dark switch every five projects — scrubbed by the scroll.
 *
 * The page alternates theme by group of five projects: 01–05 in the theme the visitor
 * starts in, 06–10 in the other one, 11–15 back again, and so on. Between two groups
 * there is a transition zone: while the group's fifth project scrolls out (its bottom
 * edge travelling from ZONE_START to ZONE_END of the screen height), the toggle's smoke
 * covers the screen in step with the scroll — half way through the zone, half covered;
 * stop scrolling and it stops; scroll back and it recedes. At the end of the zone the
 * new theme is committed. A boundary needs a project after it: a short last group (or
 * the very last project) never adds a switch.
 *
 * It reuses what exists: the smoke and both themes are the toggle's (theme.js →
 * scrubTheme, the same mask the hover preview and the switch use), the positions come
 * from the project index's existing scroll measurement (ProjectIndex.jsx calls
 * updateProjectMilestones), and there is no new theme state — only the theme of the
 * first group ("base").
 *
 * - The manual toggle always wins: choosing a theme makes it the theme of the group the
 *   visitor is in (or heading into, past the middle of a zone), the alternation carries
 *   on from there, and a zone the visitor is standing in is left alone until they leave it.
 * - Jumps that skip a zone entirely (e.g. a reload deep in the page) get the toggle's
 *   regular smoke transition instead, so the theme always matches the group.
 * - Automatic switches are not saved; the visitor's own choice stays the saved one.
 */
import { theme, themePreview, setTheme, scrubTheme, settleScrub, themeSwitching, onThemeChange } from "./theme";
import { isLoading } from "../loading/readiness";

const GROUP = 5; // projects per theme
const ZONE_START = 0.85; // the smoke starts when the 5th project's bottom is at 85% of the screen…
const ZONE_END = 0.15; // …and covers everything when it reaches 15% (≈ 0.7 screens of scrolling)

const other = (t) => (t === "dark" ? "light" : "dark");

let base = null; // theme of the first group (01–05)
let zones = []; // progress 0 … 1 through each zone (0 = before, 1 = past)
let self = false; // true while this module itself changes the theme
let autoTarget = null; // a jump-correction transition of ours is running toward this theme
let frozenZone = -1; // zone left alone after a manual change made inside it
let timer = 0;
let manualUntil = 0; // the visitor just clicked the toggle (set by ThemeToggle)

/** Called by the toggle on a real click: only then is the next theme change a manual choice. */
export function markManualThemeChoice() {
  manualUntil = themeSwitching() ? 0 : performance.now() + 6000; // (a click's own switch is ~2 s)
}

const themeOf = (g) => (g % 2 ? other(base) : base);
const reduce = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function init() {
  if (base) return;
  base = theme.current; // whatever the visitor starts in is the theme of 01–05
  onThemeChange((t, kind) => {
    if (kind === "preview" || self) return; // our own scrub / commit, or the toggle's hover preview
    if (themeSwitching()) return; // a switch is still animating: judged when it has finished
    if (autoTarget) {
      if (theme.current === autoTarget) return void (autoTarget = null); // our own transition, done
      autoTarget = null;
    }
    // only a real click on the toggle re-bases the pattern; any other change event (a transition
    // ending, a layer redraw…) must never move it, or the theme would flip later on its own
    if (performance.now() > manualUntil) return;
    manualUntil = 0;
    adoptManual();
  });
}

// the visitor chose a theme: it becomes the theme of the group they are in (or heading into)
function adoptManual() {
  const active = zones.findIndex((z) => z > 0 && z < 1);
  const g = zones.filter((z) => z >= 1).length + (active >= 0 && zones[active] >= 0.5 ? 1 : 0);
  base = g % 2 ? other(theme.current) : theme.current;
  frozenZone = active; // don't pull the smoke over their choice while they stand in the zone
}

function apply() {
  timer = 0;
  if (!base || themeSwitching()) {
    if (base) timer = setTimeout(apply, 150); // a toggle switch is running: look again after it
    return;
  }
  const active = zones.findIndex((z) => z > 0 && z < 1);
  if (frozenZone >= 0 && active === frozenZone) return; // still where the manual choice was made
  frozenZone = -1;

  self = true;
  try {
    if (active >= 0 && !reduce() && !isLoading()) {
      // inside a zone: the smoke follows the scroll
      const before = themeOf(active), after = themeOf(active + 1), z = zones[active];
      if (theme.current === before) scrubTheme(after, z);
      else scrubTheme(before, 1 - z); // came back from below: the earlier theme smokes back in
      return;
    }
    const g = zones.filter((z) => z >= (reduce() ? 0.5 : 1)).length;
    const want = themeOf(g);
    if (theme.current === want) {
      scrubTheme(null, 0); // outside every zone and in step: no smoke left over
      return;
    }
    if (themePreview.on && themePreview.target === want) {
      scrubTheme(want, 1); // the scroll left the zone at its far end: finish this same smoke
      return;
    }
    // a zone was skipped (jump, reload deep in the page): the toggle's own transition
    autoTarget = want;
    if (isLoading() || reduce()) setTheme(want, { save: false });
    else setTheme(want, { save: false, origin: { x: window.innerWidth, y: 0 } });
    if (theme.current === want && !themeSwitching()) autoTarget = null; // (applied at once)
  } finally {
    self = false;
  }
}

/**
 * Called by the project index on every scroll / resize measurement, with each project
 * section's bottom edge (viewport px, in page order) and the viewport height.
 */
export function updateProjectMilestones(bottoms, vh) {
  init();
  const next = [];
  for (let k = GROUP; k < bottoms.length; k += GROUP) {
    const b = bottoms[k - 1];
    next.push(b == null ? 0 : Math.min(1, Math.max(0, (vh * ZONE_START - b) / (vh * (ZONE_START - ZONE_END)))));
  }
  zones = next;
  if (!timer) apply();
}

/**
 * Called by the project index when it unmounts (a project page opened, etc.): no more
 * scroll measurements will come, so a smoke left part-way through a zone is settled
 * (theme.js → settleScrub) rather than staying stuck over the next page.
 */
export function leaveProjectMilestones() {
  clearTimeout(timer);
  timer = 0;
  zones = [];
  frozenZone = -1;
  self = true;
  try {
    settleScrub();
  } finally {
    self = false;
  }
}
