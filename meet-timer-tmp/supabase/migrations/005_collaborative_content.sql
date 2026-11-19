-- Collaborative meeting content.
-- Timer transitions remain organizer-only; meeting content can be captured and
-- updated by any authenticated participant.

drop policy if exists agenda_write_organizer on public.agenda_items;
create policy agenda_write_member on public.agenda_items
  for all using (public.is_meeting_member(meeting_id) or public.is_meeting_organizer(meeting_id))
  with check (public.is_meeting_member(meeting_id) or public.is_meeting_organizer(meeting_id));

drop policy if exists parking_write_organizer on public.parking_lot_items;
create policy parking_write_member on public.parking_lot_items
  for all using (public.is_meeting_member(meeting_id) or public.is_meeting_organizer(meeting_id))
  with check (public.is_meeting_member(meeting_id) or public.is_meeting_organizer(meeting_id));

drop policy if exists records_write_organizer on public.meeting_records;
create policy records_write_member on public.meeting_records
  for all using (public.is_meeting_member(meeting_id) or public.is_meeting_organizer(meeting_id))
  with check (public.is_meeting_member(meeting_id) or public.is_meeting_organizer(meeting_id));

drop policy if exists actions_insert_organizer on public.action_items;
create policy actions_insert_member on public.action_items
  for insert with check (public.is_meeting_member(meeting_id) or public.is_meeting_organizer(meeting_id));

drop policy if exists actions_update_organizer on public.action_items;
drop policy if exists actions_update_assignee on public.action_items;
create policy actions_update_member on public.action_items
  for update using (public.is_meeting_member(meeting_id) or public.is_meeting_organizer(meeting_id))
  with check (public.is_meeting_member(meeting_id) or public.is_meeting_organizer(meeting_id));

drop policy if exists actions_delete_organizer on public.action_items;
create policy actions_delete_member on public.action_items
  for delete using (public.is_meeting_member(meeting_id) or public.is_meeting_organizer(meeting_id));

-- Content mutations still create a sequenced audit event, but timer functions
-- enforce organizer access before calling this function.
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
  if not public.is_meeting_member(p_meeting_id) and not public.is_meeting_organizer(p_meeting_id) then
    raise exception 'not a meeting member' using errcode = '42501';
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

-- Agenda position changes are content edits, so they are collaborative too.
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
  if not public.is_meeting_member(p_meeting_id) and not public.is_meeting_organizer(p_meeting_id) then
    raise exception 'not a meeting member' using errcode = '42501';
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

revoke all on function public.reorder_agenda(uuid, uuid[]) from public;
grant execute on function public.reorder_agenda(uuid, uuid[]) to authenticated;
