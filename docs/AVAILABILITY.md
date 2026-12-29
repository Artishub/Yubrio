# Availability

“I’m free” is a temporary presence signal without an activity requirement.

## Publish

Choose until when in half hours, up to midnight, or six hours when it is late. All friends see it unless you pick people. Optionally say what you are up for: one of the activities or your own words. The note stores the activity key (`coffee`), so everyone reads it in their own language.

## Visibility and expiry

Only targeted friends can read the availability. They can ask with one tap, also everyone who is free right now together. Availability expires at `expires_at`. Expired signals are removed from active Home without embarrassment messaging.

## Live behavior

Use scoped realtime subscriptions for relevant friends’ availability. A change shows once it is saved; if saving fails, the screen stays as it was and says so.

