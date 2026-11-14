-- Publish durable meeting events to Supabase Realtime.
-- Clients still rehydrate through the API; the event is only the wake-up signal.
alter publication supabase_realtime add table public.meeting_events;
