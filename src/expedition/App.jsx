import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { canRun, FLOW_QUERY, reducedMotion } from "./utils/quality";
import { loadTerrain } from "./utils/terrainData";
import { journey } from "./hooks/journey";
import { useCameraAnimation } from "./hooks/useCameraAnimation";
import { loadingScreen } from "./components/LoadingScreen/loadingScreen";
import { sections } from "./data/portfolioData";
import Navigation from "./components/Navigation/Navigation";
import PortfolioSections from "./components/PortfolioSections/PortfolioSections";
import RouteProfile from "./components/UI/RouteProfile";

const sceneModule = () => import("./components/Experience/MountainScene");
const MountainScene = lazy(sceneModule);

export default function App() {
  const [mode, setMode] = useState(() => (canRun() ? "loading" : "still")); // loading → live, or still (no WebGL)
  const [terrain, setTerrain] = useState(null);
  const [mobile, setMobile] = useState(() => matchMedia(FLOW_QUERY).matches);
  const [active, setActive] = useState(0);
  const scrollHint = useRef(null);
  const goTo = useCameraAnimation({ enabled: mode !== "loading", onSection: setActive });

  const giveUp = useCallback((e) => { if (e) console.warn("Expedition: showing the still version.", e); loadingScreen.remove(); setMode("still"); }, []);

  useEffect(() => {
    if (mode !== "loading") return undefined;
    let off = false;
    sceneModule(); // code and terrain download side by side
    loadTerrain((p) => loadingScreen.progress(p * 0.92)).then((t) => !off && setTerrain(t)).catch((e) => !off && giveUp(e));
    return () => { off = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { document.documentElement.dataset.mode = mode; if (mode === "still") loadingScreen.remove(); }, [mode]);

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
    if (reducedMotion()) return undefined;
    const ctx = gsap.context(() => {
      gsap.timeline({ delay: mode === "live" ? 0.7 : 0.1 })
        .from(".hero__line", { yPercent: 115, duration: 1.5, stagger: 0.14, ease: "expo.out" })
        .from(".hero__fade", { opacity: 0, y: 26, duration: 1.1, stagger: 0.12, ease: "power3.out" }, 0.5)
        .from(".projects__header .projects__artboard, .route-bar, .scroll-hint", { opacity: 0, duration: 1.2 }, 0.9);
      gsap.to(scrollHint.current.firstChild, { opacity: 0, ease: "none", scrollTrigger: { start: 0, end: () => innerHeight * 0.3, scrub: true } });
    });
    return () => ctx.revert();
  }, [mode, goTo]);

  const live = mode !== "loading";
  return (
    <>
      {mode !== "still" && terrain && (
        <Suspense fallback={null}><MountainScene terrain={terrain} mobile={mobile} onReady={onReady} onLost={giveUp} /></Suspense>
      )}
      <Navigation reading={["climb", "toolkit"].includes(sections[active].id)} />
      <PortfolioSections enabled={live} goTo={goTo} />
      <p className={`scroll-hint${active ? " is-off" : ""}`} ref={scrollHint} aria-hidden="true"><span>Scroll to climb</span></p>
      {terrain && live && <RouteProfile active={active} goTo={goTo} heightAt={terrain.heightAt} />}
    </>
  );
}
