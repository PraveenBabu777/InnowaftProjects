import { useViewport } from "../../layout/viewport";
import ReliefGlobe from "./ReliefGlobe";
import "./HomeScreen.css";

/* Home screen (Figma "Projects Section" frame): the screen that opens after the loading
   and sound-choice screens. One full-screen view with the centred headline; the shared
   header (logo, music, theme, menu) is rendered by App. The project list is a separate
   screen (#projects), opened from the menu. */
const TAG_W = 916; // headline width on the 1440 artboard

export default function HomeScreen() {
  const vp = useViewport();
  const s = Math.min(1, vp.compact ? (vp.w - 40) / TAG_W : vp.w / 1440);
  return (
    <main className="home-screen" style={{ height: vp.h }}>
      <h1 className="home-screen__headline" style={{ width: TAG_W * s, fontSize: 100 * s }}>
        Tomorrow Starts With What We Build Today.
      </h1>
      {/* 3D plaster globe, large, bottom-right, running off the edges (Figma mockup) */}
      <ReliefGlobe />
    </main>
  );
}
