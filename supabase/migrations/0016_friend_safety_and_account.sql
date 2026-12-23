-- Remove a friend, block, report, delete the account, and names for everyone
-- in the same room, and changing a circle.

-- 1. Who blocked whom gets its own table. A blocked friendship row could be
--    read by the blocked person and did not say who blocked.
create table public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);
alter table public.blocks enable row level security;
revoke all on table public.blocks from anon, authenticated;
grant select, delete on table public.blocks to authenticated;
create policy "blocks own" on public.blocks
  for select to authenticated using (blocker_id = (select auth.uid()));
create policy "blocks lift own" on public.blocks
  for delete to authenticated using (blocker_id = (select auth.uid()));

-- Only the person who received a request could block it.
insert into public.blocks (blocker_id, blocked_id)
  select addressee_id, requester_id from public.friendships where status = 'blocked';
delete from public.friendships where status = 'blocked';
alter table public.friendships add constraint friendships_not_blocked check (status <> 'blocked');

create function private.blocked_with(p_person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks b
    where (b.blocker_id = (select auth.uid()) and b.blocked_id = p_person)
       or (b.blocker_id = p_person and b.blocked_id = (select auth.uid()))
  );
$$;
revoke execute on function private.blocked_with(uuid) from public, anon, authenticated, service_role;

-- Same as in 0012, plus the first condition: a block closes the other person's
-- rooms, even when a common friend sends an invite.
create or replace function private.can_view_room(target_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.rooms r
    where r.id = target_room_id
      and not private.blocked_with(r.creator_id)
      and (
        r.creator_id = (select auth.uid())
        or exists (
          select 1 from public.room_members rm
          where rm.room_id = r.id and rm.profile_id = (select auth.uid())
        )
        or (
          exists (
            select 1
            from public.friendships f
            where f.status = 'accepted'
              and (
                (f.requester_id = (select auth.uid()) and f.addressee_id = r.creator_id)
                or (f.addressee_id = (select auth.uid()) and f.requester_id = r.creator_id)
              )
          )
          and exists (
            select 1
            from public.room_audiences ra
            where ra.room_id = r.id
              and (
                ra.audience_kind = 'everyone'
                or (ra.audience_kind = 'people' and ra.profile_id = (select auth.uid()))
                or (
                  ra.audience_kind = 'circle'
                  and exists (
                    select 1 from public.circle_members cm
                    where cm.circle_id = ra.circle_id and cm.profile_id = (select auth.uid())
                  )
                )
              )
          )
        )
        or (
          r.ends_at + interval '2 hours' > now()
          and exists (
            select 1
            from public.room_invites ri
            where ri.room_id = r.id
              and ri.invitee_id = (select auth.uid())
          )
        )
      )
  );
$$;

-- In a common friend's room, messages and suggestions from someone I blocked
-- are not shown to me. "Restrictive" rules narrow the existing ones.
create policy "room messages hide blocked" on public.room_messages
  as restrictive for select to authenticated
  using (not exists (select 1 from public.blocks b where b.blocker_id = (select auth.uid()) and b.blocked_id = room_messages.author_id));
create policy "room suggestions hide blocked" on public.room_suggestions
  as restrictive for select to authenticated
  using (not exists (select 1 from public.blocks b where b.blocker_id = (select auth.uid()) and b.blocked_id = room_suggestions.author_id));

-- 2. Removing, declining, withdrawing and blocking.
create function private.end_connection(p_person uuid)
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
  delete from public.room_invites i
  where (i.inviter_id = (select auth.uid()) and i.invitee_id = p_person)
     or (i.inviter_id = p_person and i.invitee_id = (select auth.uid()));
  delete from public.availability_conversations c
  where (c.profile_a_id = (select auth.uid()) and c.profile_b_id = p_person)
     or (c.profile_a_id = p_person and c.profile_b_id = (select auth.uid()));
$$;
revoke execute on function private.end_connection(uuid) from public, anon, authenticated, service_role;

