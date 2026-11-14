-- Phase 2 functions: user mirror trigger, join-code RPC, state-version bump.
-- Depends on 001_initial_schema.sql.

-- ------------------------------------------------ auth user mirror
-- SECURITY DEFINER: runs as the table owner so it can insert past RLS.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, display_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Guest'
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------ join code generator
-- Excludes lookalike characters (0/O, 1/I/L) so a code read aloud is unambiguous.
create or replace function public.generate_join_code()
returns text
language plpgsql
volatile
as $$
declare
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  candidate text;
  i int;
begin
  loop
    candidate := '';
    -- 9 slots: 4 letters, the separator, 4 letters.
    for i in 1..9 loop
      if i = 5 then
        candidate := candidate || '-';
      else
        candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
      end if;
    end loop;
    exit when not exists (select 1 from public.meeting_sessions where join_code = candidate);
  end loop;
  return candidate;
end;
$$;

-- ------------------------------------------------ create meeting
-- One transaction: session + organizer membership + initial agenda + audit row.
-- The join code is generated server-side; the client cannot choose it.
create or replace function public.create_meeting(
  p_title text,
  p_planned_duration integer,
  p_meet_url text default null,
  p_scheduled_at timestamptz default null,
  p_agenda jsonb default '[]'::jsonb
)
returns public.meeting_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meeting public.meeting_sessions;
  v_item jsonb;
  v_position int := 0;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  if p_planned_duration is null or p_planned_duration < 60 then
    raise exception 'planned_duration must be at least 60 seconds' using errcode = '22023';
  end if;

  insert into public.meeting_sessions (title, join_code, created_by, meet_url, planned_duration, scheduled_at, state_version)
  values (trim(p_title), public.generate_join_code(), auth.uid(), p_meet_url, p_planned_duration, p_scheduled_at, 1)
  returning * into v_meeting;

  insert into public.meeting_participants (meeting_id, user_id, role)
  values (v_meeting.id, auth.uid(), 'organizer');

  for v_item in select * from jsonb_array_elements(coalesce(p_agenda, '[]'::jsonb)) loop
    insert into public.agenda_items (meeting_id, title, description, allocated_duration, position)
    values (
      v_meeting.id,
      coalesce(nullif(trim(v_item ->> 'title'), ''), 'Untitled topic'),
      nullif(trim(v_item ->> 'description'), ''),
      greatest(0, coalesce((v_item ->> 'allocatedDuration')::int, 300)),
      v_position
    );
    v_position := v_position + 1;
  end loop;

  insert into public.meeting_events (meeting_id, state_version, event_type, actor_id, payload)
  values (v_meeting.id, v_meeting.state_version, 'MEETING_CREATED', auth.uid(),
          jsonb_build_object('title', v_meeting.title, 'joinCode', v_meeting.join_code));

  return v_meeting;
end;
$$;

revoke all on function public.create_meeting(text, integer, text, timestamptz, jsonb) from public;
grant execute on function public.create_meeting(text, integer, text, timestamptz, jsonb) to authenticated;

-- ------------------------------------------------ join by code
-- SECURITY DEFINER resolver: lets a participant find a meeting by code without
-- being able to enumerate meeting_sessions. Returns the same shape as the
-- create RPC so the client has one meeting parser.
create or replace function public.join_meeting_by_code(p_join_code text)
returns public.meeting_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meeting public.meeting_sessions;
  v_code text := upper(trim(p_join_code));
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select * into v_meeting from public.meeting_sessions where join_code = v_code;
  if v_meeting.id is null then
    raise exception 'meeting not found' using errcode = 'P0002';
  end if;

  if v_meeting.status = 'completed' then
    raise exception 'meeting has ended' using errcode = 'P0001';
  end if;

  insert into public.meeting_participants (meeting_id, user_id, role)
  values (v_meeting.id, auth.uid(), 'participant')
  on conflict (meeting_id, user_id) do update set last_seen_at = now(), left_at = null;

  return v_meeting;
end;
$$;

revoke all on function public.join_meeting_by_code(text) from public;
grant execute on function public.join_meeting_by_code(text) to authenticated;

