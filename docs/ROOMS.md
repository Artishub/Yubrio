# Rooms

Rooms are temporary, activity-centered social spaces. They expire after their end time and never become permanent groups. A round makes a new room every time.

## Creation

One page with a sentence to fill in: what (an activity or own words), when (now, a few times for today and tomorrow, or any half hour of the next week) and with whom (people, with groups as shortcuts, or everyone). Two to six times start a vote. Under “when” is also how long (3 hours by default, max 24h) and one optional field for a place or a link. If saving fails, everything stays filled in. Chat and participant invites are on.

## Detail

Show activity, title, time, place or link, who is in, and one line for each thing you can do. The app says “meetup”, code and database say room. The creator appears as the one who asked, not as host/admin/owner.

Gaming stays an activity type. The game goes into the title and the server or invite link into the “where” field.

## Adding the place later

Whoever asked can add or change the place on the page of the meetup until it ends. Everybody who is in gets a notification, and link guests see it on their page.

## Finding a time

While a meetup has offered times (`room_times`), its time is open. Everyone taps the times that suit and is in with that. Only the creator sets the time, at any point, and sees beforehand who cannot make it. Those people are no longer in. With the app they are asked again, now with the fixed time; link guests can change their answer on their page. Until the time is set, `starts_at` is the latest offered time, so the meetup does not end before the vote. Lists, coming later and being on the way only show once the time is set.

There is no automatic choice: if the creator never picks a time, the meetup ends with the last offered one.

## On the way

From two hours before the start until the end, people who are in can say “I’m leaving now” and “I’m here”, and take both back. Everyone who sees the meetup sees it. There is no location, and nothing is guessed. Online meetups do not have this.

## Things to bring

People who are in share one list of up to 30 things. A free thing can be taken by one person, given back, or removed. What someone else brings cannot be taken or removed. Whoever leaves no longer brings anything. Online meetups do not have a list.

## Who has not answered

Whoever asked people by name sees which of them are not in yet. Others do not see this.

“Not this time” (`decline_room`) is an answer like a yes. It can be changed until the end, moves the meetup to “Without you” on Today, and also takes back a yes. Whoever asked sees it in the list of people. There is no notification about it, unless that person was in before.

## Calling it off

Whoever asked chooses between “for everyone” and “just me” (migration `0024_call_off.sql`). Off for everyone (`call_off_room`, `rooms.called_off`): the link ends, and the meetup stays on Today for those who were in until it would have been over, so they see it and can still write. Just me is a no like any other; the meetup goes on. Either way the others get a notification. Link guests get none, so the app names them and suggests telling them directly.

## Rounds

The same people on the same day, again and again (migration `0022_rounds.sql`). In the plus page: “Regularly” instead of “Once”. The app says “Runde” in German and “regular plan” in English, code and database say round.

- Whoever starts it chooses the people (accepted friends only), the weekday and time, every one, two or four weeks, and from how many people on it takes place. Only they can change that or end it. Nobody is added in public: people learn who else is in it once those have said yes for the first time. Until then only the creator sees them.
- Two days before, the app asks everyone, the creator included. That makes an ordinary meetup with chat, list and link. Nobody has to make the first move, and nobody is in without having said so.
- Once enough people are in, it takes place, and that stays so even if someone drops out. If they are too few three hours before (the evening before, when that would be at night), it is called off for everyone and the link stops working. Answers through the link count.
- With a fixed place, it is always there. Without one, people take turns picking it: whoever has not done it for the longest time, among those who have said yes before. Whoever cannot come passes it on. The creator can step in.
- This one time can be moved (before the following date) or skipped, by the creator or whoever picks the place. After moving, everyone is asked again. The rhythm stays as it is.
- The page of a round shows the people in their order, the next date, and one small ring for each past date with how many came. It never says who was missing, and there are no streaks.
- Leaving a round also leaves the open question. Removing or blocking somebody takes both out of each other’s rounds. When the creator ends the round or deletes the account, it is gone; what was already arranged stays when a round ends.

## Calendar

A settled meetup can be put into the calendar of the phone. The app opens the calendar’s own page with everything filled in and never reads the calendar, so it needs no permission. In a browser it is an `.ics` file.

## Joining later

After saying yes, “I’ll be late” offers half an hour, an hour, or any half hour until the end. Show arrival timing in the participant list; joining remains immediate.

## Inviting

When the creator enables participant invites, joined participants can bring only their accepted Yubrio friends. Invites are private and never expose a room publicly.

An invited friend can see that room even when they were not part of its original audience. That access is limited to the room and its short two-hour archive window; joining still requires the normal room membership policy.

## Room link: answering without the app

The creator can send a link. It opens a small page in the browser (`api/r/[token].ts`) where people answer “in”, “later” or “can’t” with a first name, without an account. It looks like the page in the app: full of color while the question is open, dark once they are in and it takes place. While the time is open, they tick the times that suit instead. Once in, they can also say that they are on the way, take things from the list and put the meetup into their calendar. In a round, the page says how many are still needed and until when.

Chats show a picture with the link (`api/_lib/preview.ts`): the question, the day and the ring of who is in at that moment. A chat keeps the picture it loaded first, so it never says “today”.

- Before answering, the page and the picture show the creator’s name, the plan, the time and the heads of those who are in. Whoever has no head is a check mark. The place and the names show only after “in” or “later”.
- The answer can be changed in the same browser. A cookie that is valid only for this link remembers it.
- Only the creator can create the link, turn it off or remove someone who answered. A link that was turned off never works again.
- The link ends with the room and takes at most 50 answers. Names are deleted with the room, 24 hours after it ends.

## Lifecycle decisions

- Maximum duration 24h; server validates start/end.
- Creator can leave or call it off for everyone, see above. After leaving, the room continues if participants remain; creator-only settings become immutable until ownership transfer exists.
- Duplicate room membership is prevented by a unique constraint.
- Expired rooms leave active Home and become read-only archive context for two hours by default.
- Time/location changes notify joined participants and update in realtime for the active room only.
