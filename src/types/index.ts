import { ActivityType } from '@/design/tokens';

/** `figure` is the four-digit code from `components/figure.tsx`. Without one, the first letter of the name shows. */
export type Person = { id: string; name: string; figure?: string };
export type Audience = 'everyone' | 'circle' | 'people';
export type Room = {
  id: string; activity: ActivityType; title: string; startsAt: number; endAt: number; creatorId?: string;
  people: string[]; participantDetails?: Person[]; guests: Guest[]; joined: boolean;
  /** When people who come later arrive, by person. */
  arrivalByPerson: Record<string, number>;
  /** Only for people who said so themselves, by person. */
  progressByPerson: Record<string, Progress>;
  /** The times on offer while the time is still open, otherwise empty. `startsAt` is then the latest of them. */
  times: RoomTime[];
  items: RoomItem[];
  /** Friends this person asked by name who have not answered. */
  asked: string[];
  /** No friend was asked, only whoever gets the link. Only the creator knows. */
  onlyLink?: boolean;
  /** People who said no, as far as this person may know. */
  declined: string[];
  /** It does not take place. */
  calledOff: boolean;
  /** Only when it belongs to a round. */
  round?: RoundMeetup;
  locationMode: 'in_person' | 'online' | 'undecided'; placeName?: string; onlineDetails?: string;
  chatEnabled: boolean; participantsCanInvite: boolean;
};
/** It takes place from `minimum` people on. Once `answerBy` is empty, that is decided. `hostId` picks the place this time. */
export type RoundMeetup = { id: string; minimum: number; answerBy?: number; hostId?: string };
/** The same people on the same day, again and again. The database asks everyone two days before. */
export type Round = {
  id: string; activity: ActivityType; title: string; creatorId: string;
  /** Everyone this person may see in it, in the order in which they pick the place. Until the first yes, only the creator sees someone here. */
  members: (Person & { joined: boolean })[];
  minimum: number; weeks: number; length: number;
  /** The next date by the usual rhythm, and when it really is. They differ when this one time was moved. */
  regularAt: number; nextAt: number;
  /** With a place, it is always there. Without one, people take turns picking it. */
  locationMode: Room['locationMode']; placeName?: string; onlineDetails?: string;
  /** Past dates, oldest first. Only how many came, not who. */
  history: { startsAt: number; coming: number; calledOff: boolean }[];
};
export type RoundDraft = Pick<Round, 'activity' | 'title' | 'minimum' | 'weeks' | 'length' | 'locationMode' | 'placeName' | 'onlineDetails'> & { id?: string; startsAt: number; profileIds: string[] };
/** With more than one time in `times`, people vote. */
export type RoomDraft = Pick<Room, 'activity' | 'title' | 'locationMode' | 'placeName' | 'onlineDetails'> & { times: number[]; length: number; audience: 'everyone' | 'people' | 'link'; profileIds: string[] };
/** `votes` are the ids of the people and link guests this time suits. */
export type RoomTime = { startsAt: number; votes: string[] };
export type Progress = 'on_the_way' | 'there';
/** `by` is the id of the person or link guest who brings it. */
export type RoomItem = { id: string; name: string; by?: string };
/** Someone who answered through the room link, without the app. */
export type Guest = { id: string; name: string; answer: 'in' | 'later' | 'no'; progress?: Progress | null };
export type Message = { id: string; author: Person; body: string };
/** `note` is one of the activities ("coffee"), own words, or empty. */
export type Availability = { id: string; personId: string; expiresAt: number; note: string; audience: Audience; audienceIds: string[] };
export type Circle = { id: string; name: string; memberIds: string[] };
export type ReportReason = 'harassment' | 'threat' | 'spam' | 'other';
export type FriendRequest = { id: string; direction: 'incoming' | 'outgoing'; person: Person };

/** What people want to hear about. */
export type NotificationSettings = { plans: boolean; free: boolean; reminders: boolean };
