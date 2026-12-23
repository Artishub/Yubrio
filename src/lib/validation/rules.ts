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

export function availabilityDurationMs(expiresIn: string, now = Date.now()) {
  if (expiresIn === 'until tonight') {
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return Math.max(0, end.getTime() - now);
  }
  const hours = Number.parseFloat(expiresIn);
  return (Number.isFinite(hours) ? hours : 3) * 60 * 60 * 1000;
}

export function formatRemainingDuration(expiresAt: number, now = Date.now()) {
  const minutes = Math.max(0, Math.ceil((expiresAt - now) / 60000));
  return minutes >= 60 ? `${Math.max(1, Math.floor(minutes / 60))}h left` : `${minutes}m left`;
}

export function canInviteToRoom(creatorId: string, viewerId: string, participantsCanInvite: boolean) {
  return creatorId === viewerId || participantsCanInvite;
}

export function filterInvitableFriendIds(friendIds: string[], viewerId: string, memberIds: string[] = [], invitedIds: string[] = []) {
  const excluded = new Set([viewerId, ...memberIds, ...invitedIds]);
  return [...new Set(friendIds)].filter((friendId) => !excluded.has(friendId));
}

export function isValidClockTime(value: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour < 24 && minute < 60;
}

/** Hours typed by hand, "1.5" or "1,5". Null unless above 0 and at most 24. */
export function parseHours(value: string) {
  const hours = Number(value.trim().replace(',', '.'));
  return Number.isFinite(hours) && hours > 0 && hours <= 24 ? hours : null;
}

/** Up to three start times for the rest of today, on the half hour and at least 30 minutes away. */
export function suggestStartTimes(now: Date) {
  const first = new Date(now.getTime() + 30 * 60 * 1000);
  first.setMinutes(first.getMinutes() > 30 ? 60 : first.getMinutes() > 0 ? 30 : 0, 0, 0);
  return [0, 90, 180]
    .map((minutes) => new Date(first.getTime() + minutes * 60 * 1000))
    .filter((time) => time.toDateString() === now.toDateString())
    .map((time) => `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`);
}

/** The next time the clock shows this value: today, or tomorrow if it has passed. */
export function nextClockTime(value: string, now: Date) {
  const [hour, minute] = value.trim().split(':').map(Number);
  const time = new Date(now);
  time.setHours(hour, minute, 0, 0);
  if (time <= now) time.setDate(time.getDate() + 1);
  return time;
}

/** When someone joins later: "in 30 minutes", "in 1 hour" or "around 22:30". */
export function arrivalTime(choice: string, now: Date) {
  if (choice === 'in 30 minutes') return new Date(now.getTime() + 30 * 60 * 1000);
  if (choice === 'in 1 hour') return new Date(now.getTime() + 60 * 60 * 1000);
  const clock = choice.replace('around ', '');
  return isValidClockTime(clock) ? nextClockTime(clock, now) : undefined;
}

/** "18:00–21:00" today, otherwise with the day in front. */
export function formatRoomTime(start: Date, end: Date, now: Date) {
  const clock = (date: Date) => date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const day = (date: Date) => {
    const midnight = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
    const daysAway = Math.round((midnight(date) - midnight(now)) / 86400000);
    if (daysAway === 0) return 'Today';
    if (daysAway === 1) return 'Tomorrow';
    return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  };
  if (start.toDateString() !== end.toDateString()) return `${day(start)} ${clock(start)}–${day(end)} ${clock(end)}`;
  return `${start.toDateString() === now.toDateString() ? '' : `${day(start)} `}${clock(start)}–${clock(end)}`;
}

/** "discord.gg/abc" and "https://…" become a link, a street or a bar name does not. */
export function parseLink(value: string) {
  const text = value.trim();
  if (/^https?:\/\/\S+$/i.test(text)) return text;
  return /^[\w-]+(\.[\w-]+)*\.[a-z]{2,}\/\S*$/i.test(text) ? `https://${text}` : null;
}

function toMilliseconds(value: number | Date) {
  return value instanceof Date ? value.getTime() : value;
}
