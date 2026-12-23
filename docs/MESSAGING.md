# Messaging

Messaging is temporary and contextual, not a permanent inbox.

## Friends who are free

Tapping a free friend opens a new room with that friend already chosen. The room has a chat both can see. There are no separate messages between two people: the earlier version stored them, but nobody ever got to read them. The tables `availability_conversations` and `availability_messages` are unused.

## Room chat

Room chat is optional and on by default. It supports coordination, location changes, arrival timing, suggestions, and quick conversation. It is scoped to the room and becomes read-only after expiry for a short archive period.

Suggestions are lightweight activity prompts inside the room. A participant can suggest one alternative, and people can discuss or act on it in chat; suggestions are not polls, votes, or a separate project-management surface.

## Safety and failure

Tap a message to report it or to block its author, see `docs/FRIENDS_AND_CIRCLES.md`.

RLS limits reads/writes to participants and targeted friends. Empty, loading, offline, and send-error states are inline and recoverable. Avoid corporate copy such as “attendance confirmed”.
