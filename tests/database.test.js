// Runs the real migrations in an in-process Postgres and checks who may read and change what.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { before, test } = require('node:test');
const { PGlite } = require('@electric-sql/pglite');
const { pgcrypto } = require('@electric-sql/pglite/contrib/pgcrypto');

const migrations = path.join(__dirname, '..', 'supabase', 'migrations');
const id = (letter) => `00000000-0000-0000-0000-00000000000${letter}`;
const [anna, ben, cem, dana] = ['a', 'b', 'c', 'd'].map(id);
let db;

// The browser page behind a room link, talking to the test database the way Supabase would let it.
const linkPage = require('../.test-build/r/[token].js');
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://database.test';
globalThis.fetch = async (url, { body }) => {
  const input = JSON.parse(body);
  const call = `select public.${url.split('/rpc/')[1]}(${Object.keys(input).map((key, index) => `${key} => $${index + 1}`).join(', ')}) as result`;
  try {
    const [{ result }] = await as(null, call, Object.values(input));
    return new Response(result === '' ? '' : JSON.stringify(result));
  } catch (error) { return new Response(JSON.stringify({ message: error.message }), { status: 400 }); }
};
const visit = async (token, cookie = '', language = 'de-DE') => {
  const response = await linkPage.GET(new Request(`https://yubrio.test/r/${token}`, { headers: { cookie, 'accept-language': language } }));
  return { status: response.status, html: await response.text() };
};
const send = async (token, cookie, fields) => {
  const response = await linkPage.POST(new Request(`https://yubrio.test/r/${token}`, { method: 'POST', headers: { cookie, 'accept-language': 'de' }, body: new URLSearchParams(fields) }));
  return { status: response.status, cookie: response.headers.get('set-cookie')?.split(';')[0], html: await response.text() };
};
const reply = (token, name, answer, cookie = '', times = []) => send(token, cookie, [['name', name], ['answer', answer], ...times.map((time) => ['time', time])]);
const makeLink = async (person, room) => (await as(person, `insert into room_links (room_id, time_zone) values ($1, 'Europe/Berlin') returning token`, [room]))[0].token;

