import { createRoot } from "react-dom/client";
import "@fontsource-variable/archivo/wdth.css";
import "./styles/expedition.css";
import App from "./App";
import { reducedMotion } from "./utils/quality";
import { initTheme } from "../theme/theme";
import { audioManager } from "../audio/audioManager";

initTheme(); // the visitor's light / dark choice, for the shared site header
// music: carries on if it was chosen on the entry screen this session; otherwise off until the toggle is used
let entry = null;
try { entry = sessionStorage.getItem("innowaft-entry"); } catch { /* storage unavailable */ }
if (entry) audioManager.resumeSaved();
else audioManager.setEnabled(false);

if (reducedMotion()) document.documentElement.dataset.motion = "reduce";
history.scrollRestoration = "manual";
createRoot(document.getElementById("root")).render(<App />);
