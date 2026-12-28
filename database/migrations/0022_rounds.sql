-- Rounds: the same people on the same day, again and again. The database asks
-- everyone two days before, so nobody has to start. It takes place once enough
-- people are in, and whoever's turn it is picks the place.

-- 1. The tables.
create table public.rounds (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  activity text not null check (char_length(activity) between 1 and 40),
  title text not null check (char_length(title) between 1 and 80),
  -- It takes place from this many people on.
  minimum smallint not null check (minimum between 2 and 50),
  weeks smallint not null check (weeks between 1 and 4),
  lasts interval not null check (lasts > interval '0' and lasts <= interval '24 hours'),
  -- With a place, it is always there. Without one, people take turns picking it.
  location_mode public.room_location_mode not null,
  place_name text check (char_length(place_name) <= 200),
  online_details text check (char_length(online_details) <= 200),
  time_zone text not null,
  -- The next date by the usual rhythm, and when it really is. The two only
  -- differ when this one time was moved.
  regular_at timestamptz not null,
  next_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index rounds_next_idx on public.rounds (next_at);
create index rounds_creator_idx on public.rounds (creator_id);

create table public.round_members (
  round_id uuid not null references public.rounds(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  -- True from the first yes on. Until then only the creator sees this person here.
  joined boolean not null default false,
  -- When this person last picked the place. Whoever waited longest is next.
  last_turn timestamptz,
  created_at timestamptz not null default now(),
  primary key (round_id, profile_id)
);
create index round_members_profile_idx on public.round_members (profile_id);

-- One row for every date. The room is deleted a day after it ends, the row
-- stays as history: how many came, never who.
create table public.round_meetups (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.rounds(id) on delete cascade,
  room_id uuid unique references public.rooms(id) on delete set null,
  starts_at timestamptz not null,
  minimum smallint not null,
  -- Whose turn it is to pick the place.
  host_id uuid references public.profiles(id) on delete set null,
  -- If too few people are in by then, it is called off. Empty once that is decided.
  answer_by timestamptz,
  called_off boolean not null default false,
  coming smallint
);
create index round_meetups_round_idx on public.round_meetups (round_id, starts_at);

-- A real no, for every room, so that whoever asked does not have to wait.
create table public.room_declines (
  room_id uuid not null references public.rooms(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (room_id, profile_id)
);
create index room_declines_profile_idx on public.room_declines (profile_id);

-- 2. Who may see what. All changes but leaving and ending go through the functions below.
create function private.in_round(p_round_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.rounds r join public.round_members m on m.round_id = r.id
    where r.id = p_round_id and m.profile_id = (select auth.uid()) and not private.blocked_with(r.creator_id)
  );
$$;

alter table public.rounds enable row level security;
alter table public.round_members enable row level security;
alter table public.round_meetups enable row level security;
alter table public.room_declines enable row level security;
revoke all on table public.rounds, public.round_members, public.round_meetups, public.room_declines from authenticated;
grant select, delete on table public.rounds, public.round_members to authenticated;
grant select on table public.round_meetups, public.room_declines to authenticated;

create policy "rounds read" on public.rounds
  for select to authenticated using ((select private.in_round(rounds.id)));
create policy "rounds end own" on public.rounds
  for delete to authenticated using (rounds.creator_id = (select auth.uid()));
create policy "round members read" on public.round_members
  for select to authenticated using (
    (select private.in_round(round_members.round_id))
    and (
      round_members.joined
      or round_members.profile_id = (select auth.uid())
      or exists (select 1 from public.rounds r where r.id = round_members.round_id and r.creator_id = (select auth.uid()))
    )
  );
create policy "round members leave" on public.round_members
  for delete to authenticated using (
    round_members.profile_id = (select auth.uid())
    and not exists (select 1 from public.rounds r where r.id = round_members.round_id and r.creator_id = (select auth.uid()))
  );
create policy "round meetups read" on public.round_meetups
  for select to authenticated using (
    (select private.in_round(round_meetups.round_id)) or (select private.can_view_room(round_meetups.room_id))
  );
-- Whoever asked sees who cannot come. In a round everyone does, for people they see there anyway.
create policy "room declines read" on public.room_declines
  for select to authenticated using (
    room_declines.profile_id = (select auth.uid())
    or exists (select 1 from public.rooms r where r.id = room_declines.room_id and r.creator_id = (select auth.uid()))
    or exists (
      select 1 from public.round_meetups k join public.round_members m on m.round_id = k.round_id
      where k.room_id = room_declines.room_id and m.profile_id = room_declines.profile_id
    )
  );

-- As in 0016, plus the people in the same round.
drop policy "own profile, friends and people in my rooms" on public.profiles;
create policy "own profile, friends and people in my rooms and rounds" on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1 from public.friendships f
      where (f.requester_id = (select auth.uid()) and f.addressee_id = profiles.id)
         or (f.addressee_id = (select auth.uid()) and f.requester_id = profiles.id)
    )
    or exists (select 1 from public.rooms r where r.creator_id = profiles.id and private.can_view_room(r.id))
    or exists (select 1 from public.room_members m where m.profile_id = profiles.id and private.can_view_room(m.room_id))
    or exists (select 1 from public.room_messages msg where msg.author_id = profiles.id)
    or exists (select 1 from public.round_members rm where rm.profile_id = profiles.id)
  );

-- 3. Small questions the functions below ask again and again.
create function private.coming(p_room_id uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*) from public.room_members m where m.room_id = p_room_id)::int
    + (select count(*) from public.room_guests g where g.room_id = p_room_id and g.answer <> 'no')::int;
