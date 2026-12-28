// The page behind a room link: answer in the browser, without the app and without an account.
// It is plain HTML from a Vercel Function, so it opens fast on slow phones and chat apps can show a preview.
import { randomBytes } from 'node:crypto';
import { waitUntil } from '@vercel/functions';
import { call } from '../_lib/database.js';
import { deliver } from '../_lib/push.js';
import { activityColors, drawRing, drawTime, escape, ink, type RingColors, type Seat } from '../_lib/ring.js';

type Answer = 'in' | 'later' | 'no';
type RoomView = {
  activity: string; title: string; startsAt: string; endsAt: string; timeZone: string; host: string; online: boolean;
  answer: Answer | null; name: string | null; progress: 'on_the_way' | 'there' | null;
  /** Everyone else who is in, the creator first. The names only after "in" or "later". */
  people: { figure: string | null; name: string | null }[];
  /** Only for the meetup of a round. `answerBy` is empty once it takes place for sure. */
  round: { minimum: number; answerBy: string | null } | null;
  /** The times on offer while the time is still open, otherwise empty. */
  times: { startsAt: string; votes: number; mine: boolean }[];
  place?: string | null; items?: { id: string; name: string; by: string | null; mine: boolean }[];
};
type Problem = { message: string; name?: string; times?: string[] };

