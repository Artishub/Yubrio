# Notifications

Nothing sends notifications yet. That is why no text in the app may promise one, and why there are no switches for them. They come as a step of their own, see `docs/neustart/BERICHT.md`.

What is prepared: `src/lib/notifications/register.ts` returns the Expo push token on a physical device, `app/_layout.tsx` stores it in `push_tokens` if permission was already given, and a tap on a notification opens the `route` it carries, such as `/room/[id]`. Expo push tokens need a build that is linked to an EAS project; web and Expo Go do not have one.

When they come: only for things that need an answer or change a plan (“Max asks: a beer at 6:30 PM?”, “Drinks moved to 18:30.”), grouped where possible, with a switch per kind, asked for at a moment that explains why. No reminders to open the app.