$$;

-- The meetup of a round that people can answer right now.
create function private.open_meetup(p_round_id uuid)
returns public.round_meetups
language sql
stable
security definer
set search_path = ''
as $$
  select k.* from public.round_meetups k join public.rooms r on r.id = k.room_id
  where k.round_id = p_round_id and not k.called_off and r.starts_at > now()
  order by r.starts_at limit 1;
$$;

-- Three hours before. For an early start that would be at night, so it is
-- eight in the evening before. When it is short notice, halfway from now.
create function private.answer_by(p_starts_at timestamptz, p_time_zone text)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select case when usual.moment > now() + interval '1 hour' then usual.moment else now() + (p_starts_at - now()) / 2 end
  from (select case when extract(hour from early.local) < 8
    then (early.local::date - 1 + time '20:00') at time zone p_time_zone
    else p_starts_at - interval '3 hours' end as moment
    from (select (p_starts_at - interval '3 hours') at time zone p_time_zone as local) early) usual;
$$;

-- The first usual date after the given one that is still to come.
create function private.following_date(p_round public.rounds)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
declare
  following timestamptz := p_round.regular_at;
begin
  loop
    following := (following at time zone p_round.time_zone + make_interval(weeks => p_round.weeks)) at time zone p_round.time_zone;
    exit when following > greatest(now(), p_round.next_at);
  end loop;
  return following;
end;
$$;