const copy = {
  de: {
    locale: 'de-DE',
    asks: (host: string) => `${host} fragt`, asksWhat: (host: string, what: string) => `${host} fragt: ${what}`, areYouIn: 'Bist du dabei?',
    preview: 'Antworten geht ohne App.', you: 'Du',
    today: 'Heute', tomorrow: 'Morgen', running: 'Läuft gerade.', until: 'bis', isSet: (day: string) => `${day} steht.`, range: (day: string, start: string, end: string) => `${day} ${start} bis ${end}`,
    coming: (count: number) => count === 0 ? 'Du wärst die erste Zusage.' : count === 1 ? 'Eine Person ist schon dabei.' : `${count} sind schon dabei.`,
    missing: (count: number, day: string, clock: string) => `Noch ${count} ${count === 1 ? 'Zusage' : 'Zusagen'} bis ${day === 'Heute' || day === 'Morgen' ? day.toLowerCase() : day} ${clock}, dann findet es statt.`,
    hint: 'Ohne App, ohne Konto. Wo genau und wer kommt, siehst du danach.',
    name: 'Wie heißt du?', namePlaceholder: 'Dein Vorname',
    in: 'Bin dabei', later: 'Komme später', no: 'Kann nicht',
    done: { in: (name: string) => `Schön, ${name}, du bist dabei!`, later: (name: string) => `Alles klar, ${name}, bis später!`, no: (name: string) => `Schade, ${name}.` },
    told: (host: string) => `${host} sieht deine Antwort in der App.`, stillPossible: 'Du kannst es dir noch anders überlegen.',
    where: 'Wo', noPlace: 'Steht noch nicht fest. Schau später nochmal auf diese Seite.',
    alsoIn: (names: string, plural: boolean) => `${names} ${plural ? 'sind' : 'ist'} auch dabei.`, nobody: 'Bisher bist nur du dabei.',
    calendar: 'In den Kalender', change: 'Antwort ändern',
    privacy: 'Deinen Namen sehen nur Eingeladene. Etwa einen Tag nach dem Treffen wird er gelöscht.',
    goneTitle: 'Diesen Link gibt es nicht mehr.', gone: 'Das Treffen ist vorbei oder fällt aus, oder der Link wurde gesperrt. Frag am besten kurz nach.',
    failedTitle: 'Das hat gerade nicht geklappt.', failed: 'Prüf deine Verbindung und versuch es nochmal.', retry: 'Nochmal versuchen',
    which: 'Wann passt es dir?', when: 'Noch offen', votes: (count: number) => count === 0 ? 'Noch keine Stimme' : count === 1 ? 'Passt 1 Person' : `Passt ${count} Leuten`, suits: 'Passt mir', none: 'Keine passt',
    voted: (name: string) => `Danke, ${name}!`, waiting: (host: string) => `${host} legt die Zeit fest. Schau später nochmal auf diese Seite.`,
    chooseTime: 'Tipp mindestens eine Zeit an.', timeSet: (host: string) => `${host} hat die Zeit inzwischen festgelegt. Passt sie dir?`,
    go: 'Ich geh los', arrived: 'Ich bin da', notYet: 'Doch noch nicht los', notThere: 'Doch noch nicht da', onTheWay: 'Du bist unterwegs.', there: 'Du bist da. Viel Spaß!',
    bring: 'Wer bringt was mit?', take: 'Bring ich', giveBack: 'Doch nicht', taken: 'Das bringt inzwischen jemand anders mit.',
    nameError: 'Schreib noch deinen Namen dazu, höchstens 40 Zeichen.', full: 'Hier haben schon 50 Leute über den Link geantwortet. Sag am besten direkt Bescheid.', notSaved: 'Deine Antwort kam nicht an. Tipp bitte nochmal.',
  },
  en: {
    locale: 'en-GB',
    asks: (host: string) => `${host} asks`, asksWhat: (host: string, what: string) => `${host} asks: ${what}`, areYouIn: 'Are you in?',
    preview: 'Answer without the app.', you: 'You',
    today: 'Today', tomorrow: 'Tomorrow', running: 'Happening now.', until: 'until', isSet: (day: string) => `${day} is on.`, range: (day: string, start: string, end: string) => `${day} ${start} to ${end}`,
    coming: (count: number) => count === 0 ? 'You’d be the first one in.' : count === 1 ? 'One person is in.' : `${count} people are in.`,
    missing: (count: number, day: string, clock: string) => `${count} more by ${clock} ${day === 'Today' || day === 'Tomorrow' ? day.toLowerCase() : `on ${day}`} and it’s happening.`,
    hint: 'No app, no account. You’ll see the place and who’s coming after that.',
    name: 'What’s your name?', namePlaceholder: 'Your first name',
    in: 'I’m in', later: 'Coming later', no: 'Can’t make it',
    done: { in: (name: string) => `Great, ${name}, you’re in!`, later: (name: string) => `Got it, ${name}, see you later!`, no: (name: string) => `Too bad, ${name}.` },
    told: (host: string) => `${host} can see your answer in the app.`, stillPossible: 'You can still change your mind.',
    where: 'Where', noPlace: 'Not decided yet. Check this page again later.',
    alsoIn: (names: string, plural: boolean) => `${names} ${plural ? 'are' : 'is'} in too.`, nobody: 'Just you so far.',
    calendar: 'Add to calendar', change: 'Change my answer',
    privacy: 'Only invited people see your name. It is deleted about a day after the meetup.',
    goneTitle: 'This link no longer works.', gone: 'The meetup is over or called off, or the link was turned off. Best to ask whoever sent it.',
    failedTitle: 'That didn’t work.', failed: 'Check your connection and try again.', retry: 'Try again',
    which: 'When works for you?', when: 'Not set yet', votes: (count: number) => count === 0 ? 'No votes yet' : count === 1 ? 'Works for 1 person' : `Works for ${count} people`, suits: 'Works for me', none: 'None of these',
    voted: (name: string) => `Thanks, ${name}!`, waiting: (host: string) => `${host} picks the time. Check this page again later.`,
    chooseTime: 'Tap at least one time.', timeSet: (host: string) => `${host} has set the time by now. Does it work for you?`,
    go: 'I’m leaving now', arrived: 'I’m here', notYet: 'Not leaving yet', notThere: 'Not here yet', onTheWay: 'You’re on your way.', there: 'You’re there. Have fun!',
    bring: 'Who brings what?', take: 'I’ll bring it', giveBack: 'Never mind', taken: 'Someone else is bringing that by now.',
    nameError: 'Please add your name, up to 40 characters.', full: '50 people have already answered through this link. Best to tell your friend directly.', notSaved: 'Your answer didn’t arrive. Please tap again.',
  },
};
type Copy = typeof copy.de | typeof copy.en;

