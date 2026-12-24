-- Push notifications. The database hands them to Expo itself, through pg_net,
-- once the change they talk about is saved. No extra server and no secret key.
-- The texts live here (private.push_text), because no app runs at that moment.
create extension if not exists pg_net;

-- 1. A device belongs to whoever signed in on it last. It says in which
--    language and time zone it wants to be spoken to.
alter table public.push_tokens
  add column locale text not null default 'en' check (locale in ('de', 'en')),
  add column time_zone text not null default 'UTC',
  add column used_at timestamptz not null default now();
create index push_tokens_profile_idx on public.push_tokens (profile_id);
drop policy "own push tokens" on public.push_tokens;
revoke all on table public.push_tokens from anon, authenticated;
grant select, delete on table public.push_tokens to authenticated;
create policy "own devices read" on public.push_tokens
  for select to authenticated using (profile_id = (select auth.uid()));
create policy "own devices delete" on public.push_tokens
  for delete to authenticated using (profile_id = (select auth.uid()));

create function public.save_push_token(p_token text, p_platform text, p_locale text, p_time_zone text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  zone text := 'UTC';
begin
  if caller_id is null then raise exception 'Authentication required'; end if;
  if p_token !~ '^Expo(nent)?PushToken\[[^][]{1,200}\]$' or p_platform not in ('ios', 'android') then
    raise exception 'Not a device';
  end if;
  begin
    perform now() at time zone left(p_time_zone, 60);
    zone := coalesce(left(p_time_zone, 60), 'UTC');
  exception when invalid_parameter_value then null;
  end;
  insert into public.push_tokens as t (profile_id, token, platform, locale, time_zone)
  values (caller_id, p_token, p_platform, case when p_locale = 'de' then 'de' else 'en' end, zone)
  on conflict (token) do update
    set profile_id = excluded.profile_id, platform = excluded.platform, locale = excluded.locale, time_zone = excluded.time_zone, used_at = now();
  -- Nobody carries more than ten devices.
  delete from public.push_tokens t
  where t.profile_id = caller_id
    and t.id not in (select own.id from public.push_tokens own where own.profile_id = caller_id order by own.used_at desc limit 10);
end;
$$;
revoke execute on function public.save_push_token(text, text, text, text) from public, anon, service_role;
grant execute on function public.save_push_token(text, text, text, text) to authenticated;

-- 2. Three switches. Without a row, everything is on.
create table public.notification_settings (
  profile_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  plans boolean not null default true,
  free boolean not null default true,
  reminders boolean not null default true
);
alter table public.notification_settings enable row level security;
revoke all on table public.notification_settings from anon, authenticated;
grant select, insert, update on table public.notification_settings to authenticated;
create policy "own notification settings" on public.notification_settings
  for all to authenticated using (profile_id = (select auth.uid())) with check (profile_id = (select auth.uid()));

-- 3. Who was told what, so that nobody is told twice or too often. No texts.
create table private.sent_pushes (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  room_id uuid references public.rooms(id) on delete cascade,
  person_id uuid references public.profiles(id) on delete cascade,
  sent_at timestamptz not null default now()
);
create index sent_pushes_profile_idx on private.sent_pushes (profile_id, sent_at);
create index sent_pushes_room_idx on private.sent_pushes (room_id);
alter table private.sent_pushes enable row level security;
revoke all on table private.sent_pushes from public, anon, authenticated, service_role;

-- 4. "um 18:30", "morgen um 18:30", "am Samstag um 18:30", as in the app.
create function private.push_time(p_time timestamptz, p_locale text, p_time_zone text)
returns text
language sql
stable
set search_path = ''
as $$
  select case when p_locale = 'de' then
    case when days = 0 then '' when days = 1 then 'morgen '
      when days < 7 then 'am ' || (array['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'])[extract(dow from local)::int + 1] || ' '
      else 'am ' || to_char(local, 'FMDD.FMMM.') || ' ' end || 'um ' || to_char(local, 'FMHH24:MI')
  else
    case when days = 0 then '' when days = 1 then 'tomorrow '
      when days < 7 then 'on ' || to_char(local, 'FMDay') || ' '
      else 'on ' || to_char(local, 'FMDD Mon') || ' ' end || 'at ' || replace(to_char(local, 'FMHH12:MI AM'), ':00 ', ' ')
  end
  from (select p_time at time zone p_time_zone as local, (p_time at time zone p_time_zone)::date - (now() at time zone p_time_zone)::date as days) as moment;
$$;

create function private.push_text(p_kind text, p_locale text, p_time_zone text, p_name text, p_what text, p_at timestamptz, p_place text, out title text, out body text)
language plpgsql
stable
set search_path = ''
as $$
declare
  de boolean := p_locale = 'de';
  what text := p_what || coalesce(' ' || private.push_time(p_at, p_locale, p_time_zone), '');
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
    when 'free' then title := p_name || case when de then ' hat Zeit' else ' is free' end; body := case when de then 'Lust auf was? Bis ' else 'Up for something? Until ' end || replace(replace(private.push_time(p_at, p_locale, p_time_zone), 'um ', ''), 'at ', '');
    when 'friend' then title := p_name || case when de then ' möchte mit dir befreundet sein' else ' wants to be friends' end; body := case when de then 'Tipp hier, um zu antworten.' else 'Tap to answer.' end;
  end case;
end;
$$;

-- 5. Sends one kind of news to several people. A notification that cannot be
--    sent must never undo what somebody just did, so errors only warn.
create function private.push(p_kind text, p_to uuid[], p_from uuid, p_room_id uuid default null, p_at timestamptz default null, p_guest text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  room public.rooms;
  open_times boolean;
  sender text := coalesce(p_guest, (select p.display_name from public.profiles p where p.id = p_from));
  until timestamptz;
  messages jsonb;
begin
  select r.* into room from public.rooms r where r.id = p_room_id;
  if (p_room_id is not null and (room.id is null or room.ends_at <= now())) or (sender is null and p_kind not in ('set', 'soon')) then return; end if;
  open_times := exists (select 1 from public.room_times t where t.room_id = p_room_id);
  until := case when p_kind = 'soon' then room.starts_at else coalesce(room.ends_at, p_at, now() + interval '7 days') end;

  for messages in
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
        and not (p_kind = 'soon' and exists (select 1 from private.sent_pushes old where old.profile_id = p.id and old.kind = 'soon' and old.room_id = p_room_id))
        -- Nobody can flood somebody else, not even by coming and going all day.
        and (select count(*) from private.sent_pushes old where old.profile_id = p.id and old.sent_at > now() - interval '1 day'
          and case when p_from is null then old.person_id is null and old.room_id = p_room_id else old.person_id = p_from end) < 30
      returning profile_id
    ), written as (
      select row_number() over () as number, jsonb_strip_nulls(jsonb_build_object(
        'to', t.token, 'title', text.title, 'body', text.body, 'sound', 'default', 'priority', 'high', 'channelId', 'default',
        'ttl', greatest(60, extract(epoch from until - now())::int),
        'categoryId', case when p_kind = 'ask' and not open_times then 'ask' end,
        'data', jsonb_build_object('kind', p_kind, 'room', p_room_id)
      )) as message
      from told
      join public.push_tokens t on t.profile_id = told.profile_id
      cross join lateral private.push_text(p_kind, t.locale, t.time_zone, sender, room.title, case when open_times then null else coalesce(p_at, room.starts_at) end, coalesce(room.place_name, room.online_details)) as text
    )
    -- Expo takes up to 100 at a time.
    select jsonb_agg(written.message) from written group by (written.number - 1) / 100
  loop
    perform net.http_post(url => 'https://exp.host/--/api/v2/push/send', body => messages, timeout_milliseconds => 10000);
  end loop;
exception when others then
  raise warning 'Notification not sent: %', sqlerrm;
end;
$$;

create function private.friends_of(p_person uuid)
returns setof uuid
language sql
stable
set search_path = ''
as $$
  select case when f.requester_id = p_person then f.addressee_id else f.requester_id end
  from public.friendships f where f.status = 'accepted' and p_person in (f.requester_id, f.addressee_id);
$$;

-- 6. What is news. The two triggers that wait for the end of the transaction
--    need the audience and the offered times, which are saved after the row.
create function private.push_new_room()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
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
create constraint trigger push_new_room after insert on public.rooms
  deferrable initially deferred for each row execute function private.push_new_room();

create function private.push_free_time()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.push('free', array(
    select friend from private.friends_of(new.profile_id) as friend
    where new.audience = 'everyone' or exists (
      select 1 from public.availability_audiences a
      where a.availability_id = new.id and (
        a.profile_id = friend
        or exists (select 1 from public.circle_members c where c.circle_id = a.circle_id and c.profile_id = friend)
      )
    )
  ), new.profile_id, null, new.expires_at);
  return null;
end;
$$;
create constraint trigger push_free_time after insert on public.availability
  deferrable initially deferred for each row execute function private.push_free_time();

create function private.push_invite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.room_members m where m.room_id = new.room_id and m.profile_id = new.invitee_id) then
    perform private.push('ask', array[new.invitee_id], new.inviter_id, new.room_id);
  end if;
  return null;
