-- The place can follow later in every meetup, not only in a round. Whoever asked picks it, in a round also whoever has the turn.
-- In a round, whoever picks the place has had the turn, also when the creator steps in.
drop function public.pick_round_place(uuid, public.room_location_mode, text, text);
create function public.pick_place(p_room_id uuid, p_location_mode public.room_location_mode, p_place_name text, p_online_details text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  room public.rooms;
  meetup public.round_meetups;
begin
  select r.* into room from public.rooms r where r.id = p_room_id and r.ends_at > now() and not r.called_off;
  select k.* into meetup from public.round_meetups k where k.room_id = p_room_id;
  if room.id is null or caller_id is null or caller_id is distinct from room.creator_id and caller_id is distinct from meetup.host_id
    or meetup.id is not null and not private.in_round(meetup.round_id) then
    raise exception 'Room not found';
  end if;
  if p_location_mode = 'undecided' or char_length(coalesce(trim(p_place_name), trim(p_online_details), '')) not between 1 and 200 then raise exception 'Name a place'; end if;
  update public.rooms r set location_mode = p_location_mode, place_name = nullif(trim(p_place_name), ''), online_details = nullif(trim(p_online_details), '') where r.id = p_room_id;
  update public.round_meetups k set host_id = caller_id where k.id = meetup.id;
  perform private.push('place', array(select m.profile_id from public.room_members m where m.room_id = p_room_id), caller_id, p_room_id);
end;
$$;
revoke all on function public.pick_place(uuid, public.room_location_mode, text, text) from public, authenticated;
grant execute on function public.pick_place(uuid, public.room_location_mode, text, text) to authenticated;
