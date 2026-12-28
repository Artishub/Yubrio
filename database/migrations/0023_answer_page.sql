-- The page behind a room link shows the ring with everyone who is in: only their heads at first, their names after "in" or "later".
-- And what a round still needs to take place. Otherwise as in 0018.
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
    'answer', me.answer,
    'name', me.name,
    'progress', me.progress,
    'round', (select jsonb_build_object('minimum', k.minimum, 'answerBy', k.answer_by) from public.round_meetups k where k.room_id = r.id),
    'people', (
      select coalesce(jsonb_agg(jsonb_build_object('figure', coming.figure, 'name', case when me.answer in ('in', 'later') then coming.name end) order by coming.first desc, coming.since), '[]'::jsonb)
      from (
        select p.display_name as name, p.figure, p.id = r.creator_id as first, m.joined_at as since
        from public.room_members m join public.profiles p on p.id = m.profile_id
        where m.room_id = r.id
        union all
        select g.name, null, false, g.created_at
        from public.room_guests g
        where g.room_id = r.id and g.answer <> 'no' and g.id is distinct from me.id
      ) coming
    ),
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
