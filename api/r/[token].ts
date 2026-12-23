// The page behind a room link: answer in the browser, without the app and without an account.
// It is plain HTML from a Vercel Function, so it opens fast on slow phones and chat apps can show a preview.
import { randomBytes } from 'node:crypto';

type Answer = 'in' | 'later' | 'no';
type RoomView = {
  activity: string; title: string; startsAt: string; endsAt: string; timeZone: string; host: string; coming: number;
  answer: Answer | null; name: string | null; place?: string | null; names?: string[];
};

const copy = {
  de: {
    locale: 'de-DE',
    activities: { coffee: 'Kaffee', drinks: 'Was trinken', food: 'Essen', walk: 'Spazieren', gaming: 'Zocken', gym: 'Sport', hangout: 'Treffen', custom: 'Treffen' },
    ask: (host: string, what: string) => `${host} fragt: ${what}`,
    preview: 'Antworten geht im Browser, dein Vorname reicht.',
    today: 'Heute', tomorrow: 'Morgen', running: 'Läuft gerade',
    coming: (count: number) => count === 0 ? 'Du wärst die erste Zusage.' : count === 1 ? 'Eine Person ist schon dabei.' : `${count} sind schon dabei.`,
    hint: 'Wo genau und wer kommt, siehst du nach der Zusage.',
    name: 'Wie heißt du?', namePlaceholder: 'Vorname reicht',
    in: 'Bin dabei', later: 'Komme später', no: 'Kann nicht',
    done: { in: (name: string) => `Schön, ${name}, du bist dabei!`, later: (name: string) => `Alles klar, ${name}, bis später!`, no: (name: string) => `Schade, ${name}.` },
    told: (host: string) => `${host} sieht deine Antwort in der App.`,
    where: 'Wo', noPlace: 'Steht noch nicht fest. Schau später nochmal auf diese Seite.',
    who: 'Wer noch kommt', nobody: 'Bisher nur du.',
    change: 'Antwort ändern',
    privacy: 'Deinen Namen sehen nur Eingeladene. Etwa einen Tag nach dem Treffen wird er gelöscht.',
    goneTitle: 'Diesen Link gibt es nicht mehr.', gone: 'Das Treffen ist vorbei, oder der Link wurde gesperrt. Lass dir einen neuen schicken.',
    failedTitle: 'Das hat gerade nicht geklappt.', failed: 'Prüf deine Verbindung und versuch es nochmal.', retry: 'Nochmal versuchen',
    nameError: 'Schreib noch deinen Namen dazu, höchstens 40 Zeichen.', full: 'Hier haben schon 50 Leute über den Link geantwortet. Sag am besten direkt Bescheid.', notSaved: 'Deine Antwort kam nicht an. Tipp bitte nochmal.',
  },
  en: {
    locale: 'en-GB',
    activities: { coffee: 'Coffee', drinks: 'Drinks', food: 'Food', walk: 'Walk', gaming: 'Gaming', gym: 'Gym', hangout: 'Hang out', custom: 'Hang out' },
    ask: (host: string, what: string) => `${host} asks: ${what}`,
    preview: 'Answer in your browser, just your first name.',
    today: 'Today', tomorrow: 'Tomorrow', running: 'Happening now',
    coming: (count: number) => count === 0 ? 'You’d be the first one in.' : count === 1 ? 'One person is in.' : `${count} people are in.`,
    hint: 'You’ll see the place and who’s coming once you’re in.',
    name: 'What’s your name?', namePlaceholder: 'First name is enough',
    in: 'I’m in', later: 'Coming later', no: 'Can’t make it',
    done: { in: (name: string) => `Great, ${name}, you’re in!`, later: (name: string) => `Got it, ${name}, see you later!`, no: (name: string) => `Too bad, ${name}.` },
    told: (host: string) => `${host} can see your answer in the app.`,
    where: 'Where', noPlace: 'Not decided yet. Check this page again later.',
    who: 'Who else is coming', nobody: 'Just you so far.',
    change: 'Change my answer',
    privacy: 'Only invited people see your name. It is deleted about a day after the meetup.',
    goneTitle: 'This link no longer works.', gone: 'The meetup is over, or the link was turned off. Ask for a new one.',
    failedTitle: 'That didn’t work.', failed: 'Check your connection and try again.', retry: 'Try again',
    nameError: 'Please add your name, up to 40 characters.', full: '50 people have already answered through this link. Best to tell your friend directly.', notSaved: 'Your answer didn’t arrive. Please tap again.',
  },
};
type Copy = typeof copy.de | typeof copy.en;

