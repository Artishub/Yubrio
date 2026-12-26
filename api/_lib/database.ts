// The server's own way into the database. It works as the owner, past the rules that apply to the app.
import { attachDatabasePool } from '@vercel/functions';
import { Pool } from 'pg';

export const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 5000, connectionTimeoutMillis: 8000, query_timeout: 8000 });
// Neon closes connections when it goes to sleep. That must not end the server.
pool.on('error', (error) => console.error('Database connection closed:', error.message));
attachDatabasePool(pool);

/** Calls one of the functions in "public" that answer the page behind a room link. */
export async function call<Result>(name: string, input: Record<string, unknown>): Promise<Result> {
  const names = Object.keys(input).map((key, index) => `${key} => $${index + 1}`).join(', ');
  const { rows } = await pool.query<{ result: Result }>(`select public.${name}(${names}) as result`, Object.values(input));
  return rows[0].result;
}
