-- Finding a time together, being on the way, and who brings what.

-- 1. While a room has rows here, its time is still open. Until the creator
--    picks one, rooms.starts_at is the latest of these times, so the room does
--    not end before the vote does.
create table public.room_times (
  room_id uuid not null references public.rooms(id) on delete cascade,
  starts_at timestamptz not null,
  primary key (room_id, starts_at)
);
-- A vote belongs to a person with the app or to someone who used the room link.
create table public.room_time_votes (
  room_id uuid not null,
  starts_at timestamptz not null,
  profile_id uuid references public.profiles(id) on delete cascade,
  guest_id uuid references public.room_guests(id) on delete cascade,
  foreign key (room_id, starts_at) references public.room_times(room_id, starts_at) on delete cascade,
  check (num_nonnulls(profile_id, guest_id) = 1),
  unique (room_id, starts_at, profile_id),
  unique (room_id, starts_at, guest_id)
);

-- 2. No location, just a word that people tap themselves.
alter table public.room_members add column progress text check (progress in ('on_the_way', 'there'));
alter table public.room_guests add column progress text check (progress in ('on_the_way', 'there'));
grant select (progress) on table public.room_guests to authenticated;

-- 3. Nobody brings an item while both ids are empty.
create table public.room_items (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  profile_id uuid references public.profiles(id) on delete set null,
  guest_id uuid references public.room_guests(id) on delete set null,
  created_at timestamptz not null default now(),
  check (num_nonnulls(profile_id, guest_id) <= 1)
);
create index room_items_room_idx on public.room_items (room_id);

-- Everyone who sees the room may look. All changes go through the functions below.
alter table public.room_times enable row level security;
alter table public.room_time_votes enable row level security;
alter table public.room_items enable row level security;
revoke all on table public.room_times, public.room_time_votes, public.room_items from anon, authenticated;
grant select on table public.room_times, public.room_time_votes, public.room_items to authenticated;
create policy "room times read" on public.room_times
  for select to authenticated using ((select private.can_view_room(room_times.room_id)));
create policy "room time votes read" on public.room_time_votes
  for select to authenticated using ((select private.can_view_room(room_time_votes.room_id)));
create policy "room items read" on public.room_items
  for select to authenticated using ((select private.can_view_room(room_items.room_id)));

-- Whoever leaves takes back votes and promises.
create function private.forget_room_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.room_time_votes v where v.room_id = old.room_id and v.profile_id = old.profile_id;
  update public.room_items i set profile_id = null where i.room_id = old.room_id and i.profile_id = old.profile_id;
  return null;
end;
$$;
revoke execute on function private.forget_room_member() from public, anon, authenticated, service_role;
create trigger forget_room_member after delete on public.room_members
  for each row execute function private.forget_room_member();

create function public.create_room_with_times(
  p_activity text,
  p_title text,
  p_times timestamptz[],
  p_length interval,
  p_location_mode public.room_location_mode,
  p_place_name text,
  p_online_details text,
  p_audience_kind public.audience_kind,
  p_profile_ids uuid[]
)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  times timestamptz[] := array(select distinct unnest(p_times) order by 1);
  created_room public.rooms;
begin
  if cardinality(times) not between 2 and 6 or times[1] <= now() then
    raise exception 'Offer two to six times that are still to come';
  end if;
  created_room := public.create_room_atomic(
    p_activity => p_activity, p_title => p_title,
    p_starts_at => times[cardinality(times)], p_ends_at => times[cardinality(times)] + p_length,
    p_location_mode => p_location_mode, p_place_name => p_place_name, p_online_details => p_online_details,
    p_audience_kind => p_audience_kind, p_profile_ids => p_profile_ids
  );
  insert into public.room_times (room_id, starts_at) select created_room.id, unnest(times);
  insert into public.room_time_votes (room_id, starts_at, profile_id) select created_room.id, unnest(times), (select auth.uid());
  return created_room;
end;
$$;

