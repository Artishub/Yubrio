import { faceColor, toLook } from '@/components/figure';
import { links } from '@/config/links';
import { copy } from '@/design/copy';
import { activityColors, brand, Colors, freeColor, newColor, openPage, settledPage } from '@/design/tokens';
import { bestTime, canSetOut, openTimes } from '@/lib/validation/rules';
import { Availability, Person, Room, Round } from '@/types';
import { displayName, displayTitle, nameList, wishName } from '@/utils/names';
import { roundNews, roundQuestion } from '@/utils/rounds';
import { answerSeats, arrivalSeats, emptySeats, isSettled, Seat } from '@/utils/seats';
import { clock, day, startLabel } from '@/utils/when';

export type AppState = {
  me: Person; people: Person[]; rooms: Room[]; rounds: Round[]; availability: Availability[];
  /** Where the pictures of the heads lie for the widget, and what its buttons have to show the app, see `key.ts`. */
  folder: string; key: string;
};
export type WidgetFace = { image?: string; color: string; letter: string };
export type WidgetButton = { label: string; url: string };
export type WidgetContent = {
  colors: Pick<Colors, 'page' | 'text' | 'soft' | 'main' | 'onMain' | 'quiet'>;
  title: string;
  /** Below the title: `text` next to the ring with its time, `short` where there is only room for one line. */
  text: string; short: string;
  /** In the middle of the ring. Without `ring`, the faces stand in a row. */
  ring: boolean; time?: string;
  faces: (WidgetFace & { filled: boolean; faded: boolean })[];
  /** How many are in, or have time. */
  count: number;
  url: string; buttons: WidgetButton[];
};
export type MeetupContent = {
  color: string; title: string; text: string; time: string; there: number; all: number; asOf: string;
  faces: (WidgetFace & { label: string; there: boolean })[];
  buttons: WidgetButton[];
};
export type WidgetAnswer = 'in' | 'out' | 'on_the_way' | 'there';

const app = `${links.scheme}://`;
const roomUrl = (room: Room) => `${app}room/${encodeURIComponent(room.id)}`;
const answerUrl = (room: Room, answer: WidgetAnswer, key: string) => `${app}answer?room=${encodeURIComponent(room.id)}&answer=${answer}&key=${key}`;

function toFace(person: Person, folder: string): WidgetFace {
  const look = toLook(person.figure);
  return { image: look ? `${folder}${pictureName(look.head, look.skin)}` : undefined, color: faceColor(person), letter: person.name.trim() ? [...displayName(person.name)][0].toUpperCase() : '' };
}

export function pictureName(head: number, skin: number) {
  return `${String(head).padStart(2, '0')}${skin}.webp`;
}

/** As many as fit, and a number for the others. */
function fitting<Item>(items: Item[], most: number, rest: (hidden: Item[]) => Item) {
  return items.length > most ? [...items.slice(0, most - 1), rest(items.slice(most - 1))] : items;
}

const more = (count: number, color: string): WidgetFace => ({ color, letter: `+${count}` });

