# Technical stack

- Expo managed/CNG, React Native, TypeScript, Expo Router.
- Neon: Postgres in Frankfurt, its Data API (the app reads and writes with `@supabase/postgrest-js`, RLS decides), Neon Realtime. Better Auth for signing in.
- TanStack Query for server state; Zustand only for small global UI state.
- Zod for input and API validation.
- Reanimated CSS animations for motion, `react-native-svg` for the ring, the dial and icons, heads and activity pictures as WebP files, Gabarito and Figtree from `@expo-google-fonts`, `expo-localization` for the language, Expo Haptics for tactile feedback, Expo Notifications for push.
- EAS Build and EAS Update; prefer physical iPhone testing with development builds and cloud native builds on an 8 GB M1 Mac.
- `expo-calendar` only opens the calendar’s own page for a new entry. Its config plugin is left out on purpose: it would ask Android for permission to read the calendar.
- `expo-camera` is used only for scanning Yubrio friend QR links; camera access is requested at the scanner, not at app launch.

## Website

The web build and the answer page are hosted together on Vercel (`vercel.json`). `api/r/[token].ts` is a Vercel Function that returns the answer page as plain HTML, without client JavaScript and without the app bundle, so it opens fast from a chat. The same address with `.png` is its picture for chats, drawn with `@resvg/resvg-js`; `vercel.json` puts the font and the pictures for it next to the function and copies the heads and things to the website, where the page loads them. `api/` has its own `tsconfig.json` because it runs in Node, not in React Native, and its own `package.json` that makes it ES modules: Better Auth and Neon Realtime are nothing else, and Vercel refuses to `require` those. The functions run in Frankfurt, next to the database. Unlike the app, it works as the owner of the database, so every file there checks itself who may do what:

- `api/auth.ts`: signing in with a code from an email (Better Auth, tables in the schema `login`) and the token for the Data API, valid for an hour.
- `api/live.ts`: lets an open app watch its own news.
- `api/push.ts`: sends waiting notifications, reminds, deletes what is over.
- `api/friend/[token].ts`: who is behind a friend link, before signing in.

## Structure

`app/` routes; `src/components/` building blocks and Yubrio UI; `src/design/` tokens and texts; `src/lib/` backend/query/validation; `src/stores/`; `src/types/`; `src/utils/`.

## Runtime modes

When `EXPO_PUBLIC_DATA_URL` is absent, use seeded local demo state with the same domain types and mutations. Keep backend adapters behind feature hooks so the UI does not know whether data is local or remote.

Otherwise, demo records are never rendered while the first home query is loading or has failed; the UI stays calm and offers retry instead.

`src/lib/backend/repositories.ts` is the remote adapter for session lookup, visible rooms/availability, room creation/join/leave, availability publishing, and contextual messages. Multi-table room, availability, and circle writes use authenticated `SECURITY INVOKER` database functions so partial parent/audience writes cannot leak through a failed request.

`src/lib/backend/live.ts` keeps one connection per open app and only learns that something changed, then the queries load again. They also load once more as soon as the connection stands, because something may have changed since the app opened. Without a connection it asks every 30 seconds; in the background it stops.

`AuthProvider` gates the app behind signing in. The session lies in a cookie on the web and in the key store on phones. Whoever was here last sees the app at once; the server has the last word a moment later.
