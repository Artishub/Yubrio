# Design system

Values live in `src/design/tokens.ts`, texts in `src/design/copy.ts` (German and English, chosen by the device). Never write raw colors, sizes or sentences into a screen.

## Rules for every screen

- One question or one moment at a time. The most likely answer is one big button, everything else is quieter.
- No small print. If a screen needs an explanation, change the screen.
- The app follows the light or dark setting of the device. Pages in a color of their own look the same in both.

## Color

- Every activity has a color (`activityColors`). Free time is green (`freeColor`), a new meetup starts yellow (`newColor`), the brand is orange.
- `openPage(color)`: a page or card in full color, everything on it is ink or white. The big card on Today, the page of a meetup from the question to the end, and a meetup in a list while it waits for your answer.
- `softCard(color, isDark)`: everything else in a list. Only a touch of the color, light or dark like the device.
- `Colored` gives a page or card its own colors; everything inside reads them with `useColors()`. A `Sheet` always goes back to the standard colors. With `page`, the clock at the top stays readable, and browsers color their bars like the page.

## The ring

`ring.tsx`: seats around a circle, you always at the bottom. The part of the ring next to a face is solid when that person is in, faint while they have not answered. From two hours before a meetup it shows who has set out instead: faint at home, in color on the way or there. The middle holds the time. `SmallRing` is the same idea for lists and votes. While a time is still being voted on there is no ring, but the list of times. `seats.ts` decides who sits where.

The app icon is the ring with your seat still free (`assets/icon.svg`; the PNG files next to it are the same drawing: light, dark, tinted, Android layers, start image, notification and browser tab). `public/ring.svg` is the copy the answer page shows when a link is gone.

The answer page and its picture for chats run on the server and cannot use the components of the app. `api/_lib/ring.ts` draws the same ring there, with the same colors. Change both together. `public/` holds the two fonts as small files for it, `assets/preview/` the heads and things as PNG for the picture.

The widget and the live activity on iPhone (`src/lib/widget/layouts.tsx`) are drawn by iOS and draw the ring a third time, with the same places and colors. They use the rounded system font, because a widget cannot load ours. On a tinted home screen and on the lock screen iOS keeps only how opaque something is, so everything there is white in different strengths, and the heads keep their colors.

## Heads and things

People pick a head, a skin color and a background instead of uploading a photo (`figure.tsx`, `figure-builder.tsx`). It is stored as four digits: two for the head, one for the skin, one for the background. Without a head, the first letter of the name shows. Heads and activity pictures are Microsoft Fluent Emoji (MIT license, see `assets/heads/LICENSE`), listed in `src/design/pictures.ts`. The order of the heads is stored in the database, so only add new ones at the end.

A green circle around a face means “has time right now”; the same is always said in text or in the label for screen readers.

## Building blocks

- `ui.tsx`: `YText`, `BigText` (a headline that shrinks before a word breaks), `Button`, `ButtonPair`, `Row`, `Panel`, `Chip`, `Field`, `Page` (the two main pages), `Question` (one question per screen), `TopBar`, `Footer`, `Colored`.
- `moment-card.tsx`: the one big card on Today. `plan-card.tsx`: a meetup in a list.
- `sheet.tsx`: everything that opens from the bottom. One `Sheet` per screen whose content changes; iOS cannot swap two modals reliably.
- `time-dial.tsx`: choosing a time in quarter hours by turning, or typing any minute. `people-picker.tsx`: choosing people. `activity-grid.tsx`: choosing what.
- `room-times.tsx`: offered times with votes. `room-items.tsx`: who brings what. `line-input.tsx`: one line with a send button.
- `confetti.tsx`: only when a meetup is settled while you look at its page.

`main` is the one main button, `quiet` the other answer, `plain` the rare way out.

## Type

Gabarito for headlines, buttons and times, Figtree for everything else, sizes in `type`. No capital-letter labels.

## Motion

The ring closes when you say yes, a handful of confetti falls once the meetup is settled, buttons press down. Nothing moves when the device asks for reduced motion.

## Accessibility

Touch targets are at least 44 px. Text has a contrast of at least 4.5. Color is never the only sign. Every control has a role and a label; the time dial also works with arrow keys and screen reader gestures. Text scales with the device, so nothing essential may have a fixed height.
