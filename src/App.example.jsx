import { useEffect } from "react";
import FluidBackground from "./components/FluidBackground/FluidBackground";
import architecturalBg from "./components/FluidBackground/plaster-relief.webp"; // sculpted plaster relief (supplied texture)
import ProjectsSection from "./components/ProjectsSection/ProjectsSection";
import ProjectsShowcase from "./components/ProjectsShowcase/ProjectsShowcase";

export default function App({ onMounted }) {
  useEffect(() => onMounted?.(), [onMounted]);
  return (
    <>
      {/* artwork, always visible, with fluid displacement around the cursor */}
      <FluidBackground src={architecturalBg} />
      {/* website UI */}
      <ProjectsSection />
      {/* second section: featured projects */}
      <ProjectsShowcase />
    </>
  );
}