end;
$$;
create trigger push_invite after insert on public.room_invites
  for each row execute function private.push_invite();

create function private.push_friend_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.push('friend', array[new.addressee_id], new.requester_id);
  return null;
end;
$$;
create trigger push_friend_request after insert on public.friendships
  for each row when (new.status = 'pending') execute function private.push_friend_request();

-- Answers go to whoever asked. Leaving only counts when people leave
-- themselves, not when the room ends or a time is chosen without them.
create function private.push_member_answer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  person uuid := case when tg_op = 'INSERT' then new.profile_id else old.profile_id end;
  room uuid := case when tg_op = 'INSERT' then new.room_id else old.room_id end;
  creator uuid := (select r.creator_id from public.rooms r where r.id = room);
begin
  if tg_op = 'INSERT' then
    perform private.push(case when exists (select 1 from public.room_times t where t.room_id = room) then 'voted' else 'in' end, array[creator], person, room);
  elsif (select auth.uid()) = person then
    perform private.push('out', array[creator], person, room);
  end if;
  return null;
end;
$$;
create trigger push_member_answer after insert or delete on public.room_members
  for each row execute function private.push_member_answer();

create function private.push_guest_answer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  creator uuid := (select r.creator_id from public.rooms r where r.id = new.room_id);
  came boolean := new.answer <> 'no' and (tg_op = 'INSERT' or old.answer = 'no');
  went boolean := tg_op = 'UPDATE' and new.answer = 'no' and old.answer <> 'no';
