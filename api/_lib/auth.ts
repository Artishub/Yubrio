// Signing in with a code from an email. The tables are in database/migrations/0000_login.sql.
import { expo } from '@better-auth/expo';
import { betterAuth } from 'better-auth';
import { emailOTP, jwt } from 'better-auth/plugins';
import { Kysely, PostgresDialect } from 'kysely';
import { createTransport } from 'nodemailer';
import { pool } from './database.js';

/** What the Data API on Neon expects in every token. Set there, see database/README.md. */
export const audience = 'https://yubrio.vercel.app';

const day = 24 * 60 * 60;
const mail = {
  de: { subject: (code: string) => `${code} ist dein Code für Yubrio`, text: (code: string) => `Hi,\n\ndein Code zum Anmelden bei Yubrio:\n\n${code}\n\nEr gilt 10 Minuten. Du hast keinen Code angefordert? Dann musst du nichts tun.` },
  en: { subject: (code: string) => `${code} is your Yubrio code`, text: (code: string) => `Hi,\n\nyour code to sign in to Yubrio:\n\n${code}\n\nIt works for 10 minutes. Didn’t ask for a code? Then there’s nothing to do.` },
};

async function sendCode(email: string, code: string, language: string | null | undefined) {
  const user = process.env.SMTP_USER;
  const port = Number(process.env.SMTP_PORT ?? 465);
  const text = !language || /^de\b/i.test(language) ? mail.de : mail.en;
  const server = createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, requireTLS: true, auth: { user, pass: process.env.SMTP_PASSWORD } });
  await server.sendMail({ from: { name: 'Yubrio', address: process.env.MAIL_FROM ?? user ?? '' }, to: email, subject: text.subject(code), text: text.text(code) });
}

/** Better Auth reports success even when the email could not be sent. These are the requests where it could not. */
const unsent = new WeakSet<Request>();

export const auth = betterAuth({
  baseURL: process.env.EXPO_PUBLIC_PUBLIC_URL ?? audience,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: ['yubrio://'],
  database: { db: new Kysely({ dialect: new PostgresDialect({ pool }) }).withSchema('login'), type: 'postgres' },
  advanced: { database: { generateId: 'uuid' } },
  session: { expiresIn: 180 * day },
  // Nobody needs to know from where and with which device somebody signed in.
  databaseHooks: { session: { create: { before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }) } } },
  rateLimit: { enabled: true, storage: 'database', customRules: { '/email-otp/send-verification-otp': { window: 60 * 60, max: 10 } } },
  plugins: [
    expo(),
    emailOTP({
      expiresIn: 10 * 60, storeOTP: 'hashed',
      sendVerificationOTP: async ({ email, otp }, context) => {
        try { await sendCode(email, otp, context?.request?.headers.get('accept-language')); } catch (error) {
          console.error('Code not sent:', error instanceof Error ? error.message : error);
          if (context?.request) unsent.add(context.request);
        }
      },
    }),
    jwt({ disableSettingJwtHeader: true, jwks: { keyPairConfig: { alg: 'ES256' } }, jwt: { issuer: audience, audience, expirationTime: '1h', definePayload: () => ({ role: 'authenticated' }) } }),
  ],
});

export async function handle(request: Request) {
  const response = await auth.handler(request);
  return unsent.has(request) ? Response.json({ message: 'Code not sent' }, { status: 502 }) : response;
}
