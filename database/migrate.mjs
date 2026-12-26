// Applies the files in database/migrations that this database does not have yet, in order and each one as a whole.
// Vercel runs it before every production build. When a file fails, the build stops and the old website stays.
import { readFileSync, readdirSync } from 'node:fs';
import pg from 'pg';

const { DATABASE_URL, NEON_API_KEY, VERCEL_ENV } = process.env;
const dataApi = 'https://console.neon.tech/api/v2/projects/solitary-resonance-93258317/branches/br-lucky-glitter-bgvtk48y/data-api/neondb';
if (!DATABASE_URL || (VERCEL_ENV && VERCEL_ENV !== 'production')) {
  console.log('Database: left alone (no DATABASE_URL, or not the production build).');
  process.exit();
}

const folder = new URL('./migrations/', import.meta.url);
const client = new pg.Client({ connectionString: DATABASE_URL });
await client.connect();
try {
  await client.query('create schema if not exists migrations; create table if not exists migrations.applied (name text primary key, applied_at timestamptz not null default now())');
  for (const name of readdirSync(folder).filter((file) => file.endsWith('.sql')).sort()) {
    await client.query('begin');
    // Two builds at once wait for each other here.
    await client.query('select pg_advisory_xact_lock(1)');
    const { rowCount: known } = await client.query('select 1 from migrations.applied where name = $1', [name]);
    if (!known) {
      await client.query(readFileSync(new URL(name, folder), 'utf8'));
      await client.query('insert into migrations.applied (name) values ($1)', [name]);
      console.log(`Database: ${name}`);
    }
    await client.query('commit');
  }
} finally { await client.end(); }

// The app only reaches tables and functions the Data API knows. Any change of its settings, even none, makes it look again.
const response = await fetch(dataApi, { method: 'PATCH', headers: { authorization: `Bearer ${NEON_API_KEY}`, 'content-type': 'application/json' }, body: '{}' });
if (!response.ok) throw new Error(`The Data API did not look at the database again (${response.status}). Is NEON_API_KEY right?`);
console.log('Database: up to date.');