/** The same order as on Today: a question, the next meetup, who has time, an own meetup that still waits. */
function contentAt({ me, people, rooms: allRooms, rounds, availability, folder, key }: AppState, now: number): WidgetContent {
  const rooms = allRooms.filter((room) => room.endAt > now && !room.round?.calledOff);
  const roundOf = (room: Room) => rounds.find((round) => round.id === room.round?.id);
  const plain = (room: Room) => displayTitle(room.title).replace(/[?!.…\s]+$/, '');
  const ringOf = (seats: Seat[], quiet: string) => ({
    ring: true, count: seats.filter((seat) => seat.filled).length,
    faces: fitting(seats.map(({ person, filled, faded }) => ({ ...toFace(person, folder), filled, faded })), 8, (hidden) => ({ ...more(hidden.length, quiet), filled: hidden.some((face) => face.filled), faded: false })),
  });

  const question = rooms.find((room) => !room.joined && !room.declined.includes(me.id));
  if (question) {
    const round = roundOf(question);
    const seats = answerSeats(question, people, me, round);
    const others = seats.filter((seat) => seat.filled).length;
    const creator = displayName(seats.find((seat) => seat.person.id === question.creatorId)?.person.name ?? '');
    const voting = question.times.length > 0;
    const colors = openPage(activityColors[question.activity]);
    const start = startLabel(question, now);
    return {
      colors, ...ringOf(seats, colors.quiet), time: voting ? copy.time.open : clock(question.startsAt),
      title: round ? roundQuestion(question, round, now) : `${plain(question)}?`,
      text: voting ? `${copy.home.asks(creator)}. ${copy.home.whenOpen}` : round ? `${roundNews(question, now)}.` : `${question.startsAt <= now ? copy.time.running(clock(question.endAt)) : day(question.startsAt, now)}. ${others > 1 ? copy.home.count(others) : copy.home.creatorIn(creator)}.`,
      short: voting ? copy.home.asks(creator) : round || question.startsAt <= now ? start : copy.home.asksWhen(creator, start),
      url: roomUrl(question),
      buttons: voting ? [{ label: copy.home.seeTimes, url: roomUrl(question) }] : [{ label: copy.home.join, url: answerUrl(question, 'in', key) }, { label: copy.widget.no, url: answerUrl(question, 'out', key) }],
    };
  }

  const next = rooms.find(isSettled);
  if (next) {
    const colors = settledPage(activityColors[next.activity]);
    const running = next.startsAt <= now;
    const ring = ringOf(answerSeats(next, people, me, roundOf(next)), colors.quiet);
    return {
      colors, ...ring, time: clock(running ? next.endAt : next.startsAt), title: displayTitle(next.title),
      text: `${running ? copy.time.running(clock(next.endAt)) : day(next.startsAt, now)}. ${copy.home.count(ring.count)}.`, short: startLabel(next, now),
      url: roomUrl(next), buttons: [],
    };
  }

  const free = availability.flatMap((item) => { const person = people.find((entry) => entry.id === item.personId); return person && item.expiresAt > now ? [{ ...item, person }] : []; });
  if (free.length) {
    const colors = openPage(freeColor);
    const names = free.map((item) => displayName(item.person.name));
    const [first] = free;
    const alone = free.length === 1;
    return {
      colors, ring: false, count: free.length, faces: fitting(free.map((item) => ({ ...toFace(item.person, folder), filled: true, faded: false })), 4, (hidden) => ({ ...more(hidden.length, colors.quiet), filled: true, faded: false })),
      title: alone ? copy.home.hasTime(names[0]) : copy.widget.haveTime(free.length),
      text: alone ? copy.home.until(clock(first.expiresAt), wishName(first.note)) : `${nameList(names)}.`, short: alone ? copy.time.until(clock(first.expiresAt)) : nameList(names),
      url: app, buttons: alone ? [{ label: copy.home.ask(names[0]), url: `${app}new?with=${encodeURIComponent(first.personId)}&what=${encodeURIComponent(first.note)}` }] : [],
    };
  }

  const waiting = rooms.find((room) => room.joined);
  if (waiting) {
    const colors = openPage(activityColors[waiting.activity]);
    const round = roundOf(waiting);
    const times = openTimes(waiting, now);
    const best = times.length ? bestTime(times).startsAt : 0;
    const ring = ringOf(answerSeats(waiting, people, me, round), colors.quiet);
    return {
      colors, ...ring, time: times.length ? copy.time.open : clock(waiting.startsAt), title: round ? roundQuestion(waiting, round, now) : plain(waiting),
      text: best ? copy.home.bestSoFar(`${day(best, now)} ${clock(best)}`) : round ? `${roundNews(waiting, now)}.` : `${day(waiting.startsAt, now)}. ${ring.count > 1 ? copy.home.count(ring.count) : copy.room.onlyYou}.`,
      short: best ? `${day(best, now)} ${clock(best)}` : startLabel(waiting, now), url: roomUrl(waiting), buttons: [],
    };
  }

  const begins = !people.length && !allRooms.length;
  const colors = openPage(begins ? brand : newColor);
  return { colors, ...ringOf(emptySeats(me), colors.quiet), title: begins ? copy.home.emptyTitle : copy.home.quietTitle, text: begins ? copy.home.emptyText : copy.home.quietText, short: begins ? copy.home.inviteFriends : copy.home.askSomeone, url: begins ? app : `${app}new`, buttons: [] };
}

/** What the widget shows from now on. It changes by itself when something starts or ends, and when "tomorrow" becomes "today". */
export function widgetTimeline(state: AppState, now: number) {
  const midnights = (time: number) => [0, 24].map((hours) => new Date(time).setHours(-hours, 0, 0, 0));
  const changes = [
    ...state.rooms.flatMap((room) => [room.startsAt, room.endAt, ...midnights(room.startsAt), ...room.times.flatMap((time) => [time.startsAt + room.endAt - room.startsAt, ...midnights(time.startsAt)]), ...(room.round?.answerBy ? [room.round.answerBy, ...midnights(room.round.answerBy)] : [])]),
    ...state.availability.map((item) => item.expiresAt),
  ].filter((time) => time > now).sort((one, other) => one - other);
  const entries = [now, ...changes].map((time) => ({ date: new Date(time), props: contentAt(state, time) }));
  return entries.filter((entry, index) => !index || JSON.stringify(entry.props) !== JSON.stringify(entries[index - 1].props)).slice(0, 40);
}

/** Shortly before and during a meetup: who is there and who is on the way. */
export function currentMeetup({ me, people, rooms, folder, key }: AppState, now: number): { room: Room; url: string; content: MeetupContent } | undefined {
  const room = rooms.find((item) => isSettled(item) && !item.round?.calledOff && canSetOut(item, now));
  if (!room) return undefined;
  const color = activityColors[room.activity];
  const seats = arrivalSeats(room, people, me);
  const own = room.progressByPerson[me.id];
  const running = room.startsAt <= now;
  const label = ({ person, filled, faded }: Seat) => {
    if (person.id === me.id) return copy.you;
    const later = room.arrivalByPerson[person.id];
    return filled ? copy.widget.there : !faded ? copy.widget.moving : later > now ? clock(later) : '';
  };
  return {
    room, url: roomUrl(room),
    content: {
      color, title: displayTitle(room.title), time: clock(running ? room.endAt : room.startsAt), text: [startLabel(room, now), room.placeName].filter(Boolean).join(', '),
      there: seats.filter((seat) => seat.filled).length, all: seats.length, asOf: copy.widget.asOf(clock(now)),
      faces: fitting(seats.map((seat) => ({ ...toFace(seat.person, folder), label: label(seat), there: seat.filled })), 6, (hidden) => ({ ...more(hidden.length, settledPage(color).quiet), label: '', there: false })),
      buttons: own === 'there' ? [] : [...(own ? [] : [{ label: copy.room.go, url: answerUrl(room, 'on_the_way', key) }]), { label: copy.room.arrive, url: answerUrl(room, 'there', key) }],
    },
  };
}
