import { roomDraftSchema } from '@/lib/validation/room';
import { supabase } from '@/lib/supabase/client';
import { roomCreationPolicy } from '@/config/policies';
import { Availability, Circle, FriendRequest, Message, NotificationSettings, Person, Progress, ReportReason, Room, RoomDraft } from '@/types';
import { activityColors, ActivityType } from '@/design/tokens';
import { profileNameSchema } from '@/lib/validation/profile';

const personColumns = 'id, display_name, figure';
const roomColumns = `*, room_members(profile_id, arrival_at, progress, profiles(${personColumns})), room_guests(id, name, answer, progress), room_times(starts_at, room_time_votes(profile_id, guest_id)), room_items(id, name, profile_id, guest_id, created_at), room_audiences(profile_id), room_invites(invitee_id)`;

function toPerson(row: any): Person {
  return { id: row.id, name: row.display_name, figure: row.figure ?? undefined };
}

function toRoom(row: any, viewerId?: string): Room {
  const members: any[] = row.room_members ?? [];
  const people: string[] = members.map((member) => member.profile_id);
  const asked: string[] = [...(row.room_audiences ?? []).map((audience: any) => audience.profile_id), ...(row.room_invites ?? []).map((invite: any) => invite.invitee_id)];
  return {
    id: row.id,
    activity: Object.hasOwn(activityColors, row.activity) ? row.activity as ActivityType : 'custom',
    title: row.title,
    startsAt: new Date(row.starts_at).getTime(),
    endAt: new Date(row.ends_at).getTime(),
    creatorId: row.creator_id,
    people,
    participantDetails: members.flatMap((member) => member.profiles ? [toPerson(member.profiles)] : []),
    guests: row.room_guests ?? [],
    joined: members.some((member) => member.profile_id === viewerId),
    arrivalByPerson: Object.fromEntries(members.flatMap((member) => member.arrival_at ? [[member.profile_id, new Date(member.arrival_at).getTime()]] : [])),
    progressByPerson: Object.fromEntries(members.flatMap((member) => member.progress ? [[member.profile_id, member.progress]] : [])),
    times: (row.room_times ?? []).map((time: any) => ({ startsAt: new Date(time.starts_at).getTime(), votes: time.room_time_votes.map((vote: any) => vote.profile_id ?? vote.guest_id) })).sort((a: any, b: any) => a.startsAt - b.startsAt),
    items: [...(row.room_items ?? [])].sort((a: any, b: any) => a.created_at.localeCompare(b.created_at)).map((item: any) => ({ id: item.id, name: item.name, by: item.profile_id ?? item.guest_id ?? undefined })),
    asked: [...new Set(asked)].filter((id) => id && !people.includes(id)),
    locationMode: row.location_mode,
    placeName: row.place_name ?? undefined,
    onlineDetails: row.online_details ?? undefined,
    chatEnabled: row.chat_enabled,
    participantsCanInvite: row.participants_can_invite,
  };
}

export async function getSessionUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return data.user;
}

export async function fetchOwnProfile(): Promise<Person | null> {
  const user = await getSessionUser();
  if (!user) return null;
  const { data, error } = await supabase.from('profiles').select(personColumns).eq('id', user.id).maybeSingle();
  if (error) throw error;
  return data && toPerson(data);
}

/** Creates the profile the first time, later changes the name or the figure. */
export async function saveOwnProfile(name: string, figure?: string): Promise<Person> {
  const user = await getSessionUser();
  if (!user) throw new Error('You need to sign in before editing your profile.');
  const displayName = profileNameSchema.parse(name);
  const { data, error } = await supabase.from('profiles').upsert({ id: user.id, display_name: displayName, initials: [...displayName][0].toUpperCase(), figure: figure ?? null }).select(personColumns).single();
  if (error) throw error;
  return toPerson(data);
}