export async function GET(request: Request) {
  const { token, browserKey, text } = read(request);
  try {
    const room = token ? await database<RoomView | null>('open_room_link', { p_token: token, p_browser_key: browserKey }) : null;
    return room ? roomPage(text, room) : gonePage(text);
  } catch { return failedPage(text); }
}

export async function POST(request: Request) {
  const { token, browserKey, text } = read(request);
  if (!token) return gonePage(text);
  const key = browserKey ?? randomBytes(24).toString('hex');
  try {
    const form = await request.formData();
    const name = String(form.get('name') ?? '');
    try {
      await database('answer_room_link', { p_token: token, p_browser_key: key, p_name: name, p_answer: String(form.get('answer') ?? '') });
    } catch (error) {
      const room = await database<RoomView | null>('open_room_link', { p_token: token, p_browser_key: browserKey });
      if (!room) return gonePage(text);
      const reason = error instanceof Error ? error.message : '';
      return roomPage(text, room, { name, message: reason.startsWith('Names must') ? text.nameError : reason === 'Too many answers' ? text.full : text.notSaved });
    }
    // The cookie only works for this one link. It keeps the answer changeable and is gone after two days.
    return new Response(null, { status: 303, headers: { location: `/r/${token}`, 'cache-control': 'no-store', 'set-cookie': `guest=${key}; Path=/r/${token}; Max-Age=172800; HttpOnly; Secure; SameSite=Lax` } });
  } catch { return failedPage(text); }
}

function read(request: Request) {
  const language = request.headers.get('accept-language');
  return {
    token: /\/r\/([0-9a-f]{36})$/.exec(new URL(request.url).pathname)?.[1],
    browserKey: /(?:^|;\s*)guest=([0-9a-f]{48})(?:;|$)/.exec(request.headers.get('cookie') ?? '')?.[1] ?? null,
    text: !language || /^de\b/i.test(language) ? copy.de : copy.en,
  };
}

async function database<Result>(name: string, body: object): Promise<Result> {
  const response = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST', headers: { apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '', 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
  });
  const answer = await response.text();
  if (!response.ok) throw new Error((JSON.parse(answer) as { message: string }).message);
  return (answer ? JSON.parse(answer) : null) as Result;
}

function roomPage(text: Copy, room: RoomView, problem?: { name: string; message: string }) {
  const timeZone = knownTimeZone(room.timeZone);
  const start = new Date(room.startsAt);
  const time = start.toLocaleTimeString(text.locale, { hour: '2-digit', minute: '2-digit', timeZone });
  const date = (value: Date) => value.toLocaleDateString('en-CA', { timeZone });
  const weekday = start.toLocaleDateString(text.locale, { weekday: 'long', timeZone });
  const day = start.getTime() <= Date.now() ? text.running : date(start) === date(new Date()) ? text.today : date(start) === date(new Date(Date.now() + 86400000)) ? text.tomorrow : weekday;
  const activity = room.activity as keyof typeof copy.en.activities;
  const what = room.title === copy.en.activities[activity] ? text.activities[activity] : room.title;
  const question = text.ask(room.host, /[?!.…]$/.test(what) ? what : `${what}?`);
  const answers = (['in', 'later', 'no'] as const).map((answer) => `<button name="answer" value="${answer}"${room.answer === answer ? ' class="chosen"' : ''}>${text[answer]}</button>`).join('');
  const form = `<form method="post">${problem ? `<p class="problem" role="alert">${problem.message}</p>` : ''}<label for="name">${text.name}</label><input id="name" name="name" required maxlength="40" pattern=".*\\S.*" autocomplete="given-name" enterkeyhint="done" placeholder="${text.namePlaceholder}" value="${escape(problem?.name ?? room.name ?? '')}"><div class="answers">${answers}</div></form>`;
  const when = `<div class="when"><strong>${time}</strong><span>${day}</span></div>`;
  const preview = { title: question, description: `${weekday}, ${time}. ${text.preview}` };
  if (!room.answer) return page(text, problem ? 422 : 200, preview, `<h1>${escape(question)}</h1>${when}<p>${text.coming(room.coming)}</p><p class="quiet">${text.hint}</p>${form}<p class="quiet small">${text.privacy}</p>`);

  const details = room.answer === 'no' ? '' : `<h2>${text.where}</h2><p>${room.place ? place(room.place) : text.noPlace}</p><h2>${text.who}</h2>${room.names?.length ? `<ul>${room.names.map((name) => `<li>${escape(name)}</li>`).join('')}</ul>` : `<p>${text.nobody}</p>`}`;
  return page(text, problem ? 422 : 200, preview, `<h1>${escape(text.done[room.answer](room.name ?? ''))}</h1><p class="quiet">${escape(text.told(room.host))}</p><p class="what">${escape(what)}</p>${when}${details}<details${problem ? ' open' : ''}><summary>${text.change}</summary>${form}</details><p class="quiet small">${text.privacy}</p>`);
}

