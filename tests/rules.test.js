const assert = require('node:assert/strict');
const test = require('node:test');
const {
  audienceIncludes,
  bestTime,
  canInviteToRoom,
  canSetOut,
  clashing,
  daysAway,
  filterInvitableFriendIds,
  freeUntilRange,
  isRoomActive,
  isRoomInArchive,
  isWithinMaxDuration,
  nextOn,
  notificationTarget,
  openTimes,
  parseLink,
  roundState,
  sameSlot,
  suggestStartTimes,
  typedTime,
  usualMinimum,
  weeksLater,
} = require('../.test-build/rules.js');

const hour = 60 * 60 * 1000;

test('room duration accepts one minute through 24 hours, but not longer', () => {
  assert.equal(isWithinMaxDuration(0, hour), true);
  assert.equal(isWithinMaxDuration(0, 24 * hour), true);
  assert.equal(isWithinMaxDuration(0, 24 * hour + 1), false);
  assert.equal(isWithinMaxDuration(0, 0), false);
});

test('room expiry is strict at the end timestamp', () => {
  assert.equal(isRoomActive(100, 99), true);
  assert.equal(isRoomActive(100, 100), false);
});

test('expired rooms stay readable only during the short archive window', () => {
  assert.equal(isRoomInArchive(100, 100), true);
  assert.equal(isRoomInArchive(100, 100 + 2 * hour - 1), true);
  assert.equal(isRoomInArchive(100, 100 + 2 * hour), false);
  assert.equal(isRoomInArchive(101, 100), false);
});

test('audience visibility respects selected people and circle membership', () => {
  assert.equal(audienceIncludes({ audience: 'everyone', viewerId: 'friend' }), true);
  assert.equal(audienceIncludes({ audience: 'people', viewerId: 'friend', selectedProfileIds: ['friend'] }), true);
  assert.equal(audienceIncludes({ audience: 'people', viewerId: 'other', selectedProfileIds: ['friend'] }), false);
  assert.equal(audienceIncludes({ audience: 'circle', viewerId: 'friend', circleMemberIds: ['friend'] }), true);
  assert.equal(audienceIncludes({ audience: 'circle', viewerId: 'other', circleMemberIds: ['friend'] }), false);
});

test('invite permission always allows the creator and optionally participants', () => {
  assert.equal(canInviteToRoom('creator', 'creator', false), true);
  assert.equal(canInviteToRoom('creator', 'friend', true), true);
  assert.equal(canInviteToRoom('creator', 'friend', false), false);
});

test('room invite candidates exclude the viewer, members, and duplicate invites', () => {
  assert.deepEqual(
    filterInvitableFriendIds(['viewer', 'member', 'new-friend', 'already-invited', 'new-friend'], 'viewer', ['member'], ['already-invited']),
    ['new-friend'],
  );
});

test('suggested start times stay on today', () => {
  const at = (hours, minutes) => new Date(2026, 8, 9, hours, minutes, 20);
  const suggested = (hours, minutes) => suggestStartTimes(at(hours, minutes)).map((time) => new Date(time).toTimeString().slice(0, 5));
  assert.deepEqual(suggested(10, 0), ['10:15', '19:00']);
  assert.deepEqual(suggested(13, 46), ['14:00', '19:00']);
  assert.deepEqual(suggested(13, 56), ['14:15', '19:00']);
  assert.deepEqual(suggested(18, 10), ['18:30', '19:00']);
  assert.deepEqual(suggested(22, 40), ['23:00']);
  assert.deepEqual(suggested(23, 50), []);
});

test('free time reaches to midnight, or six hours when it is late', () => {
  const at = (day, hours, minutes = 0) => new Date(2026, 8, day, hours, minutes).getTime();
  assert.deepEqual(freeUntilRange(new Date(at(9, 17, 5))), { min: at(9, 17, 15), max: at(10, 0) });
  assert.deepEqual(freeUntilRange(new Date(at(9, 22, 0))), { min: at(9, 22, 15), max: at(10, 4, 15) });
});

test('a typed time is understood the way people write it', () => {
  const at = (day, hours, minutes = 0) => new Date(2026, 8, day, hours, minutes).getTime();
  const read = (text, range = {}) => typedTime(text, { min: at(9, 0), max: at(9, 23, 59), current: at(9, 19), twelve: false, ...range });
  for (const text of ['1410', '14:10', '14.10', ' 14 10 ', '14 Uhr 10', '14:10 Uhr', '14h10', '2:10 pm']) assert.equal(read(text), at(9, 14, 10), text);
  for (const [text, hours, minutes] of [['14', 14, 0], ['14 Uhr', 14, 0], ['930', 9, 30], ['0:05', 0, 5], ['24:00', 0, 0]]) assert.equal(read(text), at(9, hours, minutes), text);
  for (const text of ['', 'abends', '25', '14:75', '13 pm', '14:10:20', '-3']) assert.equal(read(text), null, text);
  const today = { min: at(9, 13, 46) + 20000 };
  assert.equal(read('13:50', today), at(9, 13, 50));
  assert.equal(read('13:30', today), null, 'already over');
  assert.equal(read('1', { min: at(9, 22, 15), max: at(10, 4, 15) }), at(10, 1), 'after midnight');
  const english = { twelve: true };
  assert.equal(read('8:20', english), at(9, 20, 20), 'evening stays evening');
  assert.equal(read('8:20 am', english), at(9, 8, 20));
  assert.equal(read('12 am', english), at(9, 0));
  assert.equal(read('2:10', { ...english, ...today, current: at(9, 14) }), at(9, 14, 10));
});

