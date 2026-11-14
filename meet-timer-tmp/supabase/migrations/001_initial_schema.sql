-- MeetTime Phase 2 schema
-- Run order matters: tables -> constraints -> indexes -> helper functions -> triggers.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- enums
create type meeting_status as enum ('upcoming', 'active', 'paused', 'completed');
create type agenda_item_status as enum ('pending', 'active', 'paused', 'completed', 'skipped');
create type parking_item_status as enum ('pending', 'added_to_agenda', 'deferred', 'resolved', 'discarded');
create type action_item_status as enum ('pending', 'in_progress', 'completed');
create type participant_role as enum ('organizer', 'participant');

-- ---------------------------------------------------------------- users
-- Mirrors auth.users; created by trigger so the client never writes it.
create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text not null default 'Guest',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------- meeting_sessions
create table public.meeting_sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 200),
  join_code text not null unique check (join_code ~ '^[A-Z0-9]{4}-[A-Z0-9]{4}$'),
  created_by uuid not null references public.users (id) on delete cascade,
  meet_url text,
  planned_duration integer not null check (planned_duration between 60 and 86400), -- seconds
  status meeting_status not null default 'upcoming',
  started_at timestamptz,
  paused_at timestamptz,
  accumulated_duration integer not null default 0 check (accumulated_duration >= 0), -- seconds
  current_agenda_item_id uuid,
  state_version bigint not null default 0 check (state_version >= 0),
  scheduled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  ended_at timestamptz
);

create index meeting_sessions_created_by_idx on public.meeting_sessions (created_by, created_at desc);
create index meeting_sessions_status_idx on public.meeting_sessions (created_by, status);

