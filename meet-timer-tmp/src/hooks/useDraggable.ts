import { useCallback, useEffect, useRef, useState } from 'react'

interface Position {
  x: number
  y: number
}

const STORAGE_KEY = 'meettime.overlay.position'
const EDGE = 12

function clampToViewport(pos: Position, width: number, height: number): Position {
  const maxX = Math.max(EDGE, window.innerWidth - width - EDGE)
  const maxY = Math.max(EDGE, window.innerHeight - height - EDGE)
  return {
    x: Math.min(Math.max(EDGE, pos.x), maxX),
    y: Math.min(Math.max(EDGE, pos.y), maxY),
  }
}

function readStored(): Position | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Position>
    if (typeof parsed.x !== 'number' || typeof parsed.y !== 'number') return null
    return { x: parsed.x, y: parsed.y }
  } catch {
    return null
  }
}

/**
 * Pointer-based drag with a movement threshold so a click on the handle never
 * counts as a drag. Position is persisted so the widget stays where the user
 * parked it across Meet reloads.
 */
export function useDraggable(width: number, height: number, enabled = true) {
  const [position, setPosition] = useState<Position>(() => {
    const stored = readStored()
    // Default: top-right, clear of Meet's bottom control bar.
    return clampToViewport(stored ?? { x: window.innerWidth - width - 24, y: 88 }, width, height)
  })
  const dragRef = useRef<{ offsetX: number; offsetY: number; moved: boolean } | null>(null)

  const onPointerDown = useCallback(
    (event: React.PointerEvent) => {
      if (!enabled) return
      const target = event.currentTarget as HTMLElement
      target.setPointerCapture(event.pointerId)
      dragRef.current = {
        offsetX: event.clientX - position.x,
        offsetY: event.clientY - position.y,
        moved: false,
      }
    },
    [enabled, position.x, position.y],
  )

  const onPointerMove = useCallback(
    (event: React.PointerEvent) => {
      const drag = dragRef.current
      if (!drag) return
      const next = clampToViewport(
        { x: event.clientX - drag.offsetX, y: event.clientY - drag.offsetY },
        width,
        height,
      )
      if (Math.abs(next.x - position.x) + Math.abs(next.y - position.y) > 2) drag.moved = true
      setPosition(next)
    },
    [height, position.x, position.y, width],
  )

  const onPointerUp = useCallback(() => {
    if (!dragRef.current) return
    dragRef.current = null
    setPosition((latest) => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(latest))
      } catch {
        // Storage can be blocked; position simply resets next load.
      }
      return latest
    })
  }, [])

  useEffect(() => {
    const onResize = () => setPosition((latest) => clampToViewport(latest, width, height))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [height, width])

  return { position, onPointerDown, onPointerMove, onPointerUp }
}
