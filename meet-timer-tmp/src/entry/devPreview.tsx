import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../styles/index.css'
import { OverlayApp } from '../overlay/OverlayApp'
import { PanelApp } from '../sidebar/PanelApp'

// Dev harness: `npm run dev` previews either surface without loading the extension.
const surface = new URLSearchParams(location.search).get('surface') ?? 'overlay'

createRoot(document.getElementById('root')!).render(
  <StrictMode>{surface === 'panel' ? <PanelApp /> : <OverlayApp />}</StrictMode>,
)
