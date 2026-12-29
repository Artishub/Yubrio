-- Whoever asked can call a meetup off for everyone, or only stay away. Either way the others hear about it.
-- A meetup that is off stays until it would have ended, so that everyone sees it and can still write.
alter table public.rooms add column called_off boolean not null default false;
update public.rooms r set called_off = true from public.round_meetups k where k.room_id = r.id and k.called_off;

-- As in 0022, and new: someone called off a meetup that is not part of a round.
create or replace function private.push_text(p_kind text, p_locale text, p_time_zone text, p_name text, p_what text, p_at timestamptz, p_place text, out title text, out body text)
language plpgsql
stable
set search_path = ''
as $$
declare
  de boolean := p_locale = 'de';
  at_time text := private.push_time(p_at, p_locale, p_time_zone);
  what text := p_what || coalesce(' ' || at_time, '');
begin
  case p_kind
    when 'ask' then
      title := p_name || case when de then ' fragt' else ' asks' end;
      body := case
        when p_at is null then p_what || case when de then '? Sag, wann du kannst.' else '? Say when you can.' end
        when p_at < now() + interval '3 minutes' then p_what || case when de then ', jetzt gleich?' else ', right now?' end
        else what || '?' end;
    when 'in' then title := p_name || case when de then ' ist dabei' else ' is in' end; body := what;
    when 'voted' then title := p_name || case when de then ' hat abgestimmt' else ' voted' end; body := what;
    when 'out' then title := p_name || case when de then ' kann doch nicht' else ' can’t make it after all' end; body := what;
    when 'set' then title := case when de then 'Die Zeit steht' else 'The time is set' end; body := what;
    when 'soon' then title := case when de then 'Bald geht’s los' else 'Starting soon' end; body := what || coalesce(', ' || p_place, '');
    when 'free' then title := p_name || case when de then ' hat Zeit' else ' is free' end; body := case when de then 'Lust auf was? Bis ' else 'Up for something? Until ' end || replace(replace(at_time, 'um ', ''), 'at ', '');
    when 'friend' then title := p_name || case when de then ' möchte mit dir befreundet sein' else ' wants to be friends' end; body := case when de then 'Tipp hier, um zu antworten.' else 'Tap to answer.' end;
    when 'round' then title := p_what; body := case when de then 'Bist du ' || at_time || ' dabei?' else 'Are you in ' || at_time || '?' end;
    when 'moved' then title := p_what || case when de then ' diesmal anders' else ', different this time' end; body := case when de then 'Bist du ' || at_time || ' dabei?' else 'Are you in ' || at_time || '?' end;
    when 'added' then title := p_name || case when de then ' holt dich in eine Runde' else ' added you to a regular meetup' end; body := p_what || case when de then ', das nächste Mal ' else ', next time ' end || at_time;
    when 'on' then title := case when de then 'Es findet statt' else 'It’s happening' end; body := what;
    when 'host' then title := case when de then 'Es findet statt, du bist dran' else 'It’s happening, and it’s your turn' end; body := what || case when de then '. Such den Ort aus.' else '. Pick the place.' end;
    when 'place' then title := p_name || case when de then ' hat den Ort ausgesucht' else ' picked the place' end; body := p_what || ': ' || p_place;
    when 'called_off' then title := p_name || case when de then ' hat abgesagt' else ' called it off' end; body := what || case when de then ' fällt aus.' else ' is off.' end;
    when 'off' then title := p_what || case when de then ' fällt diesmal aus' else ' is off this time' end; body := case
      when p_name is null then case when de then 'Es sind zu wenige dabei.' else 'Not enough people are in.' end
      else p_name || case when de then ' hat abgesagt.' else ' called it off.' end end;
  end case;
end;
$$;

-- As in 0022, for every meetup. In a round nobody has to have called it off.
create or replace function private.call_off(p_room_id uuid, p_to uuid[], p_from uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.rooms r set called_off = true where r.id = p_room_id;
  update public.round_meetups k set called_off = true, answer_by = null where k.room_id = p_room_id;
  delete from public.room_links l where l.room_id = p_room_id;
  perform private.push(case when exists (select 1 from public.round_meetups k where k.room_id = p_room_id) then 'off' else 'called_off' end, p_to, p_from, p_room_id);
end;
$$;

-- Everyone who was asked hears about it, except for those who said no.
create function public.call_off_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
begin
  if not exists (select 1 from public.rooms r where r.id = p_room_id and r.creator_id = caller_id and r.ends_at > now() and not r.called_off)
    or exists (select 1 from public.round_meetups k where k.room_id = p_room_id) then
    raise exception 'Room not found';
  end if;
  perform private.call_off(p_room_id, array(
    select viewer from private.viewers_of(p_room_id) as viewer
    where not exists (select 1 from public.room_declines d where d.room_id = p_room_id and d.profile_id = viewer)
  ), caller_id);
end;
$$;

-- As in 0022, but called off is called off, also outside of rounds.
create or replace function private.push_soon()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  room uuid;
begin
  for room in
    select r.id from public.rooms r
    where r.starts_at > now() + interval '15 minutes' and r.starts_at <= now() + interval '1 hour'
      and r.created_at < r.starts_at - interval '2 hours'
      and not exists (select 1 from public.room_times t where t.room_id = r.id)
      and not r.called_off
  loop
    perform private.push('soon', array(select m.profile_id from public.room_members m where m.room_id = room), null, room);
  end loop;
end;
$$;

-- As in 0022. New: when whoever asked drops out, everybody who is in hears about it.
create or replace function private.push_member_answer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  person uuid := case when tg_op = 'INSERT' then new.profile_id else old.profile_id end;
  room uuid := case when tg_op = 'INSERT' then new.room_id else old.room_id end;
  creator uuid := (select r.creator_id from public.rooms r where r.id = room);
  meetup public.round_meetups;
begin
  select k.* into meetup from public.round_meetups k where k.room_id = room;
  -- Someone whose app still showed it said yes to something that is off.
  if (select r.called_off from public.rooms r where r.id = room) then return null; end if;
  if tg_op = 'INSERT' then
    if meetup.id is not null then perform private.push_round_yes(room, person, null);
    else perform private.push(case when exists (select 1 from public.room_times t where t.room_id = room) then 'voted' else 'in' end, array[creator], person, room); end if;
  elsif (select auth.uid()) = person and meetup.id is null and person = creator then
    perform private.push('out', array(select m.profile_id from public.room_members m where m.room_id = room), person, room);
  elsif (select auth.uid()) = person then
    perform private.push('out', array[coalesce(meetup.host_id, creator)], person, room);
  end if;
  return null;
end;
$$;

revoke all on function public.call_off_room(uuid) from public, authenticated;
grant execute on function public.call_off_room(uuid) to authenticated;
