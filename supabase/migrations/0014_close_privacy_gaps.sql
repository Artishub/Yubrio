-- 1. Room messages and suggestions: only the creator and people in that room.
--    The old rules said "rm.room_id = room_id", which compares the column with
--    itself, so any room membership opened every room.
drop policy if exists "room participant messages read" on public.room_messages;
create policy "room participant messages read" on public.room_messages
  for select to authenticated
  using (
    exists (
      select 1 from public.rooms r
      where r.id = room_messages.room_id and r.creator_id = (select auth.uid())
    )
    or exists (
      select 1 from public.room_members rm
      where rm.room_id = room_messages.room_id and rm.profile_id = (select auth.uid())
    )
  );

drop policy if exists "room suggestions participants" on public.room_suggestions;
create policy "room suggestions participants read" on public.room_suggestions
  for select to authenticated
  using (
    exists (
      select 1 from public.rooms r
      where r.id = room_suggestions.room_id and r.creator_id = (select auth.uid())
    )
    or exists (
      select 1 from public.room_members rm
      where rm.room_id = room_suggestions.room_id and rm.profile_id = (select auth.uid())
    )
  );
create policy "room suggestions participants insert" on public.room_suggestions
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and exists (
      select 1 from public.rooms r
      where r.id = room_suggestions.room_id
        and r.ends_at > now()
        and (
          r.creator_id = (select auth.uid())
          or exists (
            select 1 from public.room_members rm
            where rm.room_id = r.id and rm.profile_id = (select auth.uid())
          )
        )
    )
  );

-- 2. Nobody can delete a friendship row directly, so a blocked person cannot
--    lift the block.
revoke delete on public.friendships from anon, authenticated;

-- 3. Changing free time updates the current row instead of replacing it.
--    Replacing it deleted the conversations attached to it.
create or replace function public.publish_availability_atomic(
  p_expires_at timestamptz,
  p_audience public.audience_kind default 'everyone',
  p_circle_ids uuid[] default '{}'::uuid[],
  p_profile_ids uuid[] default '{}'::uuid[],
  p_note text default null,
  p_allow_messages boolean default true
)
returns public.availability
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  current_id uuid;
  published public.availability;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;
  if p_expires_at <= now() or p_expires_at > now() + interval '24 hours' then
    raise exception 'Availability can last up to 24 hours';
  end if;
  if char_length(coalesce(p_note, '')) > 240 then
    raise exception 'Availability notes must be 240 characters or fewer';
  end if;
  if p_audience = 'circle' and cardinality(coalesce(p_circle_ids, '{}'::uuid[])) = 0 then
    raise exception 'Choose at least one circle';
  end if;
  if p_audience = 'people' and cardinality(coalesce(p_profile_ids, '{}'::uuid[])) = 0 then
    raise exception 'Choose at least one friend';
  end if;
  if p_audience = 'circle' and exists (
    select 1
    from (select distinct unnest(coalesce(p_circle_ids, '{}'::uuid[])) as circle_id) selected
    where not exists (
      select 1 from public.circles c where c.id = selected.circle_id and c.owner_id = caller_id
    )
  ) then
    raise exception 'You can only use your own circles';
  end if;
  if p_audience = 'people' and exists (
    select 1
    from (select distinct unnest(coalesce(p_profile_ids, '{}'::uuid[])) as profile_id) selected
    where profile_id <> caller_id
      and not exists (
        select 1
        from public.friendships f
        where f.status = 'accepted'
          and ((f.requester_id = caller_id and f.addressee_id = profile_id)
            or (f.addressee_id = caller_id and f.requester_id = profile_id))
      )
  ) then
    raise exception 'Availability can only be shared with accepted friends';
  end if;

  select id into current_id
  from public.availability
  where profile_id = caller_id and expires_at > now()
  order by expires_at desc
  limit 1
  for update;

  if current_id is null then
    insert into public.availability (profile_id, expires_at, audience, note, allow_messages)
    values (caller_id, p_expires_at, p_audience, nullif(trim(p_note), ''), p_allow_messages)
    returning * into published;
  else
    delete from public.availability
    where profile_id = caller_id and expires_at > now() and id <> current_id;
    delete from public.availability_audiences where availability_id = current_id;
    update public.availability
    set created_at = now(), expires_at = p_expires_at, audience = p_audience,
        note = nullif(trim(p_note), ''), allow_messages = p_allow_messages
    where id = current_id
    returning * into published;
  end if;

  if p_audience = 'circle' then
    insert into public.availability_audiences (availability_id, audience_kind, circle_id)
    select published.id, 'circle', circle_id
    from (select distinct unnest(coalesce(p_circle_ids, '{}'::uuid[])) as circle_id) circles;
  elsif p_audience = 'people' then
    insert into public.availability_audiences (availability_id, audience_kind, profile_id)
    select published.id, 'people', profile_id
    from (select distinct unnest(coalesce(p_profile_ids, '{}'::uuid[])) as profile_id) people;
  end if;

  return published;
end;
$$;

-- 4. Really delete ended rooms and free time, with their messages, 24 hours
--    after they end. The cascades from 0001 remove everything attached.
create or replace function private.delete_expired()
returns void
language sql
set search_path = ''
as $$
  delete from public.rooms where ends_at < now() - interval '24 hours';
  delete from public.availability where expires_at < now() - interval '24 hours';
$$;
revoke execute on function private.delete_expired() from public, anon, authenticated, service_role;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('delete-expired', '*/15 * * * *', 'select private.delete_expired()');