begin
  if (select auth.uid()) = creator then return null; end if;
  if came then
    perform private.push(case when exists (select 1 from public.room_times t where t.room_id = new.room_id) then 'voted' else 'in' end, array[creator], null, new.room_id, null, new.name);
  elsif went then
    perform private.push('out', array[creator], null, new.room_id, null, new.name);
  end if;
  return null;
end;
$$;
create trigger push_guest_answer after insert or update of answer on public.room_guests
  for each row execute function private.push_guest_answer();

-- Same as in 0018, and now everybody who voted hears about it: those who can
-- make it that the time is set, the others are asked again.
create or replace function public.pick_room_time(p_room_id uuid, p_starts_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  cannot uuid[];
begin
  perform 1 from public.rooms r where r.id = p_room_id and r.creator_id = caller_id and r.ends_at > now() for update;
  if not found then raise exception 'Room not found'; end if;
  if not exists (select 1 from public.room_times t where t.room_id = p_room_id and t.starts_at = p_starts_at) then
    raise exception 'Choose one of the offered times';
  end if;
  update public.rooms r set starts_at = p_starts_at, ends_at = p_starts_at + (r.ends_at - r.starts_at) where r.id = p_room_id and p_starts_at + (r.ends_at - r.starts_at) > now();
  if not found then raise exception 'This time is over'; end if;
  with gone as (
    delete from public.room_members m
    where m.room_id = p_room_id and m.profile_id <> caller_id
      and not exists (select 1 from public.room_time_votes v where v.room_id = p_room_id and v.starts_at = p_starts_at and v.profile_id = m.profile_id)
    returning m.profile_id
  ) select coalesce(array_agg(gone.profile_id), '{}') into cannot from gone;
  update public.room_guests g set answer = 'no'
  where g.room_id = p_room_id
    and not exists (select 1 from public.room_time_votes v where v.room_id = p_room_id and v.starts_at = p_starts_at and v.guest_id = g.id);
  update public.room_items i set guest_id = null from public.room_guests g where i.room_id = p_room_id and g.id = i.guest_id and g.answer = 'no';
  delete from public.room_times t where t.room_id = p_room_id;
  perform private.push('set', array(select m.profile_id from public.room_members m where m.room_id = p_room_id), caller_id, p_room_id);
  perform private.push('ask', cannot, caller_id, p_room_id);
end;
$$;

-- 7. An hour before it starts, unless it was only made up shortly before.
create function private.push_soon()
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
  loop
    perform private.push('soon', array(select m.profile_id from public.room_members m where m.room_id = room), null, room);
  end loop;
end;
$$;

-- 8. Forgets devices that are gone: those Expo no longer reaches, and those
--    where the app was not opened for 90 days.
create function private.forget_devices()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.push_tokens t where t.used_at < now() - interval '90 days';
  delete from private.sent_pushes s where s.sent_at < now() - interval '7 days';
  delete from public.push_tokens t
  where t.token in (
    select coalesce(ticket -> 'details' ->> 'expoPushToken', substring(ticket ->> 'message' from 'Expo(?:nent)?PushToken\[[^]]+\]'))
    from net._http_response answer
    cross join lateral jsonb_array_elements(case when answer.content like '{"data":[%DeviceNotRegistered%' then answer.content::jsonb -> 'data' else '[]' end) as ticket
    where ticket -> 'details' ->> 'error' = 'DeviceNotRegistered'
  );
end;
$$;

revoke execute on function
  private.push_time(timestamptz, text, text), private.push_text(text, text, text, text, text, timestamptz, text),
  private.push(text, uuid[], uuid, uuid, timestamptz, text), private.friends_of(uuid),
  private.push_new_room(), private.push_free_time(), private.push_invite(), private.push_friend_request(),
  private.push_member_answer(), private.push_guest_answer(), private.push_soon(), private.forget_devices()
from public, anon, authenticated, service_role;

select cron.schedule('push-soon', '*/5 * * * *', 'select private.push_soon()');
select cron.schedule('forget-devices', '7 * * * *', 'select private.forget_devices()');
