// The page behind a room link: answer in the browser, without the app and without an account.
// It is plain HTML from a Vercel Function, so it opens fast on slow phones and chat apps can show a preview.
import { randomBytes } from 'node:crypto';

type Answer = 'in' | 'later' | 'no';
type RoomView = {
  activity: string; title: string; startsAt: string; endsAt: string; timeZone: string; host: string; online: boolean; coming: number;
  answer: Answer | null; name: string | null; progress: 'on_the_way' | 'there' | null;
  /** The times on offer while the time is still open, otherwise empty. */
  times: { startsAt: string; votes: number; mine: boolean }[];
  place?: string | null; names?: string[]; items?: { id: string; name: string; by: string | null; mine: boolean }[];
};
type Problem = { message: string; name?: string; times?: string[] };

const copy = {
  de: {
    locale: 'de-DE',
    activities: { coffee: 'Kaffee', drinks: 'Was trinken', food: 'Essen', walk: 'Spazieren', gaming: 'Zocken', gym: 'Sport', hangout: 'Treffen', custom: 'Treffen' },
    ask: (host: string, what: string) => `${host} fragt: ${what}`,
    preview: 'Antworten geht im Browser, dein Vorname reicht.',
    today: 'Heute', tomorrow: 'Morgen', running: 'Läuft gerade',
    coming: (count: number) => count === 0 ? 'Du wärst die erste Zusage.' : count === 1 ? 'Eine Person ist schon dabei.' : `${count} sind schon dabei.`,
    hint: 'Wo genau und wer kommt, siehst du danach.',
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
    which: 'Welche Zeiten passen dir?', votes: (count: number) => count === 1 ? 'passt 1 Person' : `passt ${count} Leuten`, suits: 'Passt mir', none: 'Keine passt',
    voted: (name: string) => `Danke, ${name}!`, waiting: (host: string) => `${host} legt die Zeit fest. Schau später nochmal auf diese Seite.`,
    chooseTime: 'Tipp mindestens eine Zeit an.', timeSet: (host: string) => `${host} hat die Zeit inzwischen festgelegt. Passt sie dir?`,
    go: 'Ich geh los', arrived: 'Ich bin da', notYet: 'Doch noch nicht los', notThere: 'Doch noch nicht da', onTheWay: 'Du bist unterwegs.', there: 'Du bist da. Viel Spaß!',
    bring: 'Wer bringt was mit?', take: 'Bring ich', giveBack: 'Doch nicht', you: 'Du', taken: 'Das bringt inzwischen jemand anders mit.',
    nameError: 'Schreib noch deinen Namen dazu, höchstens 40 Zeichen.', full: 'Hier haben schon 50 Leute über den Link geantwortet. Sag am besten direkt Bescheid.', notSaved: 'Deine Antwort kam nicht an. Tipp bitte nochmal.',
  },
  en: {
    locale: 'en-GB',
    activities: { coffee: 'Coffee', drinks: 'Drinks', food: 'Food', walk: 'Walk', gaming: 'Gaming', gym: 'Gym', hangout: 'Hang out', custom: 'Hang out' },
    ask: (host: string, what: string) => `${host} asks: ${what}`,
    preview: 'Answer in your browser, just your first name.',
    today: 'Today', tomorrow: 'Tomorrow', running: 'Happening now',
    coming: (count: number) => count === 0 ? 'You’d be the first one in.' : count === 1 ? 'One person is in.' : `${count} people are in.`,
    hint: 'You’ll see the place and who’s coming after that.',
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
    which: 'Which times work for you?', votes: (count: number) => count === 1 ? 'works for 1 person' : `works for ${count} people`, suits: 'Works for me', none: 'None of these',
    voted: (name: string) => `Thanks, ${name}!`, waiting: (host: string) => `${host} picks the time. Check this page again later.`,
    chooseTime: 'Tap at least one time.', timeSet: (host: string) => `${host} has set the time by now. Does it work for you?`,
    go: 'I’m leaving now', arrived: 'I’m here', notYet: 'Not leaving yet', notThere: 'Not here yet', onTheWay: 'You’re on your way.', there: 'You’re there. Have fun!',
    bring: 'Who brings what?', take: 'I’ll bring it', giveBack: 'Never mind', you: 'You', taken: 'Someone else is bringing that by now.',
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
    const times = form.getAll('time').map(String);
    const guest = { p_token: token, p_browser_key: key };
    try {
      if (form.has('progress')) await database('set_guest_progress', { ...guest, p_progress: form.get('progress') || null });
      else if (form.has('item')) await database('bring_guest_item', { ...guest, p_item_id: form.get('item'), p_bring: form.get('bring') === 'yes' });
      else await database('answer_room_link', { ...guest, p_name: name, p_answer: String(form.get('answer') ?? ''), p_times: times });
    } catch (error) {
      const room = await database<RoomView | null>('open_room_link', { p_token: token, p_browser_key: browserKey });
      if (!room) return gonePage(text);
      const reason = error instanceof Error ? error.message : '';
      const messages: Record<string, string> = { 'Too many answers': text.full, 'Choose a time': text.chooseTime, 'Time is set': text.timeSet(room.host), 'Item is taken': text.taken };
      return roomPage(text, room, { message: reason.startsWith('Names must') ? text.nameError : messages[reason] ?? text.notSaved, ...(form.has('answer') ? { name, times } : {}) });
    }
    // The cookie only works for this one link. It keeps the answer changeable and is gone two days after the last answer.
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

const twoHours = 2 * 60 * 60 * 1000;

function roomPage(text: Copy, room: RoomView, problem?: Problem) {
  const timeZone = knownTimeZone(room.timeZone);
  const clock = (value: Date) => value.toLocaleTimeString(text.locale, { hour: '2-digit', minute: '2-digit', timeZone });
  const date = (value: Date) => value.toLocaleDateString('en-CA', { timeZone });
  const weekday = (value: Date) => value.toLocaleDateString(text.locale, { weekday: 'long', timeZone });
  const day = (value: Date) => date(value) === date(new Date()) ? text.today : date(value) === date(new Date(Date.now() + 86400000)) ? text.tomorrow : weekday(value);
  const start = new Date(room.startsAt);
  const open = room.times.length > 0;
  const activity = room.activity as keyof typeof copy.en.activities;
  const what = room.title === copy.en.activities[activity] ? text.activities[activity] : room.title;
  const question = text.ask(room.host, /[?!.…]$/.test(what) ? what : `${what}?`);

  const choices = open ? [['in', text.suits], ['no', text.none]] : [['in', text.in], ['later', text.later], ['no', text.no]];
  const answers = choices.map(([answer, label]) => `<button name="answer" value="${answer}"${room.answer === answer ? ' class="chosen"' : ''}>${label}</button>`).join('');
  const times = room.times.map((time) => {
    const at = new Date(time.startsAt);
    const chosen = problem?.times ? problem.times.includes(at.toISOString()) : time.mine;
    return `<label class="time"><input type="checkbox" name="time" value="${at.toISOString()}"${chosen ? ' checked' : ''}><span><b>${day(at)} ${clock(at)}</b><small>${text.votes(time.votes)}</small></span></label>`;
  }).join('');
  const form = `<form method="post">${open ? `<fieldset><legend>${text.which}</legend>${times}</fieldset>` : ''}<label for="name">${text.name}</label><input id="name" name="name" required maxlength="40" pattern=".*\\S.*" autocomplete="given-name" enterkeyhint="done" placeholder="${text.namePlaceholder}" value="${escape(problem?.name ?? room.name ?? '')}"><div class="answers">${answers}</div></form>`;
  const when = open ? '' : `<div class="when"><strong>${clock(start)}</strong><span>${start.getTime() <= Date.now() ? text.running : day(start)}</span></div>`;
  const preview = { title: question, description: `${open ? text.which : `${weekday(start)}, ${clock(start)}.`} ${text.preview}` };
  const alert = problem ? `<p class="problem" role="alert">${escape(problem.message)}</p>` : '';
  const status = problem ? 422 : 200;
  const yubi = '<img src="/yubi.svg" alt="" width="150" height="147">';
  if (!room.answer) return page(text, status, preview, `${yubi}<h1>${escape(question)}</h1>${when}<p>${text.coming(room.coming)}</p><p class="quiet">${text.hint}</p>${alert}${form}<p class="quiet small">${text.privacy}</p>`);

  const name = room.name ?? '';
  const soon = !open && !room.online && start.getTime() - twoHours <= Date.now();
  const move = (progress: string, label: string, quiet = false) => `<button name="progress" value="${progress}"${quiet ? ' class="quietly"' : ' class="go"'}>${label}</button>`;
  const progress = !soon ? '' : `<form method="post">${room.progress ? `<p>${room.progress === 'there' ? text.there : text.onTheWay}</p>` : ''}${room.progress === 'there' ? move('on_the_way', text.notThere, true) : room.progress ? move('there', text.arrived) + move('', text.notYet, true) : move('on_the_way', text.go)}</form>`;
  const items = open || !room.items?.length ? '' : `<h2>${text.bring}</h2><ul class="items">${room.items.map((item) => `<li><span>${escape(item.name)}${item.by ? `<small>${item.mine ? text.you : escape(item.by)}</small>` : ''}</span>${item.by && !item.mine ? '' : `<form method="post"><input type="hidden" name="item" value="${item.id}"><button name="bring" value="${item.mine ? 'no' : 'yes'}" aria-label="${escape(`${item.mine ? text.giveBack : text.take}: ${item.name}`)}">${item.mine ? text.giveBack : text.take}</button></form>`}</li>`).join('')}</ul>`;
  const details = room.answer === 'no' ? '' : `${progress}${items}<h2>${text.where}</h2><p>${room.place ? place(room.place) : text.noPlace}</p><h2>${text.who}</h2>${room.names?.length ? `<ul>${room.names.map((other) => `<li>${escape(other)}</li>`).join('')}</ul>` : `<p>${text.nobody}</p>`}`;
  const thanks = open && room.answer !== 'no' ? text.voted(name) : text.done[room.answer](name);
  const told = open && room.answer !== 'no' ? text.waiting(room.host) : text.told(room.host);
  return page(text, status, preview, `${yubi}<h1>${escape(thanks)}</h1><p class="quiet">${escape(told)}</p>${alert}<p class="what">${escape(what)}</p>${when}${details}<details${problem?.name === undefined ? '' : ' open'}><summary>${text.change}</summary>${form}</details><p class="quiet small">${text.privacy}</p>`);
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
:root{color-scheme:light dark;--page:light-dark(#fff,#141829);--ink:light-dark(#23263a,#f1f3fb);--quiet:light-dark(#5f6580,#aab1cd);--field:light-dark(#f3f6fd,#1d2338);--line:light-dark(#e4e8f3,#2f3653);--edge:light-dark(#858ca8,#7a83a6);--blue:#3b5bff;--blue-edge:#2740c9;--blue-text:light-dark(#3150f0,#a3b4ff);--pale:light-dark(#e9edff,#28335f);--green:#127c46;--green-edge:#0b5a32;--problem:light-dark(#c6282c,#ff9a9c)}
*{box-sizing:border-box;margin:0}body{background:var(--page);color:var(--ink);font:600 18px/1.45 ui-rounded,"SF Pro Rounded",Nunito,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:460px;margin:auto;padding:max(24px,4vh) 24px 40px;display:grid;gap:16px}img{display:block;margin:0 auto -4px}h1{font-size:30px;line-height:1.2;font-weight:800;overflow-wrap:anywhere;hyphens:auto;text-wrap:balance}h2{font-size:16px;color:var(--quiet);margin:8px 0 -10px}
p,li{overflow-wrap:anywhere}.quiet{color:var(--quiet)}.small,small{font-size:15px}.what{font-weight:800;margin-bottom:-12px}.problem{color:var(--problem);font-weight:700}ul{padding:0;list-style:none}p a{color:var(--blue-text);display:inline-block;padding:9px 0}
.when{display:flex;align-items:baseline;gap:12px}.when strong{font-size:50px;line-height:1.1;font-weight:800;font-variant-numeric:tabular-nums}.when span{font-size:20px;font-weight:700}
form{display:grid;gap:12px;margin-top:8px}label,legend{font-weight:800}input,button,.button{font:inherit;min-height:58px;width:100%;border-radius:18px;color:inherit}
input{border:2px solid var(--edge);background:var(--field);padding:0 16px}input::placeholder{color:var(--quiet);opacity:1}
.answers{display:grid;grid-template-columns:1fr 1fr;gap:12px}button,.button{border:2px solid var(--line);background:none;font-weight:800;padding:0 8px;cursor:pointer}.answers button:first-child,.go{grid-column:1/-1;border:0;background:var(--green);color:#fff;box-shadow:0 4px var(--green-edge)}.answers button:nth-child(2):last-child{grid-column:1/-1}button.chosen:not(:first-child){border-color:var(--blue);background:var(--pale)}button:active{opacity:.75}
.quietly{border:0;min-height:44px;color:var(--blue-text)}.button{display:grid;place-items:center;text-decoration:none;border:0;background:var(--blue);color:#fff;box-shadow:0 4px var(--blue-edge)}
fieldset{border:0;padding:0;display:grid;gap:10px}legend{padding:0 0 10px}.time{display:flex;align-items:center;gap:14px;min-height:64px;padding:8px 16px;border:3px solid transparent;border-radius:18px;background:var(--field);cursor:pointer}.time:has(:checked){border-color:var(--blue);background:var(--pale)}.time input{flex:none;width:24px;min-height:24px;height:24px;accent-color:var(--blue)}.time small,.items small{display:block;color:var(--quiet);font-weight:600}
.items li{display:flex;align-items:center;gap:12px;min-height:64px;border-top:1px solid var(--line)}.items li:first-child{border:0}.items span{flex:1}.items form{margin:0}.items button{min-height:44px;border-radius:15px;padding:0 16px}
details{border-top:1px solid var(--line)}summary{min-height:52px;display:flex;align-items:center;font-weight:800;cursor:pointer}summary::after{content:"";width:9px;height:9px;margin:-4px 4px 0 auto;border:solid;border-width:0 2px 2px 0;rotate:45deg}details[open] summary::after{rotate:225deg;margin-top:6px}
:focus-visible,.time:has(:focus-visible){outline:3px solid light-dark(#0b5fd0,#8ec5ff);outline-offset:2px}.time :focus-visible{outline:0}
</style></head><body><main>${body}</main></body></html>`, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    },
  });
}
