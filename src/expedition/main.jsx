import { createRoot } from "react-dom/client";
import "@fontsource-variable/archivo/wdth.css";
import "./styles/expedition.css";
import App from "./App";
import { reducedMotion } from "./utils/quality";

if (reducedMotion()) document.documentElement.dataset.motion = "reduce";
history.scrollRestoration = "manual";
createRoot(document.getElementById("root")).render(<App />);
