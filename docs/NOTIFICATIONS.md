# Notifications

Only for things that need an answer or change a plan. No reminders to open the app, no advertising, nothing about single chat messages.

## What is sent

| Kind | To whom | Switch |
|---|---|---|
| `ask`: “Max asks: Drinks at 6:30 PM?” | whoever is asked or invited, and whoever cannot make the time that was chosen | Plans and requests |
| `in`, `voted`, `out`: someone answers, votes or drops out | the creator of the room, also for answers from the browser. In a round only `out`, to whoever picks the place, once it takes place | Plans and requests |
| `out`, when whoever asked drops out alone | everybody who is in | Plans and requests |
| `called_off`: whoever asked calls it off for everyone | everybody who was asked and has not said no | Plans and requests |
| `set`: the time is set | everybody who can make it | Plans and requests |
| `round`: a round asks two days before; `moved`: this one time is at another time, so everyone is asked again | everybody in the round | Plans and requests |
| `added`: someone added you to a round | that person | Plans and requests |
| `on`: enough people are in; `place`: the place is picked or changed, in every meetup; `off`: it is called off | everybody who is in; when someone skips it, everybody who has not said no | Plans and requests |
| `host`: it is your turn to pick the place | that person | Plans and requests |
| `friend`: a friend request | the person who is asked | Plans and requests |
| `free`: a friend is free | friends who may see it, at most one in two hours | Someone is free |
| `soon`: an hour before | everybody who is in, unless the room was made less than two hours before it starts | Starting soon |

People who blocked each other hear nothing about each other. Nobody gets more than 30 a day because of the same person. The place is only mentioned to people who are in.

## How it works

- Migration `0019_push_notifications.sql`: triggers call `private.push`, which puts the messages into `private.outbox` together with the change. The texts (German, English) are in `private.push_text`, because no app runs at that moment.
- `api/push.ts` hands them to Expo and then deletes them. The app calls it after every change that others should hear about, and the answer page does it itself. A notification that cannot be sent never undoes the change; it is tried again for an hour. The clock (`database/clock.mjs`) calls it every 30 minutes for reminders, so “an hour before” can also be half an hour. The same clock lets rounds ask and decides them.
- `src/lib/notifications/device.ts` connects the phone, `taps.ts` opens what a tapped notification is about. It only knows rooms, rounds, friends and Today, never an address from outside. The buttons “I’m in” and “Not this time” open the app and answer right away.
- The page of the meetup offers notifications once, after the first question or the first yes. Whoever says no finds them in the profile. The web and the demo have none, so nothing about them is shown there.
- A phone belongs to the account that signed in last. Signing out removes it.
- Names and titles pass through Expo and Apple or Google. That belongs in the privacy page.

## Before it works on phones

1. The website is online with its database, and the clock runs, see `database/README.md`.
2. `npx eas-cli@latest init` links the app to an Expo project and writes the project id into `app.json`.
3. iPhone: a paid Apple developer account. `npx eas-cli@latest credentials` creates the key for notifications.
4. Android: a Firebase project, its `google-services.json` and its service account key, see the Expo guide on FCM credentials.
5. A new build. Expo Go and simulators receive nothing.

The same build brings the widget and the live activity, see `docs/TECH_STACK.md`. Apple then needs a second app id, `com.yubrio.app.widget`, and the app group `group.com.yubrio.app`. EAS or Xcode create both.
