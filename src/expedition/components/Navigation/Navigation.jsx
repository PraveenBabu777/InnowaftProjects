import "@fontsource/anton-sc/400.css";
import "@fontsource/poppins/latin-500-italic.css";
import "../../../theme/theme.css";
import "../../../styles/liquid.css";
import SiteHeader from "../../../components/ProjectsSection/SiteHeader";

/* The Innowaft site's own header and menu (shared code), over a soft shade that keeps it
   readable. The sections of this page are reached from the route bar at the bottom. */
export default function Navigation({ reading }) {
  return (
    <>
      <div className={`nav-shade${reading ? " is-on" : ""}`} aria-hidden="true" />
      <SiteHeader />
    </>
  );
}