/** The page itself, with ".png" its picture for chats, with "?calendar" the entry for a calendar. */
export async function GET(request: Request) {
  const { token, browserKey, text, url } = read(request);
  try {
    const room = token ? await call<RoomView | null>('open_room_link', { p_token: token, p_browser_key: browserKey }) : null;
    if (!room) return gonePage(text);
    if (url.pathname.endsWith('.png')) return await previewPicture(text, room);
    return url.searchParams.has('calendar') ? calendarEntry(room, token!) : roomPage(text, room, url);
  } catch (error) { console.error('Answer page failed:', error instanceof Error ? error.message : error); return failedPage(text); }
}
/** Some chats look with HEAD first whether there is a page or picture. */
export const HEAD = GET;

export async function POST(request: Request) {
  const { token, browserKey, text, url } = read(request);
  if (!token) return gonePage(text);
  const key = browserKey ?? randomBytes(24).toString('hex');
  try {
    const form = await request.formData();
    const name = String(form.get('name') ?? '');
    const times = form.getAll('time').map(String);
    const guest = { p_token: token, p_browser_key: key };
    try {
      if (form.has('progress')) await call('set_guest_progress', { ...guest, p_progress: form.get('progress') || null });
      else if (form.has('item')) await call('bring_guest_item', { ...guest, p_item_id: form.get('item'), p_bring: form.get('bring') === 'yes' });
      else await call('answer_room_link', { ...guest, p_name: name, p_answer: String(form.get('answer') ?? ''), p_times: times });
    } catch (error) {
      const room = await call<RoomView | null>('open_room_link', { p_token: token, p_browser_key: browserKey });
      if (!room) return gonePage(text);
      const reason = error instanceof Error ? error.message : '';
      const messages: Record<string, string> = { 'Too many answers': text.full, 'Choose a time': text.chooseTime, 'Time is set': text.timeSet(room.host), 'Item is taken': text.taken };
      return roomPage(text, room, url, { message: reason.startsWith('Names must') ? text.nameError : messages[reason] ?? text.notSaved, ...(form.has('answer') ? { name, times } : {}) });
    }
    waitUntil(deliver());
    // The cookie only works for this one link. It keeps the answer changeable and is gone two days after the last answer.
    return new Response(null, { status: 303, headers: { location: `/r/${token}`, 'cache-control': 'no-store', 'set-cookie': `guest=${key}; Path=/r/${token}; Max-Age=172800; HttpOnly; Secure; SameSite=Lax` } });
  } catch { return failedPage(text); }
}

function read(request: Request) {
  const language = request.headers.get('accept-language');
  const url = new URL(request.url);
  return {
    url,
    token: /\/r\/([0-9a-f]{36})(?:\.png)?$/.exec(url.pathname)?.[1],
    browserKey: /(?:^|;\s*)guest=([0-9a-f]{48})(?:;|$)/.exec(request.headers.get('cookie') ?? '')?.[1] ?? null,
    text: !language || /^de\b/i.test(language) ? copy.de : copy.en,
  };
}

const twoHours = 2 * 60 * 60 * 1000;

/** Everything about a meetup in the words of the page and in its time zone. */
function describe(text: Copy, room: RoomView) {
  const timeZone = knownTimeZone(room.timeZone);
  const clock = (value: Date) => value.toLocaleTimeString(text.locale, { hour: '2-digit', minute: '2-digit', timeZone });
  const daysAway = (value: Date) => Math.round((Date.parse(value.toLocaleDateString('en-CA', { timeZone })) - Date.parse(new Date().toLocaleDateString('en-CA', { timeZone }))) / 86400000);
  /** Stays right in a preview that a chat keeps for days, so never "today". */
  const weekday = (value: Date) => value.toLocaleDateString(text.locale, daysAway(value) < 7 ? { weekday: 'long', timeZone } : { weekday: 'short', day: 'numeric', month: 'short', timeZone });
  const day = (value: Date) => daysAway(value) === 0 ? text.today : daysAway(value) === 1 ? text.tomorrow : weekday(value);
  const title = room.title.trim().replace(/^./u, (first) => first.toUpperCase());
  const question = /[?!.…]$/.test(title) ? title : `${title}?`;
  const start = new Date(room.startsAt);
  const going = room.answer === 'in' || room.answer === 'later';
  const missing = room.round?.answerBy ? Math.max(0, room.round.minimum - room.people.length - (going ? 1 : 0)) : 0;
  const others: Seat[] = room.people.map((person) => ({ ...person, filled: true }));
  const seats = (own: Seat) => others.length ? [own, ...others] : [own, ...Array.from({ length: 3 }, () => ({ filled: false, empty: true }))];
  return { clock, weekday, day, title, question, start, end: new Date(room.endsAt), open: room.times.length > 0, going, missing, seats, color: activityColors[room.activity] ?? activityColors.custom };
}

