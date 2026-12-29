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
export const quarterHour = 15 * 60 * 1000;

/** The first quarter hour that is at least five minutes away. */
export function nextQuarter(now: Date) {
  return Math.ceil((now.getTime() + 5 * 60 * 1000) / quarterHour) * quarterHour;
}

/**
 * A time someone typed: "14", "1410", "14:10", "14 Uhr 10", "2:10 pm". It is the first one from `min` on, or null when it is not a time or later than `max`.
 * With a 12-hour clock and no am or pm, it stays in the same half of the day as `current`.
 */
export function typedTime(text: string, { min, max, current, twelve }: { min: number; max: number; current: number; twelve: boolean }) {
  const found = /^\s*(\d{1,2})(?:\s*(?::|\.|h|uhr|\s)\s*(\d{1,2})|(\d{2}))?\s*(?:uhr|h|:|\.)?\s*(?:([ap])\.?m?\.?)?\s*$/i.exec(text);
  if (!found) return null;
  const [hours, minutes] = [Number(found[1]), Number(found[2] ?? found[3] ?? 0)];
  const half = found[4]?.toLowerCase();
  if (minutes > 59 || hours > 24 || (half && (hours < 1 || hours > 12))) return null;
  const at = (hour: number) => {
    const date = new Date(min);
    date.setHours(hour % 24, minutes, 0, 0);
    if (date.getTime() < min) date.setDate(date.getDate() + 1);
    return date.getTime() <= max ? date.getTime() : null;
  };
  if (half) return at(hours % 12 + (half === 'p' ? 12 : 0));
  if (!twelve || hours < 1 || hours > 12) return at(hours);
  const afternoon = new Date(current).getHours() >= 12;
  return at(hours % 12 + (afternoon ? 12 : 0)) ?? at(hours % 12 + (afternoon ? 0 : 12));
}

/** Up to two start times for the rest of today: soon, and 19:00 or a bit later. */
export function suggestStartTimes(now: Date) {
  const soon = nextQuarter(now);
  const evening = new Date(now).setHours(19, 0, 0, 0);
  const later = evening >= soon + halfHour ? evening : soon + 3 * halfHour;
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

const hour = 2 * halfHour;

/** The next time this weekday and time of day come up, at least an hour away. 0 is Sunday. */
export function nextOn(weekday: number, minutes: number, now: Date) {
  const date = new Date(now);
  date.setDate(date.getDate() + (weekday - date.getDay() + 7) % 7);
  date.setHours(0, minutes, 0, 0);
  if (date.getTime() < now.getTime() + hour) { date.setDate(date.getDate() + 7); date.setHours(0, minutes, 0, 0); }
  return date.getTime();
}

/** The same weekday and time of day, some weeks later. */
export function weeksLater(time: number, weeks: number) {
  const date = new Date(time);
  return date.setDate(date.getDate() + 7 * weeks);
}

export function sameSlot(one: number, other: number) {
  const slot = (time: number) => { const date = new Date(time); return [date.getDay(), date.getHours(), date.getMinutes()].join(); };
  return slot(one) === slot(other);
}

/** From how many people on a round takes place, unless someone changes it: more than half. */
export function usualMinimum(people: number) {
  return Math.max(2, Math.floor(people / 2) + 1);
}

/** Whether a meetup of a round takes place. A number says how many are still missing. */
export function roundState(round: { minimum: number; answerBy?: number; calledOff: boolean }, coming: number) {
  if (round.calledOff) return 'off' as const;
  return coming >= round.minimum || !round.answerBy ? 'on' as const : round.minimum - coming;
}

/** The first plan that is not over before one of these times, and starts before it ends. */
export function clashing<Plan extends { startsAt: number; endAt: number }>(plans: Plan[], times: number[], length: number) {
  return plans.find((plan) => times.some((time) => plan.startsAt < time + length && plan.endAt > time));
}

/** How far "I’m free until" reaches: midnight, or six hours when it is already late. */
export function freeUntilRange(now: Date) {
  const min = nextQuarter(now);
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
export function notificationTarget(data: Record<string, unknown> | undefined): { page: 'room' | 'round'; id: string } | { page: 'friends' | 'today' } | null {
  const { kind, room, round } = data ?? {};
  const id = room ?? round;
  if (id) return typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id) ? { page: room ? 'room' : 'round', id } : null;
  if (kind === 'friend') return { page: 'friends' };
  return kind === 'free' ? { page: 'today' } : null;
}

function toMilliseconds(value: number | Date) {
  return value instanceof Date ? value.getTime() : value;
}
