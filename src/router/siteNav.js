/* What the site header and menu use to move between screens. The Innowaft app fills this in
   (useRoute.js: hash routes, through the loading screen). On a page outside that app
   (the Himalayan page, /expedition/) these defaults stay: plain links back to the site. */
const base = import.meta.env.BASE_URL;
export const siteNav = {
  usePage: () => "home2", // the menu tab marked as current
  showHome: () => window.location.assign(base),
  showProjects: () => window.location.assign(`${base}#projects`),
};