test('days are counted by the calendar, not by hours', () => {
  const now = new Date(2026, 7, 29, 23, 50);
  assert.equal(daysAway(new Date(2026, 7, 29, 0, 5), now), 0);
  assert.equal(daysAway(new Date(2026, 7, 30, 0, 5), now), 1);
  assert.equal(daysAway(new Date(2026, 9, 26), new Date(2026, 9, 24, 12)), 2);
});

test('only real links count as links', () => {
  assert.equal(parseLink(' https://meet.example.com/a '), 'https://meet.example.com/a');
  assert.equal(parseLink('discord.gg/abc'), 'https://discord.gg/abc');
  for (const text of ['', 'Café Mitte', 'Hauptstr. 5', 'Tor 3/4', 'javascript:alert(1)', 'https://a b']) assert.equal(parseLink(text), null);
});

test('the time with the most votes wins, and the earlier one when two are even', () => {
  const time = (startsAt, ...votes) => ({ startsAt, votes });
  assert.equal(bestTime([time(3, 'a', 'b'), time(1, 'a'), time(2, 'c', 'd')]).startsAt, 2);
  assert.equal(bestTime([time(2), time(1)]).startsAt, 1);
  const room = { startsAt: 10 * hour, endAt: 12 * hour, times: [time(1 * hour), time(10 * hour)] };
  assert.deepEqual(openTimes(room, 2 * hour).length, 2);
  assert.deepEqual(openTimes(room, 3 * hour).map((item) => item.startsAt), [10 * hour]);
});

test('setting out is offered from two hours before until the end, but not online or while voting', () => {
  const room = { startsAt: 10 * hour, endAt: 12 * hour, times: [], locationMode: 'undecided' };
  assert.equal(canSetOut(room, 8 * hour - 1), false);
  assert.equal(canSetOut(room, 8 * hour), true);
  assert.equal(canSetOut(room, 12 * hour), false);
  assert.equal(canSetOut({ ...room, locationMode: 'online' }, 9 * hour), false);
  assert.equal(canSetOut({ ...room, times: [{}] }, 9 * hour), false);
});

test('the next date of a round keeps weekday and time, also when the clocks change', () => {
  const wednesday = new Date(2026, 11, 30, 12, 0);
  assert.equal(nextOn(4, 19 * 60 + 30, wednesday), new Date(2026, 11, 31, 19, 30).getTime());
  assert.equal(nextOn(3, 12 * 60 + 30, wednesday), new Date(2027, 0, 6, 12, 30).getTime(), 'less than an hour away is too soon');
  assert.equal(nextOn(3, 13 * 60, wednesday), new Date(2026, 11, 30, 13, 0).getTime());
  assert.equal(weeksLater(new Date(2027, 2, 25, 19, 30).getTime(), 1), new Date(2027, 3, 1, 19, 30).getTime());
  assert.equal(sameSlot(new Date(2027, 2, 25, 19, 30).getTime(), new Date(2027, 3, 1, 19, 30).getTime()), true);
  assert.equal(sameSlot(new Date(2027, 2, 25, 19, 30).getTime(), new Date(2027, 2, 26, 19, 30).getTime()), false);
});

test('a round takes place once enough are in, and what is decided stays', () => {
  assert.deepEqual([2, 3, 4, 5, 6].map(usualMinimum), [2, 2, 3, 3, 4]);
  const round = { minimum: 4, answerBy: 1, calledOff: false };
  assert.equal(roundState(round, 1), 3);
  assert.equal(roundState(round, 4), 'on');
  assert.equal(roundState({ ...round, answerBy: undefined }, 3), 'on');
  assert.equal(roundState({ ...round, answerBy: undefined, calledOff: true }, 5), 'off');
});

test('a tapped notification only leads to rooms, rounds, friends and Today', () => {
  const room = '00000000-0000-0000-0000-0000000000aa';
  assert.deepEqual(notificationTarget({ kind: 'ask', room }), { page: 'room', id: room });
  assert.deepEqual(notificationTarget({ kind: 'added', round: room }), { page: 'round', id: room });
  assert.deepEqual(notificationTarget({ kind: 'friend' }), { page: 'friends' });
  assert.deepEqual(notificationTarget({ kind: 'free' }), { page: 'today' });
  for (const data of [undefined, {}, { route: '/you' }, { kind: 'x' }, { kind: 'ask', room: '../../you' }, { kind: 'added', round: '../you' }, { kind: 'ask', room: 7 }, { kind: 'friend', room: 'https://example.com' }]) assert.equal(notificationTarget(data), null);
});

test('a plan clashes when it runs at the same time, not when it only follows', () => {
  const plan = { startsAt: 10 * hour, endAt: 12 * hour };
  assert.equal(clashing([plan], [9 * hour], 2 * hour), plan);
  assert.equal(clashing([plan], [11 * hour], 5 * hour), plan);
  assert.equal(clashing([plan], [3 * hour, 11 * hour], hour), plan, 'one of several times is enough');
  assert.equal(clashing([plan], [8 * hour], 2 * hour), undefined);
  assert.equal(clashing([plan], [12 * hour], hour), undefined);
  assert.equal(clashing([plan], [], hour), undefined);
});