-- Saying which times suit is also saying yes to the room.
create function public.vote_room_times(p_room_id uuid, p_times timestamptz[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
begin
  -- The lock makes a vote and the creator's choice wait for each other.
  perform 1 from public.rooms r where r.id = p_room_id and r.ends_at > now() for share;
  if caller_id is null or not found or not private.can_view_room(p_room_id) then
    raise exception 'Room not found';
  end if;
  if not exists (select 1 from public.room_times t where t.room_id = p_room_id) then
    raise exception 'Time is set';
  end if;
  if not exists (select 1 from public.room_times t where t.room_id = p_room_id and t.starts_at = any(p_times)) then
    raise exception 'Choose a time';
  end if;
  insert into public.room_members (room_id, profile_id) values (p_room_id, caller_id)
  on conflict (room_id, profile_id) do update set arrival_at = null;
  delete from public.room_time_votes v where v.room_id = p_room_id and v.profile_id = caller_id;
  insert into public.room_time_votes (room_id, starts_at, profile_id)
  select t.room_id, t.starts_at, caller_id from public.room_times t where t.room_id = p_room_id and t.starts_at = any(p_times);
end;
$$;

-- People who cannot make the chosen time are no longer in. With the app they
-- are asked again, with the time that is now set.
create function public.pick_room_time(p_room_id uuid, p_starts_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
begin
  perform 1 from public.rooms r where r.id = p_room_id and r.creator_id = caller_id and r.ends_at > now() for update;
  if not found then raise exception 'Room not found'; end if;
  if not exists (select 1 from public.room_times t where t.room_id = p_room_id and t.starts_at = p_starts_at) then
    raise exception 'Choose one of the offered times';
  end if;
  update public.rooms r set starts_at = p_starts_at, ends_at = p_starts_at + (r.ends_at - r.starts_at) where r.id = p_room_id and p_starts_at + (r.ends_at - r.starts_at) > now();
  if not found then raise exception 'This time is over'; end if;
  delete from public.room_members m
  where m.room_id = p_room_id and m.profile_id <> caller_id
    and not exists (select 1 from public.room_time_votes v where v.room_id = p_room_id and v.starts_at = p_starts_at and v.profile_id = m.profile_id);
  update public.room_guests g set answer = 'no'
  where g.room_id = p_room_id
    and not exists (select 1 from public.room_time_votes v where v.room_id = p_room_id and v.starts_at = p_starts_at and v.guest_id = g.id);
  update public.room_items i set guest_id = null from public.room_guests g where i.room_id = p_room_id and g.id = i.guest_id and g.answer = 'no';
  delete from public.room_times t where t.room_id = p_room_id;
end;
$$;

create function private.is_in_room(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.room_members m join public.rooms r on r.id = m.room_id
    where m.room_id = p_room_id and m.profile_id = (select auth.uid()) and r.ends_at > now()
  );
$$;
revoke execute on function private.is_in_room(uuid) from public, anon, authenticated, service_role;

create function public.add_room_item(p_room_id uuid, p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  item_id uuid;
begin
  if not private.is_in_room(p_room_id) then raise exception 'Room not found'; end if;
  perform 1 from public.rooms r where r.id = p_room_id for update;
  if (select count(*) from public.room_items i where i.room_id = p_room_id) >= 30 then raise exception 'Too many items'; end if;
  insert into public.room_items (room_id, name) values (p_room_id, trim(p_name)) returning id into item_id;
  return item_id;
end;
$$;

-- Only takes what is still free, and only gives back what is your own.
create function public.bring_room_item(p_item_id uuid, p_bring boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
begin
  update public.room_items i
  set profile_id = case when p_bring then caller_id end
  where i.id = p_item_id and private.is_in_room(i.room_id) and i.guest_id is null
    and (i.profile_id = caller_id or (p_bring and i.profile_id is null));
  if not found then raise exception 'Item is taken'; end if;
end;
$$;

-- Everyone in the room can tidy up, except what someone else brings.
create function public.remove_room_item(p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.room_items i
  where i.id = p_item_id and private.is_in_room(i.room_id) and i.guest_id is null
    and (i.profile_id is null or i.profile_id = (select auth.uid()));
  if not found then raise exception 'Item is taken'; end if;
end;
$$;

-- 4. The same for people who answer through the room link.

-- Which guest is asking. Nothing for unknown, turned off or ended links.
create function private.link_guest(p_token text, p_browser_key text)
returns public.room_guests
language sql
stable
security definer
set search_path = ''
as $$
  select g.*
  from public.room_links l
  join public.rooms r on r.id = l.room_id
  join public.room_guests g on g.room_id = r.id and g.browser_key_hash = encode(sha256(convert_to(p_browser_key, 'UTF8')), 'hex')
  where l.token = p_token and r.ends_at > now() and g.answer <> 'no';
$$;
revoke execute on function private.link_guest(text, text) from public, anon, authenticated, service_role;

-- As in 0015, plus the offered times, the list and the guest's own progress.
create or replace function public.open_room_link(p_token text, p_browser_key text default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'activity', r.activity,
    'title', r.title,
    'startsAt', r.starts_at,
    'endsAt', r.ends_at,
    'timeZone', l.time_zone,
    'host', host.display_name,
    'online', r.location_mode = 'online',
    'coming', (select count(*) from public.room_members m where m.room_id = r.id)
      + (select count(*) from public.room_guests g where g.room_id = r.id and g.answer <> 'no'),
    'answer', me.answer,
    'name', me.name,
    'progress', me.progress,
    'times', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'startsAt', t.starts_at,
        'votes', (select count(*) from public.room_time_votes v where v.room_id = t.room_id and v.starts_at = t.starts_at),
        'mine', exists (select 1 from public.room_time_votes v where v.room_id = t.room_id and v.starts_at = t.starts_at and v.guest_id = me.id)
      ) order by t.starts_at), '[]'::jsonb)
      from public.room_times t
      where t.room_id = r.id and t.starts_at + (r.ends_at - r.starts_at) > now()
    )
  ) || case when me.answer in ('in', 'later') then jsonb_build_object(
    'place', coalesce(r.place_name, r.online_details),
    'names', (
      select coalesce(jsonb_agg(coming.name order by coming.since), '[]'::jsonb)
      from (
        select p.display_name as name, m.joined_at as since
        from public.room_members m join public.profiles p on p.id = m.profile_id
        where m.room_id = r.id
        union all
        select g.name, g.created_at
        from public.room_guests g
        where g.room_id = r.id and g.answer <> 'no' and g.id <> me.id
      ) coming
    ),
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'by', coalesce(p.display_name, g.name), 'mine', coalesce(i.guest_id = me.id, false)) order by i.created_at), '[]'::jsonb)
      from public.room_items i
      left join public.profiles p on p.id = i.profile_id
      left join public.room_guests g on g.id = i.guest_id
      where i.room_id = r.id
    )
  ) else '{}'::jsonb end
  from public.room_links l
  join public.rooms r on r.id = l.room_id
  join public.profiles host on host.id = r.creator_id
  left join public.room_guests me
    on me.room_id = r.id and me.browser_key_hash = encode(sha256(convert_to(p_browser_key, 'UTF8')), 'hex')
  where l.token = p_token and r.ends_at > now();
