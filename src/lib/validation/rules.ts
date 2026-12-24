export type AudienceRule = {
  audience: 'everyone' | 'circle' | 'people';
  viewerId: string;
  circleMemberIds?: string[];
  selectedProfileIds?: string[];
};

export function isWithinMaxDuration(startAt: number | Date, endAt: number | Date, maxHours = 24) {
  const start = toMilliseconds(startAt);
  const end = toMilliseconds(endAt);
  const duration = end - start;
  return duration > 0 && duration <= maxHours * 60 * 60 * 1000;
}

export function isRoomActive(endAt: number, now = Date.now()) {
  return endAt > now;
}

export function isRoomInArchive(endAt: number, now = Date.now(), archiveHours = 2) {
  return endAt <= now && endAt > now - archiveHours * 60 * 60 * 1000;
}

export function audienceIncludes({ audience, viewerId, circleMemberIds = [], selectedProfileIds = [] }: AudienceRule) {
  if (audience === 'everyone') return true;
  if (audience === 'circle') return circleMemberIds.includes(viewerId);
  return selectedProfileIds.includes(viewerId);
}

export function canInviteToRoom(creatorId: string, viewerId: string, participantsCanInvite: boolean) {
  return creatorId === viewerId || participantsCanInvite;
}

export function filterInvitableFriendIds(friendIds: string[], viewerId: string, memberIds: string[] = [], invitedIds: string[] = []) {
  const excluded = new Set([viewerId, ...memberIds, ...invitedIds]);
  return [...new Set(friendIds)].filter((friendId) => !excluded.has(friendId));
}

const halfHour = 30 * 60 * 1000;

/** The first full or half hour that is at least 30 minutes away. */
export function nextHalfHour(now: Date) {
  const time = new Date(now.getTime() + halfHour);
  time.setMinutes(time.getMinutes() > 30 ? 60 : time.getMinutes() > 0 ? 30 : 0, 0, 0);
  return time.getTime();
}

/** Up to two start times for the rest of today: soon, and 19:00 or a bit later. */
export function suggestStartTimes(now: Date) {
  const soon = nextHalfHour(now);
  const evening = new Date(now).setHours(19, 0, 0, 0);
  const later = evening >= soon + 2 * halfHour ? evening : soon + 3 * halfHour;
  return [soon, later].filter((time) => new Date(time).toDateString() === now.toDateString());
}

type OfferedTime = { startsAt: number; votes: string[] };

/** Without the times that would already be over. */
export function openTimes<Time extends OfferedTime>(room: { startsAt: number; endAt: number; times: Time[] }, now: number) {
  return room.times.filter((time) => time.startsAt + room.endAt - room.startsAt > now);
}

/** Most votes win, and the earlier time when two have the same. */
export function bestTime<Time extends OfferedTime>(times: Time[]) {
  return times.reduce((best, time) => time.votes.length > best.votes.length || (time.votes.length === best.votes.length && time.startsAt < best.startsAt) ? time : best);
}

/** "On my way" makes sense from two hours before the start, and not for online meetups. */
export function canSetOut(room: { startsAt: number; endAt: number; times: unknown[]; locationMode: string }, now: number) {
  return !room.times.length && room.locationMode !== 'online' && room.startsAt - 4 * halfHour <= now && room.endAt > now;
}

/** How far "I’m free until" reaches: midnight, or six hours when it is already late. */
export function freeUntilRange(now: Date) {
  const min = nextHalfHour(now);
  const midnight = new Date(now).setHours(24, 0, 0, 0);
  return { min, max: midnight - min >= 4 * 60 * 60 * 1000 ? midnight : min + 6 * 60 * 60 * 1000 };
}

/** 0 for today, 1 for tomorrow. Counts calendar days, not hours. */
export function daysAway(date: Date, now: Date) {
  const midnight = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  return Math.round((midnight(date) - midnight(now)) / 86400000);
}

/** "discord.gg/abc" and "https://…" become a link, a street or a bar name does not. */
export function parseLink(value: string) {
  const text = value.trim();
  if (/^https?:\/\/\S+$/i.test(text)) return text;
  return /^[\w-]+(\.[\w-]+)*\.[a-z]{2,}\/\S*$/i.test(text) ? `https://${text}` : null;
}

/** Where a notification leads. Only pages of the app, never an address from outside. */
export function notificationTarget(data: Record<string, unknown> | undefined): { page: 'room'; room: string } | { page: 'friends' | 'today' } | null {
  const { kind, room } = data ?? {};
  if (typeof room === 'string') return /^[0-9a-f-]{36}$/i.test(room) ? { page: 'room', room } : null;
  if (kind === 'friend') return { page: 'friends' };
  return kind === 'free' ? { page: 'today' } : null;
}

function toMilliseconds(value: number | Date) {
  return value instanceof Date ? value.getTime() : value;
}
