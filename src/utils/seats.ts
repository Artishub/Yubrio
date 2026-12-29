import { copy } from '@/design/copy';
import { roundState } from '@/lib/validation/rules';
import { Person, Room, Round } from '@/types';
import { displayName } from '@/utils/names';

/** A place in the ring. `filled` closes the ring there, `faded` shows someone who has not answered or set out yet. */
export type Seat = { person: Person; filled: boolean; faded: boolean };

/** Places nobody has taken yet. */
const free: Seat[] = ['a', 'b', 'c'].map((id) => ({ person: { id, name: '' }, filled: false, faded: true }));

/** Everyone in a meetup, as far as this person may see them, without yourself. */
export function otherMembers(room: Room, friends: Person[], me: Person) {
  const known = new Map([...friends, ...(room.participantDetails ?? [])].map((person) => [person.id, person]));
  return room.people.flatMap((id) => id !== me.id && known.has(id) ? [known.get(id)!] : []);
}

/** Whoever asked, also when they are not in themselves. */
export function creatorName(room: Room, friends: Person[]) {
  return displayName([...friends, ...(room.participantDetails ?? [])].find((person) => person.id === room.creatorId)?.name ?? '');
}

/** Who is in so far, for someone who has not answered. */
export function comingSoFar(room: Room, friends: Person[], count: number) {
  return !count ? copy.room.nobody : count === 1 && room.people.includes(room.creatorId ?? '') ? copy.home.creatorIn(creatorName(room, friends)) : copy.home.count(count);
}

/** Without the link guests who cannot come. */
export function comingGuests(room: Room) {
  return room.guests.filter((guest) => guest.answer !== 'no');
}

/** The time is set, you are in, and you are not alone. A round also needs enough people. */
export function isSettled(room: Room) {
  const coming = room.people.length + comingGuests(room).length;
  return room.joined && !room.calledOff && !room.times.length && (room.round ? roundState({ ...room.round, calledOff: false }, coming) === 'on' : coming > 1);
}

/** Who was asked and has not answered. In a round everyone sees that, otherwise only whoever asked. */
export function silentPeople(room: Room, friends: Person[], me: Person, round: Round | undefined): Person[] {
  const known = new Map([...friends.filter((person) => room.asked.includes(person.id)), ...(round?.members ?? [])].map((person) => [person.id, person]));
  return [...known.values()].filter((person) => person.id !== me.id && !room.people.includes(person.id) && !room.declined.includes(person.id));
}

/** You first, then everyone who is in, then those who have not answered. */
export function answerSeats(room: Room, friends: Person[], me: Person, round: Round | undefined): Seat[] {
  const seats = [
    { person: me, filled: room.joined, faded: false },
    ...[...otherMembers(room, friends, me), ...comingGuests(room)].map((person) => ({ person, filled: true, faded: false })),
    ...silentPeople(room, friends, me, round).map((person) => ({ person, filled: false, faded: true })),
  ];
  return seats.length > 1 ? seats : [...seats, ...free];
}

/** You, with room for more. */
export function emptySeats(me: Person): Seat[] {
  return [{ person: me, filled: true, faded: false }, ...free];
}

/** Shortly before and during a meetup: the ring closes with everyone who is there. */
export function arrivalSeats(room: Room, friends: Person[], me: Person): Seat[] {
  const guests = comingGuests(room);
  const progress = (id: string) => guests.find((guest) => guest.id === id)?.progress ?? room.progressByPerson[id];
  const rank = (id: string) => progress(id) === 'there' ? 0 : progress(id) ? 1 : 2;
  const others = [...otherMembers(room, friends, me), ...guests].sort((a, b) => rank(a.id) - rank(b.id));
  return [me, ...others].map((person) => ({ person, filled: progress(person.id) === 'there', faded: person.id !== me.id && !progress(person.id) }));
}
