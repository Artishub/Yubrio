import { copy, locale } from '@/design/copy';
import { daysAway } from '@/lib/validation/rules';

/** "18:30", and in English "6:30 PM" or just "6 PM". */
export function clock(time: number) {
  return new Date(time).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' }).replace(/:00(?=\s?[ap]m$)/i, '');
}

/** "Heute", "Morgen", "Samstag", further away with the date. */
export function day(time: number, now: number) {
  const date = new Date(time);
  const days = daysAway(date, new Date(now));
  if (days === 0) return copy.time.today;
  if (days === 1) return copy.time.tomorrow;
  return date.toLocaleDateString(locale, days > 1 && days < 7 ? { weekday: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' });
}

/** For a card: "Heute 18:30", or "Läuft bis 22:00" once it has started. */
export function startLabel(room: { startsAt: number; endAt: number }, now: number) {
  return room.startsAt <= now ? copy.time.running(clock(room.endAt)) : `${day(room.startsAt, now)} ${clock(room.startsAt)}`;
}

/** For the page of a meetup: "Heute 18:30 bis 22:00". */
export function rangeLabel(room: { startsAt: number; endAt: number }, now: number) {
  const nextDay = daysAway(new Date(room.endAt), new Date(room.startsAt)) > 1;
  return copy.time.from(`${day(room.startsAt, now)} ${clock(room.startsAt)}`, `${nextDay ? `${day(room.endAt, now)} ` : ''}${clock(room.endAt)}`);
}

/** Inside a sentence: "um 18:30", "morgen um 18:30", "am Samstag um 18:30". */
export function inSentence(time: number, now: number) {
  const days = daysAway(new Date(time), new Date(now));
  if (days === 0) return copy.time.at.today(clock(time));
  if (days === 1) return copy.time.at.tomorrow(clock(time));
  return copy.time.at.day(day(time, now), clock(time));
}

/** "bis heute 16:30", "bis Donnerstag 16:30". */
export function byThen(time: number, now: number) {
  return copy.time.by(day(time, now), clock(time), daysAway(new Date(time), new Date(now)));
}

/** "heute", "morgen", "am Samstag". */
export function onDay(time: number, now: number) {
  return copy.time.on(day(time, now), daysAway(new Date(time), new Date(now)));
}

/** "in 45 Minuten", "in 3 Stunden", "in 2 Tagen". */
export function countdown(time: number, now: number) {
  const days = daysAway(new Date(time), new Date(now));
  if (days > 1) return copy.time.in.days(days);
  const minutes = Math.max(1, Math.round((time - now) / 60000));
  return minutes < 60 ? copy.time.in.minutes(minutes) : copy.time.in.hours(Math.round(minutes / 60));
}
