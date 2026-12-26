# Yubrio

Demo-first Expo Router MVP for making spontaneous time with friends easier.

## Run

```bash
npm install
npm start -- --clear
```

The default command targets the Yubrio development build. Use `npm run start:web` to preview the web fallback. Use a physical device with a development build for haptics and native behavior. The app starts with seeded local data.

## Test on iPhone

Yubrio targets Expo SDK 57. The App Store version of Expo Go currently supports SDK 54, so SDK 57 must be tested with a development build:

```bash
npx eas-cli@latest login
npx eas-cli@latest build --profile development --platform ios
```

If this is the first build, EAS may ask to create or link the Yubrio project. Accept that prompt; it adds the project identity needed for native push alerts. Expo Go cannot run this SDK 57 project reliably because the App Store client currently targets SDK 54.

If you installed the SDK 57 Expo Go build from [sign.expo.dev](https://sign.expo.dev), start Metro with:

```bash
npm run start:go -- --clear
```

Open the install link from EAS on the iPhone, then run Metro with:

```bash
npm start
```

## EAS Update

After the first EAS build, link updates to the EAS project once:

```bash
npx eas-cli@latest update:configure
```

Then publish JavaScript/UI changes without a new native build:

```bash
npx eas-cli@latest update --branch development --message "Describe the change"
# or publish to preview builds:
npx eas-cli@latest update --branch preview --message "Describe the change"
```

Install a new development build after native dependency or app-config changes; EAS Update is for JavaScript and bundled assets.

## Going online

Without `EXPO_PUBLIC_DATA_URL` the app is a demo. For the real thing, set the variables from `.env.example` on Vercel, only for Production, and publish. That build creates or updates the database, see `database/README.md`. Previews stay a demo and never touch it. Builds for phones get their addresses from `eas.json`.

People sign in with a code from an email. Friends without the app answer a room link in the browser. The demo has neither.

## Notifications

See `docs/NOTIFICATIONS.md` for what is sent and the steps before it works on phones.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npx expo export --platform web
npx expo install --check
```

For a native iPhone development build, run `eas build --profile development --platform ios`, install the build, then start Metro with `npx expo start --dev-client`.
