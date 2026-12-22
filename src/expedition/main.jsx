import { createRoot } from "react-dom/client";
import "@fontsource/montserrat/latin-500.css";
import "@fontsource/montserrat/latin-700.css";
import "@fontsource/montserrat/latin-800.css";
import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-500.css";
import "./styles/expedition.css";
import App from "./App";
import { reducedMotion } from "./utils/quality";
import { initExpeditionTheme } from "./theme/expeditionTheme";
import { audioManager } from "../audio/audioManager";

initExpeditionTheme(); // light or dark: tokens and scene light
// music: carries on if it was chosen on the entry screen this session; otherwise off until the toggle is used
let entry = null;
try { entry = sessionStorage.getItem("innowaft-entry"); } catch { /* storage unavailable */ }
if (entry) audioManager.resumeSaved();
else audioManager.setEnabled(false);

if (reducedMotion()) document.documentElement.dataset.motion = "reduce";
history.scrollRestoration = "manual";
createRoot(document.getElementById("root")).render(<App />);