$$;

-- As in 0015, plus the times that suit while the time is still open.
drop function public.answer_room_link(text, text, text, text);
create function public.answer_room_link(p_token text, p_browser_key text, p_name text, p_answer text, p_times timestamptz[] default '{}')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  room public.rooms;
  guest uuid;
  key_hash text := encode(sha256(convert_to(p_browser_key, 'UTF8')), 'hex');
  clean_name text := trim(regexp_replace(regexp_replace(p_name, '[[:cntrl:]\u202A-\u202E\u2066-\u2069]', ' ', 'g'), '\s+', ' ', 'g'));
begin
  if char_length(coalesce(p_browser_key, '')) < 32 then
    raise exception 'Browser key missing';
  end if;
  if char_length(coalesce(clean_name, '')) not between 1 and 40 then
    raise exception 'Names must be between 1 and 40 characters';
  end if;

  -- The locks make parallel answers and the creator's choice of a time wait.
  select r.* into room
  from public.room_links l join public.rooms r on r.id = l.room_id
  where l.token = p_token and r.ends_at > now()
  for update of l for share of r;
  if room.id is null then
    raise exception 'Link not found';
  end if;

  if p_answer <> 'no' then
    if exists (select 1 from public.room_times t where t.room_id = room.id) then
      if p_answer <> 'in' or not exists (select 1 from public.room_times t where t.room_id = room.id and t.starts_at = any(p_times)) then
        raise exception 'Choose a time';
      end if;
    elsif cardinality(p_times) > 0 and room.starts_at <> all(p_times) then
      raise exception 'Time is set';
    end if;
  end if;

  if (select count(*) from public.room_guests g where g.room_id = room.id and g.browser_key_hash <> key_hash) >= 50 then
    raise exception 'Too many answers';
  end if;

  insert into public.room_guests as g (room_id, name, answer, browser_key_hash)
  values (room.id, clean_name, p_answer, key_hash)
  on conflict (room_id, browser_key_hash) do update
    set name = excluded.name, answer = excluded.answer, progress = case when excluded.answer <> 'no' then g.progress end
  returning g.id into guest;

  delete from public.room_time_votes v where v.guest_id = guest;
  if p_answer = 'no' then
    update public.room_items i set guest_id = null where i.guest_id = guest;
  else
    insert into public.room_time_votes (room_id, starts_at, guest_id)
    select t.room_id, t.starts_at, guest from public.room_times t where t.room_id = room.id and t.starts_at = any(p_times);
  end if;
