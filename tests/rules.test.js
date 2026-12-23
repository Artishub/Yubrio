const assert = require('node:assert/strict');
const test = require('node:test');
const {
  arrivalTime,
  audienceIncludes,
  availabilityDurationMs,
  canInviteToRoom,
  filterInvitableFriendIds,
  formatRemainingDuration,
  formatRoomTime,
  isValidClockTime,
  isRoomActive,
  isRoomInArchive,
  isWithinMaxDuration,
  nextClockTime,
  parseHours,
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

test('until tonight expires at the end of the current day', () => {
  const late = new Date(2026, 7, 29, 23, 30, 0, 0).getTime();
  const duration = availabilityDurationMs('until tonight', late);
  const endOfDay = new Date(2026, 7, 29, 23, 59, 59, 999).getTime();
  assert.equal(late + duration, endOfDay);
  assert.ok(duration < hour);
});

test('custom availability keeps decimal-hour durations', () => {
  const start = new Date(2026, 7, 29, 18, 0, 0, 0).getTime();
  assert.equal(availabilityDurationMs('0.5h', start), 30 * 60 * 1000);
});

test('remaining availability rounds up without showing stale zero time', () => {
  const start = Date.now();
  assert.equal(formatRemainingDuration(start + 61 * 60 * 1000, start), '1h left');
  assert.equal(formatRemainingDuration(start + 1, start), '1m left');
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

test('custom room times use a strict 24-hour clock format', () => {
  assert.equal(isValidClockTime('18:30'), true);
  assert.equal(isValidClockTime('7:05'), true);
  assert.equal(isValidClockTime('24:00'), false);
  assert.equal(isValidClockTime('18:60'), false);
  assert.equal(isValidClockTime('tonight'), false);
});

test('typed hours accept a comma or a point', () => {
  assert.equal(parseHours('1,5'), 1.5);
  assert.equal(parseHours(' 1.5 '), 1.5);
  assert.equal(parseHours('24'), 24);
  for (const wrong of ['', '0', '-1', '24,5', '1,5,2', 'zwei']) assert.equal(parseHours(wrong), null);
});

test('suggested start times stay on today', () => {
  const at = (hour, minute) => new Date(2026, 8, 9, hour, minute, 20);
  assert.deepEqual(suggestStartTimes(at(16, 40)), ['17:30', '19:00', '20:30']);
  assert.deepEqual(suggestStartTimes(at(16, 0)), ['16:30', '18:00', '19:30']);
  assert.deepEqual(suggestStartTimes(at(22, 10)), ['23:00']);
  assert.deepEqual(suggestStartTimes(at(23, 45)), []);
});

test('a clock time that has passed means tomorrow', () => {
  const now = new Date(2026, 8, 30, 22, 0);
  assert.deepEqual(nextClockTime('22:30', now), new Date(2026, 8, 30, 22, 30));
  assert.deepEqual(nextClockTime('9:00', now), new Date(2026, 9, 1, 9, 0));
});

test('only real links count as links', () => {
  assert.equal(parseLink(' https://meet.example.com/a '), 'https://meet.example.com/a');
  assert.equal(parseLink('discord.gg/abc'), 'https://discord.gg/abc');
  for (const text of ['', 'Café Mitte', 'Hauptstr. 5', 'Tor 3/4', 'javascript:alert(1)', 'https://a b']) assert.equal(parseLink(text), null);
});

test('joining later at 22:30 means 22:30, not in 30 minutes', () => {
  const now = new Date(2026, 7, 29, 18, 5);
  assert.deepEqual(arrivalTime('around 22:30', now), new Date(2026, 7, 29, 22, 30));
  assert.deepEqual(arrivalTime('in 30 minutes', now), new Date(2026, 7, 29, 18, 35));
  assert.deepEqual(arrivalTime('in 1 hour', now), new Date(2026, 7, 29, 19, 5));
  assert.deepEqual(arrivalTime('around 01:00', now), new Date(2026, 7, 30, 1, 0));
});

test('a room that is not today shows its day', () => {
  const now = new Date(2026, 7, 29, 18, 5);
  const at = (day, hours) => new Date(2026, 7, day, hours, 0);
  assert.doesNotMatch(formatRoomTime(at(29, 19), at(29, 22), now), /Today|Tomorrow/);
  assert.match(formatRoomTime(at(30, 19), at(30, 22), now), /^Tomorrow /);
  assert.match(formatRoomTime(at(29, 23), at(30, 2), now), /^Today .*Tomorrow /);
});
