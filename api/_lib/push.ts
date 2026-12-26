// Hands waiting notifications to Expo. What to say, and to whom, is up to the database (database/migrations/0019).
import { pool } from './database.js';

type Ticket = { status: 'ok' | 'error'; details?: { error?: string } };
type Message = { to: string };

export async function deliver() {
  const client = await pool.connect();
  try {
    await client.query('select private.tidy_up()');
    while (await sendNext()) { /* one row after the other */ }
  } catch (error) {
    console.error('Notifications not sent:', error instanceof Error ? error.message : error);
  } finally { client.release(); }

  /** A row is only gone when Expo has it. Two servers at once never take the same one. */
  async function sendNext() {
    await client.query('begin');
    try {
      const { rows: [row] } = await client.query<{ messages: Message[] }>('delete from private.outbox where id = (select id from private.outbox order by id limit 1 for update skip locked) returning messages');
      if (row) {
        const response = await fetch('https://exp.host/--/api/v2/push/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(row.messages), signal: AbortSignal.timeout(8000) });
        // Expo is busy or down: later, with the next visit. Anything else it refuses would be refused again.
        if (response.status === 429 || response.status >= 500) throw new Error(`Expo answered ${response.status}`);
        if (!response.ok) console.error('Expo refused notifications:', response.status);
        const { data: tickets = [] } = await response.json() as { data?: Ticket[] };
        const gone = row.messages.filter((_, index) => tickets[index]?.details?.error === 'DeviceNotRegistered').map((message) => message.to);
        if (gone.length) await client.query('delete from public.push_tokens where token = any($1)', [gone]);
      }
      await client.query('commit');
      return Boolean(row);
    } catch (error) { await client.query('rollback'); throw error; }
  }
}
