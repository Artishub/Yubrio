import { copy } from '@/design/copy';
import { nextHalfHour } from '@/lib/validation/rules';
import { Availability, Circle, Message, Person, Room, Round } from '@/types';
import { roundName } from '@/utils/rounds';

const now = Date.now();
const hour = 60 * 60 * 1000;
const soon = nextHalfHour(new Date(now));

export const currentUser: Person = { id: 'toni', name: 'Toni', figure: '0813' };

export const people: Person[] = [
  { id: 'max', name: 'Max', figure: '1401' },
  { id: 'lisa', name: 'Lisa', figure: '0202' },
  { id: 'deniz', name: 'Deniz', figure: '1130' },
  { id: 'jonas', name: 'Jonas', figure: '1005' },
  { id: 'sarah', name: 'Sarah', figure: '0114' },
  { id: 'alex', name: 'Alex', figure: '1343' },
  { id: 'nora', name: 'Nora', figure: '0406' },
  { id: 'amira', name: 'Amira', figure: '0630' },
];

export const circles: Circle[] = [
  { id: 'close', name: copy.demo.groups[0], memberIds: ['max', 'lisa', 'sarah', 'nora'] },
  { id: 'football', name: copy.demo.groups[1], memberIds: ['jonas', 'max', 'alex', 'deniz', 'amira'] },
  { id: 'gaming', name: copy.demo.groups[2], memberIds: ['jonas', 'deniz'] },
];

const inDays = (days: number, hours: number, minutes = 0) => { const time = new Date(now); time.setDate(time.getDate() + days); return time.setHours(hours, minutes, 0, 0); };
const regular = inDays(2, 19, 30);
const room = { guests: [], arrivalByPerson: {}, progressByPerson: {}, times: [], items: [], asked: [], declined: [], calledOff: false, joined: false, chatEnabled: true, participantsCanInvite: true };
export const rooms: Room[] = [
  { ...room, id: 'beer', activity: 'drinks', title: copy.activities.drinks.title, startsAt: soon, endAt: soon + 4 * hour, creatorId: 'max', people: ['max', 'lisa', 'deniz', 'nora'], locationMode: 'in_person', placeName: copy.demo.place, arrivalByPerson: { lisa: soon + hour }, progressByPerson: { max: 'on_the_way' }, items: [{ id: 'cards', name: copy.demo.items[0], by: 'lisa' }, { id: 'speaker', name: copy.demo.items[1] }] },
  { ...room, id: 'gaming', activity: 'gaming', title: copy.activities.gaming.title, startsAt: inDays(1, 20), endAt: inDays(1, 23), creatorId: 'jonas', people: ['jonas', 'deniz', 'amira', 'toni'], joined: true, locationMode: 'online', onlineDetails: 'https://meet.example.com/zocken' },
  { ...room, id: 'pizza', activity: 'food', title: copy.activities.food.title, startsAt: inDays(3, 19), endAt: inDays(3, 22), creatorId: 'sarah', people: ['sarah', 'nora', 'max'], locationMode: 'undecided', times: [{ startsAt: inDays(1, 18), votes: ['sarah'] }, { startsAt: inDays(2, 19), votes: ['sarah', 'nora', 'max'] }, { startsAt: inDays(3, 19), votes: ['sarah', 'nora'] }] },
  { ...room, id: 'regular-next', activity: 'drinks', title: roundName(regular), startsAt: regular, endAt: regular + 3 * hour, creatorId: 'jonas', people: ['jonas', 'lisa', 'nora'], locationMode: 'undecided', round: { id: 'regular', minimum: 4, answerBy: regular - 3 * hour, hostId: 'lisa' } },
];

const members = (ids: string[]) => ids.map((id) => ({ ...[currentUser, ...people].find((person) => person.id === id)!, joined: true }));
/** How many came each time, the last one first. 0 means it did not take place. */
const past = (days: number, every: number, hours: number, minutes: number, counts: number[]) => counts.map((coming, index) => ({ startsAt: inDays(days - (index + 1) * every, hours, minutes), coming, calledOff: !coming })).reverse();
export const rounds: Round[] = [
  { id: 'regular', activity: 'drinks', title: roundName(regular), creatorId: 'jonas', members: members(['lisa', 'nora', 'max', 'toni', 'amira', 'jonas']), minimum: 4, weeks: 1, length: 3 * hour, regularAt: inDays(9, 19, 30), nextAt: inDays(9, 19, 30), locationMode: 'undecided', history: past(2, 7, 19, 30, [6, 5, 4, 6, 5, 0, 4, 6, 6, 5, 4, 6]) },
  { id: 'games', activity: 'gaming', title: copy.demo.round, creatorId: 'toni', members: members(['toni', 'deniz', 'alex', 'jonas']), minimum: 3, weeks: 2, length: 3 * hour, regularAt: inDays(6, 20), nextAt: inDays(6, 20), locationMode: 'undecided', history: past(6, 14, 20, 0, [4, 3, 0, 4, 3]) },
];

export const availability: Availability[] = [
  { id: 'sarah-free', personId: 'sarah', expiresAt: soon + 3 * hour, note: 'coffee', audience: 'everyone', audienceIds: [] },
  { id: 'alex-free', personId: 'alex', expiresAt: soon + 4 * hour, note: '', audience: 'everyone', audienceIds: [] },
  { id: 'nora-free', personId: 'nora', expiresAt: soon + 2 * hour, note: 'walk', audience: 'everyone', audienceIds: [] },
];

export const roomMessages: Record<string, Message[]> = {
  beer: [{ id: 'beer-1', author: people[0], body: copy.demo.chat[0] }, { id: 'beer-2', author: people[1], body: copy.demo.chat[1] }],
};
