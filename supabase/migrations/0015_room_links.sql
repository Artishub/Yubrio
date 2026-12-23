-- A room can have one link. People who open it answer in the browser with a
-- first name, without the app and without an account.

create table public.room_links (
  room_id uuid primary key references public.rooms(id) on delete cascade,
  token text not null unique default encode(gen_random_bytes(18), 'hex'),
  time_zone text not null check (char_length(time_zone) between 1 and 64),
  created_at timestamptz not null default now()
);
alter table public.room_links enable row level security;

-- Only the creator can see, create and turn off the link. The token is always
-- made by the database, never chosen by the app.
revoke all on table public.room_links from anon, authenticated;
grant select, delete on table public.room_links to authenticated;
grant insert (room_id, time_zone) on table public.room_links to authenticated;
create policy "room link creator read" on public.room_links
  for select to authenticated
  using (exists (select 1 from public.rooms r where r.id = room_links.room_id and r.creator_id = (select auth.uid())));
create policy "room link creator insert" on public.room_links
  for insert to authenticated
  with check (exists (select 1 from public.rooms r where r.id = room_links.room_id and r.creator_id = (select auth.uid()) and r.ends_at > now()));
create policy "room link creator delete" on public.room_links
  for delete to authenticated
  using (exists (select 1 from public.rooms r where r.id = room_links.room_id and r.creator_id = (select auth.uid())));

-- One row per browser and room. The browser keeps a random key in a cookie, so
-- the same person can change the answer; only its hash is stored here.
create table public.room_guests (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  answer text not null check (answer in ('in', 'later', 'no')),
  browser_key_hash text not null,
  created_at timestamptz not null default now(),
  unique (room_id, browser_key_hash)
);
alter table public.room_guests enable row level security;

revoke all on table public.room_guests from anon, authenticated;
grant select (id, room_id, name, answer, created_at), delete on table public.room_guests to authenticated;
create policy "room guests read" on public.room_guests
  for select to authenticated
  using ((select private.can_view_room(room_guests.room_id)));
create policy "room guests creator delete" on public.room_guests
  for delete to authenticated
  using (exists (select 1 from public.rooms r where r.id = room_guests.room_id and r.creator_id = (select auth.uid())));

-- What the browser page may show. Nothing for unknown, turned off or ended
-- links. Place and names only after "in" or "later".
create function public.open_room_link(p_token text, p_browser_key text default null)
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
    'coming', (select count(*) from public.room_members m where m.room_id = r.id)
      + (select count(*) from public.room_guests g where g.room_id = r.id and g.answer <> 'no'),
    'answer', me.answer,
    'name', me.name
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
    )
  ) else '{}'::jsonb end
  from public.room_links l
  join public.rooms r on r.id = l.room_id
  join public.profiles host on host.id = r.creator_id
  left join public.room_guests me
    on me.room_id = r.id and me.browser_key_hash = encode(sha256(convert_to(p_browser_key, 'UTF8')), 'hex')
  where l.token = p_token and r.ends_at > now();
$$;

create function public.answer_room_link(p_token text, p_browser_key text, p_name text, p_answer text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_room uuid;
  key_hash text := encode(sha256(convert_to(p_browser_key, 'UTF8')), 'hex');
  clean_name text := trim(regexp_replace(regexp_replace(p_name, '[[:cntrl:]\u202A-\u202E\u2066-\u2069]', ' ', 'g'), '\s+', ' ', 'g'));
begin
  if char_length(coalesce(p_browser_key, '')) < 32 then
    raise exception 'Browser key missing';
  end if;
  if char_length(coalesce(clean_name, '')) not between 1 and 40 then
    raise exception 'Names must be between 1 and 40 characters';
  end if;

  -- The lock makes parallel answers wait, so the limit below holds.
  select r.id into target_room
  from public.room_links l join public.rooms r on r.id = l.room_id
  where l.token = p_token and r.ends_at > now()
  for update of l;
  if target_room is null then
    raise exception 'Link not found';
  end if;

  if (select count(*) from public.room_guests g where g.room_id = target_room and g.browser_key_hash <> key_hash) >= 50 then
    raise exception 'Too many answers';
  end if;

  insert into public.room_guests (room_id, name, answer, browser_key_hash)
  values (target_room, clean_name, p_answer, key_hash)
  on conflict (room_id, browser_key_hash) do update set name = excluded.name, answer = excluded.answer;
end;
$$;

revoke all on function public.open_room_link(text, text) from public, anon, authenticated;
revoke all on function public.answer_room_link(text, text, text, text) from public, anon, authenticated;
grant execute on function public.open_room_link(text, text) to anon;
grant execute on function public.answer_room_link(text, text, text, text) to anon;

alter publication supabase_realtime add table public.room_guests;
