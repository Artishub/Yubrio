# Rooms

Rooms are temporary, activity-centered social spaces. They expire after their end time and never become permanent groups.

## Creation

One page, everything prefilled: what (preset or own words), when (now, up to three times for today, or any time), how long (3 hours by default, max 24h), where (one field for a place or a link, can stay empty) and who (friends/circles/specific people). The resulting day and time are always written out. If saving fails, the page stays open with everything still filled in. Chat and participant invites are on.

## Detail

Show activity icon/title, scheduled time or remaining time, location/connection, People, and Chat if enabled. Primary state is “Yeb!”; joined state is “You’re in.” Creator appears as “Created room”, not host/admin/owner.

Gaming stays an activity type. The game goes into the title and the server or invite link into the “where” field.

## Joining later

“Yeb, but later” supports 30 min, 1 hour, or custom arrival. Show arrival timing in the participant list; joining remains immediate.

## Inviting

When the creator enables participant invites, joined participants see an Invite action and can invite only their accepted Yubrio friends. Invites are private and never expose a room publicly.

An invited friend can see that room even when they were not part of its original audience. That access is limited to the room and its short two-hour archive window; joining still requires the normal room membership policy.

## Room link: answering without the app

The creator can send a link. It opens a small page in the browser (`api/r/[token].ts`) where people answer “in”, “later” or “can’t” with a first name, without an account.

- Before answering, the page shows the creator’s name, the plan, the time and how many are in. The place and the names show only after “in” or “later”.
- The answer can be changed in the same browser. A cookie that is valid only for this link remembers it.
- Only the creator can create the link, turn it off or remove someone who answered. A link that was turned off never works again.
- The link ends with the room and takes at most 50 answers. Names are deleted with the room, 24 hours after it ends.

## Lifecycle decisions

- Maximum duration 24h; server validates start/end.
- Creator can leave. The room continues if participants remain; creator-only settings become immutable until ownership transfer exists.
- Duplicate room membership is prevented by a unique constraint.
- Expired rooms leave active Home and become read-only archive context for two hours by default.
- Time/location changes notify joined participants and update in realtime for the active room only.
