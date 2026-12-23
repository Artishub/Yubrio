# Availability

“I’m free” is a temporary presence signal without an activity requirement.

## Publish

Choose duration: 1h, 3h, 6h, Today, or Custom (maximum 24h). Choose audience: Everyone, Circle(s), or Specific friends. Add an optional note such as “Up for anything.”

## Visibility and expiry

Only targeted friends can read the availability. They tap it to suggest something. Availability expires at `expires_at`. Expired signals are removed from active Home without embarrassment messaging.

## Live behavior

Use scoped realtime subscriptions for relevant friends’ availability. Insert new cards with a quiet opacity/position transition. Offline publishing may be optimistic with a recoverable retry state.