-- --------------------------------------------- meeting_participants
create table public.meeting_participants (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meeting_sessions (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  role participant_role not null default 'participant',
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  left_at timestamptz,
  unique (meeting_id, user_id)
);

create index meeting_participants_user_idx on public.meeting_participants (user_id, joined_at desc);
create index meeting_participants_meeting_idx on public.meeting_participants (meeting_id);

-- -------------------------------------------------------- agenda_items
create table public.agenda_items (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meeting_sessions (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 300),
  description text,
  allocated_duration integer not null default 300 check (allocated_duration between 0 and 86400), -- seconds
  actual_duration integer not null default 0 check (actual_duration >= 0),
  status agenda_item_status not null default 'pending',
  position integer not null default 0,
  is_unplanned boolean not null default false,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index agenda_items_meeting_idx on public.agenda_items (meeting_id, position);

alter table public.meeting_sessions
  add constraint meeting_sessions_current_item_fk
  foreign key (current_agenda_item_id) references public.agenda_items (id) on delete set null;

-- ---------------------------------------------------- parking_lot_items
create table public.parking_lot_items (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meeting_sessions (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 300),
  description text,
  status parking_item_status not null default 'pending',
  agenda_item_id uuid references public.agenda_items (id) on delete set null,
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index parking_lot_items_meeting_idx on public.parking_lot_items (meeting_id, status, created_at);

-- ------------------------------------------------------- meeting_records
-- Decisions recorded during the meeting.
create table public.meeting_records (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meeting_sessions (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 300),
  description text,
  agenda_item_id uuid references public.agenda_items (id) on delete set null,
  created_at timestamptz not null default now()
);

create index meeting_records_meeting_idx on public.meeting_records (meeting_id, created_at);

-- ---------------------------------------------------------- action_items
create table public.action_items (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meeting_sessions (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 300),
  description text,
  assignee_name text not null,
  assignee_user_id uuid references public.users (id) on delete set null,
  due_date date,
  status action_item_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index action_items_meeting_idx on public.action_items (meeting_id, status);
create index action_items_assignee_idx on public.action_items (assignee_user_id, status) where assignee_user_id is not null;

-- -------------------------------------------------------- meeting_events
-- Audit trail AND the realtime fan-out payload. Append-only.
create table public.meeting_events (
  seq bigint generated always as identity primary key,
  meeting_id uuid not null references public.meeting_sessions (id) on delete cascade,
  state_version bigint not null,
  event_type text not null check (
    event_type in (
      'MEETING_CREATED', 'MEETING_STARTED', 'MEETING_PAUSED', 'MEETING_RESUMED',
      'MEETING_ENDED', 'TOPIC_STARTED', 'TOPIC_COMPLETED', 'TOPIC_CHANGED',
      'TOPIC_SKIPPED', 'AGENDA_UPDATED', 'PARKING_ITEM_ADDED', 'PARKING_ITEM_UPDATED',
      'DECISION_ADDED', 'ACTION_ITEM_CREATED', 'ACTION_ITEM_UPDATED'
    )
  ),
  actor_id uuid references public.users (id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index meeting_events_meeting_idx on public.meeting_events (meeting_id, seq desc);

-- ------------------------------------------------------------- helpers
-- SECURITY DEFINER so policies can check membership without recursing into RLS.
create or replace function public.is_meeting_member(p_meeting_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.meeting_participants
    where meeting_id = p_meeting_id and user_id = auth.uid()
  );
$$;

create or replace function public.is_meeting_organizer(p_meeting_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.meeting_sessions
    where id = p_meeting_id and created_by = auth.uid()
  );
$$;

revoke all on function public.is_meeting_member(uuid) from public;
revoke all on function public.is_meeting_organizer(uuid) from public;
grant execute on function public.is_meeting_member(uuid) to authenticated;
grant execute on function public.is_meeting_organizer(uuid) to authenticated;

-- --------------------------------------------------------------- RLS

alter table public.users enable row level security;
alter table public.meeting_sessions enable row level security;
alter table public.meeting_participants enable row level security;
alter table public.agenda_items enable row level security;
alter table public.parking_lot_items enable row level security;
alter table public.meeting_records enable row level security;
alter table public.action_items enable row level security;
alter table public.meeting_events enable row level security;

-- users: self read/update only.
create policy users_select_self on public.users
  for select using (id = auth.uid());
create policy users_update_self on public.users
  for update using (id = auth.uid()) with check (id = auth.uid());
-- No insert policy: the auth trigger creates rows.

-- meeting_sessions: members read; organizer writes.
create policy sessions_select_member on public.meeting_sessions
  for select using (
    created_by = auth.uid()
    or exists (
      select 1 from public.meeting_participants p
      where p.meeting_id = meeting_sessions.id and p.user_id = auth.uid()
    )
  );
create policy sessions_insert_organizer on public.meeting_sessions
  for insert with check (created_by = auth.uid());
create policy sessions_update_organizer on public.meeting_sessions
  for update using (created_by = auth.uid()) with check (created_by = auth.uid());
create policy sessions_delete_organizer on public.meeting_sessions
  for delete using (created_by = auth.uid());

-- meeting_participants: members see the roster; a user may add/remove only themself.
create policy participants_select_member on public.meeting_participants
  for select using (public.is_meeting_member(meeting_id) or public.is_meeting_organizer(meeting_id));
create policy participants_insert_self on public.meeting_participants
  for insert with check (
    user_id = auth.uid()
    and role = 'participant'
    and public.is_meeting_member(meeting_id) = false
    and not public.is_meeting_organizer(meeting_id)
  );
-- Organizer row is written by the RPC with elevated rights, never by the client.
create policy participants_update_self on public.meeting_participants
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy participants_delete_self on public.meeting_participants
  for delete using (user_id = auth.uid());

-- Organizer-only writable child tables share one pattern.
create policy agenda_select_member on public.agenda_items
  for select using (public.is_meeting_member(meeting_id) or public.is_meeting_organizer(meeting_id));
create policy agenda_write_organizer on public.agenda_items
  for all using (public.is_meeting_organizer(meeting_id))
  with check (public.is_meeting_organizer(meeting_id));

create policy parking_select_member on public.parking_lot_items
  for select using (public.is_meeting_member(meeting_id) or public.is_meeting_organizer(meeting_id));
create policy parking_write_organizer on public.parking_lot_items
  for all using (public.is_meeting_organizer(meeting_id))
  with check (public.is_meeting_organizer(meeting_id));

create policy records_select_member on public.meeting_records
  for select using (public.is_meeting_member(meeting_id) or public.is_meeting_organizer(meeting_id));
create policy records_write_organizer on public.meeting_records
  for all using (public.is_meeting_organizer(meeting_id))
  with check (public.is_meeting_organizer(meeting_id));

-- action_items: organizer writes anything; an assignee may advance their own status.
create policy actions_select_member on public.action_items
  for select using (public.is_meeting_member(meeting_id) or public.is_meeting_organizer(meeting_id));
create policy actions_insert_organizer on public.action_items
  for insert with check (public.is_meeting_organizer(meeting_id));
create policy actions_update_organizer on public.action_items
  for update using (public.is_meeting_organizer(meeting_id))
  with check (public.is_meeting_organizer(meeting_id));
create policy actions_update_assignee on public.action_items
  for update using (assignee_user_id = auth.uid()) with check (assignee_user_id = auth.uid());
create policy actions_delete_organizer on public.action_items
  for delete using (public.is_meeting_organizer(meeting_id));

-- meeting_events: append-only. Only the organizer inserts; members read their meeting's.
create policy events_select_member on public.meeting_events
  for select using (public.is_meeting_member(meeting_id) or public.is_meeting_organizer(meeting_id));
create policy events_insert_organizer on public.meeting_events
  for insert with check (public.is_meeting_organizer(meeting_id) and actor_id = auth.uid());
-- No update/delete policies: the audit trail is immutable.
