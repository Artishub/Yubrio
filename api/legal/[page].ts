// Imprint and privacy page. Only in German until a lawyer has read them.
// Who is behind Yubrio comes from the settings on Vercel, so that no private address lies in the repository.
import { page } from '../_lib/page.js';
import { operator } from '../_lib/operator.js';
import { escape } from '../_lib/ring.js';

const locale = 'de-DE';

export function GET(request: Request) {
  const { address, email } = operator();
  if (!address.length || !email) return page(locale, 404, '<img src="/ring.svg" alt="" width="96" height="96"><h1>Diese Seite gibt es nicht.</h1>');
  const mail = `<a href="mailto:${escape(email)}">${escape(email)}</a>`;
  const who = address.map(escape).join('<br>');
  const part = (title: string, ...texts: string[]) => `<h2>${title}</h2>${texts.map((text) => `<p>${text}</p>`).join('')}`;
  const imprint = `<h1>Impressum</h1>${part('Angaben nach § 5 DDG', who)}${part('Kontakt', mail)}`;
  const privacy = `<h1>Datenschutz</h1><p>Yubrio hilft Freunden, sich zu treffen. Dafür speichern wir so wenig wie möglich. Es gibt keine Werbung und kein Tracking, und wir verkaufen nichts.</p>
${part('Wer ist verantwortlich?', `${who}<br>${mail}`)}
${part('Dein Konto', 'Wir speichern deine E-Mail-Adresse, deinen Namen, deinen gewählten Kopf, deine Freunde und deine Gruppen. Die E-Mail-Adresse brauchen wir nur zum Anmelden, andere sehen sie nicht. Du bleibst bis zu 180 Tage angemeldet.', 'Das bleibt, bis du dein Konto löschst: Dein Profil, Konto löschen.')}
${part('Treffen, Runden und freie Zeit', 'Wir speichern, was du einträgst: was, wann, wo, wer gefragt ist und wer kommt, was jemand mitbringt, ob du unterwegs bist, und den Chat. Deinen Standort fragen wir nie ab.', 'Treffen, Chat und freie Zeit werden etwa 24 Stunden nach dem Ende gelöscht. Runden bleiben, bis sie beendet werden. Von vergangenen Terminen bleibt nur, wie viele da waren.')}
${part('Antworten ohne App', 'Wer über einen Link antwortet, gibt nur einen Namen an. Ihn sehen die Leute im Treffen. Er wird mit dem Treffen gelöscht. Ein Cookie merkt sich zwei Tage lang im Browser, welche Antwort deine ist.')}
${part('Mitteilungen', 'Nur wenn du sie einschaltest, speichern wir eine Adresse deines Handys. Der Text der Mitteilung, also Namen und Titel eines Treffens, läuft über Expo und dann über Apple oder Google. Wem wir was gemeldet haben, merken wir uns sieben Tage, ohne den Text.')}
${part('Blockieren und melden', 'Wen du blockierst, sehen nur du und wir. Meldungen löschen wir nach 90 Tagen.')}
${part('Cookies und Speicher', 'Wir nutzen nur, was zum Anmelden und für deine Antworten nötig ist.')}
${part('Wer hilft uns dabei?', 'Neon speichert die Datenbank in Frankfurt. Vercel liefert die Website aus und verarbeitet dabei kurz deine IP-Adresse. Gegen zu viele Anmeldeversuche merken wir uns die IP-Adresse höchstens etwa einen Tag. Ein E-Mail-Anbieter verschickt die Codes zum Anmelden. Expo, Apple und Google stellen Mitteilungen zu.', 'Einige dieser Firmen sitzen in den USA. Daten können dort verarbeitet werden.')}
${part('Warum dürfen wir das?', 'Damit Yubrio funktioniert, so wie du es nutzt (Art. 6 Abs. 1 b DSGVO). Zum Schutz vor Missbrauch (Art. 6 Abs. 1 f DSGVO). Bei Mitteilungen, weil du zugestimmt hast (Art. 6 Abs. 1 a DSGVO). Das kannst du jederzeit in deinem Profil ändern.')}
${part('Deine Rechte', `Du kannst erfahren, was wir über dich speichern, es bekommen, berichtigen, einschränken oder löschen lassen, und der Verarbeitung widersprechen. Schreib uns an ${mail}. Du kannst dich auch bei einer Datenschutzbehörde beschweren.`)}`;
  return page(locale, 200, new URL(request.url).pathname.endsWith('/impressum') ? imprint : privacy);
}
export const HEAD = GET;
