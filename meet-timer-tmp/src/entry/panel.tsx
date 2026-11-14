import { PanelApp } from '../sidebar/PanelApp'
import { mountInShadowRoot } from './mountShadowRoot'

// Side panel document: no Google Meet styles to isolate against, but the same
// shadow-root path keeps one rendering story for both surfaces.
mountInShadowRoot(document.body, () => <PanelApp />, { position: 'document' })
document.body.style.margin = '0'