export async function fetchActiveRooms(): Promise<Room[]> {
  const user = await getSessionUser();
  if (!user) return [];
  const { data, error } = await supabase.from('rooms').select(roomColumns).gt('ends_at', new Date().toISOString()).order('starts_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => toRoom(row, user.id));
}

export async function fetchRoomById(roomId: string, viewerId: string): Promise<Room | null> {
  const { data, error } = await supabase
    .from('rooms')
    .select(roomColumns)
    .eq('id', roomId)
    .maybeSingle();
  if (error) throw error;
  return data && toRoom(data, viewerId);
}

export async function fetchVisibleAvailability(): Promise<Availability[]> {
  const user = await getSessionUser();
  if (!user) return [];
  const { data, error } = await supabase.from('availability').select('*, availability_audiences(circle_id, profile_id)').gt('expires_at', new Date().toISOString()).order('expires_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row: any) => ({ id: row.id, personId: row.profile_id, expiresAt: new Date(row.expires_at).getTime(), note: row.note ?? '', audience: row.audience, audienceIds: (row.availability_audiences ?? []).map((item: any) => item.circle_id ?? item.profile_id) }));
}

export async function fetchAcceptedFriends(): Promise<Person[]> {
  const user = await getSessionUser();
  if (!user) return [];
  const { data: relationships, error: relationshipError } = await supabase.from('friendships').select('requester_id, addressee_id').eq('status', 'accepted').or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);
  if (relationshipError) throw relationshipError;
  const ids = (relationships ?? []).map((relationship) => relationship.requester_id === user.id ? relationship.addressee_id : relationship.requester_id);
  if (!ids.length) return [];
  const { data, error } = await supabase.from('profiles').select(personColumns).in('id', ids);
  if (error) throw error;
  return (data ?? []).map(toPerson);
}

export async function fetchPendingFriendRequests(): Promise<FriendRequest[]> {
  const user = await getSessionUser();
  if (!user) return [];
  const { data: relationships, error: relationshipError } = await supabase.from('friendships').select('id, requester_id, addressee_id').eq('status', 'pending').or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);
  if (relationshipError) throw relationshipError;
  const rows = relationships ?? [];
  const otherIds = rows.map((relationship) => relationship.requester_id === user.id ? relationship.addressee_id : relationship.requester_id);
  if (!otherIds.length) return [];
  const { data: profiles, error: profileError } = await supabase.from('profiles').select(personColumns).in('id', otherIds);
  if (profileError) throw profileError;
  const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  return rows.flatMap((relationship) => {
    const profile = profileById.get(relationship.requester_id === user.id ? relationship.addressee_id : relationship.requester_id);
    if (!profile) return [];
    return [{ id: relationship.id as string, direction: relationship.addressee_id === user.id ? 'incoming' as const : 'outgoing' as const, person: toPerson(profile) }];
  });
}

export async function fetchOwnedCircles(): Promise<Circle[]> {
  const user = await getSessionUser();
  if (!user) return [];
  const { data, error } = await supabase.from('circles').select('id, name, circle_members(profile_id)').eq('owner_id', user.id).order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => ({ id: row.id, name: row.name, memberIds: row.circle_members.map((member) => member.profile_id) }));
}

export async function createCircle(name: string, memberIds: string[]) {
  const user = await getSessionUser();
  if (!user) throw new Error('You need to sign in before creating a circle.');
  const { data, error } = await supabase.rpc('create_circle_atomic', { p_name: name.trim(), p_member_ids: [...new Set(memberIds)] });
  if (error) throw error;
  const circle = (Array.isArray(data) ? data[0] : data) as { id: string; name: string } | null;
  if (!circle?.id) throw new Error('Couldn’t create that circle.');
  return { id: circle.id, name: circle.name, memberIds };
}

export async function updateCircle(circle: Circle) {
  const { error } = await supabase.rpc('update_circle_atomic', { p_circle_id: circle.id, p_name: circle.name, p_member_ids: circle.memberIds });
  if (error) throw error;
}

export async function deleteCircle(circleId: string) {
  const { error } = await supabase.from('circles').delete().eq('id', circleId);
  if (error) throw error;
}

export async function createRoom(draft: RoomDraft) {
  const last = Math.max(...draft.times);
  roomDraftSchema.parse({ ...draft, startsAt: new Date(last), endsAt: new Date(last + draft.length), audience: draft.audience === 'everyone' ? 'friends' : draft.audience });
  if (draft.length > roomCreationPolicy.maxDurationHours * 60 * 60 * 1000) throw new Error('Rooms can last up to 24 hours.');
  const shared = {
    p_activity: draft.activity,
    p_title: draft.title,
    p_location_mode: draft.locationMode,
    p_place_name: draft.placeName ?? null,
    p_online_details: draft.onlineDetails ?? null,
    p_audience_kind: draft.audience,
    p_profile_ids: draft.audience === 'people' ? draft.profileIds : [],
  };
  const { data, error } = draft.times.length > 1
    ? await supabase.rpc('create_room_with_times', { ...shared, p_times: draft.times.map((time) => new Date(time).toISOString()), p_length: `${draft.length / 1000} seconds` })
    : await supabase.rpc('create_room_atomic', { ...shared, p_starts_at: new Date(last).toISOString(), p_ends_at: new Date(last + draft.length).toISOString(), p_chat_enabled: true, p_participants_can_invite: true, p_circle_ids: [] });
  if (error) throw error;
  const room = (Array.isArray(data) ? data[0] : data) as { id: string } | null;
  if (!room?.id) throw new Error('Couldn’t create that room.');
  return room;
}