function gonePage(text: Copy) { return page(text, 404, { title: text.goneTitle, description: '' }, `<h1>${text.goneTitle}</h1><p>${text.gone}</p>`); }
function failedPage(text: Copy) { return page(text, 503, { title: text.failedTitle, description: '' }, `<h1>${text.failedTitle}</h1><p>${text.failed}</p><p><a class="button" href="">${text.retry}</a></p>`); }

function place(value: string) { return /^https?:\/\/\S+$/i.test(value) ? `<a href="${escape(value)}" rel="noopener noreferrer">${escape(value)}</a>` : escape(value); }
function knownTimeZone(value: string) { try { new Intl.DateTimeFormat('en', { timeZone: value }); return value; } catch { return 'Europe/Berlin'; } }
function escape(value: string) { return value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`); }

function page(text: Copy, status: number, preview: { title: string; description: string }, body: string) {
  return new Response(`<!DOCTYPE html>
<html lang="${text.locale.slice(0, 2)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(preview.title)}</title><meta property="og:title" content="${escape(preview.title)}"><meta property="og:description" content="${escape(preview.description)}"><meta property="og:site_name" content="Yubrio"><meta name="robots" content="noindex">
<style>
:root{color-scheme:light dark;--page:light-dark(#fff,#111416);--ink:light-dark(#15191c,#f4f7f2);--quiet:light-dark(#596166,#aab3b5);--field:light-dark(#f0f2f3,#22292d);--edge:light-dark(#8a9398,#737e81);--chosen:#ffd04a;--chosen-ink:#2b1c00;--problem:light-dark(#a8261d,#ffb4a9)}
*{box-sizing:border-box;margin:0}body{background:var(--page);color:var(--ink);font:18px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:460px;margin:auto;padding:max(28px,6vh) 20px 40px;display:grid;gap:16px}h1{font-size:32px;line-height:1.15;letter-spacing:-.02em;overflow-wrap:anywhere;hyphens:auto;text-wrap:balance}h2{font-size:15px;color:var(--quiet);margin-bottom:-12px}
p,li{overflow-wrap:anywhere}.quiet{color:var(--quiet)}.small{font-size:15px}.what{font-weight:700;margin-bottom:-12px}.problem{color:var(--problem);font-weight:600}ul{padding:0;list-style:none}p a{color:inherit;display:inline-block;padding:9px 0}
.when{display:flex;align-items:baseline;gap:12px}.when strong{font-size:52px;line-height:1;letter-spacing:-.03em;font-variant-numeric:tabular-nums}.when span{font-size:20px;font-weight:600}
form{display:grid;gap:10px;margin-top:8px}label{font-weight:700}input,button,.button{font:inherit;min-height:56px;width:100%;border-radius:14px;color:inherit}
input{border:1px solid var(--edge);background:var(--field);padding:0 16px}input::placeholder{color:var(--quiet);opacity:1}
.answers{display:grid;grid-template-columns:1fr 1fr;gap:10px}button,.button{border:0;background:var(--field);font-weight:700;padding:0 8px;cursor:pointer}button:first-child{grid-column:1/-1;background:var(--ink);color:var(--page)}button.chosen{background:var(--chosen);color:var(--chosen-ink)}button:active{opacity:.75}
.button{display:grid;place-items:center;text-decoration:none}details{border-top:1px solid var(--field)}summary{min-height:52px;display:flex;align-items:center;font-weight:700;cursor:pointer}summary::after{content:"";width:9px;height:9px;margin:-4px 4px 0 auto;border:solid;border-width:0 2px 2px 0;rotate:45deg}details[open] summary::after{rotate:225deg;margin-top:6px}
:focus-visible{outline:3px solid light-dark(#0b5fd0,#8ec5ff);outline-offset:2px}
</style></head><body><main>${body}</main></body></html>`, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    },
  });
}
