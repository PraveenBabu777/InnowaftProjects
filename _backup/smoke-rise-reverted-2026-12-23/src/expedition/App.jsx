import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { canRun, FLOW_QUERY, reducedMotion } from "./utils/quality";
import { loadTerrain } from "./utils/terrainData";
import { journey } from "./hooks/journey";
import { smokeTween } from "./hooks/useReveals";
import { clearSmoke } from "../effects/smokeRise";
import { useCameraAnimation } from "./hooks/useCameraAnimation";
import { loadingScreen } from "./components/LoadingScreen/loadingScreen";
import { sections } from "./data/portfolioData";
import Navigation from "./components/Navigation/Navigation";
import PortfolioSections from "./components/PortfolioSections/PortfolioSections";
import HeroBackdrop from "./components/Hero/HeroBackdrop";
import RouteProfile from "./components/UI/RouteProfile";

const sceneModule = () => import("./components/Experience/MountainScene");
const MountainScene = lazy(sceneModule);

export default function App() {
  const [mode, setMode] = useState("loading"); // loading → live, or still (no WebGL)
  const [terrain, setTerrain] = useState(null);
  const [mobile, setMobile] = useState(() => matchMedia(FLOW_QUERY).matches);
  const [active, setActive] = useState(0);
  const scrollHint = useRef(null), script = useRef(null);
  const goTo = useCameraAnimation({ enabled: mode !== "loading", onSection: setActive });

  const giveUp = useCallback((e) => { if (e) console.warn("Expedition: showing the still version.", e); loadingScreen.finish().then(() => setMode("still")); }, []);

  useEffect(() => {
    if (!canRun()) { giveUp(); return undefined; }
    let off = false;
    sceneModule(); // code and terrain download side by side
    loadTerrain().then((t) => !off && setTerrain(t)).catch((e) => !off && giveUp(e));
    return () => { off = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { document.documentElement.dataset.mode = mode; }, [mode]);

  useEffect(() => {
    const q = matchMedia(FLOW_QUERY), on = () => { setMobile(q.matches); journey.cut = true; };
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);

  // first pictures are on screen: open
  const onReady = useCallback(() => {
    loadingScreen.finish().then(() => { setMode((m) => (m === "loading" ? "live" : m)); gsap.to(journey, { fade: 1, duration: 1.8, ease: "power2.out" }); });
  }, []);

  useEffect(() => {
    if (mode === "loading") return undefined;
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    const i = sections.findIndex((s) => `#${s.id}` === location.hash);
    if (i > 0) requestAnimationFrame(() => goTo(i, { instant: true }));
    if (reducedMotion()) { script.current.write(1); return undefined; }
    const letters = [...document.querySelectorAll(".hero-word__letter")];
    const ctx = gsap.context(() => {
      // the mountain is there → U·N·C·O·M·M·O·N rise out of smoke, one just after the other → "Solution’s" is written over it
      const pen = { t: 0 };
      const tl = gsap.timeline({ delay: mode === "live" ? 0.7 : 0.1 });
      letters.forEach((n, i) => tl.add(smokeTween(n, { duration: 1.5, ease: "sine.inOut" }), i * 0.09));
      tl
        .to(pen, { t: 1, duration: 2.8, ease: "none", onUpdate: () => script.current?.write(pen.t) }, 1.25)
        .from(".projects__header .projects__artboard, .route-bar, .scroll-hint", { opacity: 0, duration: 1.2 }, 0.9);
      gsap.to(scrollHint.current.firstChild, { opacity: 0, ease: "none", scrollTrigger: { start: 0, end: () => innerHeight * 0.3, scrub: true } });
    });
    return () => { ctx.revert(); letters.forEach(clearSmoke); };
  }, [mode, goTo]);

  const live = mode !== "loading";
  return (
    <>
      <HeroBackdrop still={mode === "still"} />
      {mode !== "still" && terrain && (
        <Suspense fallback={null}><MountainScene terrain={terrain} mobile={mobile} onReady={onReady} onLost={giveUp} /></Suspense>
      )}
      <Navigation reading={["climb", "toolkit"].includes(sections[active].id)} />
      <PortfolioSections enabled={live} goTo={goTo} script={script} />
      <p className={`scroll-hint${active ? " is-off" : ""}`} ref={scrollHint} aria-hidden="true"><span>Scroll to climb</span></p>
      {terrain && live && <RouteProfile active={active} goTo={goTo} heightAt={terrain.heightAt} />}
    </>
  );
}