/** Says yes to the room and which of its times suit. */
export async function voteRoomTimes(roomId: string, times: number[]) {
  const { error } = await supabase.rpc('vote_room_times', { p_room_id: roomId, p_times: times.map((time) => new Date(time).toISOString()) });
  if (error) throw error;
}

export async function pickRoomTime(roomId: string, startsAt: number) {
  const { error } = await supabase.rpc('pick_room_time', { p_room_id: roomId, p_starts_at: new Date(startsAt).toISOString() });
  if (error) throw error;
}

export async function setRoomProgress(roomId: string, progress: Progress | null) {
  const user = await getSessionUser();
  if (!user) throw new Error('You need to sign in before setting out.');
  const { error } = await supabase.from('room_members').update({ progress }).eq('room_id', roomId).eq('profile_id', user.id);
  if (error) throw error;
}

export async function addRoomItem(roomId: string, name: string) {
  const { data, error } = await supabase.rpc('add_room_item', { p_room_id: roomId, p_name: name });
  if (error) throw error;
  return data as string;
}

export async function bringRoomItem(itemId: string, bring: boolean) {
  const { error } = await supabase.rpc('bring_room_item', { p_item_id: itemId, p_bring: bring });
  if (error) throw error;
}

export async function removeRoomItem(itemId: string) {
  const { error } = await supabase.rpc('remove_room_item', { p_item_id: itemId });
  if (error) throw error;
}

export async function joinRoom(roomId: string, arrivalAt?: Date) {
  const user = await getSessionUser();
  if (!user) throw new Error('You need to sign in before joining.');
  const { error } = await supabase.from('room_members').upsert({ room_id: roomId, profile_id: user.id, arrival_at: arrivalAt?.toISOString() ?? null }, { onConflict: 'room_id,profile_id' });
  if (error) throw error;
}

export async function leaveRoom(roomId: string) {
  const user = await getSessionUser();
  if (!user) throw new Error('You need to sign in before leaving.');
  const { error } = await supabase.from('room_members').delete().eq('room_id', roomId).eq('profile_id', user.id);
  if (error) throw error;
}

export async function inviteFriendsToRoom(roomId: string, inviteeIds: string[]) {
  const user = await getSessionUser();
  if (!user) throw new Error('You need to sign in before inviting friends.');
  const ids = [...new Set(inviteeIds.filter((id) => id && id !== user.id))];
  if (!ids.length) return [];
  const { data, error } = await supabase.from('room_invites').upsert(ids.map((inviteeId) => ({ room_id: roomId, inviter_id: user.id, invitee_id: inviteeId })), { onConflict: 'room_id,invitee_id', ignoreDuplicates: true }).select();
  if (error) throw error;
  return data ?? [];
}

export async function fetchRoomLink(roomId: string) {
  const { data, error } = await supabase.from('room_links').select('token').eq('room_id', roomId).maybeSingle();
  if (error) throw error;
  return (data?.token as string | undefined) ?? null;
}

export async function createRoomLink(roomId: string) {
  const { data, error } = await supabase.from('room_links').insert({ room_id: roomId, time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone }).select('token').single();
  if (error) throw error;
  return data.token as string;
}

export async function deleteRoomLink(roomId: string) {
  const { error } = await supabase.from('room_links').delete().eq('room_id', roomId);
  if (error) throw error;
}

export async function removeRoomGuest(guestId: string) {
  const { error } = await supabase.from('room_guests').delete().eq('id', guestId);
  if (error) throw error;
}

export async function publishAvailability(input: { expiresAt: Date; audience: 'everyone' | 'people'; profileIds: string[]; note: string }) {
  const user = await getSessionUser();
  if (!user) throw new Error('You need to sign in before sharing availability.');
  const durationHours = (input.expiresAt.getTime() - Date.now()) / (60 * 60 * 1000);
  if (durationHours <= 0 || durationHours > 24) throw new Error('Availability can last up to 24 hours.');
  const { data, error } = await supabase.rpc('publish_availability_atomic', {
    p_expires_at: input.expiresAt.toISOString(),
    p_audience: input.audience,
    p_circle_ids: [],
    p_profile_ids: input.audience === 'people' ? input.profileIds : [],
    p_note: input.note || null,
  });
  if (error) throw error;
  const availability = (Array.isArray(data) ? data[0] : data) as { id: string } | null;
  if (!availability?.id) throw new Error('Couldn’t share your availability.');
  return availability;
}

