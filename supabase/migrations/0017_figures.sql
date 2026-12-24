-- The figure people build for themselves: seven digits for hair style, hair color, skin, top, background, beard, glasses.
-- The check keeps anything else out, because friends see it. No figure means the first letter of the name.
alter table public.profiles add column figure text check (figure ~ '^[0-7][0-5][0-4][0-7][0-6][01][01]$');

-- The page behind a friend link shows the figure too.
drop function public.resolve_friend_link(text);
create function public.resolve_friend_link(p_link_token text)
returns table (profile_id uuid, display_name text, figure text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.display_name, p.figure
  from public.friend_links fl
  join public.profiles p on p.id = fl.profile_id
  where fl.token = p_link_token
    and fl.revoked_at is null
  limit 1;
$$;
revoke all on function public.resolve_friend_link(text) from public, anon, authenticated;
grant execute on function public.resolve_friend_link(text) to anon, authenticated;