-- The creator, or whoever picks the place this time.
create function private.leads_round(p_round_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.in_round(p_round_id) and exists (
    select 1 from public.rounds r
    where r.id = p_round_id and (select auth.uid()) in (r.creator_id, case
      when (private.open_meetup(r.id)).id is not null then (private.open_meetup(r.id)).host_id
      when r.location_mode = 'undecided' then (
        select m.profile_id from public.round_members m where m.round_id = r.id and m.joined
        order by m.last_turn nulls first, m.created_at, m.profile_id limit 1
      ) end)
  );
$$;

-- 4. Notifications. As in 0019, plus what rounds have to say.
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
    when 'off' then title := p_what || case when de then ' fällt diesmal aus' else ' is off this time' end; body := case
      when p_name is null then case when de then 'Es sind zu wenige dabei.' else 'Not enough people are in.' end
      else p_name || case when de then ' hat abgesagt.' else ' called it off.' end end;
  end case;
end;
$$;

-- As in 0019. New: what happens in a round but not in one of its rooms, and
-- news that people only need once per room.
drop function private.push(text, uuid[], uuid, uuid, timestamptz, text);
create function private.push(p_kind text, p_to uuid[], p_from uuid, p_room_id uuid default null, p_at timestamptz default null, p_guest text default null, p_round_id uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  room public.rooms;
  round public.rounds;
  open_times boolean;
  sender text := coalesce(p_guest, (select p.display_name from public.profiles p where p.id = p_from));
  until timestamptz;
begin
  select r.* into room from public.rooms r where r.id = p_room_id;
  select r.* into round from public.rounds r where r.id = p_round_id;
  if (p_room_id is not null and (room.id is null or room.ends_at <= now())) or (sender is null and p_kind not in ('set', 'soon', 'round', 'on', 'host', 'off')) then return; end if;
  open_times := exists (select 1 from public.room_times t where t.room_id = p_room_id);
  until := case when p_kind = 'soon' then room.starts_at else coalesce(room.ends_at, p_at, round.next_at, now() + interval '7 days') end;

  with told as (
    insert into private.sent_pushes (profile_id, kind, room_id, person_id)
    select p.id, p_kind, p_room_id, p_from
    from public.profiles p
    left join public.notification_settings s on s.profile_id = p.id
    where p.id = any(p_to) and p.id is distinct from p_from
      and case p_kind when 'free' then coalesce(s.free, true) when 'soon' then coalesce(s.reminders, true) else coalesce(s.plans, true) end
      and exists (select 1 from public.push_tokens t where t.profile_id = p.id)
      and not exists (select 1 from public.blocks b where (b.blocker_id = p.id and b.blocked_id in (p_from, room.creator_id)) or (b.blocked_id = p.id and b.blocker_id in (p_from, room.creator_id)))
      -- One hint about free friends in two hours is enough, however many there are.
      and not (p_kind = 'free' and exists (select 1 from private.sent_pushes old where old.profile_id = p.id and old.kind = 'free' and old.sent_at > now() - interval '2 hours'))
      and not (p_kind in ('soon', 'on', 'host') and exists (select 1 from private.sent_pushes old where old.profile_id = p.id and old.kind = p_kind and old.room_id = p_room_id))
      -- Nobody can flood somebody else, not even by coming and going all day.
      and (select count(*) from private.sent_pushes old where old.profile_id = p.id and old.sent_at > now() - interval '1 day'
        and case when p_from is null then old.person_id is null and old.room_id = p_room_id else old.person_id = p_from end) < 30
    returning profile_id
  ), written as (
    select row_number() over () as number, jsonb_strip_nulls(jsonb_build_object(
      'to', t.token, 'title', text.title, 'body', text.body, 'sound', 'default', 'priority', 'high', 'channelId', 'default',
      'ttl', greatest(60, extract(epoch from until - now())::int),
      'categoryId', case when p_kind in ('ask', 'round', 'moved') and not open_times then 'ask' end,
      'data', jsonb_build_object('kind', p_kind, 'room', p_room_id, 'round', p_round_id)
    )) as message
    from told
    join public.push_tokens t on t.profile_id = told.profile_id
    cross join lateral private.push_text(p_kind, t.locale, t.time_zone, sender, coalesce(room.title, round.title), case when open_times then null else coalesce(p_at, room.starts_at, round.next_at) end, coalesce(room.place_name, room.online_details)) as text
  )
  -- Expo takes up to 100 at a time.
  insert into private.outbox (messages)
  select jsonb_agg(written.message) from written group by (written.number - 1) / 100;
exception when others then
  raise warning 'Notification not written: %', sqlerrm;
end;
$$;

-- In a round the app asks, not a person, and the creator is asked too.
create or replace function private.push_new_room()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.round_meetups k where k.room_id = new.id) then
    perform private.push('round', array(select private.viewers_of(new.id)), null, new.id);
    return null;
  end if;
  perform private.push('ask', array(
    select friend from private.friends_of(new.creator_id) as friend
    where exists (
      select 1 from public.room_audiences a
      where a.room_id = new.id and (
        a.audience_kind = 'everyone' or a.profile_id = friend
        or exists (select 1 from public.circle_members c where c.circle_id = a.circle_id and c.profile_id = friend)
      )
    )
  ), new.creator_id, new.id);
  return null;
end;
$$;

-- As in 0019, but called off is called off.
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
      and not exists (select 1 from public.round_meetups k where k.room_id = r.id and k.called_off)
  loop
    perform private.push('soon', array(select m.profile_id from public.room_members m where m.room_id = room), null, room);
  end loop;
end;
$$;

-- 5. Taking turns. Stays with the person as long as they can come, and with
--    whoever has picked a place already. Once it takes place, only people who
--    are in get the turn.
create function private.pass_turn(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  meetup public.round_meetups;
  room public.rooms;
  host uuid;
  sure boolean;
begin
  select k.* into meetup from public.round_meetups k where k.room_id = p_room_id and not k.called_off for update;
  select r.* into room from public.rooms r where r.id = p_room_id;
  if meetup.id is null or coalesce(room.place_name, room.online_details) is not null then return; end if;
  sure := meetup.answer_by is null or private.coming(p_room_id) >= meetup.minimum;
  select m.profile_id into host
  from public.round_members m
  where m.round_id = meetup.round_id and m.joined
    and not exists (select 1 from public.room_declines d where d.room_id = p_room_id and d.profile_id = m.profile_id)
    and (not sure or exists (select 1 from public.room_members i where i.room_id = p_room_id and i.profile_id = m.profile_id))
  order by m.profile_id is not distinct from meetup.host_id desc, m.last_turn nulls first, m.created_at, m.profile_id
  limit 1;
  update public.round_meetups k set host_id = host where k.id = meetup.id and k.host_id is distinct from host;
  if sure and host is not null then perform private.push('host', array[host], null, p_room_id); end if;
end;
$$;

-- With this yes there are enough.
create function private.push_round_yes(p_room_id uuid, p_person uuid, p_guest text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  meetup public.round_meetups;
begin
  select k.* into meetup from public.round_meetups k where k.room_id = p_room_id;
  if meetup.called_off or private.coming(p_room_id) <> meetup.minimum then return; end if;
  perform private.pass_turn(p_room_id);
  perform private.push('on', array(
    select m.profile_id from public.room_members m
    where m.room_id = p_room_id and m.profile_id is distinct from (select k.host_id from public.round_meetups k where k.room_id = p_room_id)
  ), p_person, p_room_id, null, p_guest);
end;
$$;

-- As in 0019. In a round nobody waits for single answers: a yes only matters
-- once there are enough, and a no only to whoever picks the place.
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
  if tg_op = 'INSERT' then
    if meetup.id is not null then perform private.push_round_yes(room, person, null);
    else perform private.push(case when exists (select 1 from public.room_times t where t.room_id = room) then 'voted' else 'in' end, array[creator], person, room); end if;
  elsif (select auth.uid()) = person and not coalesce(meetup.called_off, false) then
    perform private.push('out', array[coalesce(meetup.host_id, creator)], person, room);
  end if;
  return null;
end;
$$;

create or replace function private.push_guest_answer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  creator uuid := (select r.creator_id from public.rooms r where r.id = new.room_id);
  came boolean := new.answer <> 'no' and (tg_op = 'INSERT' or old.answer = 'no');
  went boolean := tg_op = 'UPDATE' and new.answer = 'no' and old.answer <> 'no';
  meetup public.round_meetups;
begin
  if (select auth.uid()) is not null then return null; end if;
  select k.* into meetup from public.round_meetups k where k.room_id = new.room_id;
  if came and meetup.id is not null then
    perform private.push_round_yes(new.room_id, null, new.name);
  elsif came then
    perform private.push(case when exists (select 1 from public.room_times t where t.room_id = new.room_id) then 'voted' else 'in' end, array[creator], null, new.room_id, null, new.name);
  elsif went then
    perform private.push('out', array[coalesce(meetup.host_id, creator)], null, new.room_id, null, new.name);
  end if;
  return null;
end;
$$;

-- A yes takes back an earlier no, and makes someone a visible part of the round.
create function private.note_yes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.room_declines d where d.room_id = new.room_id and d.profile_id = new.profile_id;
  update public.round_members m set joined = true
  from public.round_meetups k
  where k.room_id = new.room_id and m.round_id = k.round_id and m.profile_id = new.profile_id and not m.joined;
  return null;
end;
$$;
create trigger note_yes after insert on public.room_members
  for each row execute function private.note_yes();

-- "Not this time", and also taking back a yes.
create function public.decline_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
begin
  if caller_id is null or not private.can_view_room(p_room_id) or not exists (select 1 from public.rooms r where r.id = p_room_id and r.ends_at > now()) then
    raise exception 'Room not found';
  end if;
  insert into public.room_declines (room_id, profile_id) values (p_room_id, caller_id) on conflict do nothing;
  delete from public.room_members m where m.room_id = p_room_id and m.profile_id = caller_id;
  if exists (select 1 from public.round_meetups k where k.room_id = p_room_id and k.host_id = caller_id) then
    perform private.pass_turn(p_room_id);
  end if;
end;
$$;

-- 6. What happens by itself. private.tidy_up() calls these with every visit, at least every half hour.
create function private.ask_round(p_round_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  round public.rounds;
  room uuid;
begin
  -- Two servers at once: the second one waits here and then finds a later date.
  select r.* into round from public.rounds r where r.id = p_round_id and r.next_at <= now() + interval '2 days' for update;
  if not found then return; end if;
  -- Nobody is asked about a date that has passed, or when only the creator is left.
  if round.next_at > now() and exists (select 1 from public.round_members m where m.round_id = round.id and m.profile_id <> round.creator_id) then
    insert into public.rooms (creator_id, activity, title, starts_at, ends_at, location_mode, place_name, online_details)
    values (round.creator_id, round.activity, round.title, round.next_at, round.next_at + round.lasts, round.location_mode, round.place_name, round.online_details)
    returning id into room;
    insert into public.room_audiences (room_id, audience_kind, profile_id)
    select room, 'people', m.profile_id from public.round_members m where m.round_id = round.id and m.profile_id <> round.creator_id;
    insert into public.round_meetups (round_id, room_id, starts_at, minimum, answer_by)
    values (round.id, room, round.next_at, round.minimum, private.answer_by(round.next_at, round.time_zone));
    perform private.pass_turn(room);
  end if;
  update public.rounds r set regular_at = private.following_date(round), next_at = private.following_date(round) where r.id = round.id;
end;
$$;

create function private.ask_rounds()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.ask_round(r.id) from public.rounds r where r.next_at <= now() + interval '2 days';
end;
$$;

-- The link stops working too, so that nobody still says yes there.
create function private.call_off(p_room_id uuid, p_to uuid[], p_from uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.round_meetups k set called_off = true, answer_by = null where k.room_id = p_room_id;
  delete from public.room_links l where l.room_id = p_room_id;
  perform private.push('off', p_to, p_from, p_room_id);
end;
$$;

-- When the time to answer is over, it is either on or off, and stays that way.
create function private.decide_rounds()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  meetup public.round_meetups;
begin
  for meetup in select k.* from public.round_meetups k where k.answer_by <= now() and k.room_id is not null for update skip locked loop
    if private.coming(meetup.room_id) < meetup.minimum then
      perform private.call_off(meetup.room_id, array(select m.profile_id from public.room_members m where m.room_id = meetup.room_id), null);
    else
      update public.round_meetups k set answer_by = null where k.id = meetup.id;
    end if;
  end loop;
end;
$$;

-- Afterwards only the number stays, and whoever picked the place goes to the end of the line.
create function private.count_rounds()
returns void
language sql
security definer
set search_path = ''
as $$
  with over as (
    update public.round_meetups k set coming = private.coming(r.id)
    from public.rooms r
    where r.id = k.room_id and r.ends_at <= now() and k.coming is null and not k.called_off
    returning k.round_id, k.host_id, k.starts_at
  )
  update public.round_members m set last_turn = over.starts_at
  from over where m.round_id = over.round_id and m.profile_id = over.host_id;
$$;

create or replace function private.tidy_up()
returns void
language sql
set search_path = ''
as $$
  select private.count_rounds();
  select private.delete_expired();
  select private.decide_rounds();
  select private.ask_rounds();
  select private.push_soon();
  select private.forget_devices();
  delete from private.outbox where created_at < now() - interval '1 hour';
  delete from private.news where created_at < now() - interval '1 day';
  delete from login.session where "expiresAt" < now();
  delete from login.verification where "expiresAt" < now();
  delete from login."rateLimit" where "lastRequest" < extract(epoch from now() - interval '1 day') * 1000;
$$;

-- 7. What people do.

-- Whoever joins or leaves the round also joins or leaves the question that is out.
create function private.follow_round_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  round public.rounds;
  meetup public.round_meetups;
begin
  select r.* into round from public.rounds r where r.id = coalesce(new.round_id, old.round_id);
  -- The whole round is ended: a meetup that is already arranged stays.
  if round.id is null then return null; end if;
  meetup := private.open_meetup(round.id);
  if tg_op = 'DELETE' then
    delete from public.room_audiences a where a.room_id = meetup.room_id and a.profile_id = old.profile_id;
    delete from public.room_declines d where d.room_id = meetup.room_id and d.profile_id = old.profile_id;
    delete from public.room_members m where m.room_id = meetup.room_id and m.profile_id = old.profile_id;
    if meetup.host_id = old.profile_id then perform private.pass_turn(meetup.room_id); end if;
  elsif new.profile_id <> round.creator_id then
    if meetup.id is not null then
      insert into public.room_audiences (room_id, audience_kind, profile_id) values (meetup.room_id, 'people', new.profile_id);
      perform private.push('round', array[new.profile_id], null, meetup.room_id);
    elsif round.next_at > now() + interval '2 days' then
      perform private.push('added', array[new.profile_id], round.creator_id, p_round_id => round.id);
    end if;
  end if;
  return null;
end;
$$;
create trigger follow_round_member after insert or delete on public.round_members
  for each row execute function private.follow_round_member();

-- Starts a round, or changes one. Only friends of the creator can be in it.
create function public.save_round(
  p_round_id uuid,
  p_activity text,
  p_title text,
  p_starts_at timestamptz,
  p_time_zone text,
  p_weeks int,
  p_length interval,
  p_minimum int,
  p_location_mode public.room_location_mode,
  p_place_name text,
  p_online_details text,
  p_profile_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  people uuid[] := array(select friend from private.friends_of(caller_id) as friend where friend = any(p_profile_ids));
  saved uuid := p_round_id;
begin
  if caller_id is null then raise exception 'Authentication required'; end if;
  if cardinality(people) not between 1 and 49 then raise exception 'Choose at least one friend'; end if;
  if p_starts_at not between now() + interval '30 minutes' and now() + interval '35 days' then raise exception 'Choose a date that is still to come'; end if;
  begin
    perform now() at time zone p_time_zone;
  exception when invalid_parameter_value then raise exception 'Unknown time zone';
  end;
  if p_round_id is null then
    if (select count(*) from public.rounds r where r.creator_id = caller_id) >= 20 then raise exception 'Too many rounds'; end if;
    insert into public.rounds (creator_id, activity, title, minimum, weeks, lasts, location_mode, place_name, online_details, time_zone, regular_at, next_at)
    values (caller_id, trim(p_activity), trim(p_title), p_minimum, p_weeks, p_length, p_location_mode, nullif(trim(p_place_name), ''), nullif(trim(p_online_details), ''), p_time_zone, p_starts_at, p_starts_at)
    returning id into saved;
    insert into public.round_members (round_id, profile_id, joined) values (saved, caller_id, true);
  else
    -- Someone who only changes the name does not undo that this one time was moved.
    update public.rounds r set
      activity = trim(p_activity), title = trim(p_title), minimum = p_minimum, weeks = p_weeks, lasts = p_length,
      location_mode = p_location_mode, place_name = nullif(trim(p_place_name), ''), online_details = nullif(trim(p_online_details), ''),
      time_zone = p_time_zone, next_at = case when r.regular_at = p_starts_at then r.next_at else p_starts_at end, regular_at = p_starts_at
    where r.id = p_round_id and r.creator_id = caller_id;
    if not found then raise exception 'Round not found'; end if;
    update public.rooms r set activity = trim(p_activity), title = trim(p_title) where r.id = (private.open_meetup(saved)).room_id;
    delete from public.round_members m where m.round_id = saved and m.profile_id <> caller_id and m.profile_id <> all (people);
  end if;
  insert into public.round_members (round_id, profile_id) select saved, unnest(people) on conflict do nothing;
  perform private.ask_round(saved);
  return saved;
end;
$$;

-- Another time, just this once. If people were asked already, they are asked again.
create function public.move_round(p_round_id uuid, p_starts_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  round public.rounds;
  meetup public.round_meetups;
begin
  select r.* into round from public.rounds r where r.id = p_round_id for update;
  if round.id is null or not private.leads_round(p_round_id) then raise exception 'Round not found'; end if;
  meetup := private.open_meetup(p_round_id);
  if p_starts_at < now() + interval '30 minutes' or p_starts_at >= (case when meetup.id is null then private.following_date(round) else round.regular_at end) then
    raise exception 'Choose a time before the next date';
  end if;
  if meetup.id is null then
    update public.rounds r set next_at = p_starts_at where r.id = p_round_id;
    perform private.ask_round(p_round_id);
    return;
  end if;
  update public.rooms r set starts_at = p_starts_at, ends_at = p_starts_at + (r.ends_at - r.starts_at) where r.id = meetup.room_id;
  update public.round_meetups k set starts_at = p_starts_at, answer_by = private.answer_by(p_starts_at, round.time_zone) where k.id = meetup.id;
  delete from public.room_members m where m.room_id = meetup.room_id;
  delete from public.room_declines d where d.room_id = meetup.room_id;
  update public.room_guests g set answer = 'no' where g.room_id = meetup.room_id;
  update public.room_items i set guest_id = null where i.room_id = meetup.room_id;
  insert into public.room_members (room_id, profile_id) values (meetup.room_id, caller_id);
  perform private.push('moved', array(select private.viewers_of(meetup.room_id)), caller_id, meetup.room_id);
end;
$$;

-- Not this time.
create function public.skip_round(p_round_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  round public.rounds;
  meetup public.round_meetups;
begin
  select r.* into round from public.rounds r where r.id = p_round_id for update;
  if round.id is null or not private.leads_round(p_round_id) then raise exception 'Round not found'; end if;
  meetup := private.open_meetup(p_round_id);
  if meetup.id is null then
    insert into public.round_meetups (round_id, starts_at, minimum, called_off) values (round.id, round.next_at, round.minimum, true);
    update public.rounds r set regular_at = private.following_date(round), next_at = private.following_date(round) where r.id = round.id;
  else
    perform private.call_off(meetup.room_id, array(
      select viewer from private.viewers_of(meetup.room_id) as viewer
      where not exists (select 1 from public.room_declines d where d.room_id = meetup.room_id and d.profile_id = viewer)
    ), (select auth.uid()));
  end if;
end;
$$;

-- Whoever picks the place has had the turn, also when the creator steps in.
create function public.pick_round_place(p_room_id uuid, p_location_mode public.room_location_mode, p_place_name text, p_online_details text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  meetup public.round_meetups;
begin
  select k.* into meetup from public.round_meetups k join public.rooms r on r.id = k.room_id
  where k.room_id = p_room_id and not k.called_off and r.ends_at > now() and caller_id in (k.host_id, r.creator_id);
  if meetup.id is null or not private.in_round(meetup.round_id) then raise exception 'Room not found'; end if;
  if p_location_mode = 'undecided' or char_length(coalesce(trim(p_place_name), trim(p_online_details), '')) not between 1 and 200 then raise exception 'Name a place'; end if;
  update public.rooms r set location_mode = p_location_mode, place_name = nullif(trim(p_place_name), ''), online_details = nullif(trim(p_online_details), '') where r.id = p_room_id;
  update public.round_meetups k set host_id = caller_id where k.id = meetup.id;
  perform private.push('place', array(select m.profile_id from public.room_members m where m.room_id = p_room_id), caller_id, p_room_id);
end;
$$;

-- As in 0016, and also out of each other's rounds.
create or replace function private.end_connection(p_person uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.friendships f
  where (f.requester_id = (select auth.uid()) and f.addressee_id = p_person)
     or (f.requester_id = p_person and f.addressee_id = (select auth.uid()));
  delete from public.circle_members cm using public.circles c
  where c.id = cm.circle_id
    and ((c.owner_id = (select auth.uid()) and cm.profile_id = p_person)
      or (c.owner_id = p_person and cm.profile_id = (select auth.uid())));
  delete from public.round_members rm using public.rounds r
  where r.id = rm.round_id
    and ((r.creator_id = (select auth.uid()) and rm.profile_id = p_person)
      or (r.creator_id = p_person and rm.profile_id = (select auth.uid())));
  delete from public.room_invites i
  where (i.inviter_id = (select auth.uid()) and i.invitee_id = p_person)
     or (i.inviter_id = p_person and i.invitee_id = (select auth.uid()));
  delete from public.availability_conversations c
  where (c.profile_a_id = (select auth.uid()) and c.profile_b_id = p_person)
     or (c.profile_a_id = p_person and c.profile_b_id = (select auth.uid()));
$$;

-- 8. Open apps look again when something in their round changed (see 0020).
create function private.tell_round()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed jsonb := coalesce(to_jsonb(new), to_jsonb(old));
begin
  perform private.tell('change', array(select m.profile_id from public.round_members m where m.round_id = (changed ->> tg_argv[0])::uuid) || (changed ->> 'profile_id')::uuid);
  return null;
end;
$$;
create trigger tell_rounds after update on public.rounds
  for each row execute function private.tell_round('id');
create trigger tell_round_members after insert or update or delete on public.round_members
  for each row execute function private.tell_round('round_id');
create trigger tell_round_meetups after insert or update on public.round_meetups
  for each row execute function private.tell_round('round_id');
create trigger tell_room_meetups after update on public.round_meetups
  for each row execute function private.tell_room('room_id');
create trigger tell_room_declines after insert or delete on public.room_declines
  for each row execute function private.tell_room('room_id');

revoke execute on function
  private.coming(uuid), private.open_meetup(uuid), private.answer_by(timestamptz, text), private.following_date(public.rounds), private.leads_round(uuid),
  private.push(text, uuid[], uuid, uuid, timestamptz, text, uuid), private.pass_turn(uuid), private.push_round_yes(uuid, uuid, text), private.note_yes(),
  private.ask_round(uuid), private.ask_rounds(), private.call_off(uuid, uuid[], uuid), private.decide_rounds(), private.count_rounds(),
  private.follow_round_member(), private.tell_round()
from public, authenticated;
revoke execute on function private.in_round(uuid) from public;
grant execute on function private.in_round(uuid) to authenticated;
revoke all on function
  public.decline_room(uuid), public.save_round(uuid, text, text, timestamptz, text, int, interval, int, public.room_location_mode, text, text, uuid[]),
  public.move_round(uuid, timestamptz), public.skip_round(uuid), public.pick_round_place(uuid, public.room_location_mode, text, text)
from public, authenticated;
grant execute on function
  public.decline_room(uuid), public.save_round(uuid, text, text, timestamptz, text, int, interval, int, public.room_location_mode, text, text, uuid[]),
  public.move_round(uuid, timestamptz), public.skip_round(uuid), public.pick_round_place(uuid, public.room_location_mode, text, text)
to authenticated;