async function previewPicture(text: Copy, room: RoomView) {
  const { drawPreview } = await import('../_lib/preview.js');
  const { question, start, open, clock, weekday, seats, color } = describe(text, room);
  const picture = drawPreview({ color, activity: room.activity, asks: text.asks(room.host), question, otherwise: text.areYouIn, day: open ? text.which : weekday(start), time: open ? '?' : clock(start), seats: seats({ name: text.you, filled: false, empty: true }) });
  return new Response(picture, { headers: { 'content-type': 'image/png', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
}

/** Phones open this file as a new entry. The place is only in it for those who may see it. */
function calendarEntry(room: RoomView, token: string) {
  const time = (value: string | number) => new Date(value).toISOString().replace(/[-:]|\.\d+/g, '');
  const text = (value: string) => value.replace(/[\\;,]/g, '\\$&').replace(/\s+/g, ' ');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yubrio//DE', 'BEGIN:VEVENT', `UID:${token.slice(0, 12)}@yubrio`, `DTSTAMP:${time(Date.now())}`, `DTSTART:${time(room.startsAt)}`, `DTEND:${time(room.endsAt)}`, `SUMMARY:${text(room.title)}`, ...(room.place ? [`LOCATION:${text(room.place)}`] : []), 'END:VEVENT', 'END:VCALENDAR'];
  return new Response(lines.join('\r\n'), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'inline; filename="yubrio.ics"', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
}

function roomPage(text: Copy, room: RoomView, url: URL, problem?: Problem) {
  const { clock, weekday, day, title, question, start, end, open, going, missing, seats, color } = describe(text, room);
  const name = room.name ?? '';
  const running = !open && start.getTime() <= Date.now();
  // A question fills the page with color. Once it takes place and you are in, it is dark.
  const settled = going && !open && !missing && room.people.length > 0;
  const colors: RingColors = settled ? { page: ink, main: color, text: '#FFFFFF' } : { page: color, main: ink, text: ink };
  const picture = (file: string) => `/${file}.webp`;

  const choices = open ? [['in', text.suits], ['no', text.none]] : [['in', text.in], ['later', text.later], ['no', text.no]];
  const answers = choices.map(([answer, label], index) => `<button name="answer" value="${answer}" class="${index ? 'quiet' : 'main'}"${room.answer === answer ? ' aria-current="true"' : ''}>${label}</button>`).join('');
  const all = room.people.length + 1;
  const times = room.times.map((time) => {
    const at = new Date(time.startsAt);
    const chosen = problem?.times ? problem.times.includes(at.toISOString()) : time.mine;
    return `<label class="time"><input type="checkbox" name="time" value="${at.toISOString()}"${chosen ? ' checked' : ''}><svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="19.5"/><circle cx="23" cy="23" r="19.5" pathLength="1" stroke-dasharray="${Math.min(1, time.votes / all).toFixed(3)} 1"/><text x="23" y="29">${time.votes}</text></svg><span><b>${day(at)} ${clock(at)}</b><small>${text.votes(time.votes)}</small></span></label>`;
  }).join('');
  const form = `<form method="post" class="answer">${open ? `<fieldset><legend>${text.which}</legend>${times}</fieldset>` : ''}<input id="name" name="name" aria-label="${text.name}" required maxlength="40" pattern=".*\\S.*" autocomplete="given-name" enterkeyhint="done" placeholder="${text.namePlaceholder}" value="${escape(problem?.name ?? name)}"><div class="answers">${answers}</div></form>`;
  const range = running ? text.running : open ? text.which : `${day(start)} ${clock(start)}`;
  const own: Seat = room.answer === 'no' || !room.answer ? { name: text.you, filled: false, empty: true } : { name, filled: true };
  const ring = open && !going ? '' : `<svg class="ring" viewBox="0 0 300 300" role="img" aria-label="${escape(`${range} ${text.coming(room.people.length)}`)}">${drawRing({ seats: seats(own), size: 300, colors, picture, middle: drawTime({ size: 300, time: open ? '?' : clock(running ? end : start), above: running ? text.until : undefined, below: running ? undefined : open ? text.when : day(start), activity: settled ? undefined : room.activity, color: colors.text, picture }) })}</svg>`;
  const preview = { title: text.asksWhat(room.host, question), description: `${open ? text.which : `${weekday(start)}, ${clock(start)}.`} ${text.preview}`, picture: `${url.origin}${url.pathname}.png` };
  const alert = problem ? `<p class="problem" role="alert">${escape(problem.message)}</p>` : '';
  const lacking = missing ? `<p>${text.missing(missing, day(new Date(room.round!.answerBy!)), clock(new Date(room.round!.answerBy!)))}</p>` : '';
  const head = (label: string, headline: string) => `<p class="label">${escape(label)}</p><h1>${escape(headline)}</h1>`;
  const show = (body: string) => page(text, problem ? 422 : 200, body, { page: colors.page, main: colors.main, settled }, preview);

  if (!going) return show(`${room.answer ? head(title, text.done.no(name)) : head(text.asks(room.host), question)}${ring}<div class="lines${open ? ' left' : ''}">${room.answer ? `<p class="strong">${escape(text.told(room.host))}</p><p>${text.stillPossible}</p>` : `<p class="strong">${text.coming(room.people.length)}</p>`}${lacking}</div>${alert}${form}<p class="small">${room.answer ? '' : `${text.hint} `}${text.privacy}</p>`);

  const names = room.people.map((person) => person.name ?? '');
  const others = names.length ? text.alsoIn(new Intl.ListFormat(text.locale, { type: 'conjunction' }).format(names), names.length > 1) : text.nobody;
  const thanks = open ? text.voted(name) : room.answer === 'later' ? text.done.later(name) : text.done.in(name);
  const soon = !open && !room.online && start.getTime() - twoHours <= Date.now();
  const move = (progress: string, label: string, kind: 'main' | 'plain') => `<button name="progress" value="${progress}" class="${kind}">${label}</button>`;
  const progress = !soon ? '' : `<form method="post">${room.progress ? `<p class="strong center">${room.progress === 'there' ? text.there : text.onTheWay}</p>` : ''}${room.progress === 'there' ? move('on_the_way', text.notThere, 'plain') : room.progress ? move('there', text.arrived, 'main') + move('', text.notYet, 'plain') : move('on_the_way', text.go, 'main')}</form>`;
  const items = open || !room.items?.length ? '' : `<section><h2>${text.bring}</h2><ul>${room.items.map((item) => `<li><span>${escape(item.name)}${item.by ? `<small>${item.mine ? text.you : escape(item.by)}</small>` : ''}</span>${item.by && !item.mine ? '' : `<form method="post"><input type="hidden" name="item" value="${item.id}"><button name="bring" value="${item.mine ? 'no' : 'yes'}" class="quiet" aria-label="${escape(`${item.mine ? text.giveBack : text.take}: ${item.name}`)}">${item.mine ? text.giveBack : text.take}</button></form>`}</li>`).join('')}</ul></section>`;
  const where = open && !room.place ? '' : `<section><h2>${text.where}</h2><p>${room.place ? place(room.place) : text.noPlace}</p></section>`;
  const headline = settled ? running ? text.running : text.isSet(day(start)) : title;
  return show(`${head(settled ? title : text.asks(room.host), headline)}${ring}<div class="lines"><p class="strong">${escape(thanks)}</p><p>${escape(others)}</p>${lacking}${open ? `<p>${escape(text.waiting(room.host))}</p>` : `<p>${text.range(day(start), clock(start), clock(end))}</p>`}</div>${alert}${progress}${where}${items}${settled && !running ? `<a class="button quiet" href="?calendar">${text.calendar}</a>` : ''}<details${problem?.name === undefined ? '' : ' open'}><summary>${text.change}</summary>${form}</details><p class="small">${text.privacy}</p>`);
}

function gonePage(text: Copy) { return page(text, 404, `<img src="/ring.svg" alt="" width="96" height="96"><h1>${text.goneTitle}</h1><p>${text.gone}</p>`); }
function failedPage(text: Copy) { return page(text, 503, `<img src="/ring.svg" alt="" width="96" height="96"><h1>${text.failedTitle}</h1><p>${text.failed}</p><a class="button main" href="">${text.retry}</a>`); }

function place(value: string) { return /^https?:\/\/\S+$/i.test(value) ? `<a href="${escape(value)}" rel="noopener noreferrer">${escape(value)}</a>` : escape(value); }
function knownTimeZone(value: string) { try { new Intl.DateTimeFormat('en', { timeZone: value }); return value; } catch { return 'Europe/Berlin'; } }

// The colors, sizes and type of the app (src/design/tokens.ts).
const style = `
@font-face{font-family:Gabarito;src:url(/gabarito.woff2) format("woff2");font-weight:800;font-display:swap}
@font-face{font-family:Figtree;src:url(/figtree.woff2) format("woff2");font-weight:600;font-display:swap}
:root{color-scheme:light dark;--page:light-dark(#fff,#17120f);--text:light-dark(#17120f,#fff);--main:light-dark(#17120f,#ff6a3d);--on-main:light-dark(#fff,#17120f);--soft:light-dark(#6a605a,#bdb3ac);--quiet:light-dark(#f1ede9,#302823);--line:light-dark(#eae5e1,#38302b);--field:light-dark(#f6f3f0,#27201c);--field-text:var(--text);--hint:var(--soft)}
.open{color-scheme:light;--text:#17120f;--main:#17120f;--on-main:#fff;--soft:rgb(23 18 15/.8);--quiet:rgb(23 18 15/.11);--line:rgb(23 18 15/.18);--field:#fff;--hint:#756b65}
.settled{color-scheme:dark;--text:#fff;--on-main:#17120f;--soft:#bdb3ac;--quiet:#302823;--line:#38302b;--field:#27201c}
*{box-sizing:border-box;margin:0}body{background:var(--page);color:var(--text);font:600 17px/1.42 Figtree,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-text-size-adjust:100%}
main{max-width:460px;margin:auto;padding:max(20px,3vh) 24px 40px;display:grid;gap:16px}
h1,h2,.label,.strong,b,svg,button,.button,legend,summary{font-family:Gabarito,Figtree,system-ui,sans-serif;font-weight:800}
h1{font-size:clamp(34px,11vw,46px);line-height:1.04;letter-spacing:-.025em;overflow-wrap:anywhere;hyphens:auto;text-wrap:balance}h2,legend{font-size:20px;line-height:1.25}
.label{font-size:17px;line-height:1.3;color:var(--main);margin-bottom:-10px;overflow-wrap:anywhere}.strong{font-size:20px;line-height:1.25}.small,small{font-size:15px;line-height:1.35;color:var(--soft)}small{display:block}
.lines{display:grid;gap:6px;text-align:center}.left{text-align:left}.center{text-align:center}p,span{overflow-wrap:anywhere}p a{color:inherit;display:inline-block;padding:10px 0}
.ring{display:block;width:min(100%,300px,42vh);min-width:220px;margin:4px auto}.note{font-family:Figtree,system-ui,sans-serif;font-weight:600}
form{display:grid;gap:12px}input[name=name]{font:inherit;font-size:19px;min-height:58px;width:100%;border:0;border-radius:29px;padding:0 24px;background:var(--field);color:var(--text)}input::placeholder{color:var(--hint);opacity:1}
button,.button{display:grid;place-items:center;min-height:58px;width:100%;padding:8px 14px;border:0;border-radius:29px;font-size:19px;line-height:1.25;text-align:center;text-decoration:none;color:var(--text);background:none;cursor:pointer}
.main{background:var(--main);color:var(--on-main)}.quiet{background:var(--quiet)}button:active,.button:active{opacity:.8}
.answers{display:grid;grid-template-columns:1fr 1fr;gap:10px}.answers .main,.answers :nth-child(2):last-child{grid-column:1/-1}[aria-current]:not(.main){box-shadow:inset 0 0 0 3px var(--main)}
fieldset{border:0;padding:0;display:grid;gap:8px}legend{padding:0 0 10px}
.time{display:flex;align-items:center;gap:14px;min-height:74px;padding:12px 16px;border-radius:28px;background:var(--field);cursor:pointer}.time input{position:absolute;opacity:0}.time svg{flex:none;width:46px}.time circle{fill:none;stroke:currentColor;stroke-width:7;rotate:-90deg;transform-origin:center}.time circle:first-child{opacity:.2}.time text{font-size:17px;text-anchor:middle;fill:currentColor}.time b{font-size:20px;line-height:1.25}.time span{flex:1}
.time:has(:checked){background:var(--main);color:var(--on-main)}.time:has(:checked) small{color:inherit}.time::after{content:"";flex:none;width:9px;height:17px;margin:-5px 6px 0 0;border:solid;border-width:0 3.5px 3.5px 0;rotate:42deg;visibility:hidden}.time:has(:checked)::after{visibility:visible}
section{background:var(--field);border-radius:28px;padding:18px 20px;display:grid;gap:4px}.open section{background:var(--quiet)}ul{padding:0;list-style:none}li{display:flex;align-items:center;gap:12px;min-height:64px;border-top:1px solid var(--line)}li:first-child{border:0}li>span{flex:1}li button{min-height:44px;font-size:17px;border-radius:22px;padding:0 16px}
summary{min-height:52px;display:flex;align-items:center;justify-content:center;gap:12px;font-size:17px;cursor:pointer;list-style:none}summary::-webkit-details-marker{display:none}summary::after{content:"";width:8px;height:8px;margin-top:-5px;border:solid;border-width:0 3px 3px 0;rotate:45deg}details[open] summary::after{rotate:225deg;margin-top:5px}details .answer{padding-top:8px}
.problem{font-family:Gabarito,Figtree,system-ui,sans-serif;font-weight:800;font-size:18px;line-height:1.3;padding:14px 20px;border-radius:22px;background:var(--field);text-align:center}
:focus-visible,.time:has(:focus-visible){outline:3px solid var(--text);outline-offset:3px}
@media (prefers-reduced-motion:no-preference){.settled .own{stroke-dasharray:1;animation:close .65s .25s cubic-bezier(.2,.7,.3,1) backwards}@keyframes close{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}}
`;

function page(text: Copy, status: number, body: string, look?: { page: string; main: string; settled: boolean }, preview?: { title: string; description: string; picture: string }) {
  const title = escape(preview?.title ?? 'Yubrio');
  const social = preview ? `<meta property="og:title" content="${title}"><meta property="og:description" content="${escape(preview.description)}"><meta property="og:site_name" content="Yubrio"><meta property="og:image" content="${escape(preview.picture)}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">` : '';
  return new Response(`<!DOCTYPE html>
<html lang="${text.locale.slice(0, 2)}"${look ? ` class="${look.settled ? 'settled' : 'open'}" style="--page:${look.page}${look.settled ? `;--main:${look.main}` : ''}"` : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>${social}<meta name="robots" content="noindex">${look ? `<meta name="theme-color" content="${look.page}">` : ''}
<style>${style}</style></head><body><main>${body}</main></body></html>`, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; img-src 'self'; font-src 'self'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    },
  });
}
