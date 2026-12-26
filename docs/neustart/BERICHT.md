# Yubrio: Was ist, was fehlt, wie weiter

Stand 26.12.2026. **Neu: Yubrio läuft auf Neon statt auf Supabase,** siehe [Umzug zu Neon](#umzug-zu-neon-26122026). Was weiter unten über Supabase steht, beschreibt den Stand davor. Das neue Aussehen mit Yubi ist in die App eingebaut, siehe [Schritt 1](#schritt-1-eingebaut-24122026), ebenso Zeiten abstimmen, Unterwegs und Mitbringen, siehe [Schritt 2](#schritt-2-eingebaut-24122026). Seit der ersten Fassung sind Paket 1 (Datenbank) und Paket 2 (Link und Antwort im Browser) fertig gebaut, der Entwurf für den Startbildschirm ist überarbeitet, und die Teile aus Paket 4 bis 7, die kein neues Aussehen brauchen, sind vorgezogen.

**So lese ich Aussagen:** *gesehen* (in der laufenden App), *gemessen* (Test mit Ergebnis), *recherchiert* (mit Link), *vermutet* (meine Einschätzung). „Nur über Suche“ heißt: Die Quelle selbst war von hier nicht abrufbar, ich kenne nur die Suchzusammenfassung. Das gilt für alle Links zu supabase.com und expo.dev.

**Wie getestet wurde:** App als Web-Version im Browser, in Handygrößen von iPhone SE bis Pro Max und iPad. Einmal im Demo-Modus und einmal gegen eine lokale Test-Datenbank mit allen 13 Migrationen und erfundenen Personen. Ein echtes iPhone oder ein Simulator war nicht erreichbar. Was deshalb offen ist, steht am Ende.

**Vorschau:** [`yubi.html`](yubi.html), neuester Entwurf, klickbar. Der ältere Entwurf mit Balken: [`vorschau.html`](vorschau.html). Bilder: [alt gegen neu](bilder/alt-gegen-neu.jpg), [Ablauf neu](bilder/neu-ablauf.jpg), [dunkel](bilder/neu-dunkel.jpg), [Fehler](bilder/fehler.jpg).

---

## Urteil

1. So, wie sie jetzt ist, hat die App keine Chance: Sie nützt erst etwas, wenn alle Freunde sie auch haben, und bis dahin ist sie leer.
2. Die Idee dahinter ist gut. Neu ist sie aber nicht mehr: Im deutschen Store gibt es mindestens 15 fast gleiche kleine Apps, und bei WhatsApp Events kann man seit November 2026 auch ohne WhatsApp-Konto zusagen.
3. Eine echte Chance gibt es, wenn ein Link in der WhatsApp-Gruppe reicht, um mitzumachen, und wenn die App auf einen Blick zeigt, was WhatsApp nicht zeigt: Wer hat gerade Zeit?

**Empfehlung: Umbau (B).** Aber mit einer Prüfung nach dem zweiten Paket: Wenn zwei echte Freundesgruppen den Link nicht benutzen, hören wir auf oder ändern die Idee, bevor viel Arbeit in Design und Extras fließt.

### Die 5 größten Probleme

1. Ohne Freunde in der App ist sie leer und nutzlos.
2. Fremde können Chats lesen, zu denen sie nicht gehören (Datenbankregel falsch).
3. Nichts holt einen zurück: Mitteilungen gibt es nur als Schalter, verschickt wird nie etwas. Nachrichten an freie Freunde sieht der Empfänger nirgends.
4. Für den App Store fehlen Pflichtteile: Konto löschen, melden, blockieren, Datenschutzseite, App-Icon.
5. Dunkel, Neongrün, „Yeb!“, „Rooms“, nur Englisch: Das wirkt wie eine Gaming-App und nicht wie „kurz was mit Freunden machen“.

### Die 5 größten Chancen

1. Antworten per Link, ohne App und ohne Konto, nur mit Vornamen.
2. „Wer hat gerade Zeit?“ als Bild, das man in einer Sekunde versteht.
3. Mitteilungen mit Antwortknöpfen: „Dabei“ direkt vom Sperrbildschirm.
4. Widget und Live-Aktivität: zeigen, dass man Zeit hat, ohne die App zu öffnen.
5. Bewusst schlicht: keine KI, keine Werbung, kein Standortzwang, kein Freunde-Zwang. Genau darüber klagen Leute bei den Großen.

---

## 1. Benutzen, bevor ich lese

Notiert vor dem ersten Blick in den Code.

| Frage | Erster Eindruck |
|---|---|
| Was ist das? | „See who is available“. Verfügbar wofür? „Rooms“ klingt nach Videochat oder Discord. |
| Für wen? | Wirkt wie für Gamer: schwarz, neongrün, „Yeb!“, League of Legends. |
| Warum morgen wieder öffnen? | Kein Grund gefunden. Keine Mitteilung, kein Widget, nichts Offenes. |
| Erster Start | Keine Erklärung, keine Frage nach dem Namen. In der Demo sieht man fremde Freunde, online eine leere Karte, die man nicht antippen kann. |
| Erste 5 Minuten | Raum öffnen klappt, braucht aber 4 Schritte. Danach passiert nichts, weil niemand da ist. |
| Zweiter Tag | Demo: alles weg, was man angelegt hat. Online: leere Startseite. |

**Geräte und Einstellungen** *(gesehen, im Browser)*

| Geprüft | Ergebnis |
|---|---|
| iPhone SE, mini, Standard, Pro Max | Bedienbar. Beschriftungen in der unteren Leiste sind überall unten abgeschnitten, „Open“ sieht man gar nicht. |
| iPad hoch und quer | Nur gestreckt, keine eigene Anordnung. Trotzdem als iPad-App eingetragen. |
| Hell | Gibt es nicht, die App ist immer dunkel. |
| Größte Schrift (nachgestellt mit doppelter Schrift) | Leiste ohne Beschriftung, „Happening now“ läuft unter den Knopf, „Friends“ und „Add“ überlappen. |
| Sprachen | Nur Englisch. Auf deutschen Geräten gemischt: „17:00“ neben „04:44 PM“. |
| Kein Internet | Raum erstellen schlägt ohne Meldung fehl, die Eingaben sind weg. |
| Sehr viele Einträge (46 Freunde) | Nur 6 beziehungsweise 8 Freunde auswählbar, Startseite zeigt höchstens 4 freie. |
| Sehr lange Einträge | Raumtitel wird abgeschnitten. Über 80 Zeichen: Erstellen scheitert ohne Meldung. |
| Falsche Eingaben | „1,5“ Stunden wird abgelehnt. Startzeit 99:99: Knopf gesperrt, ohne Hinweis am Feld. |
| Falscher Link | Lädt endlos („Finding that room…“). |
| Kamera und Mitteilungen verweigert | Nicht prüfbar ohne iPhone. |

---

## 2. Fehler und Technik

**Stand nach Paket 1:** K1, K2, K6, W1 und W2 sind repariert (`supabase/migrations/0014_close_privacy_gaps.sql`). Die Tests dazu laufen mit `npm test`. Wirksam wird es erst, wenn die Migration in deinem Supabase-Projekt eingespielt ist.

**Stand nach Paket 2:** W4, W11 und W12 sind repariert, und alle Freunde sind auswählbar (Teil von W5). Raum erstellen ist eine Seite. Der Ersteller schickt einen Link, Freunde antworten im Browser nur mit Vornamen, die Antwort steht in der App. Das Aussehen der App ist noch das alte.

![Paket 2](bilder/paket2.jpg)

Gemessen auf einem nachgestellten, gebremsten Android-Handy: Seite nach 0,2 Sekunden da, Zusage nach 1,7 Sekunden gespeichert, das Tippen des Namens eingerechnet. Das ist ein Skript, ein Mensch braucht länger.

**Vorgezogen, weil unabhängig vom Aussehen:** K3, W3, W5, W6, W7, W8 und W10 sind repariert, K5 und W9 zum Teil (`supabase/migrations/0016_friend_safety_and_account.sql`).

- Freund, Raumteilnehmer oder Chat-Nachricht antippen: vorschlagen, entfernen, blockieren, melden. Anfragen lassen sich ablehnen und zurückziehen, ohne zu blockieren.
- Gruppen lassen sich ändern und löschen. Der QR-Code ist schwarz auf weiß und enthält die Web-Adresse.
- Einen freien Freund antippen öffnet einen Vorschlag an ihn. Die Einzelnachrichten, die nie ankamen, sind weg.
- Nach der ersten Anmeldung fragt die App nach dem Namen. Ein vorher geöffneter Freundeslink kommt danach wieder.
- Konto löschen im Profil. Ein Test prüft jede Tabelle auf übrig gebliebene Zeilen.

Es fehlen noch: Freundeslink öffnet die App (braucht die Domain), Datenschutzseite, Impressum, Daten herausgeben, Apple-Anmeldung, E-Mail-Code. **Meldungen landen nur in der Tabelle `reports`.** Jemand muss dort nachsehen, eine Benachrichtigung gibt es noch nicht.

![Freunde und Konto](bilder/freunde-konto.jpg)

Damit es bei echten Leuten läuft, fehlen noch:

1. Die Datenbank kommt beim Veröffentlichen von selbst auf den richtigen Stand.
2. Die Website auf Vercel veröffentlichen, mit den Variablen aus `.env.example`. Eine eigene Domain ist für den Test nicht nötig, die kostenlose Vercel-Adresse reicht.
3. Impressum und Datenschutzhinweis auf der Antwortseite, bevor Fremde sie öffnen. Dafür brauche ich deine Angaben.
4. Ein Weg, wie die Testgruppen die App bekommen, und Anmelde-Mails, die bei ihnen ankommen (W15). Wer nur antwortet, braucht beides nicht.

### Kritisch

Alle nachgestellt. Das Testskript liegt in [`tests/rechte-test.sql`](tests/rechte-test.sql).

| Nr. | Fehler | Stelle | Beleg |
|---|---|---|---|
| K1 | **Fremde Chats lesbar.** Wer in irgendeinem Raum ist, liest die Nachrichten aller Räume. Es reicht, selbst einen zu öffnen. | `supabase/migrations/0002_visibility_policies.sql:186`: `rm.room_id = room_id` vergleicht die Spalte mit sich selbst | Testperson A, nicht befreundet, las „GEHEIM: Schluessel liegt unter der Matte“ |
| K2 | **Fremde Vorschläge lesen, schreiben, löschen.** Gleicher Denkfehler. | `0001_yubrio.sql`, Regel „room suggestions participants“ | Lesen, Schreiben und Löschen gingen. Ändern wurde abgelehnt. |
| K3 | **Nachrichten an freie Freunde kommen nie an.** | `app/(tabs)/index.tsx:34` blendet die eigene freie Zeit aus, einen Posteingang gibt es nicht | „Coffee?“ liegt in der Datenbank. B sieht auf vier Bildschirmen nichts. |
| K4 | **Mitteilungen gibt es nicht.** Die Schalter unter „You“ ändern nur sich selbst, kein Server verschickt etwas, `projectId` fehlt. | `src/lib/notifications/register.ts:8`, `app.json` | Code gelesen, kein Versand vorhanden |
| K5 | **Pflichtteile fehlen:** Konto löschen, Freund entfernen, Bestandsfreund blockieren, melden, Datenschutzseite, Impressum. | keine Stelle vorhanden | Alle Bildschirme und Datenbankfunktionen durchsucht |
| K6 | **„Verschwindet nach 24 Stunden“ stimmt nicht.** Auf dem Server wird nie etwas gelöscht. | keine Löschroutine in `supabase/` | Nachricht nach 90 Tagen noch lesbar |

K1 und K2 sind nur deshalb noch kein Schaden, weil die App nicht veröffentlicht ist. Falls schon Testpersonen im Online-Modus schreiben, gehört das zuerst repariert.

![Fehler](bilder/fehler.jpg)

### Wichtig

| Nr. | Fehler | Stelle | Beleg |
|---|---|---|---|
| W1 | Wer blockiert wurde, kann die Blockade selbst löschen. | `0004_friendship_request_privacy.sql:3` nimmt nur Anlegen und Ändern weg, nicht Löschen | nachgestellt |
| W2 | Freie Zeit verlängern löscht laufende Unterhaltungen. | `0009_atomic_mutation_authorization.sql:204` | vorher 1 Nachricht, danach 0 |
| W3 | „Ich komme um 22:30“ wird zu „in 30 Minuten“, bei jeder Uhrzeit mit einer 30. | `src/stores/demo-store.tsx:79`, `value.includes('30')` | Datenbank: 18:20 statt 22:30 |
| W4 | Raum erstellen scheitert stumm, alle Eingaben weg. | `app/(tabs)/create.tsx:21` | offline und mit langem Titel |
| W5 | Nur die ersten 6 oder 8 Freunde auswählbar, Startseite zählt höchstens 4. | `src/components/sheets.tsx:176`, `app/(tabs)/friends.tsx:107`, `src/components/home-pulse.tsx:35` | 14 freie Freunde, Anzeige „4“ |
| W6 | Raum von morgen zeigt nur „09:00–11:00“, ohne Tag. | `src/stores/demo-store.tsx:75`, `app/room/[id].tsx:215` | gesehen |
| W7 | Der Teil der E-Mail vor dem @ wird zum sichtbaren Namen, auch auf der Einladungsseite ohne Anmeldung. | `src/lib/supabase/repositories.ts:27` | „Anna.beispiel1991“ |
| W8 | Leute, mit denen ich nicht befreundet bin, fehlen in der Teilnehmerliste. Im Chat heißen sie „Friend“ und tragen mein Bild. | `app/room/[id].tsx:153` | 3 gezählt, 2 gezeigt |
| W9 | Freundeslink öffnet die App nicht (`associatedDomains` fehlt). Der QR-Code nützt ohne App nichts und ist hell auf dunkel. | `app.json`, `src/config/links.ts` | Testprogramm liest den Code erst nach dem Umkehren der Farben |
| W10 | Falscher Raum-Link lädt endlos (Demo-Modus). | `app/room/[id].tsx:43` | gesehen |
| W11 | „All day“ um 23:50 heißt bis morgen 23:50. „Later today“ um 22:30 heißt morgen 00:30. | `src/components/sheets.tsx:12`, `:113`, `:200` | gesehen |
| W12 | „1,5“ Stunden wird abgelehnt. | `src/components/sheets.tsx:200` | gesehen |
| W13 | Demo vergisst alles beim Neustart. Um 9 Uhr steht dort „Happening now, 17:00–22:00“. | `src/data/demo.ts` | gesehen |
| W14 | Kein App-Icon, kein Startbild. | `app.json` | Code gelesen |
| W15 | Anmelde-Mails: Der eingebaute Versand von Supabase schickt nur wenige Mails pro Stunde und nur an Teammitglieder. | Supabase-Einstellung | recherchiert: [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp) |

### Verdacht, nicht nachgestellt

- Beim Kontowechsel auf demselben Gerät bleibt die Push-Adresse beim alten Konto.
- `app/_layout.tsx:20` öffnet jede Adresse, die in einer Mitteilung steht, ungeprüft.
- Live-Aktualisierung: Die Startseite lauscht auf ganze Tabellen (`src/lib/supabase/realtime.ts:7`). Mit vielen Nutzern vermutlich langsam und teuer. Lokal nicht testbar.
- Tastatur verdeckt vermutlich Eingabefelder in Raum und Blättern.
- Einladungsseite nutzt an einer Stelle Demo-Freunde auch online (`app/add/[handle].tsx`).

### Klein

- „Be the first in“, „1 person is in“ und „You’re in“ stehen gleichzeitig auf einer Karte.
- „You’re in“ sieht aus wie der wichtigste Knopf, tut aber nichts.
- Freunde und Kreise in der Liste kann man nicht antippen, Kreise nicht ändern oder löschen.
- Unter dem QR-Code steht der rohe Code „A6CE1A4FC379…“.
- Unbekannter Einladungslink: „Connection already exists“.
- „Suggest an activity“ aus dem Chat mit Sarah vergisst Sarah.
- Eigene Notiz („Up for anything“) wird einem selbst nirgends gezeigt.
- Schalter mit türkisem Punkt, der sonst nirgends vorkommt.
- Unbekannte Adresse zeigt die englische Fehlerseite von Expo.
- „You can turn off emails anytime“: Es gibt nichts zum Ausschalten.
- Dein Vorname ist als Demo-Nutzer fest eingebaut (`src/data/demo.ts`, `app/(tabs)/you.tsx:39`). Vor Store-Bildern ersetzen.

### Technischer Zustand

| Prüfung | Ergebnis *(gemessen)* |
|---|---|
| `npm run typecheck`, `npm run lint` | ohne Fehler |
| `npm test` | 11 von 11 bestanden, prüfen aber nur Eingaberegeln in `rules.ts`. Rechte, Datenbank und Oberfläche haben keine Tests. |
| Datenbank-Migrationen | alle 13 laufen fehlerfrei in Postgres 16 |
| Web-Export | klappt, Hauptdatei 3,2 MB |
| `npm audit` (ohne Entwicklerpakete) | 28 Meldungen, 2 davon kritisch. Soweit gesehen in Build-Werkzeugen. Ob etwas davon in der App landet: nicht geprüft. |
| Expo | SDK 57 installiert, aktuell ist 58 |
| Startzeit und Bildlauf | nicht gemessen, dafür braucht es ein iPhone |

**Was gut ist und bleibt:** Änderungen laufen als Ganzes oder gar nicht und prüfen Rechte. Doppeltippen legt nichts doppelt an. Abgelaufenes verschwindet von der Startseite. Nicht angemeldete sehen keine Räume oder Profile. „Bewegung reduzieren“ wird beachtet. Das ist eine brauchbare Basis, deshalb kein Neustart.

**Toter Code:** `RoomCard`, `AvailabilityCard`, `SmallPill`, `audienceIncludes`, `isRoomActive`, Paket `zustand` (keine Verwendung gefunden), Tabellen `games`, `user_game_profiles`, `notifications`.

---

## 3. Markt und Möglichkeiten

### Die fünf stärksten Konkurrenten

Bewertungen und Preise am 23.12.2026 direkt aus dem App Store abgerufen. Klagen aus den neuesten Rezensionen, Zahlen sind Stichwortzählungen.

| App | Kann | Kostet | Worüber geklagt wird |
|---|---|---|---|
| [WhatsApp](https://apps.apple.com/de/app/id310633997) 4,6 (3,7 Mio.) | Treffen mit Zusage, Erinnerung, Link für Leute ohne WhatsApp. Kurzstatus, der verschwindet. | gratis | aufgedrängte KI (119 von 275 schlechten Rezensionen), überladen, Datenschutz |
| [Howbout](https://apps.apple.com/de/app/id1477248221) 4,6 (2.315) | gemeinsamer Kalender: wann können alle? App nur auf Englisch. | 3,99–6,99 € im Monat | Freunde einladen als Pflicht vor der Anmeldung, früher Kostenloses jetzt im Abo, Telefonnummer Pflicht |
| [Beer Buddy](https://apps.apple.com/de/app/id1487915470) 4,7 (9.378) | „Ich trinke gerade was“ an alle Freunde, Karte. Ab 18. | 3,99–59,99 € | ständige Abo-Werbung, neue KI-Funktionen, Standortzwang |
| [Partiful](https://apps.apple.com/de/app/id1662982304) 4,8 (283, USA 310.822) | schöne Einladungsseiten für Partys, Antwort im Browser. Kein Deutsch. | gratis, Plus nur USA | Gästeliste neuerdings nur mit App, Einladungen kommen nicht an |
| [Apple Einladungen](https://apps.apple.com/de/app/id6472498645) 4,4 (1.645) | Einladungskarten mit Fotos und Wetter | Erstellen nur mit iCloud+ | Leute ohne Apple-Gerät scheitern an der Zusage: „Von 45 Gästen haben es nur 14 geschafft“ |

**WhatsApp ist der eigentliche Gegner.** Seit 5.11.2026 können Leute ohne WhatsApp im Browser zusagen ([Absolute Geeks](https://www.absolutegeeks.com/tech-news/whatsapp-now-lets-people-without-whatsapp-rsvp-to-your-events/), [WhatsApp-Blog](https://blog.whatsapp.com/whatsapp-events-brings-people-together-beyond-the-group-chat); nur über Suche). Laut [Hilfe](https://faq.whatsapp.com/975452738365174/?cms_platform=android) braucht es dafür Namen und bestätigte Telefonnummer. Folge: Ein Link ohne App ist für uns Pflicht, aber kein Alleinstellungsmerkmal.

**Deutscher Store:** Unter „spontan treffen“ und „wer hat zeit“ stehen 15 Mini-Apps mit fast gleicher Idee (Spontio, Nudge, OutAndAbout, Lesgoo, swutsch, Popby, Kommste, whensday und andere). Alle gratis, alle von 2026, 11 davon erst seit November, keine hat mehr als 7 Bewertungen. Die großen Treffer sind Dating oder Fremde kennenlernen. *Vermutet:* Das ist keine freie Lücke. Es ist ein Verbreitungsproblem, das noch keiner gelöst hat.

**Gescheiterte Vorgänger** *(nur über Suche)*

- [Down To Lunch](https://techcrunch.com/2016/05/17/down-to-lunch-has-met-with-investors-about-raising-funding): wuchs über SMS-Einladungen, brach nach Gerüchten ein. Lehre: Einladungen verschickt immer der Mensch selbst, nie die App.
- [IRL](https://fortune.com/2023/06/25/irl-shutting-down-startup-admits-95-percent-of-messaging-app-users-were-fake/): 95 % falsche Nutzer laut Untersuchung. Lehre: echte Treffen zählen, nicht Downloads.
- [Zenly](https://techcrunch.com/2022/09/01/zenly-is-still-hugely-popular-so-whys-snap-shutting-it-down): 40 Mio. Nutzer, keine Einnahmen, geschlossen. Lehre: Kosten klein halten.

### Was uns unterscheiden kann

1. Man fragt nicht „Wann könnt ihr?“, man sieht, wer jetzt Zeit hat.
2. In zwei Tipps gefragt, mit einem Tipp geantwortet.
3. Danach ist alles wirklich weg.
4. Kein Zwang: keine Telefonnummer, kein Standort, keine Mindestzahl Freunde.

### iOS-Funktionen, die wirklich helfen

| Funktion | Nutzen hier | Wann |
|---|---|---|
| [Mitteilungen mit Knöpfen](https://developer.apple.com/documentation/usernotifications/declaring-your-actionable-notification-types) | „Dabei“ oder „Kann nicht“ ohne App zu öffnen. Größter Nutzen für wenig Aufwand. | 1.0 |
| [Links, die direkt die App öffnen](https://docs.expo.dev/linking/ios-universal-links/) | Einladung: App da, dann App. Sonst Browser. | 1.0 |
| [Widget mit Knopf](https://developer.apple.com/documentation/widgetkit/adding-interactivity-to-widgets-and-live-activities) | Balken auf dem Home-Bildschirm: Wer hat Zeit? „Ich hab Zeit“ mit einem Tipp. | 1.1 |
| [Live-Aktivität](https://developer.apple.com/documentation/activitykit/displaying-live-data-with-live-activities) | „Feierabendbier in 40 Minuten, 3 dabei“ auf dem Sperrbildschirm | 1.1 |
| [Kurzbefehle und Siri](https://developer.apple.com/documentation/appintents) | „Ich hab Zeit bis 20 Uhr“ per Sprache oder Aktionstaste | später |
| [App Clip](https://developer.apple.com/documentation/appclip/choosing-the-right-functionality-for-your-app-clip) | Mini-App per QR. Größengrenze knapp für diese Technik, die Browserseite kann dasselbe. | erst mal nicht |
| Kontakte, Wetter, iMessage-Erweiterung | wenig Nutzen, mehr Datenschutzfragen | weglassen |

Widget und Live-Aktivität gehen ohne eigenen Swift-Code über [`expo-widgets`](https://docs.expo.dev/versions/v57.0.0/sdk/widgets/) (nur über Suche, vor dem Bau an einem Mini-Beispiel prüfen).

**Offline:** Letzten Stand zeigen, mit „Stand 16:40“. Eingaben behalten und „Nochmal senden“ anbieten. Mehr braucht es nicht.

### KI: wo sie nützt und wo nicht

| Idee | Nutzen | Kosten je Nutzer | Datenschutz | Wenn sie falschliegt | Auf dem Gerät? | Urteil |
|---|---|---|---|---|---|---|
| Satz verstehen: „morgen 18 Uhr Bouldern“ füllt die Felder | mittel, spart ein paar Tipps | 0 € | bleibt auf dem iPhone | Felder sind sichtbar und änderbar, nichts geht ungefragt raus | ja, [Apples Modell](https://developer.apple.com/documentation/foundationmodels) ab iPhone 15 Pro. Für alle anderen einfache Regeln. | später, zuerst nur einfache Regeln |
| Foto eines Flyers wird zum Vorschlag | klein bis mittel | 0 € | bleibt auf dem iPhone | wie oben | ja | später ausprobieren |
| Ideen „Was könnten wir machen?“ | klein | 0 € bis Centbeträge | Vorlieben würden ausgewertet | belanglose Tipps | möglich | nein, eine gute feste Liste reicht |
| Chat zusammenfassen | keiner, die Chats sind kurz | – | private Nachrichten | falsche Uhrzeit, jemand steht allein da | – | nein |
| Nachrichten automatisch prüfen (Schutz) | Apple verlangt einen Filter | Cloud: laufende Kosten | private Nachrichten gingen an Dritte | harmlose Texte gesperrt | Wortliste ja | keine KI: Wortliste, melden, blockieren |

**Fazit:** Version 1.0 ohne KI, und das darf auch im Store stehen.

### Recht: Was ich nicht entscheiden kann

Yubrio verarbeitet keine Gesundheits- oder Pflegedaten. DSGVO Art. 9 und das Medizinprodukterecht spielen hier nach meiner Einschätzung keine Rolle, solange niemand solche Dinge in den Chat schreibt.

**Ein Anwalt muss klären:**

1. Mindestalter und Rechtsgrundlage. Mein Vorschlag ist ab 16, das ist der einfachste Weg *(vermutet)*.
2. Gilt der Chat als Kommunikationsdienst mit eigenen Pflichten?
3. Pflichten nach dem EU-Digitalgesetz (DSA): Meldeweg, Kontaktstelle, Händlerstatus.
4. Impressum ohne Privatadresse. Ein Postfach reicht vermutlich nicht.
5. Texte: Datenschutzerklärung, Nutzungsbedingungen, Datenweitergabe in die USA (Expo für Mitteilungen, Apple).

**Technisch dafür nötig:** Server in Frankfurt (bei Neon eingestellt), [Vertrag zur Auftragsverarbeitung](https://neon.com/docs/security/compliance) mit Neon (Vertragspartner ist [Databricks, USA](https://neon.com/faqs/neon-contract-with-databricks); ob er im Gratis-Plan genauso gilt, muss der Anwalt prüfen), dasselbe mit Vercel, echtes Löschen, Daten auf Anfrage herausgeben, kein Adressbuch-Upload.

---

## 4. Jeder Bildschirm einzeln

### Heute (bisher „Rooms“)

**Aufgabe:** In einer Sekunde zeigen, wer Zeit hat und was heute läuft.

| Was stört | Warum | Lösung |
|---|---|---|
| Überschrift „See who is available“ steht immer da | Sagt nichts Neues | „Sarah und Alex haben Zeit“, also die Antwort selbst |
| Freie Freunde als kleine Liste, Restzeit in 11 Punkt | Wichtigstes ist am kleinsten | Jeder Freund ein gelber Balken, so lang, wie er Zeit hat. Name, Notiz und Uhrzeit groß daneben. |
| „I’m free“ ist ein grauer Balken | Hauptaktion wirkt wie ein Menüpunkt | Eigener Balken: mit dem Finger nach rechts ziehen, bis die Uhrzeit stimmt |
| Karten zum Wischen, „1 / 3“ | Man sieht immer nur ein Treffen | Einfache Liste nach Uhrzeit |
| Leere Karte „Pretty quiet right now“, nicht antippbar | Sackgasse beim ersten Start | Leere Balken „Freund einladen“. Der eigene Balken geht trotzdem, danach „Link verschicken“ in die Gruppe. |
| Viele Freunde | Heute nur 4 sichtbar, Zähler falsch | Die 5 mit der meisten Zeit zuerst, dann „9 weitere ansehen“. In Paket 4 mit 1, 6, 14 und 46 Freunden testen. |
| Man muss selbst ausrechnen, wann es passt | Genau das ist die eigentliche Frage | Die Überschrift rechnet: „Bis 19 Uhr habt ihr zu dritt Zeit“, darunter „Alex und Sarah fragen“ |

### „Ich hab Zeit“ (bisher ein Blatt)

| Was stört | Warum | Lösung |
|---|---|---|
| Dauer in Stunden, Notiz, Zielgruppe, Schalter für Nachrichten: fünf Entscheidungen | Soll in 3 Sekunden gehen | Eine Bewegung: Balken ziehen, halbe Stunden rasten ein. Wer lieber tippt, bekommt vier Uhrzeiten zur Auswahl. |
| „6h“ muss man umrechnen | Menschen denken in Uhrzeiten | „20 Uhr“, „22 Uhr“, „Mitternacht“ |
| „You’re online“ danach | Klingt nach Internet | „Du hast Zeit bis 20 Uhr“ |
| Zielgruppe bei jedem Mal | Ändert sich selten | „Sehen können das: alle deine Freunde“. Antippen zum Ändern, die App merkt es sich. |

### Vorschlagen (bisher „Open a room“)

| Was stört | Warum | Lösung |
|---|---|---|
| 4 Schritte, dahinter schwarze Fläche | Für „Kaffee um 5“ zu viel | Eine Seite, alles vorausgefüllt |
| „Decide together“ und „In person / Online“ | Verwaltungsfragen | Ein Feld: „Ort oder Link, geht auch später“ |
| Fehler führt stumm zur Startseite | Datenverlust | Seite bleibt offen, Eingaben bleiben, Meldung am Knopf |
| Nur 6 Freunde wählbar | Fehler W5 | Alle, freie zuerst und schon ausgewählt, mit Suche ab 12 |

### Treffen (bisher „Room“)

| Was stört | Warum | Lösung |
|---|---|---|
| Uhrzeit klein unter dem Titel, Tag fehlt manchmal | Das ist die wichtigste Information | Uhrzeit groß wie ein Hausnummernschild, daneben „Heute, in 50 Minuten“ |
| „Yeb!“ und „Yeb, but later“ | Muss man erklären | „Dabei“, „Später“, „Kann nicht“ |
| Absagen geht nicht | Der Gastgeber wartet | „Kann nicht“ als gleichwertiger Knopf |
| „You’re in“ in Neon, ohne Funktion | Falscher Hauptknopf | Gewählte Antwort ist hinterlegt und änderbar |
| Eigener Bereich „Suggestions“ | Doppelt zum Chat | Weg, „Wollen wir auch essen?“ passt in den Chat |
| Chat ohne Melden und Blockieren | Pflicht im Store | Lange auf Nachricht drücken: melden, blockieren |
| Kein Weg für Leute ohne App | Größtes Problem der App | „Link für Freunde ohne App“ |

### Antwortseite im Browser (neu)

**Aufgabe:** Wer den Link antippt, antwortet in 10 Sekunden. Name, drei Knöpfe, fertig. Keine Mail, kein Code, keine App-Werbung davor. Die Adresse erscheint erst nach der Zusage. Sie funktioniert auf Android genauso. Die eigene Antwort lässt sich im selben Browser später ändern.

**Risiko:** Links werden weitergeleitet. Deshalb kann der Gastgeber den Link sperren und Gäste entfernen, und der Link endet mit dem Treffen.

### Freunde

| Was stört | Warum | Lösung |
|---|---|---|
| Zeilen nicht antippbar | Man erwartet dort etwas | Antippen öffnet: vorschlagen, entfernen, blockieren, melden |
| „Circles“ und „The good kind of close circle“ | Unklar | „Gruppen“, zum Beispiel „Fußball“, änderbar und löschbar |
| Anfragen: Annehmen oder gleich blockieren | Zu hart | „Annehmen“ und „Ablehnen“, blockieren extra |

### Freund hinzufügen und QR-Code

| Was stört | Warum | Lösung |
|---|---|---|
| QR hell auf dunkel, nur mit App nutzbar | Manche Kameras lesen ihn nicht, Neue landen im Nichts | Dunkel auf Weiß, mit Web-Adresse |
| Roher Code als Text darunter | Sinnlos | Weg. Knopf „Link verschicken“. |
| Unbekannter Link: „Connection already exists“ | Falsch | „Diesen Link gibt es nicht mehr. Lass dir einen neuen schicken.“ |

### Aktivität

Wiederholt nur, was schon auf der Startseite steht. **Kommt weg.** Was wirklich neu ist, kommt als Mitteilung.

### Nachricht an freie Freunde

Kommt heute nie an (K3). **Kommt weg.** Antippen eines Freundes führt zu einem Vorschlag, und der hat einen Chat, den beide sehen.

### Profil (bisher „You“)

| Was stört | Warum | Lösung |
|---|---|---|
| Eigener Reiter für etwas, das man selten braucht | Nimmt Platz weg | Über das eigene Bild oben rechts |
| Mitteilungsschalter ohne Wirkung | Versprechen, das nicht gehalten wird | Drei Schalter, die wirken: „Jemand hat Zeit“, „Einladungen“, „Kurz vor einem Treffen“ |
| Kein Konto löschen, kein Datenschutz | Pflicht | „Konto löschen“, „Meine Daten“, „Datenschutz“, „Hilfe und Kontakt“ |

### Anmeldung und erster Start

| Was stört | Warum | Lösung |
|---|---|---|
| Nur E-Mail-Link | Man verlässt die App, die Mail kommt vielleicht spät | „Mit Apple anmelden“ zuerst, E-Mail mit Zahlencode als zweiter Weg |
| Name kommt aus der E-Mail | Fehler W7 | Eine Frage: „Wie nennen dich deine Freunde?“ |
| Erklärung fehlt | Man weiß nicht, was das ist | Der eigene Balken wackelt zweimal: „Zieh, bis wann du Zeit hast“ |
| Mitteilungen | Zu früh gefragt sagen viele Nein | Erst fragen, wenn der erste Vorschlag raus ist: „Sollen wir dir Bescheid geben, wenn Sarah antwortet?“ |

### Farben, Schrift, Abstände

| Bereich | Alt *(gemessen)* | Neu *(gemessen in der Vorschau)* |
|---|---|---|
| Grundton | Schwarz mit Neongrün, nur dunkel | Weiß mit Himbeerrot, hell und dunkel |
| Gelb | – | Bedeutet nur „hat Zeit“ oder „ist dabei“, sonst nirgends |
| Kleinster Text | 9 bis 11 Punkt | 13 Punkt |
| Nebentext, Kontrast | 4,2 bis 4,7 (nötig 4,5) | 5,8 bis 8,5 |
| Fehlerrot, Kontrast | 4,1 bis 4,6 | Fehlertext in Textfarbe mit Symbol, nicht nur rot |
| Untere Leiste | 59 Punkt hoch, Beschriftung abgeschnitten | drei Wörter ohne Symbole, voll lesbar |
| Tippflächen | nicht durchgehend gemessen | alle Knöpfe mindestens 44 Punkt |
| Schrift | System, viele Großbuchstaben | Barlow für Titel und Uhrzeiten, sonst Systemschrift, mitwachsend |
| Symbole | Blitz, Funken, Wellen | So wenig wie möglich, Wörter statt Symbole |

### Bewegung, Haptik, Laden, Fehler

| Moment | Lösung |
|---|---|
| Balken ziehen | Leichter Tipper bei jeder halben Stunde, etwas stärker beim Loslassen. Die Überschrift ändert sich mit. |
| Zusage | Erfolgs-Haptik, Reihe rutscht zu den Zusagen. Kein Konfetti. |
| Laden | Balken stehen sofort mit dem letzten Stand. Kein Ladekreis auf leerer Fläche. |
| Kein Internet | Zeile oben: „Kein Internet, Stand 16:40“. |
| Senden scheitert | „Hat nicht geklappt. Nochmal?“ direkt am Element, Text bleibt stehen. |
| VoiceOver | „Sarah hat Zeit bis 19 Uhr, Kaffee oder kurz raus“. Der eigene Balken ist ein Regler: hoch oder runter wischen ändert ihn um 30 Minuten. |
| Große Schrift | Ab den größten Stufen steht der Text unter dem Balken statt darin. |

### Texte: alt und neu

| Alt | Neu |
|---|---|
| See who is available | Sarah und Alex haben Zeit |
| I’m free / You’re online / You’re available | Ich hab Zeit / Du hast Zeit bis 20 Uhr |
| Change availability | entfällt, man zieht am Balken. Zum Ausschalten: „Doch nicht“ |
| Pretty quiet right now. You could change that. | Hier fehlen noch deine Leute |
| Open a room | Vorschlagen |
| What sounds good? | Worauf hast du Lust? |
| When works? | Wann? |
| Where is it? / Decide together | Wo? / Ort klären wir noch |
| Who should see it? | Wen fragen? |
| Yeb! / Yeb, but later | Dabei / Später |
| Leave room | Kann nicht |
| Temporary Chat | Kurz abstimmen |
| Rooms gently disappear after 24 hours. | Wird morgen Abend gelöscht, mit allen Nachrichten. |
| Be the first in | Noch keine Zusage |
| Share your link and make the first spark. | Schick deinen Link. Zum Antworten braucht niemand die App. |
| Finding that room… (endlos) | Dieses Treffen gibt es nicht mehr. |
| Couldn’t create that room. | Hat nicht geklappt. Deine Eingaben sind noch da. Nochmal? |
| Use a number greater than 0 and no more than 24. | entfällt, man wählt Uhrzeiten |
| Get a nudge when plans move | Sollen wir dir Bescheid geben, wenn Sarah antwortet? |
| Couldn’t send the link. Try again in a moment. | Die Mail ging nicht raus. Versuch es in einer Minute nochmal. |
| This room has gone quiet. | Schon vorbei. |

Englisch bleibt als zweite Sprache, neu geschrieben statt übersetzt. Englische Namen: „Tonight“, „I’m free“, „I’m in“, „Later“, „Can’t make it“.

---

## 5. Drei Richtungen

| | A) Feinschliff | **B) Umbau** | C) Neustart |
|---|---|---|---|
| **Idee** | Gleiche App, ohne Fehler und auf Deutsch | Man sieht, wie lange Freunde heute Zeit haben, und zieht den eigenen Balken dazu. Antworten geht per Link. | Nur noch eine Webseite: Vorschlag schreiben, Link schicken, fertig |
| **Änderungen** | Fehler K1–K6 und W1–W15, Texte, Icon, Pflichtteile | Alles aus A, dazu neuer Aufbau (Heute, Vorschlagen, Freunde), neues Aussehen, Antwort im Browser, echte Mitteilungen | Neue Technik, keine Konten, keine App am Anfang |
| **Aufwand** | 5 Pakete | 9 Pakete für 1.0 | 6 Pakete Web, später noch eine App |
| **Risiko** | Hoch, dass niemand bleibt: Der Grund, warum sie leer ist, ist nicht behoben | Mittel: Die Gruppen müssen den Link wirklich nutzen | Hoch: genau das kann WhatsApp schon |
| **Was wir verlieren** | nichts | Neon-Look, „Yeb!“, Aktivität, Einzelnachrichten, Vorschlagsliste, iPad-Ansicht | fast alles, auch „Wer hat Zeit?“ |

### Warum B

- Das Hauptproblem ist die leere App. A lässt sie leer, C kann „Wer hat Zeit?“ gar nicht mehr.
- Datenbank, Rechteprüfung und Anmeldung sind größtenteils brauchbar. Neu wird vor allem, was man sieht.
- Die Balken erklären sich selbst und taugen auch als Icon, Widget und Store-Bild.
- „Wer hat gerade Zeit?“ zeigt WhatsApp nicht auf einen Blick.

**Was dagegen spricht:** 15 kleine Apps versuchen Ähnliches, bisher ohne Erfolg. Ein schöneres Aussehen allein ändert das nicht. Darum die Prüfung nach Paket 2.

### Vorschau

[`vorschau.html`](vorschau.html) im Browser öffnen. Oben Haus gegen Balken, darunter die anderen Bildschirme alt gegen neu, hell und dunkel nach Geräteeinstellung. Ausprobieren:

1. Eigenen Balken nach rechts ziehen und auf die Überschrift achten. Dann „Alex und Sarah fragen“.
2. Auf Sarah tippen, „Kaffee um 17:00?“ wählen.
3. „Keine Freunde“ und „14 Freunde“ unter dem Telefon.
4. Beim letzten Telefon „Link für Freunde ohne App“: So antwortet jemand im Browser.

„Freunde“, Profil und das echte Verschicken sind nur angedeutet.

![Alt gegen neu](bilder/alt-gegen-neu.jpg)

![Ablauf](bilder/neu-ablauf.jpg)

### Warum nicht mehr das Haus

Der erste Entwurf zeigte ein Haus mit beleuchteten Fenstern. Nach deinem Einwand habe ich ihn noch einmal geprüft:

| | Haus | Balken |
|---|---|---|
| Platz | zwei Drittel des Bildschirms *(gesehen)* | die Hälfte, geplante Treffen sind sofort sichtbar |
| Zeigt | wer Zeit hat, Uhrzeit nur als kleiner Text | wer, wie lange und wann es für alle passt |
| Wer keine Zeit hat | steht als dunkles Fenster da | taucht nicht auf |
| Viele Freunde | nach 6 ist Schluss | 14 getestet |
| Eigene Zeit eintragen | Knopf, dann Blatt, dann Uhrzeit | einmal ziehen |
| Notiz, Foto | kein Platz | passt |
| Nach 30 Tagen | *vermutet:* Dekoration, an der man vorbeischaut | bleibt nützlich |
| Dafür spricht | niedlicher, sofort eigenes Gesicht | nüchterner, lebt von Farbe und Bewegung |

![Haus gegen Balken](bilder/haus-oder-balken.jpg)

### Neuer Entwurf: Yubi (24.12.2026)

Haus, Balken und gemalte Tische sind verworfen. Der schlichte Entwurf nach dem Prinzip von Duolingo hat dir gefallen, hier ist er ausgebaut. [`yubi.html`](yubi.html) im Browser öffnen, alles ist antippbar. Noch nichts davon ist in der App.

![Yubi](bilder/yubi.jpg)

**Der Gedanke:** Otter halten sich beim Schlafen oft an den Pfoten, damit keiner abtreibt. Yubi macht das mit Freunden. Jede Funktion räumt etwas weg, das Treffen verhindert:

| Was Treffen verhindert | Was Yubi tut |
|---|---|
| Man merkt nicht, wie lange es her ist | **Ring** um jeden Freund. Er leert sich, je länger ihr euch nicht gesehen habt. Wie oft ihr euch sehen wollt, stellst du ein. Nur du siehst ihn. |
| Niemand will zuerst fragen | **Geheime Wahl:** einmal pro Woche bis zu drei Leute antippen. Nur wenn beide sich wählen, erfahren es beide. |
| Keine Idee | **Vorschlag** aus fertigen Regeln: wer, was, wann. Ein Tipp genügt. Ohne KI. |
| Terminsuche im Chat | **Mehrere Zeiten antippen**, die anderen auch, die beste gewinnt. |
| „Wo seid ihr?“ | **Noch nicht los, Unterwegs, Da:** Figuren schwimmen im Fluss weiter. Ohne Standort. |
| Nichts bleibt | **Album** mit Stickern, Wochen in Folge, Kleidung für Yubi. Alles nur durch echte Treffen, nichts durch App-Zeit. |

**Heute** zeigt höchstens drei Dinge nacheinander. Danach sagt Yubi: „Alles erledigt. Handy weg, bis nachher!“

**Ruhigere Fassung:** Die erste ausgebaute Fassung war zu voll. Jetzt gilt:

- Jede Seite hat eine Hauptsache. Alles andere fällt weg oder liegt einen Tipp tiefer (Chat, Mitbringen, Yubis Schrank).
- Jede Person hat höchstens eine Zusatzangabe: auf Heute die Uhrzeit, bei Freunde den Ring, beim Fragen den grünen Punkt.
- Freunde und Treffen sind geteilt: Leute oder Gruppen, Geplant oder Album.
- Seitenrand 24, zwischen Abschnitten 32. Kräftige Farbe nur für Knöpfe, Yubi und die Feier danach. Treffen sind blass gefärbt.

Gezählt auf dem ersten Bildschirm (Texte und Bilder zusammen, 390 × 800): Heute 50 → 38, Freunde 55 → 38, Treffen 41 → 22, ein Treffen 48 → 22, Ich 35 → 22.

**Aufbau:** Heute, Freunde, Plus, Treffen (geplant und Album), Ich. Dazu erster Start, Sperrbildschirm mit Mitteilung und Widget, dunkel, leer und ruhig.

**Was dagegen spricht**

- Das ist mehr als im bisherigen Umfang (`docs/MVP_SCOPE.md`). Er muss vor dem Bau angepasst werden.
- Ring und Album brauchen Angaben, die länger bleiben als das Treffen: Tag, Aktivität, wer dabei war. Chat und Ort werden weiter gelöscht. Muss in die Datenschutzerklärung. Wer blockiert oder sein Konto löscht, verschwindet auch dort.
- „Treibt ab“ kann ein schlechtes Gewissen machen. Darum nur für dich sichtbar und pro Person einstellbar.
- Geheime Wahl: Wer nichts hört, kann sich denken, dass die andere Person nicht gewählt hat. Yubi sagt das nie, ganz verhindern lässt es sich nicht.
- *Vermutet:* Sticker und Kleidung tragen allein nicht. Ob Leute sich öfter treffen, zeigt erst die Prüfung mit echten Gruppen.

**Reihenfolge beim Einbauen**

1. ✔ Neues Aussehen für Heute, Freunde, Plus, Treffen und Ich, mit dem, was die Datenbank schon kann. Dazu Figuren.
2. ✔ Zeiten abstimmen, Unterwegs, Mitbringen.
3. Ring, Album, Wochen, Yubis Schrank.
4. Mitteilungen und geheime Wahl.
5. Widget, nach dem ersten Release.

**Gemessen:** sechs Abläufe durchgeklickt ohne Fehler, 320 bis 1280 Pixel ohne seitliches Überstehen. Kontrast auf zehn Seiten hell und dunkel, überall mindestens 4,5 (ohne Text auf Farbverläufen und gesperrte Knöpfe). **Nicht getestet:** echtes iPhone, VoiceOver, große Schrift, sehr viele Freunde.

### Schritt 1 eingebaut (24.12.2026)

![Schritt 1](bilder/schritt1.jpg)

Alle Seiten sind neu, auch [dunkel](bilder/schritt1-dunkel.jpg) und auf Englisch. Die App richtet sich nach Sprache und Einstellung des Handys.

**Weggefallen**

- Die Seite „Aktivität“. Was wichtig ist, sagt Yubi auf Heute.
- Die Vorschlagsliste im Treffen. Ideen gehören in den Chat. Die Tabelle bleibt ungenutzt in der Datenbank.
- Die drei Schalter für Mitteilungen. Sie hatten keine Wirkung (K4) und kommen mit den echten Mitteilungen in Schritt 4 wieder.

**Unterwegs gefunden und behoben**

- Der Chat lud die ältesten 100 Nachrichten statt der neuesten.
- Beim Öffnen im Online-Modus konnten kurz die erfundenen Demo-Leute aufblitzen.
- Ohne Netz dauerte es gut 15 Sekunden, bis die App das sagte, weil zwei Bausteine nacheinander neu versuchten. Jetzt versucht es nur noch einer, einmal.

**Vor dem Update der App** muss Migration `0017_figures.sql` in Supabase eingespielt sein, nach 0014 bis 0016. Ohne sie lädt online nichts.

**Gemessen** (Web-Version, Demo und lokale Test-Datenbank): 37 Zustände bei 320, 393 und 1280 Pixeln durchgeklickt, hell und dunkel, dazu Englisch. Drei Personengruppen gleichzeitig vom ersten Start bis zum gelöschten Konto, mit 36 Prüfungen in der Datenbank und auf dem Bildschirm. 80 Freunde und sehr lange Namen bei 320 Pixeln. Kontrast überall mindestens 4,5 (ohne Schriftzug auf dem Himmel), jede Tippfläche mindestens 44 Pixel. 26 automatische Tests. Das Programm für iPhone lässt sich bündeln.

**Nicht getestet:** echtes iPhone und Android, also Animationen, Tastatur, Haptik, Kamera, VoiceOver und große Schrift. Dazu das echte Supabase und Live-Aktualisierung zwischen zwei Geräten.

### Schritt 2 eingebaut (24.12.2026)

![Schritt 2](bilder/schritt2.jpg)

**Neu**

- **Zeiten abstimmen:** Wer mehrere Zeiten antippt, lässt die anderen abstimmen. Festlegen kann nur, wer gefragt hat, und sieht vorher, wer dann nicht kann. Wer nicht kann, ist raus und wird in der App mit der festen Zeit nochmal gefragt.
- **Unterwegs:** ab zwei Stunden vorher „Ich geh los“, dann „Ich bin da“. Die Figuren schwimmen durch den Fluss. Kein Standort, alles zurücknehmbar.
- **Mitbringen:** eine gemeinsame Liste. Antippen heißt „bring ich mit“. Was jemand anders mitbringt, kann man nicht wegnehmen.
- **Ohne App:** Alle drei Dinge gehen auch auf der Antwortseite im Browser, dort winkt jetzt Yubi.
- Wer Leute namentlich gefragt hat, sieht jetzt, wer noch nicht geantwortet hat.
- Yubi ist neu gezeichnet: schlanker, mit großem Kopf, richtigen Beinen und Pfoten, ohne Tuch. Gesichter, Symbole, Wasser und Himmel haben jetzt dasselbe weiche Licht wie Yubi.

![Yubi in allen Posen](bilder/yubi-posen.jpg)

W14 ist erledigt: Das App-Symbol zeigt Yubis Kopf im Wasser, mit eigener Fassung für dunkel, getönt und Android. Beim Start winkt Yubi auf Blau. Geprüft in den erzeugten iPhone- und Android-Projekten, noch nicht auf einem echten Handy.

![App-Symbol und Startbild](bilder/symbol.jpg)

**Anders als im Entwurf**

- „Die beste gewinnt“ passiert nicht von selbst. Yubi schlägt sie vor, festgelegt wird mit einem Tipp. Sonst stünde eine Zeit fest, von der niemand etwas erfährt, solange es keine Mitteilungen gibt.
- Bei Online-Treffen gibt es weder Unterwegs noch Mitbringen.

**Bekannte Grenze:** Ohne Mitteilungen (Schritt 4) erfahren die anderen die feste Zeit erst, wenn sie die App oder den Link öffnen. Für Abstimmungen fällt das mehr auf als vorher.

**Vor dem Update der App und der Website** muss Migration `0018_times_progress_items.sql` eingespielt sein, nach 0014 bis 0017.

**Gemessen** (Web-Version, Demo und lokale Test-Datenbank): 31 automatische Tests, davon 19 gegen eine Postgres-Datenbank mit allen Migrationen. Dazu sieben erfundene Personen und zwei Gäste ohne App, auch mit abgebrochener Verbindung und wenn zwei gleichzeitig dasselbe wollen. Alle Abläufe aus Schritt 1 nochmal. 320 und 393 Pixel, hell und dunkel, Deutsch und Englisch. Kontrast mindestens 4,5, jede Tippfläche mindestens 44 Pixel. Das Programm für iPhone lässt sich bündeln.

**Nicht getestet:** echtes iPhone und Android, VoiceOver, große Schrift, das echte Supabase, Live-Aktualisierung zwischen zwei Geräten und die Antwortseite auf dem echten Vercel.

### Schritt 4, erster Teil: Mitteilungen (24.12.2026)

![Mitteilungen](bilder/mitteilungen.jpg)

Vorgezogen, weil Einladungen und Abstimmungen ohne sie liegen bleiben. Die geheime Wahl fehlt noch.

- **Wann:** jemand fragt dich, antwortet, sagt ab oder legt die Zeit fest, eine Freundschaftsanfrage, ein Freund hat Zeit (höchstens alle zwei Stunden) und eine Stunde vor dem Treffen. Nicht bei Chat-Nachrichten.
- **Knopf „Bin dabei“** direkt an der Mitteilung. Er öffnet die App und sagt sofort zu. Ganz ohne App zu öffnen wäre auf dem iPhone unzuverlässig, wenn die App vorher geschlossen war.
- **Gefragt wird einmal**, nach der ersten eigenen Frage oder der ersten Zusage. Drei Schalter unter „Ich“.
- **Behoben:** K4 bis auf die Einrichtung unten, dazu die beiden Verdachtsfälle zu Mitteilungen: Das Handy gehört jetzt immer zum zuletzt angemeldeten Konto, und angetippte Mitteilungen öffnen nur noch Treffen, Freunde oder Heute.

**Gemessen:** zehn neue Datenbank-Tests und 19 Prüfungen in der App mit einem nachgestellten Handy, auch ohne Netz, mit geschlossener App und mit verweigerter Erlaubnis. **Nicht getestet:** Zustellung über Expo und Apple, echtes `pg_net`, echte Handys.

**Damit sie auf Handys ankommen,** braucht es ein Expo-Projekt, ein Apple-Entwicklerkonto und für Android ein Firebase-Projekt. Die Schritte stehen in `docs/NOTIFICATIONS.md`. Ohne sie läuft die App weiter wie bisher und zeigt nichts von Mitteilungen.

### Umzug zu Neon (26.12.2026)

![Anmelden und live dabei](bilder/neon.jpg)

**Warum:** Supabase erlaubt gratis zwei aktive Projekte, danach 25 $ im Monat. Neon erlaubt gratis [100 Projekte](https://neon.com/docs/introduction/plans) in einem Konto. So passen auch deine anderen Webseiten hinein, jede für sich.

**Was sich für dich und deine Freunde ändert**

- Anmelden mit einem sechsstelligen Code statt mit einem Link. Der Link öffnete auf dem Handy oft den Browser statt der App.
- Wer die App öffnet, sieht sie sofort und wird erst danach geprüft. Ohne Netz bleibt man angemeldet.
- Alles andere sieht aus wie vorher.

**Gemessen, mit erfundenen Personen**

- 46 Datenbank-Tests: Die Regeln, wer was sehen darf, sind dieselben wie vorher.
- 64 Prüfungen in der App gegen eine lokale Datenbank: Abläufe, Anmeldung, Mitteilungen, ohne Netz.
- Drei Personen gleichzeitig auf dem echten Neon, in einer Testkopie: Frage, Zusage, Nachricht und Freundschaftsanfrage sind nach 1,3 bis 2,3 Sekunden beim anderen, ohne Neuladen. Wer nichts damit zu tun hat, lädt nichts nach.
- Die Pakete für iPhone, Android und Vercel lassen sich bauen.

**Dabei gefunden und behoben:** Neon bekommt eine geänderte Datenbank nicht von selbst mit, die App hätte nach jeder Änderung Fehler gezeigt. Das passiert jetzt bei jedem Veröffentlichen automatisch.

**Auf der Vercel-Vorschau gefunden und behoben:** Anmeldung und Live-Verbindung stürzten dort ab, weil Vercel zwei Pakete strenger lädt als der Rechner beim Testen. Außerdem lief der Server in Washington statt in Frankfurt. Beides muss die nächste Vorschau noch bestätigen. Die Demo selbst lief dort ohne Fehler.

**Grenzen, die du kennen solltest**

- Nach fünf Minuten ohne Besucher schläft die Datenbank. Der nächste Aufruf dauert dann einen Moment länger.
- Gratis kann man nur sechs Stunden zurück. Vor größeren Änderungen eine Kopie ziehen, siehe `database/README.md`.
- Die Live-Verbindung ist bei Neon noch [in der Testphase](https://neon.com/docs/realtime/overview) und solange gratis. Fällt sie aus, fragt die App alle 30 Sekunden nach.
- Erinnerungen kommen 30 bis 60 Minuten vorher statt genau eine Stunde.

**Nicht getestet:** echte E-Mails, der Server auf Vercel mit der echten Datenbank, echte Handys, die Zustellung von Mitteilungen.

### Funktionen, an die du vielleicht nicht gedacht hast

| Idee | Warum | Wann |
|---|---|---|
| Antwort vom Sperrbildschirm | Ein Tipp statt App öffnen | 1.0 |
| „Bin unterwegs“, „10 Minuten später“ | Die drei Sätze, die man sowieso schreibt | 1.0 ✔ |
| Balken als Widget | Grund, täglich hinzuschauen, ohne Mitteilungen zu nerven | 1.1 |
| „Nochmal?“ am Tag danach | Aus einem Treffen werden zwei, gleiche Leute, ein Tipp | 1.1 |
| „Nur zeigen, wenn die anderen auch Zeit haben“ | Niemand steht sichtbar allein da | 1.1, als Versuch |
| „Lange nicht gesehen“ | Leiser Hinweis, wird nur auf dem Gerät berechnet | später |
| Eigene Farben und App-Icons | Macht Spaß, möglicher Kauf | später |

---

## 6. Plan bis zum Release

### Was wann

| Version 1.0 | Später | Fliegt raus |
|---|---|---|
| Heute mit Balken, „Ich hab Zeit“, Vorschlagen, Treffen mit Chat, Link mit Browser-Antwort, Mitteilungen mit Knöpfen, Freunde und Gruppen, Konto löschen, melden, blockieren, Deutsch und Englisch, hell und dunkel | Widget, Live-Aktivität, „Nochmal?“, Kalender-Eintrag aus der App, Siri, eigene Farben, Android-App | Aktivität, Einzelnachrichten, Vorschlagsliste im Raum, „Yeb“, Spieleprofile, iPad-Ansicht (läuft dort weiter als iPhone-App) |

`docs/MVP_SCOPE.md` und `docs/DESIGN_SYSTEM.md` müssten nach deinem Ja angepasst werden, sie beschreiben die alte Richtung.

### Arbeitspakete

Jedes einzeln testbar. Geschätzt brauche ich je Paket etwa 15 bis 40 Minuten Arbeitszeit mit Tests, für alle neun zusammen also etwa 2 bis 6 Stunden. Den Kalender bestimmen andere: deine Tests am iPhone, zwei Wochen mit echten Gruppen, Anwalt und Apple.

| Nr. | Paket | Fertig, wenn … |
|---|---|---|
| 1 ✔ | **Datenbank sicher machen:** K1, K2, K6, W1, W2 | das Rechte-Testskript keinen fremden Zugriff mehr schafft, Abgelaufenes nach 24 Stunden wirklich gelöscht ist und die Tests bei jedem Lauf mitlaufen |
| 2 ✔ | **Link und Antwort im Browser**, dazu ein schlichtes Erstellen auf einer Seite (W4, W11, W12) | jemand mit Android ohne App in unter 15 Sekunden zusagt und die Zusage in der App steht |
| – | **Prüfung mit 2 echten Gruppen, 2 Wochen** | wir wissen: Hat mindestens die Hälfte der Eingeladenen über den Link geantwortet? Hat jede Gruppe ohne Aufforderung ein zweites Treffen angelegt? Wenn nicht: stoppen oder Idee ändern. *(Schwellen von mir gesetzt)* |
| 3 | **Neues Grundgerüst:** Farben ✔, Schrift ✔, Bereiche ✔, Deutsch und Englisch ✔, hell und dunkel ✔, Demo-Daten passend zur Uhrzeit (W13) | alle Bildschirme in beiden Sprachen und Farben ohne abgeschnittenen Text laufen, auch bei größter Schrift |
| 4 | **Heute und „Ich hab Zeit“** (W5 ✔, W6 ✔) | es mit 0, 1, 6, 14 und 46 Freunden stimmt und „Ich hab Zeit“ mit einmal Ziehen klappt, auch mit VoiceOver |
| 5 | **Treffen und Chat** (W3 ✔, W8 ✔, W10 ✔) | drei Leute, davon zwei nicht befreundet, sich mit richtigem Namen sehen und jede Uhrzeit korrekt ankommt |
| 6 | **Freunde, Gruppen, QR** (W9 zum Teil), entfernen ✔, blockieren ✔, melden ✔ | ein Blockierter nichts mehr sieht und nichts daran ändern kann, und eine Meldung bei dir ankommt |
| 7 | **Erster Start und Konto** (W7 ✔, W15): Name ✔, Apple-Anmeldung, E-Mail-Code, Konto löschen ✔, Daten herausgeben | nach dem Löschen in keiner Tabelle mehr eine Zeile der Person steht |
| 8 | **Mitteilungen mit Knöpfen** (K4) | auf einem gesperrten iPhone „Dabei“ getippt wird und es beim Gastgeber steht |
| 9 | **Store-fertig** (W14): Icon, Startbild, Datenschutzseite, Bilder, Texte, Testzugang | eine TestFlight-Version auf deinem iPhone läuft und jede Zeile der Store-Liste unten abgehakt ist |

### App Store

**Name:** „Yubrio: Wer hat Zeit?“ (21 von 30 Zeichen)
**Untertitel:** „Freunde spontan treffen“ (23 von 30)
**Suchwörter:** `verabreden,verabredung,planen,zusagen,einladung,gruppe,clique,feierabend,kaffee,zocken,absprechen` (97 von 100)

**Zum Namen:** „Yubrio“ sagt nichts aus, ist aber frei (kein Treffer in der Store-Suche) und eindeutig zu finden. „Licht an“ geht zwischen Taschenlampen unter. „Komm rum“ und „Kommste“ sind vergeben, „Klingel“ ist zu nah am Händler Klingel. Ich würde bei Yubrio bleiben. Markenregister nicht geprüft.

**Beschreibung (Entwurf):**

> Donnerstag, 17 Uhr. Eigentlich hättest du Lust auf ein Bier. Aber wer hat jetzt Zeit?
>
> Yubrio zeigt es dir. Alex kann bis elf, Sarah bis sieben. Tipp drauf, schlag was vor, fertig. Kaffee, Spazieren, Zocken, egal.
>
> Hast du selbst Zeit? Zieh deinen Balken, bis wann. Er verschwindet von allein.
>
> Deine Freunde brauchen die App nicht. Schick den Link in eure Gruppe, sie antworten im Browser, nur mit ihrem Vornamen.
>
> • Deine Freunde sehen, was du freigibst, sonst niemand
> • Keine Fremden, keine Karte, keine Werbung, keine KI
> • Nach dem Treffen wird alles gelöscht, auch der Chat
>
> Yubrio ist kostenlos.

**Bilder-Ideen:** (1) Balken von Alex und Sarah, „Wer hat heute Zeit?“ (2) Eigener Balken wird gezogen, „Bis 19 Uhr habt ihr zu dritt Zeit“ (3) Treffen mit Zusagen, „18:30, wer kommt?“ (4) Browser-Antwort auf einem Android-Handy, „Klappt auch ohne App“ (5) Leerer Abend, „Danach ist alles weg“. Nur erfundene Namen.

**Preis:** Kostenlos, ohne Kauf in 1.0. Später höchstens ein Einmalkauf für eigene Farben und Icons, etwa 4,99 €. Was einmal gratis war, bleibt gratis: Bei Howbout ist das der häufigste Ärger in den US-Rezensionen.

Laufende Kosten: [Neon](https://neon.com/docs/introduction/plans) am Anfang nichts, [Apple](https://developer.apple.com/programs/) 99 $ im Jahr, also rund 8 $ im Monat, dazu Domain und Mailversand. [Mitteilungen über Expo](https://docs.expo.dev/push-notifications/faq/) sind gratis. Von 4,99 € bleiben nach Mehrwertsteuer und [15 % für Apple](https://developer.apple.com/app-store/small-business-program/) etwa 3,56 €. Rund 3 Käufe im Monat decken die 8 $ (gerechnet mit 0,90 € je Dollar).

**Datenschutzangaben im Store:** Name, E-Mail (nur für die Anmeldung), Nutzerinhalte (Treffen, Chat), Nutzer-ID, Geräteadresse für Mitteilungen. Alles mit dem Konto verknüpft, nichts für Werbung oder Tracking. Kein Standort, keine Kontakte.

**Datenschutzseite:** Muss im Store und in der App verlinkt sein. Inhalt: Wer bist du, was wird gespeichert, wie lange (24 Stunden nach dem Treffen), wo (Frankfurt), wer hilft (Neon, Vercel, Expo, Apple, Mailversand), wie löschen, Kontakt. Entwurf kann ich schreiben, freigeben muss ihn ein Anwalt.

**Altersfreigabe:** „Messaging and Chat: ja“, „User-Generated Content: ja“. Nach [Apples Tabelle](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions) wäre sonst eine niedrige Stufe möglich. Wenn die Bedingungen ab 16 gelten, muss die [Freigabe angehoben](https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating) werden. „Bier“ als Vorschlag kann die Einstufung beeinflussen, im Fragebogen ehrlich angeben.

**Hinweise für die Prüfer (Entwurf):**

> Yubrio shows which of your friends have time today. There is no contact with strangers. Test login: [E-Mail] with fixed code [Code], no inbox needed. The account has 5 sample friends, two of them free, and one meetup with chat. Report or block: long-press a message, or open a friend. Delete account: profile picture, then “Delete account”. Invite link that works without the app: [Link].

**Testzugang:** Festes Konto mit festem Code, denn Prüfer können keine Mail empfangen. Beispielfreunde müssen am Prüftag wirklich „Zeit haben“, also automatisch erneuern.

**Mögliche Ablehnungsgründe** ([Regeln von Apple](https://developer.apple.com/app-store/review/guidelines/))

| Regel | Grund | Gelöst in |
|---|---|---|
| 1.2 | Chat ohne Filter, Melden, Blockieren, Kontakt | Paket 5 und 6 |
| 5.1.1(v) | [Konto löschen](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion) fehlt | Paket 7 |
| 5.1.1(i) | Datenschutzlink fehlt | Paket 9 |
| 2.1 | Prüfer kommt nicht rein oder sieht eine leere App | Paket 9 |
| 4.2 | Zu wenig Inhalt | Testkonto mit Beispielfreunden, die gerade Zeit haben |
| 2.3 | Store-Bilder zeigen Funktionen, die es nicht gibt | Bilder erst aus der fertigen App |

Außerdem Pflicht: Bau mit [Xcode 26](https://developer.apple.com/news/upcoming-requirements/) und Angabe zum [Händlerstatus in der EU](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/). Wer als Händler gilt, dessen Adresse, Telefon und E-Mail stehen öffentlich im Store.

### TestFlight

**Wer:** Zwei Freundesgruppen mit je 5 bis 8 Leuten, die sich wirklich treffen. In jeder mindestens zwei mit Android. Dazu zwei Personen, die niemanden kennen, für den leeren Start.

**Was:** Einladung in die WhatsApp-Gruppe, Antwort ohne App, „Ich hab Zeit“ an drei Tagen, Mitteilung vom Sperrbildschirm beantworten, zu spät kommen, absagen, jemanden blockieren, Konto löschen, größte Schrift, schlechtes Netz.

**Einreichen, wenn alles stimmt:**

- 14 Tage kein Absturz und keine verlorene Eingabe
- Beide Gruppen hatten mindestens 2 Treffen ohne Aufforderung
- Mindestens 8 von 10 Mitteilungen kommen in einer Minute an
- Datenschutzseite und Bedingungen sind vom Anwalt freigegeben

### Die ersten 4 Wochen, ohne dein Gesicht

| Woche | Was |
|---|---|
| 1 | Testgruppen laden je eine weitere Gruppe ein. Noch keine Werbung, nur zuhören und reparieren. Startangebot an Apple schicken („Für Redaktion vorschlagen“ in App Store Connect). |
| 2 | Drei kurze Clips nur aus dem Bildschirm: Ein Balken nach dem anderen erscheint, dann zieht ein Finger den eigenen, die Überschrift springt auf „zu dritt“. Kein Sprecher nötig. TikTok, Instagram, YouTube Shorts. |
| 3 | Aushänge mit QR in einer Unistadt: Mensa, Wohnheime, Boulderhalle, Spielecafé. Der QR führt zu einem echten offenen Treffen, etwa einem Spieleabend des Cafés. Erst fragen. |
| 4 | Kurze Mail an iPhone-Blogs wie iphone-ticker, ifun und stadt-bremerhaven: „App ohne KI, ohne Werbung, deine Freunde brauchen sie nicht.“ Auswerten und entscheiden, ob das Widget als Nächstes kommt. |

**Woran wir Erfolg messen:** Zahl der Gruppen mit zwei oder mehr Treffen in 14 Tagen. Nicht Downloads. Gezählt wird nur die Anzahl, ohne Namen und Inhalte.

---

## Das musst du auf dem iPhone selbst prüfen

1. Fühlt sich das Ziehen am Balken gut an (Haptik), und ruckelt nichts beim Scrollen?
2. Kommen Mitteilungen an, auch bei gesperrtem iPhone, und wirken die Knöpfe?
3. Liest die normale Kamera den QR-Code, und öffnet der Link die App?
4. Verdeckt die Tastatur irgendwo das Eingabefeld?
5. Größte Schrift und VoiceOver: Kommst du durch Vorschlagen und Zusagen?

Für 4 und 5 reicht schon die heutige App als Vergleich. 1 geht nach Paket 4, 3 nach Paket 6, 2 nach Paket 8.

## Fragen, die nur du beantworten kannst

| Frage | Meine Empfehlung |
|---|---|
| Welche Richtung: A, B oder C? | B, mit Prüfung nach Paket 2 |
| Hast du zwei echte Freundesgruppen, die zwei Wochen mitmachen? | Ja sagen lassen, bevor ich Paket 3 baue. Ohne sie testen wir ins Leere. |
| Gehört dir yubrio.com? | Wenn ja, dort die Browser-Antwort. Wenn nein, reicht zum Testen die Vercel-Adresse, vor dem Store-Start brauchst du eine Domain. |
| Nutzt schon jemand den Online-Modus mit echten Daten? | Wenn ja, Paket 1 sofort, egal welche Richtung |
| Welche Adresse darf öffentlich im Impressum und eventuell im Store stehen? | Geschäftsadresse statt Privatadresse, mit dem Anwalt klären |

## Nicht getestet

- Echtes iPhone oder Simulator: Haptik, Kamera, Mitteilungen, Tastatur, VoiceOver, Startzeit, echte große Schrift
- Live-Aktualisierung zwischen zwei echten Handys (im Browser geprüft)
- Abbruch mitten im Erstellen: laut Code geht der Entwurf verloren, nicht nachgestellt
- Abgelehnte Berechtigungen für Kamera und Mitteilungen
- Die Website yubrio.com und die Antwortseite auf dem echten Vercel (nur der Build dafür lief lokal durch)
- Wie die Link-Vorschau in WhatsApp wirklich aussieht
- Die Konkurrenz-Apps selbst, nur Store-Seiten, Rezensionen und Berichte
- Markenrechte am Namen
