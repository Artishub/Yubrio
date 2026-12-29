// Runs the real migrations in an in-process Postgres and checks who may read and change what.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { before, test } = require('node:test');
const { PGlite } = require('@electric-sql/pglite');
const { pgcrypto } = require('@electric-sql/pglite/contrib/pgcrypto');

const migrations = path.join(__dirname, '..', 'database', 'migrations');
const id = (letter) => `00000000-0000-0000-0000-00000000000${letter}`;
const [anna, ben, cem, dana] = ['a', 'b', 'c', 'd'].map(id);
let db;

// The server works with the test database instead of the one on Neon.
const { pool } = require('../.test-build/_lib/database.js');
const push = require('../.test-build/_lib/push.js');
const linkPage = require('../.test-build/r/[token].js');
const friendPage = require('../.test-build/friend/[token].js');
const addPage = require('../.test-build/add/[token].js');
const { deliver } = push;
pool.query = async (sql, params) => { await asNobody(); return db.query(sql, params); };
pool.connect = async () => ({ query: pool.query, release() {} });
// What waits in the outbox is looked at here. Only the tests for sending really send.
push.deliver = async () => {};
const visit = async (token, cookie = '', language = 'de-DE') => {
  const response = await linkPage.GET(new Request(`https://yubrio.test/r/${token}`, { headers: { cookie, 'accept-language': language } }));
  return { status: response.status, html: await response.text() };
};
const send = async (token, cookie, fields) => {
  const response = await linkPage.POST(new Request(`https://yubrio.test/r/${token}`, { method: 'POST', headers: { cookie, 'accept-language': 'de' }, body: new URLSearchParams(fields) }));
  return { status: response.status, cookie: response.headers.get('set-cookie')?.split(';')[0], html: await response.text() };
};
const reply = (token, name, answer, cookie = '', times = []) => send(token, cookie, [['name', name], ['answer', answer], ...times.map((time) => ['time', time])]);
const calendar = async (token, cookie = '') => (await linkPage.GET(new Request(`https://yubrio.test/r/${token}?calendar`, { headers: { cookie } }))).text();
const friend = async (token) => (await friendPage.GET(new Request(`https://yubrio.test/api/friend/${token}`))).json();
const makeLink = async (person, room) => (await as(person, `insert into room_links (room_id, time_zone) values ($1, 'Europe/Berlin') returning token`, [room]))[0].token;

// What Neon provides once the Data API is on. The app cannot open the schema "auth", only the rules can.
const neonBase = `
  create role anonymous nologin; create role authenticated nologin;
  create schema auth;
  create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub')::uuid $$;`;

const asNobody = () => db.query(`select set_config('request.jwt.claims', '', false)`);
const as = async (person, sql, params) => {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [person ? JSON.stringify({ sub: person, role: 'authenticated' }) : '']);
  await db.exec(person ? 'set role authenticated' : 'set role anonymous');
  try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); }
};
const signUp = async (person, name) => {
  await db.query('insert into login."user" (id, name, email, "emailVerified") values ($1, $2, $3, true)', [person, '', `${person}@example.com`]);
  await db.query('insert into profiles (id, display_name, initials) values ($1, $2, $3)', [person, name, name[0]]);
};
const asServer = async (sql, params) => (await db.query(sql, params)).rows;
const openRoom = async (person, title, onlyFor) => (await as(person,
  `select id from create_room_atomic('coffee', $1, now(), now() + interval '2 hours', 'undecided', null, null, true, true, $2, '{}', $3)`,
  [title, onlyFor ? 'people' : 'everyone', onlyFor ?? []]))[0].id;

before(async () => {
  db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(neonBase);
  for (const file of fs.readdirSync(migrations).sort()) await db.exec(fs.readFileSync(path.join(migrations, file), 'utf8'));
  for (const [person, name] of [[anna, 'Anna'], [ben, 'Ben'], [cem, 'Cem'], [dana, 'Dana']]) await signUp(person, name);
  await db.query(`insert into friendships (requester_id, addressee_id, status) values ($1, $2, 'accepted'), ($3, $4, 'accepted')`, [anna, ben, cem, dana]);
});

test('someone with their own room cannot read, write or delete anything in a stranger’s room', async () => {
  const room = await openRoom(cem, 'Privat', [dana]);
  await as(cem, 'insert into room_messages (room_id, author_id, body) values ($1, $2, $3)', [room, cem, 'geheim']);
  await as(cem, `insert into room_suggestions (room_id, author_id, activity, title) values ($1, $2, 'food', 'geheim')`, [room, cem]);
  await openRoom(anna, 'Eigener Raum');

  assert.deepEqual(await as(anna, 'select body from room_messages where room_id = $1', [room]), []);
  assert.deepEqual(await as(anna, 'select title from room_suggestions where room_id = $1', [room]), []);
  await assert.rejects(as(anna, `insert into room_suggestions (room_id, author_id, activity, title) values ($1, $2, 'food', 'x')`, [room, anna]), /row-level security/);
  await as(anna, 'delete from room_suggestions where room_id = $1', [room]).catch(() => {});
  assert.equal((await asServer('select 1 from room_suggestions where room_id = $1', [room])).length, 1);
});

test('people in the room can read and write messages and suggestions', async () => {
  const room = await openRoom(cem, 'Zusammen', [dana]);
  await as(dana, 'insert into room_members (room_id, profile_id) values ($1, $2)', [room, dana]);
  await as(dana, 'insert into room_messages (room_id, author_id, body) values ($1, $2, $3)', [room, dana, 'bin da']);
  await as(dana, `insert into room_suggestions (room_id, author_id, activity, title) values ($1, $2, 'food', 'Pizza')`, [room, dana]);
  assert.deepEqual(await as(cem, 'select body from room_messages where room_id = $1', [room]), [{ body: 'bin da' }]);
  assert.deepEqual(await as(cem, 'select title from room_suggestions where room_id = $1', [room]), [{ title: 'Pizza' }]);
});

test('nobody can write into an ended room', async () => {
  const [{ id: room }] = await asServer(`insert into rooms (creator_id, activity, title, starts_at, ends_at) values ($1, 'walk', 'Vorbei', now() - interval '3 hours', now() - interval '1 hour') returning id`, [cem]);
  await assert.rejects(as(cem, 'insert into room_messages (room_id, author_id, body) values ($1, $2, $3)', [room, cem, 'x']), /row-level security/);
  await assert.rejects(as(cem, `insert into room_suggestions (room_id, author_id, activity, title) values ($1, $2, 'food', 'x')`, [room, cem]), /row-level security/);
});

test('a block closes everything between two people and only the blocker can lift it', async () => {
  const [ella, finn] = ['e', 'f'].map(id);
  for (const [person, name] of [[ella, 'Ella'], [finn, 'Finn']]) await signUp(person, name);
  await asServer(`insert into friendships (requester_id, addressee_id, status) values ($1, $2, 'accepted'), ($1, $3, 'accepted'), ($2, $3, 'accepted')`, [ella, finn, ben]);
  const ellasRoom = await openRoom(ella, 'Bei Ella');
  const bensRoom = await openRoom(ben, 'Bei Ben');
  for (const person of [ella, finn]) await as(person, 'insert into room_members (room_id, profile_id) values ($1, $2)', [bensRoom, person]);
  await as(finn, 'insert into room_members (room_id, profile_id) values ($1, $2)', [ellasRoom, finn]);
  await as(finn, 'insert into room_messages (room_id, author_id, body) values ($1, $2, $3)', [bensRoom, finn, 'fies']);
  await as(finn, `select id from publish_availability_atomic(now() + interval '3 hours')`);
  assert.equal((await as(ella, 'select 1 from availability where profile_id = $1', [finn])).length, 1);

  await as(ella, 'select block_person($1)', [finn]);
  assert.deepEqual(await as(finn, 'select id from rooms where id = $1', [ellasRoom]), []);
  assert.deepEqual(await as(ella, 'select id from availability where profile_id = $1', [finn]), []);
  assert.deepEqual(await as(ella, 'select body from room_messages where room_id = $1', [bensRoom]), []);
  assert.equal((await as(ben, 'select body from room_messages where room_id = $1', [bensRoom])).length, 1);
  await as(ben, 'insert into room_invites (room_id, inviter_id, invitee_id) values ($1, $2, $3)', [bensRoom, ben, finn]);
  await as(ben, 'insert into room_members (room_id, profile_id) values ($1, $2)', [ellasRoom, ben]);
  await as(ben, 'insert into room_invites (room_id, inviter_id, invitee_id) values ($1, $2, $3)', [ellasRoom, ben, finn]);
  assert.deepEqual(await as(finn, 'select id from rooms where id = $1', [ellasRoom]), []);

  const [{ token }] = await as(ella, 'select get_or_create_friend_link() as token');
  await assert.rejects(as(finn, 'select request_friend_by_link($1)', [token]), /unavailable/);
  assert.deepEqual(await as(finn, 'select * from blocks'), []);
  await as(finn, 'delete from blocks');
  assert.deepEqual(await as(ella, 'select display_name from blocked_people()'), [{ display_name: 'Finn' }]);

  await as(ella, 'delete from blocks where blocked_id = $1', [finn]);
  assert.deepEqual(await as(finn, 'select request_friend_by_link($1) as status', [token]), [{ status: 'pending' }]);
  const [{ id: request }] = await as(ella, `select id from friendships where status = 'pending'`);
  await as(ella, `select respond_to_friend_request($1, 'declined')`, [request]);
  assert.deepEqual(await as(finn, 'select request_friend_by_link($1) as status', [token]), [{ status: 'pending' }]);
});

