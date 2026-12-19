import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { liquidGlassNavigate, liquidGlassTransition } from "../transitions/liquidGlassTransition";
import { pageLoader } from "../loading/pageLoader";

/* Tiny hash router (plain hashes keep it working on any static host):
 *   ""  or "#home"      → Home (empty for now: header + menu only; owner, 2026-12-19)
 *   "#projects"         → the projects page (hero + projects + footer; was the home page)
 *   "#project/<id>"     → that project's page
 * Menu page changes (Home ↔ Projects) play the loading screen (pageLoader.js);
 * opening a project keeps the liquid-glass transition. */
const readProject = () => {
  const m = /^#project\/([\w-]+)/.exec(window.location.hash || "");
  return m ? m[1] : null;
};
const readPage = () => {
  if (readProject()) return "project";
  return /^#projects\b/.test(window.location.hash || "") ? "projects" : "home";
};

function useHash(read) {
  const [v, setV] = useState(read);
  useEffect(() => {
    const on = () => setV(read());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, [read]);
  return v;
}

/** "home" | "projects" | "project" */
export const usePage = () => useHash(readPage);
export const useProjectRoute = () => useHash(readProject);
export const currentPage = readPage;

const PROJECTS_URL = () => window.location.pathname + window.location.search + "#projects";
const HOME_URL = () => window.location.pathname + window.location.search;

function switchTo(url) {
  flushSync(() => {
    history.pushState(null, "", url);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

/** Open a project's page (top of the page), through the liquid-glass transition
    (liquidGlassTransition.js). Clicks during a running transition are ignored. */
export function openProject(id) {
  if (readProject() === id) return;
  liquidGlassNavigate(`#project/${id}`);
}

/** Menu / logo navigation between pages: the loading screen covers the switch.
    `page` is "home" or "projects"; `then` runs once the new page has rendered (under the loader). */
export function goToPage(page, then) {
  if (readPage() === page) return false;
  const url = page === "projects" ? PROJECTS_URL() : HOME_URL();
  return pageLoader(() => {
    switchTo(url);
    window.scrollTo(0, 0);
    if (then) requestAnimationFrame(() => requestAnimationFrame(then));
  });
}

/** Back to the projects list, scrolled to the given project's section (if any).
    Instant: no transition (project page "Back" button). */
export function backToProjects(number) {
  if (number) sessionStorage.setItem("innowaft-return-to", `project-${number}`);
  switchTo(PROJECTS_URL());
}

/** True while a project page is open. */
export function isProjectRoute() {
  return readProject() !== null;
}

/** Leave a project page for the projects page (liquid-glass); `then` runs once it has rendered. */
export function leaveProject(then) {
  const run = () => switchTo(PROJECTS_URL());
  if (!liquidGlassTransition(run)) run();
  if (then) requestAnimationFrame(() => requestAnimationFrame(then));
}
