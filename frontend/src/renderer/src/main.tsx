import '@fontsource-variable/manrope'                        // the main text font (bundled with the app)
import '@fontsource-variable/outfit'                         // the font for big headlines and temperatures
import './assets/main.css'                                   // global styles

import { StrictMode } from 'react'                           // React's checking mode
import { createRoot } from 'react-dom/client'                // draws React into the page

// The widget window loads this same page with "#widget" on the end.
const isWidget = window.location.hash === '#widget'

// Load only the code the window needs, so the widget never loads the globe.
async function start(): Promise<void> {
  const Screen = isWidget
    ? (await import('./features/widget/MiniWidget')).default // small widget
    : (await import('./App')).default                        // full app
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Screen />
    </StrictMode>
  )
}

void start() // run it (the "void" says we do not wait for the result)