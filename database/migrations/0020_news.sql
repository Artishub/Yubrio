-- What keeps open apps up to date, and what has to happen now and then.

-- 1. "Something changed for you", without saying what. An open app watches its
--    own newest number here through Neon Realtime (api/live.ts) and then asks
--    for its data again, where the rules of each table apply. Realtime cannot
--    read tables with row-level security, so this one has none. It is out of
--    reach for the app anyway, like everything in the schema "private".
create table private.news (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('change', 'message')),
  created_at timestamptz not null default now()
);
create index news_profile_idx on private.news (profile_id, kind, id);

create function private.tell(p_kind text, p_to uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.news (kind, profile_id)
  select p_kind, p.id from public.profiles p where p.id = any(p_to);
exception when others then
  raise warning 'News not written: %', sqlerrm;
end;
$$;

-- The same people for whom private.can_view_room says yes.
create function private.viewers_of(p_room_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  with room as (select r.* from public.rooms r where r.id = p_room_id),
  people as (
    select room.creator_id as id from room
    union select m.profile_id from public.room_members m where m.room_id = p_room_id
    union select i.invitee_id from public.room_invites i join room on room.id = i.room_id where room.ends_at + interval '2 hours' > now()
    union select friend from room cross join lateral private.friends_of(room.creator_id) as friend
    where exists (
      select 1 from public.room_audiences a
      where a.room_id = room.id and (
        a.audience_kind = 'everyone' or a.profile_id = friend
        or exists (select 1 from public.circle_members c where c.circle_id = a.circle_id and c.profile_id = friend)
      )
    )
  )
  select people.id from people cross join room
  where not exists (
    select 1 from public.blocks b
    where (b.blocker_id = people.id and b.blocked_id = room.creator_id) or (b.blocked_id = people.id and b.blocker_id = room.creator_id)
  );
$$;

-- For everything that belongs to a room. Whoever leaves or loses an invitation
-- is no longer among the viewers, but has to hear about it too.
create function private.tell_room()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed jsonb := coalesce(to_jsonb(new), to_jsonb(old));
begin
  perform private.tell('change', array(select private.viewers_of((changed ->> tg_argv[0])::uuid))
    || (changed ->> 'profile_id')::uuid || (changed ->> 'invitee_id')::uuid);
  return coalesce(new, old);
end;
$$;
-- A new room waits for the end of the transaction, because the audience is
-- saved after the room. An old one is asked before it takes its people along.
create constraint trigger tell_room_saved after insert or update on public.rooms
  deferrable initially deferred for each row execute function private.tell_room('id');
create trigger tell_room_deleted before delete on public.rooms
  for each row execute function private.tell_room('id');
create trigger tell_room_members after insert or update or delete on public.room_members
  for each row execute function private.tell_room('room_id');
create trigger tell_room_guests after insert or update or delete on public.room_guests
  for each row execute function private.tell_room('room_id');
create trigger tell_room_invites after insert or delete on public.room_invites
  for each row execute function private.tell_room('room_id');
create trigger tell_room_items after insert or update or delete on public.room_items
  for each row execute function private.tell_room('room_id');
create trigger tell_room_votes after insert or delete on public.room_time_votes
  for each row execute function private.tell_room('room_id');

create function private.tell_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.tell('message', array(
    select r.creator_id from public.rooms r where r.id = new.room_id
    union select m.profile_id from public.room_members m where m.room_id = new.room_id
  ));
  return null;
end;
$$;
create trigger tell_message after insert on public.room_messages
  for each row execute function private.tell_message();

-- All friends, also those who may not see it: they only learn that something
-- changed somewhere, and those who no longer may see it have to forget it.
create function private.tell_free_time()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  person uuid := coalesce(new.profile_id, old.profile_id);
begin
  perform private.tell('change', array(select private.friends_of(person)) || person);
  return null;
end;
$$;
create trigger tell_free_time after insert or update or delete on public.availability
  for each row execute function private.tell_free_time();

create function private.tell_friendship()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.tell('change', array[coalesce(new.requester_id, old.requester_id), coalesce(new.addressee_id, old.addressee_id)]);
  return null;
end;
$$;
create trigger tell_friendship after insert or update or delete on public.friendships
  for each row execute function private.tell_friendship();

-- 2. Reminds and cleans up. api/push.ts calls it with every visit, and a clock
--    makes sure that there is one at least every half hour.
create function private.tidy_up()
returns void
language sql
set search_path = ''
as $$
  select private.delete_expired();
  select private.push_soon();
  select private.forget_devices();
  delete from private.outbox where created_at < now() - interval '1 hour';
  delete from private.news where created_at < now() - interval '1 day';
  delete from login.session where "expiresAt" < now();
  delete from login.verification where "expiresAt" < now();
  delete from login."rateLimit" where "lastRequest" < extract(epoch from now() - interval '1 day') * 1000;
$$;

revoke execute on function
  private.tell(text, uuid[]), private.viewers_of(uuid), private.tell_room(), private.tell_message(),
  private.tell_free_time(), private.tell_friendship(), private.tidy_up()
from public;
