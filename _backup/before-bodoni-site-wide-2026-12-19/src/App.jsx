import { useEffect } from "react";
import FluidBackground from "./components/FluidBackground/FluidBackground";
import architecturalBg from "./components/FluidBackground/world-relief.webp"; // sculpted monochrome world-map relief (supplied texture, 2× upscaled)
import HomeScreen from "./components/HomeScreen/HomeScreen";
import ProjectsSection from "./components/ProjectsSection/ProjectsSection";
import ProjectsShowcase from "./components/ProjectsShowcase/ProjectsShowcase";
import SiteFooter from "./components/SiteFooter/SiteFooter";
import RiverJourney from "./components/RiverJourney/RiverJourney";
import FoggedGlass from "./components/FoggedGlass/FoggedGlass";
import ProjectPage from "./components/ProjectPage/ProjectPage";
import SiteHeader from "./components/ProjectsSection/SiteHeader";
import { useProjectRoute, usePage } from "./router/useRoute";

export default function App({ onMounted }) {
  useEffect(() => onMounted?.(), [onMounted]);
  const page = usePage();
  const projectId = useProjectRoute(); // "#project/<id>" → that project's page
  // back on the list: return to the project the visitor came from
  useEffect(() => {
    if (projectId) return;
    const to = sessionStorage.getItem("innowaft-return-to");
    if (!to) return;
    sessionStorage.removeItem("innowaft-return-to");
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(to)?.scrollIntoView({ block: "center" })));
  }, [projectId, page]);
  if (projectId) {
    return (
      <>
        {/* project pages: no artwork reveal, only the fluid as a liquid reflection */}
        <FluidBackground src={architecturalBg} fluidOnly />
        <ProjectPage id={projectId} />
      </>
    );
  }
  if (page === "home") {
    // Home screen: header + the opening headline over the same artwork background
    return (
      <>
        {/* home: no cursor reveal on the artwork */}
        <FluidBackground src={architecturalBg} reveal={false} />
        {/* the winding river + rowing boat, around and under the headline */}
        <RiverJourney />
        <SiteHeader />
        <HomeScreen />
        {/* condensation-covered glass with engraved type; drag to wipe it away */}
        <FoggedGlass />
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
