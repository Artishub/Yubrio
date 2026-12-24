import { copy } from '@/design/copy';
import { nextHalfHour } from '@/lib/validation/rules';
import { Availability, Circle, Message, Person, Room } from '@/types';

const now = Date.now();
const hour = 60 * 60 * 1000;
const soon = nextHalfHour(new Date(now));

export const currentUser: Person = { id: 'toni', name: 'Toni', figure: '0112100' };

export const people: Person[] = [
  { id: 'max', name: 'Max', figure: '0204310' },
  { id: 'lisa', name: 'Lisa', figure: '1300600' },
  { id: 'deniz', name: 'Deniz', figure: '2021000' },
  { id: 'jonas', name: 'Jonas', figure: '5015400' },
  { id: 'sarah', name: 'Sarah', figure: '4023500' },
  { id: 'alex', name: 'Alex', figure: '6040101' },
  { id: 'nora', name: 'Nora', figure: '3036000' },
  { id: 'amira', name: 'Amira', figure: '7014300' },
];

export const circles: Circle[] = [
  { id: 'close', name: copy.demo.groups[0], memberIds: ['max', 'lisa', 'sarah', 'nora'] },
  { id: 'football', name: copy.demo.groups[1], memberIds: ['jonas', 'max', 'alex', 'deniz', 'amira'] },
  { id: 'gaming', name: copy.demo.groups[2], memberIds: ['jonas', 'deniz'] },
];

const inDays = (days: number, hours: number) => { const time = new Date(now); time.setDate(time.getDate() + days); return time.setHours(hours, 0, 0, 0); };
const room = { guests: [], arrivalByPerson: {}, progressByPerson: {}, times: [], items: [], asked: [], joined: false, chatEnabled: true, participantsCanInvite: true };
export const rooms: Room[] = [
  { ...room, id: 'beer', activity: 'drinks', title: copy.activities.drinks.title, startsAt: soon, endAt: soon + 4 * hour, creatorId: 'max', people: ['max', 'lisa'], locationMode: 'in_person', placeName: copy.demo.place, arrivalByPerson: { lisa: soon + hour }, progressByPerson: { max: 'on_the_way' }, items: [{ id: 'cards', name: copy.demo.items[0], by: 'lisa' }, { id: 'speaker', name: copy.demo.items[1] }] },
  { ...room, id: 'gaming', activity: 'gaming', title: copy.activities.gaming.title, startsAt: inDays(1, 20), endAt: inDays(1, 23), creatorId: 'jonas', people: ['jonas', 'deniz', 'amira', 'toni'], joined: true, locationMode: 'online', onlineDetails: 'https://meet.example.com/zocken' },
  { ...room, id: 'pizza', activity: 'food', title: copy.activities.food.title, startsAt: inDays(3, 19), endAt: inDays(3, 22), creatorId: 'sarah', people: ['sarah', 'nora', 'max'], locationMode: 'undecided', times: [{ startsAt: inDays(1, 18), votes: ['sarah'] }, { startsAt: inDays(2, 19), votes: ['sarah', 'nora', 'max'] }, { startsAt: inDays(3, 19), votes: ['sarah', 'nora'] }] },
];

export const availability: Availability[] = [
  { id: 'sarah-free', personId: 'sarah', expiresAt: soon + 3 * hour, note: 'coffee', audience: 'everyone', audienceIds: [] },
  { id: 'alex-free', personId: 'alex', expiresAt: soon + 4 * hour, note: '', audience: 'everyone', audienceIds: [] },
  { id: 'nora-free', personId: 'nora', expiresAt: soon + 2 * hour, note: 'walk', audience: 'everyone', audienceIds: [] },
];

export const roomMessages: Record<string, Message[]> = {
  beer: [{ id: 'beer-1', author: people[0], body: copy.demo.chat[0] }, { id: 'beer-2', author: people[1], body: copy.demo.chat[1] }],
};
