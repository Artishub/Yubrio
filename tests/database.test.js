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
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [person]);
  await db.exec('set role authenticated');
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

test('a blocked person cannot remove the block', async () => {
  await asServer(`insert into friendships (requester_id, addressee_id, status) values ($1, $2, 'blocked')`, [anna, cem]);
  await as(anna, `delete from friendships where status = 'blocked'`).catch(() => {});
  assert.equal((await asServer(`select 1 from friendships where status = 'blocked'`)).length, 1);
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

test('every table has row-level security and no rule compares a column with itself', async () => {
  assert.deepEqual(await asServer(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`), []);
  const rules = await asServer(`select policyname, coalesce(qual, '') || ' ' || coalesce(with_check, '') as rule from pg_policies where schemaname = 'public'`);
  assert.deepEqual(rules.filter(({ rule }) => /\b(\w+\.\w+) = \1\b/.test(rule)).map(({ policyname }) => policyname), []);
});
