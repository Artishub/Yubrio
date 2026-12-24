const assert = require('node:assert/strict');
const test = require('node:test');
const {
  audienceIncludes,
  bestTime,
  canInviteToRoom,
  canSetOut,
  daysAway,
  filterInvitableFriendIds,
  freeUntilRange,
  isRoomActive,
  isRoomInArchive,
  isWithinMaxDuration,
  notificationTarget,
  openTimes,
  parseLink,
  suggestStartTimes,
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
  assert.deepEqual(suggested(10, 0), ['10:30', '19:00']);
  assert.deepEqual(suggested(16, 40), ['17:30', '19:00']);
  assert.deepEqual(suggested(18, 10), ['19:00', '20:30']);
  assert.deepEqual(suggested(22, 10), ['23:00']);
  assert.deepEqual(suggested(23, 45), []);
});

test('free time reaches to midnight, or six hours when it is late', () => {
  const at = (day, hours, minutes = 0) => new Date(2026, 8, day, hours, minutes).getTime();
  assert.deepEqual(freeUntilRange(new Date(at(9, 17, 5))), { min: at(9, 18), max: at(10, 0) });
  assert.deepEqual(freeUntilRange(new Date(at(9, 22, 0))), { min: at(9, 22, 30), max: at(10, 4, 30) });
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

test('a tapped notification only leads to rooms, friends and Today', () => {
  const room = '00000000-0000-0000-0000-0000000000aa';
  assert.deepEqual(notificationTarget({ kind: 'ask', room }), { page: 'room', room });
  assert.deepEqual(notificationTarget({ kind: 'friend' }), { page: 'friends' });
  assert.deepEqual(notificationTarget({ kind: 'free' }), { page: 'today' });
  for (const data of [undefined, {}, { route: '/you' }, { kind: 'x' }, { kind: 'ask', room: '../../you' }, { kind: 'friend', room: 'https://example.com' }]) assert.equal(notificationTarget(data), null);
});
