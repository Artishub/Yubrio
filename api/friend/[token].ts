// Who is behind a friend link. Works before signing in, so the app cannot ask the database itself.
import { pool } from '../_lib/database.js';

export async function GET(request: Request) {
  const token = /\/friend\/([0-9a-f]{36})$/.exec(new URL(request.url).pathname)?.[1];
  const { rows: [person] } = await pool.query('select profile_id as id, display_name, figure from public.resolve_friend_link($1)', [token ?? '']);
  return Response.json(person ?? null, { headers: { 'cache-control': 'no-store' } });
}
