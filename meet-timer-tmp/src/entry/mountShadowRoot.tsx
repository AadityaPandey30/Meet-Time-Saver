import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import cssText from '../styles/index.css?inline'

export const HOST_ID = 'meettime-root'

/**
 * Mounts React inside a closed-ish shadow root so Google Meet's global styles
 * cannot reach our UI and ours cannot leak into the call. `all: initial` in the
 * stylesheet resets inherited properties at the shadow boundary.
 */
export function mountInShadowRoot(
  container: HTMLElement,
  render: () => React.ReactNode,
  options: { position?: 'overlay' | 'document' } = {},
) {
  const host = document.createElement('div')
  host.id = HOST_ID
  if (options.position === 'document') {
    host.style.cssText = 'display:block;width:100%;height:100%;'
  } else {
    host.style.cssText = 'all:initial;position:fixed;inset:0;width:0;height:0;z-index:2147483000;'
  }

  const shadow = host.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = cssText
  shadow.appendChild(style)

  const mountPoint = document.createElement('div')
  shadow.appendChild(mountPoint)
  container.appendChild(host)

  createRoot(mountPoint).render(<StrictMode>{render()}</StrictMode>)
  return { host, shadow, unmount: () => host.remove() }
}
