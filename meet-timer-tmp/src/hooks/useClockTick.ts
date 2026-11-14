import { useEffect } from 'react'
import { meetingStore } from '../store/meetingStore'

/**
 * Advances the shared clock once per second. Browsers throttle timers in
 * background tabs, which is harmless: every displayed value is recomputed from
 * timestamps on the next tick, so a long gap self-corrects instead of drifting.
 */
export function useClockTick(intervalMs = 1000) {
  useEffect(() => {
    meetingStore.tick()
    const id = window.setInterval(() => meetingStore.tick(), intervalMs)
    const onVisible = () => {
      if (document.visibilityState === 'visible') meetingStore.tick()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [intervalMs])
}
