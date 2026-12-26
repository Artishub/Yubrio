// A Neon Function with a trigger every 30 minutes, so that reminders go out and old things
// disappear while nobody has the app open. Everything else is up to api/push.ts.
export default { fetch: () => fetch('https://yubrio.vercel.app/api/push', { method: 'POST' }) };
