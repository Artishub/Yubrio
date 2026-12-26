// Lets an open app watch its own two numbers in private.news through Neon Realtime, one minute at a time.
// Checking the token needs no database, so an open app does not keep it awake.
import { createRealtime, rawSql } from '@neon/realtime/server';
import { createLocalJWKSet, jwtVerify } from 'jose';
import { audience, auth } from './_lib/auth.js';

let keys: ReturnType<typeof createLocalJWKSet> | undefined;

export async function POST(request: Request) {
  const secret = process.env.NEON_REALTIME_SECRET;
  if (!secret) return new Response(null, { status: 503 });
  keys ??= createLocalJWKSet(await auth.api.getJwks());
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  const person = await jwtVerify(token, keys, { audience }).then(({ payload }) => payload.sub, () => undefined);
  if (!person) return new Response(null, { status: 401 });
  const query = rawSql(`select coalesce(max(id) filter (where kind = 'change'), 0) as changes, coalesce(max(id) filter (where kind = 'message'), 0) as messages from private.news where profile_id = $1`, [person]);
  const db = new URL(process.env.DATABASE_URL ?? '').pathname.slice(1);
  return Response.json(await createRealtime({ secret, db }).query(query).seal(), { headers: { 'cache-control': 'no-store' } });
}
