import { useEffect } from 'react'
import { getSupabase } from '../backend/supabaseClient'
import { loadActiveMeeting } from '../app/session'
import { meetingStore } from '../store/meetingStore'

/**
 * Events are the durable realtime signal. A full hydrate after each event keeps
 * both surfaces consistent and makes reconnects safe without duplicating row
 * merge logic in the client.
 */
export function useMeetingRealtime(meetingId: string | null) {
  useEffect(() => {
    if (!meetingId) return

    const channel = getSupabase()
      .channel(`meeting:${meetingId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'meeting_events', filter: `meeting_id=eq.${meetingId}` },
        () => {
          void loadActiveMeeting(meetingId)
        },
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          meetingStore.setError('Realtime connection lost; retrying…')
        }
      })

    return () => {
      void getSupabase().removeChannel(channel)
    }
  }, [meetingId])
}