end;
$$;

create function public.set_guest_progress(p_token text, p_browser_key text, p_progress text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.room_guests g set progress = p_progress where g.id = (private.link_guest(p_token, p_browser_key)).id;
  if not found then raise exception 'Link not found'; end if;
end;
$$;

create function public.bring_guest_item(p_token text, p_browser_key text, p_item_id uuid, p_bring boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  guest public.room_guests := private.link_guest(p_token, p_browser_key);
begin
  update public.room_items i
  set guest_id = case when p_bring then guest.id end
  where i.id = p_item_id and i.room_id = guest.room_id and i.profile_id is null
    and (i.guest_id = guest.id or (p_bring and i.guest_id is null));
  if not found then raise exception 'Item is taken'; end if;
end;
$$;

revoke all on function public.create_room_with_times(text, text, timestamptz[], interval, public.room_location_mode, text, text, public.audience_kind, uuid[]) from public, anon, authenticated;
revoke all on function public.vote_room_times(uuid, timestamptz[]) from public, anon, authenticated;
revoke all on function public.pick_room_time(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.add_room_item(uuid, text) from public, anon, authenticated;
revoke all on function public.bring_room_item(uuid, boolean) from public, anon, authenticated;
revoke all on function public.remove_room_item(uuid) from public, anon, authenticated;
revoke all on function public.answer_room_link(text, text, text, text, timestamptz[]) from public, anon, authenticated;
revoke all on function public.set_guest_progress(text, text, text) from public, anon, authenticated;
revoke all on function public.bring_guest_item(text, text, uuid, boolean) from public, anon, authenticated;
grant execute on function public.create_room_with_times(text, text, timestamptz[], interval, public.room_location_mode, text, text, public.audience_kind, uuid[]) to authenticated;
grant execute on function public.vote_room_times(uuid, timestamptz[]) to authenticated;
grant execute on function public.pick_room_time(uuid, timestamptz) to authenticated;
grant execute on function public.add_room_item(uuid, text) to authenticated;
grant execute on function public.bring_room_item(uuid, boolean) to authenticated;
grant execute on function public.remove_room_item(uuid) to authenticated;
grant execute on function public.answer_room_link(text, text, text, text, timestamptz[]) to anon;
grant execute on function public.set_guest_progress(text, text, text) to anon;
grant execute on function public.bring_guest_item(text, text, uuid, boolean) to anon;

-- Votes and progress also change room_members or room_guests, which are already
-- in the publication.
alter publication supabase_realtime add table public.room_items;
