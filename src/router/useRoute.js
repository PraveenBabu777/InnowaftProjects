import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { pageLoader } from "../loading/pageLoader";
import { siteNav } from "./siteNav";
import { liquidGlassNavigate, liquidGlassTransition } from "../transitions/liquidGlassTransition";

/* Tiny hash router, three screens: "#project/<id>" a project's page, "#projects" the
   projects screen (hero + project list + footer), anything else the Home screen (opens
   after the sound choice). Plain hashes keep it working on any static host. */
const read = () => {
  const m = /^#project\/([\w-]+)/.exec(window.location.hash || "");
  return m ? m[1] : null;
};

const readPage = () => {
  const h = window.location.hash || "";
  if (/^#project\//.test(h)) return "project";
  return /^#projects\b/.test(h) ? "projects" : "home";
};

/** "home" | "projects" | "project" */
export function usePage() {
  const [page, setPage] = useState(readPage);
  useEffect(() => {
    const on = () => setPage(readPage());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return page;
}

export function useProjectRoute() {
  const [id, setId] = useState(read);
  useEffect(() => {
    const on = () => setId(read());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return id;
}

/** Open a project's page (top of the page), through the liquid-glass transition
    (liquidGlassTransition.js). Clicks during a running transition are ignored. */
export function openProject(id) {
  if (read() === id) return;
  liquidGlassNavigate(`#project/${id}`);
}

/** Switch screen ("" = Home, "#projects" = projects list) through the liquid-glass
    transition (falls back to an instant switch while another transition is running).
    `instant` skips the transition and switches at once. */
function goTo(hash, instant = false) {
  const url = window.location.pathname + window.location.search + hash;
  const run = () =>
    flushSync(() => {
      history.pushState(null, "", url);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
  if (instant || !liquidGlassTransition(run)) run();
}
const goHome = (instant = false) => goTo("", instant);

/** Open the Home screen / the projects screen (menu, header logo): through the LOADING
    screen (pageLoader.js: the same one as the first visit), not the liquid-glass transition. */
function viaLoader(hash) {
  const url = window.location.pathname + window.location.search + hash;
  if (window.location.hash === hash || (!hash && !window.location.hash)) return; // already there
  const run = () =>
    flushSync(() => {
      history.pushState(null, "", url);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      window.scrollTo(0, 0);
    });
  pageLoader(run) || run();
}
export function showHome() {
  viaLoader("");
}
export function showProjects() {
  viaLoader("#projects");
}
Object.assign(siteNav, { usePage, showHome, showProjects }); // for the shared header and menu

/** Back to the projects list, scrolled to the given project's section (if any).
    Instant: no liquid-glass transition. */
export function backToProjects(number) {
  if (number) sessionStorage.setItem("innowaft-return-to", `project-${number}`);
  goTo("#projects", true);
}

/** True while a project page is open. */
export function isProjectRoute() {
  return read() !== null;
}

/** Leave a project page for the home page; `then` runs once the home page has rendered. */
export function leaveProject(then) {
  goHome();
  if (then) requestAnimationFrame(() => requestAnimationFrame(then));
}
