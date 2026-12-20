import { useViewport } from "../../layout/viewport";
import "./HomeScreen.css";

/* Home screen (Figma "Projects Section" frame, 1440 x 845): the screen that opens after the
   loading and sound-choice screens. A huge grey "UN COMMON." with the red script "Design's"
   laid over it, and the tagline at the bottom left. The shared header (logo, music, theme,
   menu) is rendered by App. The project list is a separate screen (#projects), opened from
   the menu. Every size below is the Figma pixel value times --s (viewport width / 1440). */
export default function HomeScreen() {
  const vp = useViewport();
  const s = Math.min(vp.w / 1440, vp.h / 760); // fits any viewport, wide or short
  return (
    <main className="home-screen" style={{ height: vp.h, "--s": s }}>
      <div className="home-screen__stage">
        <h1 className="home-screen__headline" aria-label="Uncommon Design’s.">
          <span className="home-screen__un" aria-hidden="true">UN</span>
          <span className="home-screen__common" aria-hidden="true">
            COMMON<span className="home-screen__dot">.</span>
          </span>
          <span className="home-screen__script" aria-hidden="true">Design’s</span>
        </h1>
      </div>
      <p className="home-screen__tagline">
        We imagine, design and engineer digital experiences that move businesses beyond the ordinary.
      </p>
    </main>
  );
}
