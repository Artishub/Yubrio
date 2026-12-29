import { copy, locale } from '@/design/copy';
import { roundState, sameSlot, weeksLater } from '@/lib/validation/rules';
import { Room, Round } from '@/types';
import { comingGuests } from '@/utils/seats';
import { byThen, clock, day, inSentence } from '@/utils/when';

/** The same two days the database waits for (migration 0022). */
const ahead = 48 * 60 * 60 * 1000;

export function askedOn(round: Round) {
  return round.nextAt - ahead;
}

function weekday(time: number) {
  return new Date(time).toLocaleDateString(locale, { weekday: 'long' });
}

/** "Donnerstagsrunde", as long as nobody gives it a name of its own. */
export function roundName(time: number) {
  return copy.round.named(weekday(time));
}

/** "Jeden Donnerstag um 19:30", "Alle 2 Wochen am Donnerstag um 19:30". */
export function rhythm(time: number, weeks: number) {
  return copy.round.rhythm(weeks, weekday(time), clock(time));
}

/** "Donnerstag wie immer?", or "Diesmal am Freitag um 20:00?" when it was moved. */
export function roundQuestion(room: Room, round: Round, now: number) {
  return sameSlot(room.startsAt, round.regularAt) ? copy.round.asUsual(day(room.startsAt, now)) : copy.round.moved(inSentence(room.startsAt, now));
}

/** Whether it takes place, or how many are missing and until when. Nothing for meetups outside of a round. */
export function roundNews(room: Room, now: number) {
  if (!room.round) return '';
  const state = roundState({ ...room.round, calledOff: room.calledOff }, room.people.length + comingGuests(room).length);
  if (state === 'off') return copy.round.off;
  if (state === 'on') return copy.round.on;
  const { answerBy } = room.round;
  return copy.round.missing(state, answerBy && answerBy > now ? byThen(answerBy, now) : undefined);
}

/** In demo mode, the turn moves on like in the database (migration 0022): to the next one in line who has not said no. */
export function passTurn(room: Room, round: Round | undefined): Room {
  if (!room.round?.hostId || !round || !room.declined.includes(room.round.hostId)) return room;
  return { ...room, round: { ...room.round, hostId: round.members.find((member) => member.joined && !room.declined.includes(member.id))?.id } };
}

/** In demo mode, asks like the database does: two days before, and then plans the next date. */
export function askNow(round: Round, viewerId: string, now: number): { asked?: Room; next: Round } {
  if (askedOn(round) > now) return { next: round };
  const next = weeksLater(round.regularAt, round.weeks);
  const place = round.placeName ?? round.onlineDetails;
  return {
    next: { ...round, regularAt: next, nextAt: next },
    asked: {
      id: `room-${now}`, activity: round.activity, title: round.title, startsAt: round.nextAt, endAt: round.nextAt + round.length, creatorId: round.creatorId, locationMode: round.locationMode, placeName: round.placeName, onlineDetails: round.onlineDetails,
      people: [], guests: [], joined: false, arrivalByPerson: {}, progressByPerson: {}, times: [], items: [], asked: round.members.flatMap((member) => member.id === viewerId ? [] : [member.id]), declined: [], calledOff: false, chatEnabled: true, participantsCanInvite: true,
      round: { id: round.id, minimum: round.minimum, answerBy: round.nextAt - 3 * 60 * 60 * 1000, hostId: place ? undefined : round.members.find((member) => member.joined)?.id },
    },
  };
}
