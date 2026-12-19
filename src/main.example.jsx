import "@fontsource/anton-sc/400.css";
import "@fontsource/poppins/latin-500-italic.css";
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
import App from './App.jsx'

initHeroReveal() // before the preloader: it may announce the entry at once
const preloader = initPreloader()
initTheme()
initClickBlobs()
initGlassCursor()
initSmoothScroll()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App onMounted={preloader.appMounted} />
  </StrictMode>,
)
