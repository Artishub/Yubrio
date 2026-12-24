# Design system

The approved draft is `docs/neustart/yubi.html`; Yubi has been redrawn since. Values live in `src/design/tokens.ts`, texts in `src/design/copy.ts` (German and English, chosen by the device). Never write raw colors, sizes or sentences into a screen.

## Rules for every screen

- One question or one moment at a time. The most likely answer is one big button, everything else is quieter.
- One light for everything drawn: it comes from the top left. Yubi, figures and activity icons have a lighter top and a darker bottom, never a flat fill next to a soft one. Buttons, tabs and arrows stay flat.
- Lots of white, few boxes. Lists are lines, not cards. Color belongs to activities, figures and Yubi, not to surfaces.
- No small print. If a screen needs an explanation, change the screen.
- The app follows the light or dark setting of the device.

## Yubi

Yubi the otter speaks on Today and shows up in empty, waiting and good moments (`src/components/otter.tsx`). Five poses: wave, cheer, think, and on the back in the water: float (awake) and sleep. Two otters in the water, holding paws, stand for friends (`OtterPair`); the second one has golden fur. Yubi is slim, with a big head, a light face that runs down into the belly, dark feet and soft gradients instead of outlines. No whisker lines, fur lines or clothes: small details only make the drawing restless. Only a raised paw and the feet in the water show their pads. Everything stays inside the drawing’s viewBox, because Android cuts off the rest. `public/yubi.svg` is a copy of the waving pose for the answer page; change both together. Yubi says short, friendly, true sentences, never makes anyone feel guilty and never promises something the app does not do, such as a notification.

The app icon is Yubi’s head in the water (`assets/icon.svg`; the PNG files next to it are exports of it: light, dark, tinted, Android layers and browser tab). The start image is the waving Yubi on blue, at night on dark blue. On Android everything important stays inside the inner circle, because phones cut the rest off. If Yubi’s face changes, change the icon too.

## Figures

People build a figure from a few parts instead of uploading a photo (`src/components/figure.tsx`). It is stored as seven digits. Without a figure, the first letter of the name shows. A green dot means “has time right now”; the same is always said in text or in the label for screen readers.

## Building blocks

- `ui.tsx`: `YText`, `Button`, `ButtonPair`, `Row`, `Chip`, `Segments`, `Field`, `Page` (the four main pages), `Question` (one question per screen), `LoadingPage`.
- `sheet.tsx`: everything that opens from the bottom. One `Sheet` per screen whose content changes; iOS cannot swap two modals reliably.
- `celebration.tsx`: takes the place of a whole page for good moments only: “you’re in”, “it’s out”, “got it” after a vote and “it’s set”.
- `water.tsx`: the scene on Today. `time-slider.tsx`: choosing a time in half hours. `people-picker.tsx`: choosing people.
- `room-times.tsx`: offered times with votes. `room-items.tsx`: who brings what. `way.tsx`: the river with who has left, is on the way and is there. `line-input.tsx`: one line with a send button.

Blue is the main action, green is only for yes: “I’m in”, “works for me”, “I’m leaving now”, “I’m here”. outlined is the other answer, plain text is for the rare way out.

## Type

Nunito in three weights, sizes in `type`. Titles 28, body 17, small 14. No capital-letter labels.

## Motion

Water, one slow cloud, Yubi’s blinking and waving, a falling handful of confetti, buttons that press down. Nothing moves when the device asks for reduced motion.

## Accessibility

Touch targets are at least 44 px. Text has a contrast of at least 4.5. Color is never the only sign. Every control has a role and a label; the time slider also works with arrow keys and screen reader gestures. Text scales with the device, so nothing essential may have a fixed height.
