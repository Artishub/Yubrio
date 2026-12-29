// The page behind a friend link in a browser: who is asking, before the whole app loads.
// The button opens the same address with "?open=1", which vercel.json gives to the app (app/add/[handle].tsx).
import { pool } from '../_lib/database.js';
import { page } from '../_lib/page.js';
import { backgrounds, escape, ink, letter } from '../_lib/ring.js';

const copy = {
  de: {
    locale: 'de-DE', someone: 'Jemand',
    title: (name: string) => `${name} will dich dabeihaben`, text: 'Als Freunde seht ihr, wann ihr Zeit habt, und könnt euch verabreden.',
    button: 'Weiter zu Yubrio', hint: 'Neu hier? Eine E-Mail-Adresse reicht, kein Passwort nötig.',
    goneTitle: 'Diesen Link gibt es nicht mehr.', gone: 'Lass dir einen neuen schicken.',
    failedTitle: 'Das hat gerade nicht geklappt.', failed: 'Prüf deine Verbindung und versuch es nochmal.', retry: 'Nochmal versuchen',
  },
  en: {
    locale: 'en-GB', someone: 'Someone',
    title: (name: string) => `${name} wants you around`, text: 'As friends you see when you’re both free and can make plans.',
    button: 'Continue to Yubrio', hint: 'New here? An email address is enough, no password needed.',
    goneTitle: 'This link is gone.', gone: 'Ask for a new one.',
    failedTitle: 'That didn’t work.', failed: 'Check your connection and try again.', retry: 'Try again',
  },
};

export async function GET(request: Request) {
  const language = request.headers.get('accept-language');
  const text = !language || /^de\b/i.test(language) ? copy.de : copy.en;
  const token = /\/add\/([0-9a-f]{36})$/.exec(new URL(request.url).pathname)?.[1];
  const sign = '<img src="/ring.svg" alt="" width="96" height="96">';
  try {
    const { rows: [person] } = await pool.query<{ id: string; display_name: string; figure: string | null }>('select profile_id as id, display_name, figure from public.resolve_friend_link($1)', [token ?? '']);
    if (!person) return page(text.locale, 404, `${sign}<h1>${text.goneTitle}</h1><p>${text.gone}</p>`);
    const name = person.display_name.trim().replace(/^./u, (first) => first.toUpperCase()) || text.someone;
    const color = colorOf(person);
    const title = text.title(name);
    return page(text.locale, 200, `<h1>${escape(title)}</h1><p>${text.text}</p>${face(name, person.figure, color)}<a class="button main" href="?open=1">${text.button}</a><p class="small center">${text.hint}</p>`, { page: color, settled: false }, { title, description: text.text });
  } catch (error) {
    console.error('Friend page failed:', error instanceof Error ? error.message : error);
    return page(text.locale, 503, `${sign}<h1>${text.failedTitle}</h1><p>${text.failed}</p><a class="button main" href="">${text.retry}</a>`);
  }
}
/** Some chats look with HEAD first whether there is a page. */
export const HEAD = GET;

const isLook = (figure: string | null): figure is string => /^\d{4}$/.test(figure ?? '');

/** The same as faceColor in src/components/figure.tsx. */
function colorOf({ id, figure }: { id: string; figure: string | null }) {
  return backgrounds[isLook(figure) ? Number(figure[3]) : id.charCodeAt(id.length - 1) % backgrounds.length];
}

function face(name: string, figure: string | null, color: string) {
  const head = isLook(figure) ? `<image href="/heads/${figure.slice(0, 3)}.webp" x="12" y="18" width="176" height="176"/>` : `<text x="100" y="131" font-size="88" text-anchor="middle" fill="${ink}">${escape(letter(name))}</text>`;
  return `<svg class="ring" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="100" fill="${color}"/>${head}</svg>`;
}
