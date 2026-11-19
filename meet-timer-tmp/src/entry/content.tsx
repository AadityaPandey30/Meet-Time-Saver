import { OverlayApp } from '../overlay/OverlayApp'
import { mountInShadowRoot } from './mountShadowRoot'

/**
 * Content script. Google Meet is a single-page app, so the overlay is mounted a
 * single time and allowed to survive in-call navigations. A MutationObserver
 * only re-mounts if Meet removes our host node (e.g. on a full re-render).
 */

let mounted: { host: HTMLElement; unmount: () => void } | null = null
let hidden = false

function ensureMounted() {
  if (mounted && document.contains(mounted.host)) return
  const existing = document.getElementById('meettime-root')
  if (existing) return
  mounted = mountInShadowRoot(document.body, () => <OverlayApp />)
}

function start() {
  ensureMounted()

  const observer = new MutationObserver(() => {
    if (hidden) return
    if (!document.getElementById('meettime-root')) ensureMounted()
  })
  observer.observe(document.body, { childList: true })
}

chrome.runtime.onMessage.addListener((message: { type?: string }) => {
  if (message?.type === 'TOGGLE_OVERLAY') {
    hidden = !hidden
    if (!hidden) ensureMounted()
    else mounted?.unmount()
  }
  if (message?.type === 'SHOW_OVERLAY') {
    hidden = false
    ensureMounted()
  }
})

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start, { once: true })
} else {
  start()
}