test('a removed friend no longer sees new rooms and leaves the circles', async () => {
  const [gina, hugo] = ['1', '2'].map(id);
  for (const [person, name] of [[gina, 'Gina'], [hugo, 'Hugo']]) await signUp(person, name);
  await asServer(`insert into friendships (requester_id, addressee_id, status) values ($1, $2, 'accepted')`, [gina, hugo]);
  const [{ id: circle }] = await as(gina, `select id from create_circle_atomic('Sport', $1)`, [[hugo]]);
  await as(gina, `select update_circle_atomic($1, 'Laufen', '{}')`, [circle]);
  assert.equal((await as(gina, 'select 1 from circle_members')).length, 0);
  await as(gina, `select update_circle_atomic($1, 'Laufen', $2)`, [circle, [hugo, anna]]);
  assert.deepEqual(await as(gina, 'select name, profile_id from circles join circle_members on circle_id = circles.id'), [{ name: 'Laufen', profile_id: hugo }]);
  await assert.rejects(as(hugo, `select update_circle_atomic($1, 'Meins', '{}')`, [circle]), /Circle not found/);
  const room = await openRoom(gina, 'Laufen');
  assert.equal((await as(hugo, 'select 1 from rooms where id = $1', [room])).length, 1);
  await as(gina, 'select remove_friend($1)', [hugo]);
  assert.equal((await as(hugo, 'select 1 from rooms where id = $1', [room])).length, 0);
  assert.equal((await as(hugo, 'select 1 from profiles where id = $1', [gina])).length, 0);
  assert.equal((await asServer('select 1 from circle_members where profile_id = $1', [hugo])).length, 0);
  assert.equal((await as(hugo, 'select 1 from blocked_people()')).length, 0);
});

test('people in the same room see each other’s names, strangers do not', async () => {
  const room = await openRoom(ben, 'Alle zusammen');
  const [ella] = ['e'].map(id);
  for (const person of [anna, ella]) await as(person, 'insert into room_members (room_id, profile_id) values ($1, $2)', [room, person]);
  assert.deepEqual(await as(anna, 'select display_name from profiles where id = $1', [ella]), [{ display_name: 'Ella' }]);
  assert.deepEqual(await as(cem, 'select display_name from profiles where id = $1', [ella]), []);
});

test('a figure is a known head, skin and color, and friends and the friend link show it', async () => {
  await as(anna, `update profiles set figure = '1442' where id = $1`, [anna]);
  assert.deepEqual(await as(ben, 'select figure from profiles where id = $1', [anna]), [{ figure: '1442' }]);
  for (const wrong of ['8000000', '103251', '14420', '<svg>00', '']) await assert.rejects(as(anna, 'update profiles set figure = $2 where id = $1', [anna, wrong]), /profiles_figure_check/);
  await as(ben, `update profiles set figure = '0000' where id = $1`, [anna]);
  const [{ token }] = await as(anna, 'select get_or_create_friend_link() as token');
  assert.deepEqual(await friend(token), { id: anna, display_name: 'Anna', figure: '1442' });
  for (const wrong of ['0'.repeat(36), 'x', `${token}'`]) assert.equal(await friend(wrong), null);
  for (const person of [null, ben]) await assert.rejects(as(person, 'select * from resolve_friend_link($1)', [token]), /permission denied/);
});

test('a report keeps the message, and nobody can read reports through the app', async () => {
  const room = await openRoom(cem, 'Streit', [dana]);
  await as(dana, 'insert into room_members (room_id, profile_id) values ($1, $2)', [room, dana]);
  const [{ id: message }] = await as(dana, 'insert into room_messages (room_id, author_id, body) values ($1, $2, $3) returning id', [room, dana, 'gemein']);
  await assert.rejects(as(anna, `select report_person($1, 'threat', $2)`, [dana, message]), /Message not found/);
  await as(cem, `select report_person($1, 'threat', $2)`, [dana, message]);
  await asServer('delete from rooms where id = $1', [room]);
  assert.deepEqual(await asServer('select reason, message from reports'), [{ reason: 'threat', message: 'gemein' }]);
  await assert.rejects(as(cem, 'select * from reports'), /permission denied/);
  await asServer(`update reports set created_at = now() - interval '91 days'`);
  await asServer('select private.tidy_up()');
  assert.equal((await asServer('select 1 from reports')).length, 0);
});

test('changing free time keeps the conversation and replaces the audience', async () => {
  const [{ id: first }] = await as(ben, `select id from publish_availability_atomic(now() + interval '3 hours')`);
  const [{ id: talk }] = await as(anna, 'insert into availability_conversations (availability_id, profile_a_id, profile_b_id) values ($1, $2, $3) returning id', [first, anna, ben]);
  await as(anna, 'insert into availability_messages (conversation_id, author_id, body) values ($1, $2, $3)', [talk, anna, 'Kaffee?']);

  await as(ben, `select id from publish_availability_atomic(now() + interval '24 hours', 'people', '{}', $1, 'nur Anna')`, [[anna]]);
  assert.deepEqual(await as(ben, 'select body from availability_messages'), [{ body: 'Kaffee?' }]);
  assert.deepEqual(await as(anna, 'select note from availability'), [{ note: 'nur Anna' }]);
  await as(ben, `select id from publish_availability_atomic(now() + interval '1 hour')`);
  assert.equal((await asServer('select 1 from availability where profile_id = $1', [ben])).length, 1);
  assert.equal((await asServer('select 1 from availability_audiences')).length, 0);
});

test('ended rooms and free time are deleted after 24 hours, everything else stays', async () => {
  const oldRoom = (hours) => asServer(`insert into rooms (creator_id, activity, title, starts_at, ends_at) values ($1, 'walk', $2, now() - make_interval(hours => $3 + 2), now() - make_interval(hours => $3)) returning id`, [anna, `vor ${hours} h`, hours]);
  const [{ id: gone }] = await oldRoom(25);
  const [{ id: kept }] = await oldRoom(23);
  for (const room of [gone, kept]) await asServer('insert into room_messages (room_id, author_id, body) values ($1, $2, $3)', [room, anna, 'alt']);
  await asServer(`insert into availability (profile_id, created_at, expires_at) values ($1, now() - interval '30 hours', now() - interval '25 hours')`, [dana]);
  const current = (await asServer('select 1 from rooms where ends_at > now()')).length;

  await assert.rejects(as(anna, 'select private.delete_expired()'), /permission denied/);
  await asServer('select private.tidy_up()');

  assert.deepEqual(await asServer('select room_id from room_messages where room_id in ($1, $2)', [gone, kept]), [{ room_id: kept }]);
  assert.equal((await asServer('select 1 from rooms where id = $1', [gone])).length, 0);
  assert.equal((await asServer('select 1 from availability where profile_id = $1', [dana])).length, 0);
  assert.equal((await asServer('select 1 from rooms where ends_at > now()')).length, current);
});