export async function clearAvailability() {
  const user = await getSessionUser();
  if (!user) throw new Error('You need to sign in before ending availability.');
  const { error } = await supabase.from('availability').delete().eq('profile_id', user.id);
  if (error) throw error;
}

export async function sendRoomMessage(roomId: string, body: string) {
  const user = await getSessionUser();
  if (!user) throw new Error('You need to sign in before sending a message.');
  const { data, error } = await supabase.from('room_messages').insert({ room_id: roomId, author_id: user.id, body: body.trim() }).select().single();
  if (error) throw error;
  return data;
}

/** The latest 100, oldest first. */
export async function fetchRoomMessages(roomId: string): Promise<Message[]> {
  const { data, error } = await supabase.from('room_messages').select(`id, author_id, body, profiles(${personColumns})`).eq('room_id', roomId).order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return (data ?? []).map((row: any) => ({ id: row.id, body: row.body, author: row.profiles ? toPerson(row.profiles) : { id: row.author_id, name: '' } })).reverse();
}

export async function savePushToken(token: string, platform: string, language: string, timeZone: string) {
  const { error } = await supabase.rpc('save_push_token', { p_token: token, p_platform: platform, p_locale: language, p_time_zone: timeZone });
  if (error) throw error;
}

export async function deletePushToken(token: string) {
  const { error } = await supabase.from('push_tokens').delete().eq('token', token);
  if (error) throw error;
}

/** Nothing saved yet means everything is on. */
export async function fetchNotificationSettings(): Promise<NotificationSettings> {
  const { data, error } = await supabase.from('notification_settings').select('plans, free, reminders').maybeSingle();
  if (error) throw error;
  return data ?? { plans: true, free: true, reminders: true };
}

export async function saveNotificationSettings(settings: NotificationSettings) {
  const user = await getSessionUser();
  if (!user) return;
  const { error } = await supabase.from('notification_settings').upsert({ profile_id: user.id, ...settings });
  if (error) throw error;
}

export async function getOrCreateFriendLink() {
  const user = await getSessionUser();
  if (!user) throw new Error('You need to sign in before sharing a friend link.');
  const { data, error } = await supabase.rpc('get_or_create_friend_link');
  if (error) throw error;
  if (typeof data !== 'string' || !data) throw new Error('Couldn’t create a friend link.');
  return data;
}

export async function resolveFriendLink(token: string): Promise<Person | null> {
  const { data, error } = await supabase.rpc('resolve_friend_link', { p_link_token: token });
  if (error) throw error;
  const row = data?.[0];
  return row ? toPerson({ ...row, id: row.profile_id }) : null;
}

export async function requestFriendByLink(token: string) {
  const { data, error } = await supabase.rpc('request_friend_by_link', { p_link_token: token });
  if (error) throw error;
  return typeof data === 'string' ? data : 'pending';
}

export async function respondToFriendRequest(friendshipId: string, action: 'accepted' | 'declined') {
  const { error } = await supabase.rpc('respond_to_friend_request', { p_friendship_id: friendshipId, p_action: action });
  if (error) throw error;
}

/** Ends a friendship, or withdraws a request that is still open. */
export async function removeFriend(personId: string) {
  const { error } = await supabase.rpc('remove_friend', { p_person: personId });
  if (error) throw error;
}

export async function blockPerson(personId: string) {
  const { error } = await supabase.rpc('block_person', { p_person: personId });
  if (error) throw error;
}

export async function fetchBlockedPeople(): Promise<Person[]> {
  const { data, error } = await supabase.rpc('blocked_people');
  if (error) throw error;
  return (data ?? []).map(toPerson);
}

export async function unblockPerson(personId: string) {
  const { error } = await supabase.from('blocks').delete().eq('blocked_id', personId);
  if (error) throw error;
}

export async function reportPerson(personId: string, reason: ReportReason, messageId?: string) {
  const { error } = await supabase.rpc('report_person', { p_person: personId, p_reason: reason, p_message_id: messageId ?? null });
  if (error) throw error;
}

export async function deleteAccount() {
  const { error } = await supabase.rpc('delete_account');
  if (error) throw error;
}
