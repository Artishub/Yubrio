import { ActivityType } from '@/design/tokens';

/** `figure` is the seven-digit code from `components/figure.tsx`. Without one, the first letter of the name shows. */
export type Person = { id: string; name: string; figure?: string };
export type Audience = 'everyone' | 'circle' | 'people';
export type Room = {
  id: string; activity: ActivityType; title: string; startsAt: number; endAt: number; creatorId?: string;
  people: string[]; participantDetails?: Person[]; guests: Guest[]; joined: boolean;
  /** When people who come later arrive, by person. */
  arrivalByPerson: Record<string, number>;
  locationMode: 'in_person' | 'online' | 'undecided'; placeName?: string; onlineDetails?: string;
  chatEnabled: boolean; participantsCanInvite: boolean;
};
export type RoomDraft = Pick<Room, 'activity' | 'title' | 'startsAt' | 'endAt' | 'locationMode' | 'placeName' | 'onlineDetails'> & { audience: 'everyone' | 'people'; profileIds: string[] };
/** Someone who answered through the room link, without the app. */
export type Guest = { id: string; name: string; answer: 'in' | 'later' | 'no' };
export type Message = { id: string; author: Person; body: string };
/** `note` is one of the activities ("coffee"), own words, or empty. */
export type Availability = { id: string; personId: string; expiresAt: number; note: string; audience: Audience; audienceIds: string[] };
export type Circle = { id: string; name: string; memberIds: string[] };
export type ReportReason = 'harassment' | 'threat' | 'spam' | 'other';
export type FriendRequest = { id: string; direction: 'incoming' | 'outgoing'; person: Person };
