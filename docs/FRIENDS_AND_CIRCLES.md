# Friends and circles

## Friendships

Friendships are reciprocal and use `pending` and `accepted` states. Never model friends as followers. The UI supports a share link, a code to scan, and a page that shows name and figure of the person behind the link. In the remote path, the link carries an opaque capability token; it never grants direct profile-table access. A new link scan creates a pending request; scanning an existing pending request accepts it. The UI distinguishes “Friend request sent” from an accepted connection and gives the recipient Accept and Decline. Declining only deletes the request. A sent request can be withdrawn.

The QR code is black on white and holds the web address, so any phone camera can read it. In a browser, a friend link first opens a small page from the server (`api/add/[token].ts`), so nobody waits for the whole app to see who is asking. Its button opens the same address with `?open=1`, which leads to the app. Someone who opens a friend link before signing in sees it again right after.

## One person

Tapping a friend, a requester, someone in a room or a chat message opens the same sheet: ask them (friends only), remove, block, report. Neither removing nor blocking tells the other person.

- Remove: ends the friendship, takes both out of each other’s circles, deletes open invites between them.
- Block: the same, plus both leave each other’s rooms and cannot send requests. In a mutual friend’s room, the blocked person’s messages and suggestions are hidden from the blocker. Only the blocker can lift it, under Me.
- Report: one of four reasons. A report from a chat message keeps a copy of the text, because rooms are deleted after a day. Reports land in the `reports` table, are read in the Neon console and are deleted after 90 days. Someone has to look there; nothing sends an alert yet.

## Circles

The app calls them groups. They are private organizational lists such as Close Friends, Gaming, Work, Uni, or Gym. Friends do not know which circles contain them. Tap a circle to rename it, change its people or delete it. In the app a group is a shortcut: it ticks its people one by one, so the choice stays visible and changes to the group later do not change old meetups.

## Invitations

The room creator controls “Participants can invite others”. When on, participants may invite their own accepted Yubrio friends; when off, only the creator can invite. There is no automatic public exposure.

## Privacy

RLS must filter friend and circle membership data on the server. Blocked users cannot view one another’s availability or rooms.
