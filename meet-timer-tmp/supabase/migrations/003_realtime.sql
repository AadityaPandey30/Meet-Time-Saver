-- Phase 2/6: topic transitions and realtime authorization.
-- Depends on 001 and 002.

-- ------------------------------------------------ topic transitions
-- Closing a topic banks its elapsed time using the database clock, so the
-- planned-vs-actual report cannot be skewed by a participant's local clock.
create or replace function public.close_current_topic(p_meeting_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.agenda_items;
begin
  select * into v_item
    from public.agenda_items
   where meeting_id = p_meeting_id
     and status in ('active', 'paused')
   limit 1;

  if v_item.id is null then
    return;
  end if;

  update public.agenda_items
     set actual_duration = actual_duration
           + case
               when status = 'active' and started_at is not null
                 then greatest(0, extract(epoch from (now() - started_at))::int)
               else 0
             end,
         started_at = null,
         updated_at = now()
   where id = v_item.id;
end;
$$;

create or replace function public.start_agenda_item(p_meeting_id uuid, p_agenda_item_id uuid)
returns public.meeting_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meeting public.meeting_sessions;
  v_title text;
begin
  if not public.is_meeting_organizer(p_meeting_id) then
    raise exception 'not the organizer' using errcode = '42501';
  end if;

  select title into v_title
    from public.agenda_items
   where id = p_agenda_item_id and meeting_id = p_meeting_id;

  if v_title is null then
    raise exception 'agenda item not found in this meeting' using errcode = 'P0002';
  end if;

  perform public.close_current_topic(p_meeting_id);

  update public.agenda_items
     set status = 'active', started_at = now(), completed_at = null, updated_at = now()
   where id = p_agenda_item_id;

  update public.meeting_sessions
     set current_agenda_item_id = p_agenda_item_id, updated_at = now()
   where id = p_meeting_id
   returning * into v_meeting;

  perform public.bump_meeting_state(p_meeting_id, 'TOPIC_STARTED',
    jsonb_build_object('agendaItemId', p_agenda_item_id, 'title', v_title));

  return v_meeting;
end;
$$;

create or replace function public.complete_agenda_item(p_meeting_id uuid, p_agenda_item_id uuid)
returns public.meeting_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meeting public.meeting_sessions;
  v_title text;
begin
  if not public.is_meeting_organizer(p_meeting_id) then
    raise exception 'not the organizer' using errcode = '42501';
  end if;

  select title into v_title
    from public.agenda_items
   where id = p_agenda_item_id and meeting_id = p_meeting_id;

  if v_title is null then
    raise exception 'agenda item not found in this meeting' using errcode = 'P0002';
  end if;

  perform public.close_current_topic(p_meeting_id);

  update public.agenda_items
     set status = 'completed', completed_at = now(), started_at = null, updated_at = now()
   where id = p_agenda_item_id;

  update public.meeting_sessions
     set current_agenda_item_id = null, updated_at = now()
   where id = p_meeting_id
   returning * into v_meeting;

  perform public.bump_meeting_state(p_meeting_id, 'TOPIC_COMPLETED',
    jsonb_build_object('agendaItemId', p_agenda_item_id, 'title', v_title));

  return v_meeting;
end;
$$;

create or replace function public.skip_agenda_item(p_meeting_id uuid, p_agenda_item_id uuid)
returns public.meeting_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meeting public.meeting_sessions;
  v_title text;
begin
  if not public.is_meeting_organizer(p_meeting_id) then
    raise exception 'not the organizer' using errcode = '42501';
  end if;

  select title into v_title
    from public.agenda_items
   where id = p_agenda_item_id and meeting_id = p_meeting_id;

  if v_title is null then
    raise exception 'agenda item not found in this meeting' using errcode = 'P0002';
  end if;

  perform public.close_current_topic(p_meeting_id);

  update public.agenda_items
     set status = 'skipped', completed_at = now(), started_at = null, updated_at = now()
   where id = p_agenda_item_id;

  update public.meeting_sessions
     set current_agenda_item_id = case when current_agenda_item_id = p_agenda_item_id then null else current_agenda_item_id end,
         updated_at = now()
   where id = p_meeting_id
   returning * into v_meeting;

  perform public.bump_meeting_state(p_meeting_id, 'TOPIC_SKIPPED',
    jsonb_build_object('agendaItemId', p_agenda_item_id, 'title', v_title));

  return v_meeting;
end;
$$;

-- Reorder: positions are rewritten wholesale so gaps cannot accumulate.
create or replace function public.reorder_agenda(p_meeting_id uuid, p_ordered_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_position int := 0;
begin
  if not public.is_meeting_organizer(p_meeting_id) then
    raise exception 'not the organizer' using errcode = '42501';
  end if;

  foreach v_id in array p_ordered_ids loop
    update public.agenda_items
       set position = v_position, updated_at = now()
     where id = v_id and meeting_id = p_meeting_id;
    v_position := v_position + 1;
  end loop;

  perform public.bump_meeting_state(p_meeting_id, 'AGENDA_UPDATED',
    jsonb_build_object('orderedIds', to_jsonb(p_ordered_ids)));
end;
$$;

revoke all on function public.start_agenda_item(uuid, uuid) from public;
revoke all on function public.complete_agenda_item(uuid, uuid) from public;
revoke all on function public.skip_agenda_item(uuid, uuid) from public;
revoke all on function public.reorder_agenda(uuid, uuid[]) from public;
revoke all on function public.close_current_topic(uuid) from public;
grant execute on function public.start_agenda_item(uuid, uuid) to authenticated;
grant execute on function public.complete_agenda_item(uuid, uuid) to authenticated;
grant execute on function public.skip_agenda_item(uuid, uuid) to authenticated;
grant execute on function public.reorder_agenda(uuid, uuid[]) to authenticated;

-- ------------------------------------------------ realtime broadcast
-- Phase 6 sends events from the client via supabase.channel(...).send().
-- Participants must be able to RECEIVE but never SEND; only the organizer
-- writes, and only to their own meeting topic. Authorization is checked here
-- by Realtime itself, not by the extension.
create policy "meeting broadcast read for members"
on realtime.messages
for select
to authenticated
using (
  realtime.topic() like 'meeting:%'
  and public.is_meeting_member(replace(realtime.topic(), 'meeting:', '')::uuid)
);

create policy "meeting broadcast write for organizer"
on realtime.messages
for insert
to authenticated
with check (
  realtime.topic() like 'meeting:%'
  and public.is_meeting_organizer(replace(realtime.topic(), 'meeting:', '')::uuid)
);