test('a link shows the plan, but place and names only after saying yes', async () => {
  const room = await openRoom(cem, 'coffee <b>', [dana]);
  await asServer(`update rooms set place_name = 'Geheimgasse 7' where id = $1`, [room]);
  await as(dana, 'insert into room_members (room_id, profile_id) values ($1, $2)', [room, dana]);
  const token = await makeLink(cem, room);

  await asServer(`update profiles set figure = '0620' where id = $1`, [dana]);

  const before = await visit(token);
  assert.equal(before.status, 200);
  assert.match(before.html, /Cem fragt: Coffee &#60;b&#62;\?/);
  assert.match(before.html, /2 sind schon dabei/);
  assert.match(before.html, /heads\/062\.webp/);
  assert.doesNotMatch(before.html, /Geheimgasse|Dana|<b>/);
  assert.doesNotMatch((await calendar(token)), /Geheimgasse/);

  const { status, cookie } = await reply(token, '  Mia \u202e <i> ', 'in');
  assert.equal(status, 303);
  const after = await visit(token, cookie);
  for (const text of [/Schön, Mia &#60;i&#62;, du bist dabei/, /Läuft gerade/, /Geheimgasse 7/, /Cem und Dana sind auch dabei/]) assert.match(after.html, text);
  assert.match((await calendar(token, cookie)), /SUMMARY:coffee <b>\r\nLOCATION:Geheimgasse 7/);
  assert.deepEqual(await as(cem, 'select name, answer from room_guests where room_id = $1', [room]), [{ name: 'Mia <i>', answer: 'in' }]);

  await reply(token, 'Mia', 'no', cookie);
  assert.deepEqual(await as(dana, 'select name, answer from room_guests where room_id = $1', [room]), [{ name: 'Mia', answer: 'no' }]);
  assert.doesNotMatch((await visit(token, cookie)).html, /Geheimgasse|Dana/);
  assert.match((await visit(token, '', 'en-US')).html, /Cem asks: Coffee/);
});

test('chats get a picture with a link, whatever the title is', async () => {
  for (const title of ['Auf ein Bier', 'Donaudampfschifffahrtsgesellschaftskapitänsgeburtstag 🎉', 'Пицца', '🎉', '<svg onload=x>&"']) {
    const token = await makeLink(cem, await openRoom(cem, title, [dana]));
    const address = `https://yubrio.test/r/${token}.png`;
    assert.ok((await visit(token)).html.includes(`<meta property="og:image" content="${address}">`));
    const response = await linkPage.GET(new Request(address));
    const picture = Buffer.from(await response.arrayBuffer());
    assert.deepEqual([response.status, response.headers.get('content-type'), picture.toString('latin1', 1, 4), picture.readUInt32BE(16), picture.readUInt32BE(20)], [200, 'image/png', 'PNG', 1200, 630]);
    assert.ok(picture.length < 300_000);
  }
  assert.equal((await linkPage.GET(new Request(`https://yubrio.test/r/${'0'.repeat(36)}.png`))).status, 404);
  assert.equal((await linkPage.HEAD(new Request(`https://yubrio.test/r/${'0'.repeat(36)}`, { method: 'HEAD' }))).status, 404);
});

test('a link stops working when it is turned off or the room ends', async () => {
  const room = await openRoom(cem, 'Bald vorbei', [dana]);
  const first = await makeLink(cem, room);
  const { cookie } = await reply(first, 'Mia', 'later');
  await as(cem, 'delete from room_links where room_id = $1', [room]);
  assert.equal((await visit(first, cookie)).status, 404);
  assert.equal((await reply(first, 'Mia', 'in', cookie)).status, 404);

  const second = await makeLink(cem, room);
  assert.notEqual(second, first);
  await asServer(`update rooms set starts_at = now() - interval '2 hours', ends_at = now() - interval '1 minute' where id = $1`, [room]);
  assert.equal((await visit(second)).status, 404);
  assert.equal((await reply(second, 'Mia', 'in')).status, 404);
  for (const wrong of ['0'.repeat(36), 'x', `${second}%27`]) assert.equal((await visit(wrong)).status, 404);
  await assert.rejects(makeLink(cem, room));
});

test('only the creator controls the link and the people who used it', async () => {
  const room = await openRoom(cem, 'Mit Link', [dana]);
  await as(dana, 'insert into room_members (room_id, profile_id) values ($1, $2)', [room, dana]);
  await assert.rejects(makeLink(dana, room), /row-level security/);
  await assert.rejects(as(cem, `insert into room_links (room_id, time_zone, token) values ($1, 'Europe/Berlin', 'leicht')`, [room]), /permission denied/);
  const token = await makeLink(cem, room);
  await reply(token, 'Mia', 'in');

  assert.deepEqual(await as(dana, 'select token from room_links'), []);
  assert.deepEqual(await as(anna, 'select name from room_guests where room_id = $1', [room]), []);
  await assert.rejects(as(cem, 'select browser_key_hash from room_guests'), /permission denied/);
  await assert.rejects(as(cem, `insert into room_guests (room_id, name, answer, browser_key_hash) values ($1, 'x', 'in', 'x')`, [room]), /permission denied/);
  for (const table of ['room_links', 'room_guests', 'rooms', 'profiles']) assert.deepEqual(await as(null, `select 1 from ${table}`).catch(() => []), []);

  await as(dana, 'delete from room_guests where room_id = $1', [room]);
  assert.equal((await asServer('select 1 from room_guests where room_id = $1', [room])).length, 1);
  await as(cem, 'delete from room_guests where room_id = $1', [room]);
  assert.equal((await asServer('select 1 from room_guests where room_id = $1', [room])).length, 0);
});

test('a link takes 50 answers and rejects bad ones without losing the name', async () => {
  const token = await makeLink(cem, await openRoom(cem, 'Voll', [dana]));
  assert.match((await reply(token, '   ', 'in')).html, /Schreib noch deinen Namen/);
  assert.match((await reply(token, 'M'.repeat(41), 'in')).html, /value="M{41}"/);
  assert.match((await reply(token, 'Mia', 'vielleicht')).html, /kam nicht an.*value="Mia"/s);
  const { cookie } = await reply(token, 'Erste', 'in');
  for (let count = 1; count < 50; count += 1) assert.equal((await reply(token, `Gast ${count}`, 'in')).status, 303);
  assert.match((await reply(token, 'Zu spät', 'in')).html, /schon 50 Leute/);
  assert.equal((await reply(token, 'Erste', 'later', cookie)).status, 303);
});

const inHours = (hours) => new Date(Math.ceil(Date.now() / 3600000) * 3600000 + hours * 3600000).toISOString();
const openVote = async (person, title, times, onlyFor) => (await as(person,
  `select id from create_room_with_times('coffee', $1, $2, '2 hours', 'undecided', null, null, 'people', $3)`, [title, times, onlyFor]))[0].id;

test('people vote on times, and only those who can make the chosen one stay in', async () => {
  const [early, late] = [inHours(20), inHours(44)];
  const [{ id: friendship }] = await asServer(`insert into friendships (requester_id, addressee_id, status) values ($1, $2, 'accepted') returning id`, [cem, ben]);
  for (const times of [[late], [late, late], [inHours(-3), late], Array.from({ length: 7 }, (_, index) => inHours(index + 5))]) await assert.rejects(openVote(cem, 'Falsch', times, [dana]), /two to six times/);
  await assert.rejects(openVote(cem, 'Fremd', [early, late], [anna]), /accepted friends/);
  const room = await openVote(cem, 'Wann denn', [late, early], [dana, ben]);
  const token = await makeLink(cem, room);

  await assert.rejects(as(anna, 'select vote_room_times($1, $2)', [room, [early]]), /Room not found/);
  assert.deepEqual(await as(anna, 'select 1 from room_times where room_id = $1', [room]), []);
  await assert.rejects(as(dana, 'select vote_room_times($1, $2)', [room, [inHours(30)]]), /Choose a time/);
  await assert.rejects(as(dana, 'insert into room_time_votes (room_id, starts_at, profile_id) values ($1, $2, $3)', [room, early, cem]), /permission denied/);
  await as(dana, 'select vote_room_times($1, $2)', [room, [early, late]]);
  await as(dana, 'select vote_room_times($1, $2)', [room, [late]]);
  await as(ben, 'select vote_room_times($1, $2)', [room, [early]]);
  const page = await visit(token);
  assert.match(page.html, /Wann passt es dir/);
  assert.match(page.html, new RegExp(`value="${late.slice(0, 19)}`));
  assert.match((await reply(token, 'Mia', 'in')).html, /Tipp mindestens eine Zeit an/);
  const mia = await reply(token, 'Mia', 'in', '', [late]);
  const leo = await reply(token, 'Leo', 'in', '', [early]);
  assert.match((await visit(token, mia.cookie)).html, /Danke, Mia.*Cem legt die Zeit fest/s);
  const votes = await as(cem, `select starts_at, count(*)::int as votes from room_time_votes where room_id = $1 group by 1 order by 1`, [room]);
  assert.deepEqual(votes.map((row) => row.votes), [3, 3]);

  await assert.rejects(as(dana, 'select pick_room_time($1, $2)', [room, late]), /Room not found/);
  await assert.rejects(as(cem, 'select pick_room_time($1, $2)', [room, inHours(30)]), /offered times/);
  await as(cem, 'select pick_room_time($1, $2)', [room, late]);
  const [set] = await as(dana, 'select starts_at, ends_at from rooms where id = $1', [room]);
  assert.deepEqual([set.starts_at.toISOString(), set.ends_at - set.starts_at], [late, 2 * 3600000]);
  assert.deepEqual((await as(ben, 'select profile_id from room_members where room_id = $1 order by 1', [room])).map((row) => row.profile_id), [cem, dana]);
  assert.deepEqual(await as(cem, 'select name, answer from room_guests where room_id = $1 order by name', [room]), [{ name: 'Leo', answer: 'no' }, { name: 'Mia', answer: 'in' }]);
  assert.equal((await asServer('select 1 from room_times where room_id = $1', [room])).length, 0);

  await assert.rejects(as(ben, 'select vote_room_times($1, $2)', [room, [early]]), /Time is set/);
  assert.match((await reply(token, 'Leo', 'in', leo.cookie, [early])).html, /hat die Zeit inzwischen festgelegt/);
  assert.equal((await reply(token, 'Leo', 'in', leo.cookie, [late])).status, 303);
  await asServer('delete from friendships where id = $1', [friendship]);
});

test('people in the room share a list, and nobody takes what someone else brings', async () => {
  const room = await openRoom(cem, 'Picknick', [dana]);
  const token = await makeLink(cem, room);
  await assert.rejects(as(dana, 'select add_room_item($1, $2)', [room, 'Decke']), /Room not found/);
  await as(dana, 'insert into room_members (room_id, profile_id) values ($1, $2)', [room, dana]);
  await as(dana, 'select add_room_item($1, $2)', [room, ' Decke ']);
  await as(cem, 'select add_room_item($1, $2)', [room, 'Saft <b>']);
  await assert.rejects(as(cem, 'select add_room_item($1, $2)', [room, '   ']), /room_items_name_check/);
  const items = Object.fromEntries((await as(cem, 'select id, name from room_items where room_id = $1', [room])).map((item) => [item.name, item.id]));
  const [blanket, juice] = [items.Decke, items['Saft <b>']];

  await as(dana, 'select bring_room_item($1, true)', [blanket]);
  for (const call of ['select bring_room_item($1, true)', 'select bring_room_item($1, false)', 'select remove_room_item($1)']) await assert.rejects(as(cem, call, [blanket]), /Item is taken/);
  for (const call of ['select bring_room_item($1, true)', 'select remove_room_item($1)']) await assert.rejects(as(anna, call, [juice]), /Item is taken/);
  await assert.rejects(as(cem, 'update room_items set profile_id = $1', [cem]), /permission denied/);

  assert.doesNotMatch((await visit(token)).html, /Decke/);
  const { cookie } = await reply(token, 'Mia', 'in');
  assert.match((await visit(token, cookie)).html, /Decke.*Dana.*Saft &#60;b&#62;.*Bring ich/s);
  assert.equal((await send(token, cookie, { item: juice, bring: 'yes' })).status, 303);
  assert.match((await visit(token, cookie)).html, /Doch nicht/);
  await assert.rejects(as(cem, 'select bring_room_item($1, true)', [juice]), /Item is taken/);
  await send(token, cookie, { item: blanket, bring: 'yes' });
  assert.deepEqual(await as(cem, 'select profile_id from room_items where id = $1', [blanket]), [{ profile_id: dana }]);

  await reply(token, 'Mia', 'no', cookie);
  await as(dana, 'delete from room_members where room_id = $1 and profile_id = $2', [room, dana]);
  assert.equal((await asServer('select 1 from room_items where room_id = $1 and profile_id is null and guest_id is null', [room])).length, 2);
  await as(cem, 'select remove_room_item($1)', [blanket]);
  for (let count = 1; count < 30; count += 1) await as(cem, 'select add_room_item($1, $2)', [room, `Sache ${count}`]);
  await assert.rejects(as(cem, 'select add_room_item($1, $2)', [room, 'Zu viel']), /Too many items/);
});

test('everyone says for themselves that they are on the way', async () => {
  const room = await openRoom(cem, 'Gleich', [dana]);
  await as(dana, 'insert into room_members (room_id, profile_id) values ($1, $2)', [room, dana]);
  await as(dana, `update room_members set progress = 'on_the_way' where room_id = $1`, [room]);
  assert.deepEqual(await as(cem, 'select profile_id, progress from room_members where room_id = $1 order by 1', [room]), [{ profile_id: cem, progress: null }, { profile_id: dana, progress: 'on_the_way' }]);
  await assert.rejects(as(dana, `update room_members set progress = 'zuhause' where room_id = $1`, [room]), /progress_check/);

  const token = await makeLink(cem, room);
  assert.equal((await send(token, '', { progress: 'there' })).status, 422);
  const { cookie } = await reply(token, 'Mia', 'later');
  assert.match((await visit(token, cookie)).html, /Ich geh los/);
  assert.equal((await send(token, cookie, { progress: 'on_the_way' })).status, 303);
  assert.match((await visit(token, cookie)).html, /Ich bin da/);
  assert.deepEqual(await as(dana, 'select name, progress from room_guests where room_id = $1', [room]), [{ name: 'Mia', progress: 'on_the_way' }]);
  await asServer(`update rooms set location_mode = 'online' where id = $1`, [room]);
  assert.doesNotMatch((await visit(token, cookie)).html, /Ich bin da/);
});

const saveRound = async (person, people, { round = null, title = 'Donnerstagsrunde', first, weeks = 1, minimum = 2, place = null } = {}) => (await as(person,
  `select save_round($1, 'drinks', $2, $3, 'Europe/Berlin', $4, interval '3 hours', $5, $6, $7, null, $8) as id`,
  [round, title, first, weeks, minimum, place ? 'in_person' : 'undecided', place, people]))[0].id;
/** The date of a round that people were asked about last. */
const meetupOf = async (round) => (await asServer('select * from round_meetups where round_id = $1 order by coming is null desc, called_off, starts_at desc limit 1', [round]))[0];

test('after deleting the account no row of that person is left', async () => {
  const room = await openRoom(dana, 'Letzter Raum');
  await as(cem, 'insert into room_members (room_id, profile_id) values ($1, $2)', [room, cem]);
  await makeLink(dana, room);
  await as(dana, 'insert into room_messages (room_id, author_id, body) values ($1, $2, $3)', [room, dana, 'tschüss']);
  await as(dana, `select report_person($1, 'other')`, [cem]);
  await as(dana, `select id from publish_availability_atomic(now() + interval '3 hours')`);
  await as(dana, 'select get_or_create_friend_link()');
  await as(dana, 'select add_room_item($1, $2)', [room, 'Kuchen']);
  await as(dana, 'select bring_room_item((select id from room_items where room_id = $1), true)', [room]);
  await openVote(dana, 'Letzte Wahl', [inHours(5), inHours(9)], [cem]);
  await saveRound(dana, [cem], { first: inHours(30) });
  const cems = await saveRound(cem, [dana], { first: inHours(30) });
  await as(dana, 'insert into room_members (room_id, profile_id) values ($1, $2)', [(await meetupOf(cems)).room_id, dana]);
  await as(cem, 'select decline_room($1)', [(await meetupOf(cems)).room_id]);
  assert.equal((await meetupOf(cems)).host_id, dana);
  await assert.rejects(as(null, 'select delete_account()'), /permission denied/);
  await as(dana, 'select delete_account()');

  const columns = await asServer(`select table_name, column_name from information_schema.columns where table_schema = 'public' and data_type = 'uuid'`);
  for (const { table_name: table, column_name: column } of columns) {
    assert.equal((await asServer(`select 1 from "${table}" where "${column}" = $1`, [dana])).length, 0, `${table}.${column}`);
  }
  assert.equal((await asServer('select 1 from login."user" where id = $1', [dana])).length, 0);
  assert.equal((await asServer('select 1 from profiles where id = $1', [cem])).length, 1);
  assert.deepEqual(await as(cem, 'select id from rounds'), [{ id: cems }]);
});

test('every table has row-level security and no rule compares a column with itself', async () => {
  assert.deepEqual(await asServer(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`), []);
  const rules = await asServer(`select policyname, coalesce(qual, '') || ' ' || coalesce(with_check, '') as rule from pg_policies where schemaname = 'public'`);
  assert.deepEqual(rules.filter(({ rule }) => /\b(\w+\.\w+) = \1\b/.test(rule)).map(({ policyname }) => policyname), []);
});

// Push notifications: what the database put into the outbox since the last look.
const [eva, finn, gina, hugo] = [6, 7, 8, 9].map(id);
const token = (name) => `ExponentPushToken[${name}]`;
const device = (person, name, locale = 'de', zone = 'Europe/Berlin') => as(person, 'select save_push_token($1, $2, $3, $4)', [token(name), 'ios', locale, zone]);
const pushed = async () => (await asServer('delete from private.outbox returning messages')).flatMap((row) => row.messages);
const lines = (messages) => messages.map(({ to, title, body }) => `${to.slice(18, -1)}: ${title} | ${body}`).sort();
const forgetPushes = async () => { await asServer('delete from private.outbox'); await asServer('delete from private.sent_pushes'); };
const ask = async (person, title, start, onlyFor) => (await as(person,
  `select id from create_room_atomic('coffee', $1, $4::timestamptz, $4::timestamptz + interval '2 hours', 'in_person', 'Am See', null, true, true, $2, '{}', $3)`,
  [title, onlyFor ? 'people' : 'everyone', onlyFor ?? [], start]))[0].id;
const days = (count, hour) => { const date = new Date(); date.setUTCDate(date.getUTCDate() + count); date.setUTCHours(hour, 0, 0, 0); return date; };
// The same words the database should find, worked out here on its own, whatever time the tests run.
const when = (date, german = true) => {
  const zone = { timeZone: german ? 'Europe/Berlin' : 'America/New_York' };
  const midnight = (value) => Date.parse(value.toLocaleDateString('en-CA', zone));
  const away = (midnight(date) - midnight(new Date())) / 86_400_000;
  const weekday = date.toLocaleDateString(german ? 'de-DE' : 'en-US', { ...zone, weekday: 'long' });
  if (german) return `${away === 0 ? '' : away === 1 ? 'morgen ' : `am ${weekday} `}um ${date.toLocaleTimeString('de-DE', { ...zone, hour: 'numeric', minute: '2-digit' })}`;
  return `${away === 0 ? '' : away === 1 ? 'tomorrow ' : `on ${weekday} `}at ${date.toLocaleTimeString('en-US', { ...zone, hour: 'numeric' })}`;
};

test('friends hear about a new room in their own language and time, and nobody else does', async () => {
  for (const [person, name] of [[eva, 'Eva'], [finn, 'Finn'], [gina, 'Gina'], [hugo, 'Hugo']]) await signUp(person, name);
  await asServer(`insert into friendships (requester_id, addressee_id, status) values ($1, $2, 'accepted')`, [eva, finn]);
  await device(eva, 'eva'); await device(finn, 'finn'); await device(finn, 'finn-tablet', 'en-US', 'America/New_York'); await device(hugo, 'hugo');
  await forgetPushes();
  const start = days(1, 17);
  const room = await ask(eva, 'Auf ein Bier', start);
  const messages = await pushed();
  assert.deepEqual(lines(messages), [
    `finn-tablet: Eva asks | Auf ein Bier ${when(start, false)}?`,
    `finn: Eva fragt | Auf ein Bier ${when(start)}?`,
  ]);
  assert.deepEqual(messages[0].data, { kind: 'ask', room });
  assert.equal(messages[0].categoryId, 'ask');
  assert.ok(messages[0].ttl > 3600);
  assert.ok(!JSON.stringify(messages).includes('Am See'), 'the place is only for people who are in');

  await as(finn, 'insert into room_members (room_id, profile_id) values ($1, $2)', [room, finn]);
  assert.deepEqual(lines(await pushed()), [`eva: Finn ist dabei | Auf ein Bier ${when(start)}`]);
  await as(finn, 'delete from room_members where room_id = $1 and profile_id = $2', [room, finn]);
  assert.deepEqual(lines(await pushed()), [`eva: Finn kann doch nicht | Auf ein Bier ${when(start)}`]);
  await as(finn, 'insert into room_members (room_id, profile_id) values ($1, $2)', [room, finn]);
  await pushed();
  await asServer('delete from rooms where id = $1', [room]);
  assert.deepEqual(await pushed(), [], 'a deleted room tells nobody that somebody left');
});

test('a meetup only by link stays hidden from friends, and whoever gets the link can answer', async () => {
  await forgetPushes();
  const start = days(1, 17);
  const room = await ask(eva, 'Nur per Link', start, [eva]);
  const [{ id: vote }] = await as(eva, `select id from create_room_with_times('food', 'Abstimmen per Link', $1, interval '2 hours', 'undecided', null, null, 'people', $2)`, [[start, days(2, 17)], [eva]]);
  assert.deepEqual(await pushed(), []);
  for (const id of [room, vote]) {
    assert.equal((await as(eva, 'select 1 from rooms where id = $1', [id])).length, 1);
    assert.deepEqual(await as(finn, 'select 1 from rooms where id = $1', [id]), []);
    await assert.rejects(as(finn, 'insert into room_members (room_id, profile_id) values ($1, $2)', [id, finn]), /row-level security/);
  }
  assert.equal((await reply(await makeLink(eva, room), 'Kim', 'in')).status, 303);
  assert.deepEqual(await as(eva, 'select name, answer from room_guests where room_id = $1', [room]), [{ name: 'Kim', answer: 'in' }]);
  await asServer('delete from public.rooms where id = any($1)', [[room, vote]]);
  await forgetPushes();
});

test('only the people who were asked hear about it', async () => {
  await asServer(`insert into friendships (requester_id, addressee_id, status) values ($1, $2, 'accepted')`, [eva, hugo]);
  await forgetPushes();
  await ask(eva, 'Nur wir', days(1, 17), [hugo]);
  assert.deepEqual((await pushed()).map((message) => message.to), [token('hugo')]);
});

test('an open vote asks for times, and the chosen time reaches everybody who voted', async () => {
  await forgetPushes();
  const [early, late] = [days(2, 17), days(3, 17)];
  const [{ id: room }] = await as(eva, `select id from create_room_with_times('food', 'Pizza', $1, interval '2 hours', 'undecided', null, null, 'everyone', '{}')`, [[early, late]]);
  const asked = await pushed();
  assert.ok(lines(asked).includes('finn: Eva fragt | Pizza? Sag, wann du kannst.'));
  assert.ok(asked.every((message) => !('categoryId' in message)), 'one button cannot answer a vote');
  await as(finn, 'select vote_room_times($1, $2)', [room, [early]]);
  await as(hugo, 'select vote_room_times($1, $2)', [room, [late]]);
  await as(hugo, 'select vote_room_times($1, $2)', [room, [early, late]]);
  await as(finn, 'select vote_room_times($1, $2)', [room, [late]]);
  await as(finn, 'select vote_room_times($1, $2)', [room, [early]]);
  assert.deepEqual(lines(await pushed()), ['eva: Finn hat abgestimmt | Pizza', 'eva: Hugo hat abgestimmt | Pizza']);
  const link = await makeLink(eva, room);
  await reply(link, 'Mia', 'in', '', [late.toISOString()]);
  assert.deepEqual(lines(await pushed()), ['eva: Mia hat abgestimmt | Pizza']);
  await as(eva, 'select pick_room_time($1, $2)', [room, late]);
  const told = lines(await pushed());
  assert.ok(told.includes(`hugo: Die Zeit steht | Pizza ${when(late)}`));
  assert.ok(told.includes(`finn: Eva fragt | Pizza ${when(late)}?`));
  assert.ok(!told.some((line) => line.startsWith('eva')), 'the creator chose it and knows');
});

test('answers from the browser reach the creator', async () => {
  const room = await ask(eva, 'Kaffee', days(1, 17), [hugo]);
  await forgetPushes();
  const link = await makeLink(eva, room);
  const { cookie } = await reply(link, 'Mia', 'no');
  assert.deepEqual(await pushed(), []);
  await reply(link, 'Mia', 'later', cookie);
  await reply(link, 'Mia', 'in', cookie);
  await reply(link, 'Mia', 'no', cookie);
  assert.deepEqual((await pushed()).map((message) => message.title), ['Mia ist dabei', 'Mia kann doch nicht']);
});

test('free friends are mentioned once in two hours, and only to those who may see it', async () => {
  await as(eva, 'delete from availability where profile_id = $1', [eva]);
  await forgetPushes();
  const free = (person, onlyFor) => as(person, `select publish_availability_atomic(now() + interval '3 hours', $1, '{}', $2)`, [onlyFor ? 'people' : 'everyone', onlyFor ?? []]);
  await free(eva, [hugo]);
  const messages = await pushed();
  assert.deepEqual(messages.map((message) => [message.to, message.title]), [[token('hugo'), 'Eva hat Zeit']]);
  assert.match(messages[0].body, /^Lust auf was\? Bis (morgen )?\d+:\d\d$/);
  await as(eva, 'delete from availability where profile_id = $1', [eva]);
  await free(eva);
  assert.deepEqual((await pushed()).map((message) => message.title), ['Eva hat Zeit', 'Eva is free'], 'only Finn, on both devices');
});

test('switches and blocks are respected, and nobody can be flooded', async () => {
  await forgetPushes();
  await as(finn, 'insert into notification_settings (plans, free, reminders) values (false, true, true)');
  await ask(eva, 'Leise', days(1, 17), [finn]);
  assert.deepEqual(await pushed(), []);
  await as(finn, 'update notification_settings set plans = true');
  const room = await ask(eva, 'Laut', days(1, 17), [finn]);
  assert.equal((await pushed()).length, 2);
  for (let index = 0; index < 40; index += 1) {
    await as(finn, 'insert into room_members (room_id, profile_id) values ($1, $2)', [room, finn]);
    await as(finn, 'delete from room_members where room_id = $1 and profile_id = $2', [room, finn]);
  }
  assert.equal((await pushed()).length, 30);
  await forgetPushes();
  await asServer('insert into blocks (blocker_id, blocked_id) values ($1, $2)', [finn, eva]);
  await ask(eva, 'Blockiert', days(1, 17), [finn]);
  assert.deepEqual(await pushed(), []);
  await asServer('delete from blocks');
  assert.deepEqual(await as(eva, 'select * from notification_settings'), []);
  await assert.rejects(as(eva, 'insert into notification_settings (profile_id, plans) values ($1, false)', [finn]));
});

test('a friend request reaches the other person', async () => {
  await forgetPushes();
  await asServer('delete from friendships where (requester_id, addressee_id) in (($1, $2), ($2, $1))', [finn, hugo]);
  await asServer(`insert into friendships (requester_id, addressee_id) values ($1, $2)`, [finn, hugo]);
  assert.deepEqual(lines(await pushed()), ['hugo: Finn möchte mit dir befreundet sein | Tipp hier, um zu antworten.']);
});

test('an hour before, everybody who is in is reminded once', async () => {
  const room = await ask(eva, 'Kino', new Date(Date.now() + 50 * 60_000), [hugo]);
  await as(hugo, 'insert into room_members (room_id, profile_id) values ($1, $2)', [room, hugo]);
  await forgetPushes();
  await asServer('select private.push_soon()');
  assert.deepEqual(await pushed(), [], 'it was only made up now');
  await asServer(`update rooms set created_at = now() - interval '5 hours' where id = $1`, [room]);
  await asServer('select private.push_soon()');
  const messages = await pushed();
  assert.deepEqual(messages.map((message) => message.to).sort(), [token('eva'), token('hugo')]);
  assert.ok(messages.every((message) => message.title === 'Bald geht’s los' && message.body.endsWith(', Am See')));
  await asServer('select private.push_soon()');
  assert.deepEqual(await pushed(), []);
});

test('a device belongs to whoever signed in last, stays private and is forgotten when it is gone', async () => {
  await device(gina, 'hugo');
  assert.deepEqual(await as(hugo, 'select token from push_tokens'), []);
  assert.deepEqual(await as(gina, 'select token from push_tokens'), [{ token: token('hugo') }]);
  await assert.rejects(as(gina, 'insert into push_tokens (profile_id, token, platform) values ($1, $2, $3)', [hugo, token('x'), 'ios']));
  await assert.rejects(as(gina, 'select save_push_token($1, $2, $3, $4)', ['https://example.com', 'ios', 'de', 'UTC']), /Not a device/);
  await assert.rejects(as(null, 'select save_push_token($1, $2, $3, $4)', [token('x'), 'ios', 'de', 'UTC']));
  await assert.rejects(as(gina, `select private.push('friend', array[$1::uuid], $2)`, [eva, gina]));
  await device(gina, 'hugo', 'fr', 'Mond/Krater');
  assert.deepEqual(await asServer('select locale, time_zone from push_tokens where token = $1', [token('hugo')]), [{ locale: 'en', time_zone: 'UTC' }]);
  await asServer(`update push_tokens set used_at = now() - interval '91 days' where token = $1`, [token('finn-tablet')]);
  await asServer('select private.forget_devices()');
  assert.deepEqual((await asServer('select token from push_tokens order by token')).map((row) => row.token), [token('eva'), token('finn'), token('hugo')]);
});

test('a notification that cannot be sent does not undo anything', async () => {
  await asServer('alter table private.outbox rename to outbox_away');
  try {
    const room = await ask(eva, 'Trotzdem', days(1, 17), [finn]);
    assert.equal((await as(finn, 'select id from rooms where id = $1', [room])).length, 1);
  } finally { await asServer('alter table private.outbox_away rename to outbox'); }
});

test('waiting notifications go to Expo once, and devices it no longer knows are forgotten', async () => {
  await asServer('delete from rooms');
  await forgetPushes();
  await device(finn, 'finn-alt');
  await ask(eva, 'Senden', days(1, 17), [finn]);
  const sent = [];
  let answer = () => new Response('', { status: 503 });
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, { body }) => { sent.push({ url, messages: JSON.parse(body) }); return answer(JSON.parse(body)); };
  try {
    await deliver();
    assert.equal(sent.length, 1);
    assert.equal((await asServer('select 1 from private.outbox')).length, 1, 'Expo was down, so it waits');
    answer = (messages) => Response.json({ data: messages.map((message) => message.to === token('finn-alt') ? { status: 'error', details: { error: 'DeviceNotRegistered' } } : { status: 'ok', id: '1' }) });
    await deliver();
    await deliver();
  } finally { globalThis.fetch = realFetch; }
  assert.equal(sent.length, 2);
  assert.equal(sent[1].url, 'https://exp.host/--/api/v2/push/send');
  assert.deepEqual(sent[1].messages.map((message) => message.to).sort(), [token('finn-alt'), token('finn')]);
  assert.equal((await asServer('select 1 from private.outbox')).length, 0);
  assert.deepEqual(await as(finn, 'select token from push_tokens'), [{ token: token('finn') }]);
});

// Open apps: who learns that something changed for them.
const names = Object.fromEntries(Object.entries({ anna, ben, cem, eva, finn, gina, hugo }).map(([name, person]) => [person, name]));
const news = async (kind = 'change') => {
  const rows = await asServer('delete from private.news returning profile_id, kind');
  return [...new Set(rows.filter((row) => row.kind === kind).map((row) => names[row.profile_id]))].sort();
};

test('whoever may see a room hears about changes, and nobody else', async () => {
  await asServer('delete from rooms'); await asServer('delete from friendships'); await asServer('delete from blocks');
  await asServer(`insert into friendships (requester_id, addressee_id, status) values ($1, $2, 'accepted'), ($3, $1, 'accepted'), ($4, $1, 'pending')`, [eva, finn, gina, hugo]);
  await news();
  const all = await ask(eva, 'Für alle', days(1, 17));
  assert.deepEqual(await news(), ['eva', 'finn', 'gina']);
  const few = await ask(eva, 'Nur Finn', days(1, 17), [finn]);
  assert.deepEqual(await news(), ['eva', 'finn']);

  await as(finn, 'insert into room_members (room_id, profile_id) values ($1, $2)', [few, finn]);
  assert.deepEqual(await news(), ['eva', 'finn']);
  await as(finn, 'insert into room_messages (room_id, author_id, body) values ($1, $2, $3)', [few, finn, 'hi']);
  assert.deepEqual(await asServer('select distinct kind from private.news'), [{ kind: 'message' }]);
  assert.deepEqual(await news('message'), ['eva', 'finn']);
  await as(eva, `select add_room_item($1, 'Saft')`, [few]);
  assert.deepEqual(await news(), ['eva', 'finn']);
  await reply(await makeLink(eva, few), 'Mia', 'in');
  assert.deepEqual(await news(), ['eva', 'finn']);
  await asServer('insert into room_invites (room_id, inviter_id, invitee_id) values ($1, $2, $3)', [few, eva, anna]);
  assert.deepEqual(await news(), ['anna', 'eva', 'finn']);

  await asServer('insert into blocks (blocker_id, blocked_id) values ($1, $2)', [gina, eva]);
  for (const room of [all, few]) {
    const told = (await asServer('select private.viewers_of($1) as id', [room])).map((row) => names[row.id]).sort();
    const see = [];
    for (const [person, name] of Object.entries(names)) if ((await as(person, 'select 1 from rooms where id = $1', [room])).length) see.push(name);
    assert.deepEqual(told, see.sort(), 'the same people as the rule for reading a room');
  }
  await asServer('delete from blocks');
  await as(eva, 'delete from rooms where id = $1', [few]);
  assert.deepEqual(await news(), ['anna', 'eva', 'finn'], 'also when it is called off');
});

test('friends hear about free time and friendships, and the news is out of reach for the app', async () => {
  await news();
  await as(eva, `select publish_availability_atomic(now() + interval '3 hours')`);
  assert.deepEqual(await news(), ['eva', 'finn', 'gina']);
  await as(eva, 'delete from availability where profile_id = $1', [eva]);
  assert.deepEqual(await news(), ['eva', 'finn', 'gina']);
  await as(eva, 'select remove_friend($1)', [gina]);
  assert.deepEqual(await news(), ['eva', 'gina']);
  for (const table of ['private.news', 'private.outbox', 'login."user"', 'login.session', 'login.verification', 'login.jwks']) await assert.rejects(as(eva, `select 1 from ${table}`), /permission denied/);
});

test('old news, expired codes and sessions are cleaned up', async () => {
  await forgetPushes();
  await asServer(`insert into private.news (profile_id, kind, created_at) values ($1, 'change', now() - interval '2 days'), ($1, 'change', now())`, [eva]);
  await asServer(`insert into private.outbox (messages, created_at) values ('[]', now() - interval '2 hours')`);
  await asServer(`insert into login.verification (identifier, value, "expiresAt") values ('alt', 'x', now() - interval '1 minute'), ('neu', 'x', now() + interval '1 minute')`);
  await asServer(`insert into login.session (token, "userId", "updatedAt", "expiresAt") values ('alt', $1, now(), now() - interval '1 day'), ('neu', $1, now(), now() + interval '1 day')`, [eva]);
  await asServer(`insert into login."rateLimit" (key, count, "lastRequest") values ('alt', 1, 1000), ('neu', 1, extract(epoch from now())::bigint * 1000)`);
  await asServer('select private.tidy_up()');
  assert.equal((await asServer('select 1 from private.news')).length, 1);
  assert.equal((await asServer('select 1 from private.outbox')).length, 0);
  for (const [table, column] of [['verification', 'identifier'], ['session', 'token'], ['"rateLimit"', 'key']]) assert.deepEqual(await asServer(`select ${column} as left from login.${table}`), [{ left: 'neu' }]);
});

// Rounds. Time does not pass here, so the tests move the dates instead.
const come = (person, room) => as(person, 'insert into room_members (room_id, profile_id) values ($1, $2)', [room, person]);
const tidy = () => asServer('select private.tidy_up()');
const nextDate = async (round, date) => { await asServer('update rounds set regular_at = $2, next_at = $2 where id = $1', [round, date]); await tidy(); return (await asServer('select * from round_meetups where round_id = $1 and starts_at = $2 and coming is null and not called_off', [round, date]))[0]; };
const finish = async (room) => { await asServer(`update rooms set starts_at = now() - interval '4 hours', ends_at = now() - interval '1 hour' where id = $1`, [room]); await tidy(); };
const answersOver = async (round) => { await asServer(`update round_meetups set answer_by = now() - interval '1 minute' where round_id = $1 and answer_by is not null`, [round]); await tidy(); };
const roundPeople = async () => {
  for (const table of ['rounds', 'rooms', 'friendships', 'blocks', 'push_tokens']) await asServer(`delete from ${table}`);
  await asServer(`insert into friendships (requester_id, addressee_id, status) values ($1, $2, 'accepted'), ($1, $3, 'accepted'), ($4, $1, 'pending')`, [eva, finn, gina, hugo]);
  for (const [person, name] of [[eva, 'eva'], [finn, 'finn'], [gina, 'gina'], [hugo, 'hugo']]) await device(person, name);
  await forgetPushes();
};

test('a round asks everyone two days before, once, and then plans the next date', async () => {
  await roundPeople();
  const first = days(5, 17);
  const round = await saveRound(eva, [finn, gina, hugo, dana], { first });
  assert.deepEqual(lines(await pushed()), ['finn', 'gina'].map((name) => `${name}: Eva holt dich in eine Runde | Donnerstagsrunde, das nächste Mal ${when(first)}`), 'only friends');
  await tidy();
  assert.equal(await meetupOf(round), undefined, 'too early to ask');

  const date = days(1, 17);
  const { room_id: room, host_id: host, starts_at: starts } = await nextDate(round, date);
  await tidy();
  const asked = await pushed();
  assert.deepEqual(lines(asked), ['eva', 'finn', 'gina'].map((name) => `${name}: Donnerstagsrunde | Bist du ${when(date)} dabei?`));
  assert.ok(asked.every((message) => message.categoryId === 'ask' && message.data.room === room));
  assert.equal(starts.getTime(), date.getTime());
  assert.equal(host, eva, 'nobody else has said yes yet');
  assert.deepEqual(await as(finn, 'select title from rooms'), [{ title: 'Donnerstagsrunde' }]);
  assert.deepEqual(await as(hugo, 'select id from rooms'), []);
  assert.equal((await asServer('select 1 from room_members where room_id = $1', [room])).length, 0, 'the creator is asked like everyone else');
  const [next] = await asServer('select regular_at, next_at from rounds where id = $1', [round]);
  assert.equal(next.next_at.getTime(), next.regular_at.getTime());
  assert.equal(next.next_at.toLocaleString('de-DE', { timeZone: 'Europe/Berlin', timeStyle: 'short' }), date.toLocaleString('de-DE', { timeZone: 'Europe/Berlin', timeStyle: 'short' }));
  assert.equal(Math.round((next.next_at - date) / 86_400_000), 7);

  // The clock stood still for three weeks: nobody is asked about dates that have passed.
  await asServer(`update rounds set regular_at = now() - interval '18 days', next_at = now() - interval '18 days' where id = $1`, [round]);
  await tidy();
  assert.equal((await asServer('select 1 from round_meetups where round_id = $1', [round])).length, 1);
  const [{ next_at: later }] = await asServer('select next_at from rounds where id = $1', [round]);
  assert.ok(later > new Date() && later - Date.now() < 7 * 86_400_000 + 3_600_000);
});

test('a round takes place once enough people are in, and not when they are too few', async () => {
  await roundPeople();
  const round = await saveRound(eva, [finn, gina], { first: days(5, 17), minimum: 3 });
  const date = days(1, 17);
  const { room_id: room } = await nextDate(round, date);
  await pushed();
  await come(eva, room);
  await come(finn, room);
  assert.deepEqual(await pushed(), [], 'not enough yet, and nobody waits for single answers');
  const token = await makeLink(eva, room);
  assert.match((await visit(token)).html, /Noch 1 Zusage bis .* \d\d:00, dann findet es statt/);
  const { cookie } = await reply(token, 'Mia', 'in');
  assert.match((await visit(token, cookie)).html, / steht\./);
  assert.deepEqual(lines(await pushed()), [
    `eva: Es findet statt, du bist dran | Donnerstagsrunde ${when(date)}. Such den Ort aus.`,
    `finn: Es findet statt | Donnerstagsrunde ${when(date)}`,
  ]);
  await come(gina, room);
  assert.deepEqual(await pushed(), []);
  await as(gina, 'select decline_room($1)', [room]);
  assert.deepEqual(lines(await pushed()), [`eva: Gina kann doch nicht | Donnerstagsrunde ${when(date)}`]);
  await answersOver(round);
  assert.deepEqual([(await meetupOf(round)).called_off, (await meetupOf(round)).answer_by], [false, null]);
  await as(finn, 'select decline_room($1)', [room]);
  await tidy();
  assert.equal((await meetupOf(round)).called_off, false, 'decided is decided');

  await finish(room);
  assert.equal((await meetupOf(round)).coming, 2);
  const second = await nextDate(round, days(1, 17));
  await come(eva, second.room_id);
  await come(finn, second.room_id);
  const link = await makeLink(eva, second.room_id);
  await pushed();
  await answersOver(round);
  assert.deepEqual(lines(await pushed()), ['eva', 'finn'].map((name) => `${name}: Donnerstagsrunde fällt diesmal aus | Es sind zu wenige dabei.`));
  assert.equal((await meetupOf(round)).called_off, true);
  assert.equal((await visit(link)).status, 404, 'nobody says yes through the link anymore');
  await asServer(`update rooms set starts_at = now() + interval '50 minutes', ends_at = now() + interval '2 hours', created_at = now() - interval '1 day' where id = $1`, [second.room_id]);
  await tidy();
  assert.deepEqual(await pushed(), [], 'no reminder for something that is off');
});

test('the time to answer ends three hours before, but never at night or in the past', async () => {
  const until = async (starts) => (await asServer(`select private.answer_by($1, 'Europe/Berlin') as at`, [starts]))[0].at;
  const at = (count, time) => new Date(`${new Date(Date.now() + count * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Europe/Berlin' })}T${time}:00+0${new Date().toLocaleString('en', { timeZone: 'Europe/Berlin', timeZoneName: 'shortOffset' }).slice(-1)}:00`);
  assert.equal((await until(at(3, '19:30'))).getTime(), at(3, '16:30').getTime());
  assert.equal((await until(at(3, '08:00'))).getTime(), at(2, '20:00').getTime());
  const minutes = (await until(new Date(Date.now() + 2 * 3_600_000)) - Date.now()) / 60_000;
  assert.ok(minutes > 59 && minutes < 61, 'halfway from now');
});

test('people in a round see each other from their first yes on, and nobody else sees anything', async () => {
  await roundPeople();
  const round = await saveRound(eva, [finn, gina], { first: days(1, 17) });
  const see = async (person) => (await as(person, 'select profile_id from round_members where round_id = $1', [round])).map((row) => names[row.profile_id]).sort();
  const known = async (person) => (await as(person, 'select id from profiles')).map((row) => names[row.id]).sort();
  assert.deepEqual(await see(eva), ['eva', 'finn', 'gina']);
  assert.deepEqual(await see(finn), ['eva', 'finn']);
  assert.deepEqual(await known(finn), ['eva', 'finn']);
  const { room_id: room } = await meetupOf(round);
  await as(gina, 'select decline_room($1)', [room]);
  assert.deepEqual(await as(finn, 'select profile_id from room_declines'), [], 'a no does not give anyone away');
  assert.deepEqual(await as(eva, 'select profile_id from room_declines'), [{ profile_id: gina }]);
  await come(gina, room);
  assert.deepEqual(await as(eva, 'select profile_id from room_declines'), [], 'a yes takes back the no');
  assert.deepEqual(await see(finn), ['eva', 'finn', 'gina']);
  assert.deepEqual(await known(finn), ['eva', 'finn', 'gina']);
  await as(gina, 'select decline_room($1)', [room]);
  assert.deepEqual(await as(finn, 'select profile_id from room_declines'), [{ profile_id: gina }]);

  for (const table of ['rounds', 'round_members', 'round_meetups', 'room_declines']) assert.deepEqual(await as(hugo, `select * from ${table}`), [], table);
  await assert.rejects(as(hugo, 'select decline_room($1)', [room]), /Room not found/);
  for (const change of ['move_round($1, now() + interval \'1 day\')', 'skip_round($1)']) {
    await assert.rejects(as(hugo, `select ${change}`, [round]), /Round not found/);
    await assert.rejects(as(finn, `select ${change}`, [round]), /Round not found/);
    await assert.rejects(as(null, `select ${change}`, [round]), /permission denied/);
  }
  await assert.rejects(saveRound(finn, [eva], { round, first: days(1, 17) }), /Round not found/);
  await assert.rejects(saveRound(eva, [hugo], { first: days(1, 17) }), /at least one friend/);
  await assert.rejects(as(finn, `update rounds set title = 'x'`), /permission denied/);
  await assert.rejects(as(finn, 'insert into round_members (round_id, profile_id) values ($1, $2)', [round, hugo]), /permission denied/);
  await as(finn, 'delete from rounds'); await as(finn, 'delete from round_members where profile_id = $1', [gina]); await as(eva, 'delete from round_members where profile_id = $1', [eva]);
  assert.deepEqual(await see(eva), ['eva', 'finn', 'gina'], 'nobody throws others out, and the creator stays');

  await as(gina, 'select block_person($1)', [eva]);
  assert.deepEqual(await as(gina, 'select id from rounds'), []);
  assert.deepEqual(await see(eva), ['eva', 'finn']);
});

test('the turn to pick the place goes around', async () => {
  await roundPeople();
  const round = await saveRound(eva, [finn, gina], { first: days(1, 17) });
  let { room_id: room, host_id: host } = await meetupOf(round);
  assert.equal(host, eva);
  for (const person of [eva, finn, gina]) await come(person, room);
  await pushed();
  const pick = (person, place = 'Nudelbar') => as(person, `select pick_place($1, 'in_person', $2, null)`, [room, place]);
  await assert.rejects(pick(finn), /Room not found/);
  await assert.rejects(pick(eva, ' '), /Name a place/);
  await pick(eva);
  assert.deepEqual(lines(await pushed()), ['finn', 'gina'].map((name) => `${name}: Eva hat den Ort ausgesucht | Donnerstagsrunde: Nudelbar`));
  await finish(room);

  ({ room_id: room, host_id: host } = await nextDate(round, days(1, 17)));
  assert.notEqual(host, eva);
  const other = host === finn ? gina : finn;
  await as(host, 'select decline_room($1)', [room]);
  assert.equal((await meetupOf(round)).host_id, other, 'whoever cannot come passes it on');
  await pushed();
  await come(eva, room); await come(host, room);
  assert.equal((await meetupOf(round)).host_id, host, 'once it takes place, the turn goes to the next one who is in');
  await come(other, room);
  assert.equal((await meetupOf(round)).host_id, host, 'and stays there');
  await as(other, 'select decline_room($1)', [room]);
  await as(host, 'select decline_room($1)', [room]);
  assert.equal((await meetupOf(round)).host_id, eva);

  const fixed = await saveRound(eva, [finn], { title: 'Klettern', first: days(1, 17), place: 'Halle' });
  const { room_id: hall, host_id: nobody } = await meetupOf(fixed);
  assert.equal(nobody, null);
  await pushed();
  for (const person of [eva, finn]) await come(person, hall);
  assert.deepEqual((await pushed()).map((message) => message.title), ['Es findet statt'], 'nobody has to pick a place that is fixed');
});

test('one time can be moved or skipped without changing the rhythm', async () => {
  await roundPeople();
  const usual = days(5, 17);
  const round = await saveRound(eva, [finn, gina], { first: usual });
  const plan = async () => (await asServer('select regular_at, next_at from rounds where id = $1', [round]))[0];
  await as(eva, 'select move_round($1, $2)', [round, days(6, 18)]);
  assert.deepEqual([(await plan()).regular_at, (await plan()).next_at].map(Number), [usual, days(6, 18)].map(Number));
  await saveRound(eva, [finn, gina], { round, title: 'Stammtisch', first: usual });
  assert.equal(Number((await plan()).next_at), Number(days(6, 18)), 'a new name keeps the moved date');
  await assert.rejects(as(eva, 'select move_round($1, $2)', [round, days(13, 18)]), /before the next date/);
  await assert.rejects(as(eva, `select move_round($1, now())`, [round]), /before the next date/);
  await as(eva, 'select skip_round($1)', [round]);
  assert.deepEqual([(await meetupOf(round)).called_off, (await meetupOf(round)).room_id], [true, null]);
  assert.equal(Math.round((await plan()).next_at - usual) / 86_400_000 > 6.9, true);

  const { room_id: room } = await nextDate(round, days(1, 17));
  for (const person of [eva, finn]) await come(person, room);
  await as(gina, 'select decline_room($1)', [room]);
  await pushed();
  const moved = days(2, 18);
  await as(eva, 'select move_round($1, $2)', [round, moved]);
  assert.deepEqual(lines(await pushed()), ['finn', 'gina'].map((name) => `${name}: Stammtisch diesmal anders | Bist du ${when(moved)} dabei?`));
  assert.deepEqual(await asServer('select profile_id from room_members where room_id = $1', [room]), [{ profile_id: eva }]);
  assert.equal((await asServer('select 1 from room_declines where room_id = $1', [room])).length, 0, 'everyone is asked again');
  await as(gina, 'select decline_room($1)', [room]);
  await as(eva, 'select skip_round($1)', [round]);
  assert.deepEqual(lines(await pushed()), ['finn: Stammtisch fällt diesmal aus | Eva hat abgesagt.']);
  assert.equal(await asServer('select 1 from rooms where id = $1', [room]).then((rows) => rows.length), 1, 'the chat stays until it is over');
});

test('leaving a round also leaves the open question, and an ended round keeps what is arranged', async () => {
  await roundPeople();
  const round = await saveRound(eva, [finn], { first: days(1, 17) });
  const { room_id: room } = await meetupOf(round);
  await pushed();
  await saveRound(eva, [finn, gina], { round, first: (await asServer('select regular_at from rounds'))[0].regular_at });
  assert.deepEqual((await pushed()).map((message) => message.to), [token('gina')], 'whoever comes later is still asked');
  await come(gina, room); await come(finn, room);
  await as(finn, 'delete from round_members where round_id = $1 and profile_id = $2', [round, finn]);
  assert.deepEqual(await as(finn, 'select id from rooms'), []);
  assert.deepEqual(await asServer('select profile_id from room_members where room_id = $1', [room]), [{ profile_id: gina }]);
  await as(eva, 'delete from rounds where id = $1', [round]);
  assert.equal((await as(gina, 'select id from rooms')).length, 1);
  assert.equal((await asServer('select 1 from room_members where room_id = $1', [room])).length, 1);
  const again = await saveRound(eva, [finn, gina], { first: days(5, 17) });
  await as(eva, 'select remove_friend($1)', [gina]);
  assert.deepEqual((await asServer('select profile_id from round_members where round_id = $1 and profile_id <> $2', [again, eva])).map((row) => row.profile_id), [finn]);
});

test('everyone in a round hears about changes', async () => {
  await roundPeople();
  await news();
  const round = await saveRound(eva, [finn, gina], { first: days(5, 17) });
  assert.deepEqual(await news(), ['eva', 'finn', 'gina']);
  await as(eva, 'select skip_round($1)', [round]);
  assert.deepEqual(await news(), ['eva', 'finn', 'gina']);
  const { room_id: room } = await nextDate(round, days(1, 17));
  await news();
  await as(gina, 'select decline_room($1)', [room]);
  assert.deepEqual(await news(), ['eva', 'finn', 'gina']);
  await as(eva, 'delete from rounds where id = $1', [round]);
  assert.deepEqual(await news(), ['eva', 'finn', 'gina']);
});

test('a no counts in every room, and whoever asked sees it', async () => {
  await roundPeople();
  const room = await ask(eva, 'Kino', days(1, 17));
  await as(finn, 'select decline_room($1)', [room]);
  assert.deepEqual(await as(eva, 'select profile_id from room_declines'), [{ profile_id: finn }]);
  assert.deepEqual(await as(gina, 'select profile_id from room_declines'), [], 'others do not learn who else was asked');
  await assert.rejects(as(gina, 'insert into room_declines (room_id, profile_id) values ($1, $2)', [room, finn]), /permission denied/);
  await finish(room);
  await assert.rejects(as(gina, 'select decline_room($1)', [room]), /Room not found/);
});

test('whoever asked calls a meetup off for everyone, and everybody who was asked hears about it', async () => {
  await roundPeople();
  const start = days(1, 17);
  const room = await ask(eva, 'Kino', start);
  const link = await makeLink(eva, room);
  await come(finn, room);
  await pushed();
  await assert.rejects(as(finn, 'select call_off_room($1)', [room]), /Room not found/, 'only whoever asked');
  await as(eva, 'select call_off_room($1)', [room]);
  assert.deepEqual(lines(await pushed()), ['finn', 'gina'].map((name) => `${name}: Eva hat abgesagt | Kino ${when(start)} fällt aus.`));
  assert.deepEqual(await as(finn, 'select called_off from rooms where id = $1', [room]), [{ called_off: true }], 'it stays, so everyone sees it');
  assert.equal((await visit(link)).status, 404, 'nobody says yes through the link any more');
  await assert.rejects(as(eva, 'select call_off_room($1)', [room]), /Room not found/, 'only once');
  await come(gina, room);
  assert.deepEqual(await pushed(), [], 'a late yes tells nobody anything');

  const other = await ask(eva, 'Essen', start);
  await as(finn, 'select decline_room($1)', [other]);
  await pushed();
  await as(eva, 'select call_off_room($1)', [other]);
  assert.deepEqual(lines(await pushed()), [`gina: Eva hat abgesagt | Essen ${when(start)} fällt aus.`], 'a no needs no news');
});

test('when whoever asked drops out alone, everybody who is in hears about it', async () => {
  await roundPeople();
  const start = days(1, 17);
  const room = await ask(eva, 'Kino', start);
  await come(finn, room);
  await pushed();
  await as(eva, 'select decline_room($1)', [room]);
  assert.deepEqual(lines(await pushed()), [`finn: Eva kann doch nicht | Kino ${when(start)}`]);
  assert.deepEqual(await asServer('select called_off from rooms where id = $1', [room]), [{ called_off: false }]);
});

test('a round uses its own way to be off', async () => {
  await roundPeople();
  const round = await saveRound(eva, [finn, gina], { first: days(1, 17) });
  const { room_id: room } = await meetupOf(round);
  await assert.rejects(as(eva, 'select call_off_room($1)', [room]), /Room not found/);
  await as(eva, 'select skip_round($1)', [round]);
  assert.deepEqual(await asServer('select called_off from rooms where id = $1', [room]), [{ called_off: true }]);
});

test('whoever asked adds the place later, and everybody who is in hears about it', async () => {
  await roundPeople();
  const room = (await as(eva, `select id from create_room_atomic('coffee', 'Kino', $1::timestamptz, $1::timestamptz + interval '2 hours', 'undecided', null, null, true, true, 'everyone', '{}', '{}')`, [days(1, 17)]))[0].id;
  const pick = (person, place) => as(person, `select pick_place($1, 'in_person', $2, null)`, [room, place]);
  await come(finn, room);
  await pushed();
  await assert.rejects(pick(finn, 'Zuhause'), /Room not found/, 'only whoever asked');
  await assert.rejects(pick(eva, ' '), /Name a place/);
  await pick(eva, 'Kino am Ufer');
  assert.deepEqual(lines(await pushed()), ['finn: Eva hat den Ort ausgesucht | Kino: Kino am Ufer'], 'only those who are in');
  assert.deepEqual(await as(finn, 'select location_mode, place_name from rooms where id = $1', [room]), [{ location_mode: 'in_person', place_name: 'Kino am Ufer' }]);
  await as(eva, 'select call_off_room($1)', [room]);
  await assert.rejects(pick(eva, 'Woanders'), /Room not found/, 'not once it is off');
});

test('a friend link in a browser says who is asking, and nothing more', async () => {
  await roundPeople();
  await asServer(`update profiles set display_name = '<b>eva', figure = '0813' where id = $1`, [eva]);
  const [{ get_or_create_friend_link: token }] = await as(eva, 'select get_or_create_friend_link()');
  const visitLink = async (value, language = 'de') => { const response = await addPage.GET(new Request(`https://yubrio.test/add/${value}`, { headers: { 'accept-language': language } })); return { status: response.status, html: await response.text() }; };
  const { status, html } = await visitLink(token);
  assert.equal(status, 200);
  assert.match(html, /&#60;b&#62;eva will dich dabeihaben/);
  assert.match(html, /heads\/081\.webp/);
  assert.match(html, /href="\?open=1"/);
  assert.doesNotMatch(html, new RegExp(`<b>eva|${eva}|example\\.com`), 'no markup from names, no id, no address');
  assert.match((await visitLink(token, 'en-US')).html, /wants you around/);
  for (const wrong of ['0'.repeat(36), 'quatsch']) assert.equal((await visitLink(wrong)).status, 404);
  await asServer(`update profiles set display_name = 'Eva', figure = null where id = $1`, [eva]);
});

test('imprint and privacy page exist once it is known who is behind Yubrio', async () => {
  const legalPage = require('../.test-build/legal/[page].js');
  const open = async (name) => { const response = await legalPage.GET(new Request(`https://yubrio.test/${name}`)); return { status: response.status, html: await response.text() }; };
  assert.equal((await open('impressum')).status, 404);
  assert.doesNotMatch((await visit('0'.repeat(36))).html, /datenschutz/, 'no link to a page that does not exist');
  Object.assign(process.env, { EXPO_PUBLIC_IMPRINT: 'Erika Muster; Weg 1; 12345 Ort', EXPO_PUBLIC_CONTACT_EMAIL: 'hallo@example.com' });
  try {
    assert.match((await open('impressum')).html, /Erika Muster<br>Weg 1<br>12345 Ort/);
    assert.match((await open('datenschutz')).html, /<h1>Datenschutz<\/h1>/);
    assert.match((await visit('0'.repeat(36))).html, /href="\/datenschutz"/);
  } finally { delete process.env.EXPO_PUBLIC_IMPRINT; delete process.env.EXPO_PUBLIC_CONTACT_EMAIL; }
});
