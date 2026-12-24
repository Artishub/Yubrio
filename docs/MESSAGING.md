# Messaging

Messaging is temporary and contextual, not a permanent inbox.

## Friends who are free

Asking a free friend opens a new meetup with that friend already chosen. The room has a chat both can see. There are no separate messages between two people: the earlier version stored them, but nobody ever got to read them. The tables `availability_conversations` and `availability_messages` are unused.

## Room chat

Every meetup has a chat for the people in it. The app loads the newest 100 messages. After the end it can only be read, and one day later it is deleted. The table `room_suggestions` is unused; ideas go into the chat.

## Safety and failure

Tap a message to report it or to block its author, see `docs/FRIENDS_AND_CIRCLES.md`.

RLS limits reads/writes to participants and targeted friends. Empty, loading, offline, and send-error states are inline and recoverable. Avoid corporate copy such as “attendance confirmed”.