-- ------------------------------------------------ state version bump
-- Every organizer mutation goes through this: bumps state_version and appends
-- the audit row in the same statement, so they can never diverge.
create or replace function public.bump_meeting_state(
  p_meeting_id uuid,
  p_event_type text,
  p_payload jsonb default '{}'::jsonb
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_version bigint;
begin
  if not public.is_meeting_organizer(p_meeting_id) then
    raise exception 'only the organizer may modify this meeting' using errcode = '42501';
  end if;

  update public.meeting_sessions
     set state_version = state_version + 1,
         updated_at = now()
   where id = p_meeting_id
   returning state_version into v_version;

  if v_version is null then
    raise exception 'meeting not found' using errcode = 'P0002';
  end if;

  insert into public.meeting_events (meeting_id, state_version, event_type, actor_id, payload)
  values (p_meeting_id, v_version, p_event_type, auth.uid(), coalesce(p_payload, '{}'::jsonb));

  return v_version;
end;
$$;

revoke all on function public.bump_meeting_state(uuid, text, jsonb) from public;
grant execute on function public.bump_meeting_state(uuid, text, jsonb) to authenticated;

-- ------------------------------------------------ timer transitions
-- Server-authoritative timestamps. The client never sends "now"; these run on
-- the database clock so a skewed participant cannot corrupt the meeting clock.
create or replace function public.start_meeting(p_meeting_id uuid)
returns public.meeting_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meeting public.meeting_sessions;
begin
  if not public.is_meeting_organizer(p_meeting_id) then
    raise exception 'not the organizer' using errcode = '42501';
  end if;

  update public.meeting_sessions
     set status = 'active',
         started_at = now(),
         paused_at = null,
         updated_at = now()
   where id = p_meeting_id and status in ('upcoming', 'paused')
   returning * into v_meeting;

  if v_meeting.id is null then
    raise exception 'meeting cannot be started from its current status' using errcode = 'P0001';
  end if;

  perform public.bump_meeting_state(p_meeting_id, 'MEETING_STARTED',
    jsonb_build_object('startedAt', v_meeting.started_at));
  return v_meeting;
end;
$$;

create or replace function public.pause_meeting(p_meeting_id uuid)
returns public.meeting_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meeting public.meeting_sessions;
begin
  if not public.is_meeting_organizer(p_meeting_id) then
    raise exception 'not the organizer' using errcode = '42501';
  end if;

  update public.meeting_sessions
     set status = 'paused',
         paused_at = now(),
         accumulated_duration = accumulated_duration
           + greatest(0, extract(epoch from (now() - started_at))::int),
         started_at = null,
         updated_at = now()
   where id = p_meeting_id and status = 'active'
   returning * into v_meeting;

  if v_meeting.id is null then
    raise exception 'meeting is not active' using errcode = 'P0001';
  end if;

  perform public.bump_meeting_state(p_meeting_id, 'MEETING_PAUSED',
    jsonb_build_object('accumulatedDuration', v_meeting.accumulated_duration, 'pausedAt', v_meeting.paused_at));
  return v_meeting;
end;
$$;

create or replace function public.resume_meeting(p_meeting_id uuid)
returns public.meeting_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meeting public.meeting_sessions;
begin
  if not public.is_meeting_organizer(p_meeting_id) then
    raise exception 'not the organizer' using errcode = '42501';
  end if;

  update public.meeting_sessions
     set status = 'active',
         started_at = now(),
         paused_at = null,
         updated_at = now()
   where id = p_meeting_id and status = 'paused'
   returning * into v_meeting;

  if v_meeting.id is null then
    raise exception 'meeting is not paused' using errcode = 'P0001';
  end if;

  perform public.bump_meeting_state(p_meeting_id, 'MEETING_RESUMED',
    jsonb_build_object('startedAt', v_meeting.started_at, 'accumulatedDuration', v_meeting.accumulated_duration));
  return v_meeting;
end;
$$;

create or replace function public.end_meeting(p_meeting_id uuid)
returns public.meeting_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meeting public.meeting_sessions;
begin
  if not public.is_meeting_organizer(p_meeting_id) then
    raise exception 'not the organizer' using errcode = '42501';
  end if;

  update public.meeting_sessions
     set status = 'completed',
         ended_at = now(),
         accumulated_duration = case
           when status = 'active' and started_at is not null
             then accumulated_duration + greatest(0, extract(epoch from (now() - started_at))::int)
           else accumulated_duration
         end,
         started_at = null,
         updated_at = now()
   where id = p_meeting_id and status <> 'completed'
   returning * into v_meeting;

  if v_meeting.id is null then
    raise exception 'meeting already ended' using errcode = 'P0001';
  end if;

  perform public.bump_meeting_state(p_meeting_id, 'MEETING_ENDED',
    jsonb_build_object('endedAt', v_meeting.ended_at, 'accumulatedDuration', v_meeting.accumulated_duration));
  return v_meeting;
end;
$$;

revoke all on function public.start_meeting(uuid) from public;
revoke all on function public.pause_meeting(uuid) from public;
revoke all on function public.resume_meeting(uuid) from public;
revoke all on function public.end_meeting(uuid) from public;
grant execute on function public.start_meeting(uuid) to authenticated;
grant execute on function public.pause_meeting(uuid) to authenticated;
grant execute on function public.resume_meeting(uuid) to authenticated;
grant execute on function public.end_meeting(uuid) to authenticated;
