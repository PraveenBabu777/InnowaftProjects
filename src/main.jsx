import "./styles/tailwind.css"; // Tailwind CSS v4 (no reset; utilities for new work)
import "@fontsource/anton-sc/400.css";
import "@fontsource/poppins/latin-500-italic.css"; // italic labels and tags
import "@fontsource/poppins/latin-600-italic.css"; // projects copy (heavy italic; was DM Sans italic 900)
import "@fontsource/montserrat/500.css"; // project overview text (Montserrat Medium)
import "@fontsource/montserrat/700.css"; // project titles (Montserrat Bold)
import "@fontsource/montserrat/800.css"; // rotating hero word (Montserrat ExtraBold)
import "@fontsource/dm-sans/latin-500-italic.css"; // home hero tagline
import "@fontsource/montserrat/900.css"; // V3 hero heading (Montserrat Black)
import "@fontsource/poppins/latin-400.css"; // footer labels (Latin only: all the footer needs)
import "@fontsource/poppins/latin-500.css"; // footer text + links
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './theme/theme.css'
import './index.css'
import './styles/liquid.css'
import { initTheme } from './theme/theme'
import { initSmoothScroll } from './scroll/smoothScroll'
import { initPreloader } from './loading/preloader'
import { initClickBlobs } from './effects/clickBlob'
import { initGlassCursor } from './effects/glassCursor'
import { initHeroReveal } from './effects/heroReveal'
import { initKoiCursor } from './effects/koiCursor'
import App from './App.jsx'

initHeroReveal() // before the preloader: it may announce the entry at once
const preloader = initPreloader()
initTheme()
initClickBlobs()
initGlassCursor()
initKoiCursor() // sculpted 3D koi that surfaces on mouse movement and dives when the mouse rests
initSmoothScroll()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App onMounted={preloader.appMounted} />
  </StrictMode>,
)
