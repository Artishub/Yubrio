// Everything under /api/auth: asking for a code, signing in and out, and the tokens for the database.
import { handle } from './_lib/auth.js';

export const GET = handle;
export const POST = handle;
