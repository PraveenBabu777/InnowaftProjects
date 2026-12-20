import { useRef } from "react";
import { useViewport } from "../../layout/viewport";
import BronzeHeadline from "./BronzeHeadline";
import "./HomeScreen.css";

/* Home screen (Figma "Projects Section" frame): the screen that opens after the loading
   and sound-choice screens. One full-screen view with the centred headline; the shared
   header (logo, music, theme, menu) is rendered by App. The project list is a separate
   screen (#projects), opened from the menu. */
const TAG_W = 916; // headline width on the 1440 artboard

export default function HomeScreen() {
  const vp = useViewport();
  const headlineRef = useRef(null);
  const s = Math.min(1, vp.compact ? (vp.w - 40) / TAG_W : vp.w / 1440);
  return (
    <main className="home-screen" style={{ height: vp.h }}>
      <h1 ref={headlineRef} className="home-screen__headline" style={{ width: TAG_W * s, fontSize: 100 * s }}>
        Tomorrow Starts With What We Build Today.
        {/* the same letters as 3D bronze (Three.js), laid over this text */}
        <BronzeHeadline targetRef={headlineRef} />
      </h1>
    </main>
  );
}