create function public.remove_friend(p_person uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
  perform private.end_connection(p_person);
end;
$$;

create function public.block_person(p_person uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
begin
  if caller_id is null then raise exception 'Authentication required'; end if;
  insert into public.blocks (blocker_id, blocked_id) values (caller_id, p_person) on conflict do nothing;
  perform private.end_connection(p_person);
  delete from public.room_members m using public.rooms r
  where r.id = m.room_id
    and ((r.creator_id = caller_id and m.profile_id = p_person)
      or (r.creator_id = p_person and m.profile_id = caller_id));
end;
$$;

create function public.blocked_people()
returns table (id uuid, display_name text, initials text, avatar_color text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.display_name, p.initials, p.avatar_color
  from public.blocks b join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = (select auth.uid())
  order by b.created_at desc;
$$;

create or replace function public.respond_to_friend_request(p_friendship_id uuid, p_action text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
begin
  if caller_id is null then raise exception 'Authentication required'; end if;
  if p_action = 'accepted' then
    update public.friendships set status = 'accepted', updated_at = now()
    where id = p_friendship_id and addressee_id = caller_id and status = 'pending';
  elsif p_action = 'declined' then
    delete from public.friendships
    where id = p_friendship_id and addressee_id = caller_id and status = 'pending';
  else
    raise exception 'Unsupported friendship action';
  end if;
  if not found then raise exception 'Friend request is no longer available'; end if;
  return p_action;
end;
$$;

create or replace function public.request_friend_by_link(p_link_token text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  target_id uuid;
  existing public.friendships;
begin
  if caller_id is null then raise exception 'Authentication required'; end if;

  select profile_id into target_id
  from public.friend_links
  where token = p_link_token and revoked_at is null;

  if target_id is null then raise exception 'Friend link not found'; end if;
  if target_id = caller_id then raise exception 'You cannot add yourself'; end if;
  if private.blocked_with(target_id) then raise exception 'This connection is unavailable'; end if;

  select * into existing
  from public.friendships
  where (requester_id = caller_id and addressee_id = target_id)
     or (requester_id = target_id and addressee_id = caller_id)
  limit 1
  for update;

  if existing.id is not null then
    if existing.status = 'pending' and existing.requester_id = target_id then
      update public.friendships set status = 'accepted', updated_at = now() where id = existing.id;
      return 'accepted';
    end if;
    return existing.status::text;
  end if;

  insert into public.friendships (requester_id, addressee_id, status)
  values (caller_id, target_id, 'pending');
  return 'pending';
end;
$$;

-- 3. Reports. Nobody can read them through the app; they are handled in the
--    Supabase dashboard and deleted after 90 days.
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  reported_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('harassment', 'threat', 'spam', 'other')),
  message text,
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
revoke all on table public.reports from anon, authenticated;

create function public.report_person(p_person uuid, p_reason text, p_message_id uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  reported_text text;
begin
  if caller_id is null then raise exception 'Authentication required'; end if;
  if p_person = caller_id then raise exception 'You cannot report yourself'; end if;
  if (select count(*) from public.reports r where r.reporter_id = caller_id and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'Too many reports today';
  end if;
  if p_message_id is not null then
    -- The text is copied, because the room and its chat are deleted after a day.
    select m.body into reported_text
    from public.room_messages m join public.rooms r on r.id = m.room_id
    where m.id = p_message_id and m.author_id = p_person
      and (r.creator_id = caller_id or exists (
        select 1 from public.room_members rm where rm.room_id = m.room_id and rm.profile_id = caller_id
      ));
    if reported_text is null then raise exception 'Message not found'; end if;
  end if;
  insert into public.reports (reporter_id, reported_id, reason, message)
  values (caller_id, p_person, p_reason, reported_text);
end;
$$;

create or replace function private.delete_expired()
returns void
language sql
set search_path = ''
as $$
  delete from public.rooms where ends_at < now() - interval '24 hours';
  delete from public.availability where expires_at < now() - interval '24 hours';
  delete from public.reports where created_at < now() - interval '90 days';
$$;

-- 4. Everyone who can see a room also sees the names of the people in it.
--    Before, people who were not friends were missing from the list.
drop policy if exists "own profile or friend relationship" on public.profiles;
create policy "own profile, friends and people in my rooms" on public.profiles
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
  );

-- 5. Rename a circle and change who is in it, in one step.
create function public.update_circle_atomic(p_circle_id uuid, p_name text, p_member_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
begin
  update public.circles set name = trim(p_name) where id = p_circle_id and owner_id = caller_id;
  if not found then raise exception 'Circle not found'; end if;
  delete from public.circle_members where circle_id = p_circle_id and profile_id <> all (p_member_ids);
  insert into public.circle_members (circle_id, profile_id)
  select p_circle_id, case when f.requester_id = caller_id then f.addressee_id else f.requester_id end
  from public.friendships f
  where f.status = 'accepted'
    and ((f.requester_id = caller_id and f.addressee_id = any (p_member_ids))
      or (f.addressee_id = caller_id and f.requester_id = any (p_member_ids)))
  on conflict do nothing;
end;
$$;

-- 6. Delete the account. Every table points to profiles, which points here.
create function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;

revoke all on function public.remove_friend(uuid) from public, anon, authenticated;
revoke all on function public.block_person(uuid) from public, anon, authenticated;
revoke all on function public.blocked_people() from public, anon, authenticated;
revoke all on function public.report_person(uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.update_circle_atomic(uuid, text, uuid[]) from public, anon, authenticated;
revoke all on function public.delete_account() from public, anon, authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.block_person(uuid) to authenticated;
grant execute on function public.blocked_people() to authenticated;
grant execute on function public.report_person(uuid, text, uuid) to authenticated;
grant execute on function public.update_circle_atomic(uuid, text, uuid[]) to authenticated;
grant execute on function public.delete_account() to authenticated;