// What Supabase provides before the first migration runs. pg_cron is replaced by a table that records the jobs.
const supabaseBase = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; create schema cron;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create table cron.job (jobname text primary key, schedule text, command text);
  create function cron.schedule(text, text, text) returns bigint language sql as $$ insert into cron.job values ($1, $2, $3) returning 1::bigint $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  create publication supabase_realtime;`;

const as = async (person, sql, params) => {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [person ?? '']);
  await db.exec(person ? 'set role authenticated' : 'set role anon');
  try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); }
};
const asServer = async (sql, params) => (await db.query(sql, params)).rows;
const openRoom = async (person, title, onlyFor) => (await as(person,
  `select id from create_room_atomic('coffee', $1, now(), now() + interval '2 hours', 'undecided', null, null, true, true, $2, '{}', $3)`,
  [title, onlyFor ? 'people' : 'everyone', onlyFor ?? []]))[0].id;

before(async () => {
  db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(supabaseBase);
  for (const file of fs.readdirSync(migrations).sort()) {
    await db.exec(fs.readFileSync(path.join(migrations, file), 'utf8').replace(/create extension if not exists pg_cron[^;]*;/, ''));
  }
  for (const [person, name] of [[anna, 'Anna'], [ben, 'Ben'], [cem, 'Cem'], [dana, 'Dana']]) {
    await db.query('insert into auth.users values ($1, $2)', [person, `${name}@example.com`]);
    await db.query('insert into profiles (id, display_name, initials) values ($1, $2, $3)', [person, name, name[0]]);
  }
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
  for (const [person, name] of [[ella, 'Ella'], [finn, 'Finn']]) {
    await db.query('insert into auth.users values ($1, $2)', [person, `${name}@example.com`]);
    await db.query('insert into profiles (id, display_name, initials) values ($1, $2, $3)', [person, name, name[0]]);
  }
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
  for (const [person, name] of [[gina, 'Gina'], [hugo, 'Hugo']]) {
    await db.query('insert into auth.users values ($1, $2)', [person, `${name}@example.com`]);
    await db.query('insert into profiles (id, display_name, initials) values ($1, $2, $3)', [person, name, name[0]]);
  }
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

test('a figure is seven known digits, and friends and the friend link show it', async () => {
  await as(anna, `update profiles set figure = '1032510' where id = $1`, [anna]);
  assert.deepEqual(await as(ben, 'select figure from profiles where id = $1', [anna]), [{ figure: '1032510' }]);
  for (const wrong of ['8000000', '103251', '10325100', '<svg>00', '']) await assert.rejects(as(anna, 'update profiles set figure = $2 where id = $1', [anna, wrong]), /profiles_figure_check/);
  await as(ben, `update profiles set figure = '0000000' where id = $1`, [anna]);
  const [{ token }] = await as(anna, 'select get_or_create_friend_link() as token');
  assert.deepEqual(await as(null, 'select * from resolve_friend_link($1)', [token]), [{ profile_id: anna, display_name: 'Anna', figure: '1032510' }]);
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
  await db.exec((await asServer('select command from cron.job'))[0].command);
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
  const jobs = await asServer('select command from cron.job');
  assert.equal(jobs.length, 1);
  await db.exec(jobs[0].command);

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

  const before = await visit(token);
  assert.equal(before.status, 200);
  assert.match(before.html, /Cem fragt: coffee &#60;b&#62;\?/);
  assert.match(before.html, /2 sind schon dabei/);
  assert.doesNotMatch(before.html, /Geheimgasse|Dana|<b>/);

  const { status, cookie } = await reply(token, '  Mia \u202e <i> ', 'in');
  assert.equal(status, 303);
  const after = await visit(token, cookie);
  for (const text of [/Schön, Mia &#60;i&#62;, du bist dabei/, /Geheimgasse 7/, /Dana/, /Cem/]) assert.match(after.html, text);
  assert.deepEqual(await as(cem, 'select name, answer from room_guests where room_id = $1', [room]), [{ name: 'Mia <i>', answer: 'in' }]);

  await reply(token, 'Mia', 'no', cookie);
  assert.deepEqual(await as(dana, 'select name, answer from room_guests where room_id = $1', [room]), [{ name: 'Mia', answer: 'no' }]);
  assert.doesNotMatch((await visit(token, cookie)).html, /Geheimgasse|Dana/);
  assert.match((await visit(token, '', 'en-US')).html, /Cem asks: coffee/);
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
  assert.match(page.html, /Welche Zeiten passen dir/);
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
  await assert.rejects(as(null, 'select delete_account()'), /permission denied/);
  await as(dana, 'select delete_account()');

  const columns = await asServer(`select table_name, column_name from information_schema.columns where table_schema = 'public' and data_type = 'uuid'`);
  for (const { table_name: table, column_name: column } of columns) {
    assert.equal((await asServer(`select 1 from "${table}" where "${column}" = $1`, [dana])).length, 0, `${table}.${column}`);
  }
  assert.equal((await asServer('select 1 from auth.users where id = $1', [dana])).length, 0);
  assert.equal((await asServer('select 1 from profiles where id = $1', [cem])).length, 1);
});

test('every table has row-level security and no rule compares a column with itself', async () => {
  assert.deepEqual(await asServer(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`), []);
  const rules = await asServer(`select policyname, coalesce(qual, '') || ' ' || coalesce(with_check, '') as rule from pg_policies where schemaname = 'public'`);
  assert.deepEqual(rules.filter(({ rule }) => /\b(\w+\.\w+) = \1\b/.test(rule)).map(({ policyname }) => policyname), []);
});
