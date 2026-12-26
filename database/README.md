# Database

Yubrio's data lies in one Neon project: `yubrio`, Postgres 18, Frankfurt. The files in `migrations/` are the source of truth. Vercel applies the ones that are missing before every production build (`migrate.mjs`). When one fails, the build stops and the old website stays.

## Changing something

1. Add a file with the next number to `migrations/`. Never change a file that has been released.
2. `npm test` applies all of them to an empty Postgres and checks the rules as different people.
3. A new table in `public` needs `enable row level security`, policies, and its own grants to `authenticated`. Nobody gets rights by default.
4. If other people should see the change right away, it needs a trigger that calls `private.tell` (see `0020_news.sql`).

## Things to know about Neon

- The Data API remembers the tables and functions of the database. `migrate.mjs` makes it look again through Neon's API, which is what `NEON_API_KEY` is for. `notify pgrst` does nothing there. After a change by hand: Neon, Data API, “Refresh schema cache”.
- The app's role cannot use the schema `auth`. Functions that run with the rights of the caller use `public.my_id()`; policies and column defaults can use `auth.uid()`.
- Realtime only works in a database that belongs to `neondb_owner`, and only for tables without row level security. That is why the app watches `private.news`, two numbers per person, and never the tables themselves. `api/live.ts` decides who may watch what.
- The database sleeps after five minutes without visitors and wakes up with the next one. An open app does not keep it awake.
- `clock.mjs` is a Neon Function called `clock` with a trigger every 30 minutes (`*/30 * * * *`).

## Backups

The free plan can go back six hours (Neon, Backup & Restore) and keeps one snapshot made by hand. There is no automatic copy beyond that. Make one before a risky migration, and now and then:

```bash
pg_dump "$DATABASE_URL" --format=custom --file=yubrio.dump
```

The file contains names, email addresses and messages. Keep it encrypted, never in this repository, and delete it when it is no longer needed. To restore into an empty database: `pg_restore --no-owner --dbname="$DATABASE_URL" yubrio.dump`.
