import { useEffect } from "react";
import FluidBackground from "./components/FluidBackground/FluidBackground";
import architecturalBg from "./components/FluidBackground/world-relief.webp"; // sculpted monochrome world-map relief (supplied texture, 2× upscaled)
import ProjectsSection from "./components/ProjectsSection/ProjectsSection";
import ProjectsShowcase from "./components/ProjectsShowcase/ProjectsShowcase";
import SiteFooter from "./components/SiteFooter/SiteFooter";
import ProjectPage from "./components/ProjectPage/ProjectPage";
import SiteHeader from "./components/ProjectsSection/SiteHeader";
import { usePage, useProjectRoute } from "./router/useRoute";

export default function App({ onMounted }) {
  useEffect(() => onMounted?.(), [onMounted]);
  const page = usePage(); // "home" | "projects" | "project"
  const projectId = useProjectRoute(); // "#project/<id>" → that project's page
  // back on the projects page: return to the project the visitor came from
  useEffect(() => {
    if (page !== "projects") return;
    const to = sessionStorage.getItem("innowaft-return-to");
    if (!to) return;
    sessionStorage.removeItem("innowaft-return-to");
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(to)?.scrollIntoView({ block: "center" })));
  }, [page]);
  if (page === "project" && projectId) {
    return (
      <>
        {/* project pages: no artwork reveal, only the fluid as a liquid reflection */}
        <FluidBackground src={architecturalBg} fluidOnly />
        <ProjectPage id={projectId} />
      </>
    );
  }
  if (page === "home") {
    return (
      <>
        {/* Home: empty for now (owner, 2026-12-19): background + header + menu only */}
        <FluidBackground src={architecturalBg} />
        <main className="home-page" aria-label="Home">
          <SiteHeader />
        </main>
      </>
    );
  }
  return (
    <>
      {/* artwork, always visible, with fluid displacement around the cursor */}
      <FluidBackground src={architecturalBg} />
      {/* website UI */}
      <ProjectsSection />
      {/* second section: featured projects */}
      <ProjectsShowcase />
      {/* footer: contact details + image, rising out of the page as smoke */}
      <SiteFooter />
    </>
  );
}
