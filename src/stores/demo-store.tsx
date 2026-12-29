import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import { availability as seededAvailability, circles as seededCircles, currentUser, people as seededPeople, rooms as seededRooms, rounds as seededRounds } from '@/data/demo';
import { Availability, Circle, Person, Progress, Room, RoomDraft, Round, RoundDraft } from '@/types';
import { isBackendConfigured } from '@/lib/backend/client';
import { followNews } from '@/lib/backend/live';
import { addRoomItem, bringRoomItem, pickRoomTime, removeRoomItem, setRoomProgress, voteRoomTimes, blockPerson as blockRemotePerson, removeFriend as removeRemoteFriend, updateCircle as updateRemoteCircle, deleteCircle as deleteRemoteCircle, createCircle as createRemoteCircle, createRoom as createRemoteRoom, fetchAcceptedFriends, fetchActiveRooms, fetchOwnProfile, fetchOwnedCircles, fetchRounds, fetchVisibleAvailability, joinRoom as joinRemoteRoom, declineRoom as declineRemoteRoom, callOffRoom as callOffRemoteRoom, endRound as endRemoteRound, leaveRound as leaveRemoteRound, moveRound as moveRemoteRound, pickPlace as pickRemotePlace, saveRound as saveRemoteRound, skipRound as skipRemoteRound, publishAvailability as publishRemoteAvailability, clearAvailability as clearRemoteAvailability, saveOwnProfile } from '@/lib/backend/repositories';
import { useAuth } from '@/stores/auth-store';
import { queryClient } from '@/lib/query/client';
import { roomArchivePolicy } from '@/config/policies';
import { isRoomInArchive, weeksLater } from '@/lib/validation/rules';
import { askNow, passTurn } from '@/utils/rounds';

type FreeDraft = Pick<Availability, 'expiresAt' | 'note'> & { audience: 'everyone' | 'people'; profileIds: string[] };
type Place = Pick<Room, 'locationMode' | 'placeName' | 'onlineDetails'>;
type DemoContextValue = {
  me: Person; needsName: boolean; people: Person[]; circles: Circle[]; rooms: Room[]; roomArchive: Room[]; rounds: Round[]; availability: Availability[];
  /** Moves on every 30 seconds, so what has ended disappears by itself. */
  now: number;
  remoteActive: boolean; remoteLoading: boolean; remoteError: boolean; retryHome: () => Promise<unknown>;
  /** Free friends and reminders you tapped "not now" on. Only on this device, nobody is told. */
  dismissed: string[]; dismiss: (id: string) => void;
  joinRoom: (id: string, arrivalAt?: number) => Promise<void>; declineRoom: (id: string) => Promise<void>; callOffRoom: (id: string) => Promise<void>; addRoom: (draft: RoomDraft) => Promise<string>;
  voteTimes: (id: string, times: number[]) => Promise<void>; pickTime: (id: string, startsAt: number) => Promise<void>; setProgress: (id: string, progress: Progress | null) => Promise<void>;
  addItem: (id: string, name: string) => Promise<void>; bringItem: (id: string, itemId: string, bring: boolean) => Promise<void>; removeItem: (id: string, itemId: string) => Promise<void>;
  /** Starts a round, or changes one, and returns its id. */
  saveRound: (draft: RoundDraft) => Promise<string>; leaveRound: (id: string) => Promise<void>; endRound: (id: string) => Promise<void>;
  moveRound: (id: string, startsAt: number) => Promise<void>; skipRound: (id: string) => Promise<void>; pickPlace: (roomId: string, place: Place) => Promise<void>;
  saveCircle: (circle: Circle) => Promise<void>; deleteCircle: (id: string) => Promise<void>;
  removeFriend: (id: string) => Promise<void>; blockPerson: (id: string) => Promise<void>; addFriendByHandle: (handle: string) => boolean;
  publishAvailability: (draft: FreeDraft) => Promise<void>; clearAvailability: () => Promise<void>;
  updateProfile: (name: string, figure?: string) => Promise<void>;
};
const DemoContext = createContext<DemoContextValue | null>(null);
const dismissedKey = '@yubrio/dismissed';

function without<Value>(record: Record<string, Value>, key: string) {
  const { [key]: _, ...rest } = record;
  return rest;
}

/** The same the database does when a time is chosen (migration 0018). */
function withTime(room: Room, startsAt: number): Room {
  const votes = room.times.find((time) => time.startsAt === startsAt)?.votes ?? [];
  const guests = room.guests.map((guest) => votes.includes(guest.id) ? guest : { ...guest, answer: 'no' as const });
  const out = [...room.people.filter((id) => id !== room.creatorId && !votes.includes(id)), ...guests.filter((guest) => guest.answer === 'no').map((guest) => guest.id)];
  return { ...room, startsAt, endAt: startsAt + room.endAt - room.startsAt, times: [], guests, people: room.people.filter((id) => !out.includes(id)), items: room.items.map((item) => item.by && out.includes(item.by) ? { ...item, by: undefined } : item) };
}

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const [now, setNow] = useState(Date.now);
  const [allRooms, setRooms] = useState(seededRooms);
  const [rounds, setRounds] = useState(seededRounds);
  const [allAvailability, setAvailability] = useState(seededAvailability);
  const [people, setPeople] = useState(seededPeople);
  const [circles, setCircles] = useState(seededCircles);
  const [ownProfile, setOwnProfile] = useState<Person | null>(null);
  const [loadedFor, setLoadedFor] = useState('');
  const [dismissed, setDismissed] = useState<string[]>([]);
  const remoteEnabled = isBackendConfigured && Boolean(session);
  const viewerId = session?.user.id ?? currentUser.id;
  const me = useMemo<Person>(() => ownProfile?.id === viewerId ? ownProfile : remoteEnabled ? { id: viewerId, name: '' } : currentUser, [ownProfile, remoteEnabled, viewerId]);
  const remoteHome = useQuery({ queryKey: ['home', session?.user.id], queryFn: async () => Promise.all([fetchActiveRooms(), fetchVisibleAvailability(), fetchAcceptedFriends(), fetchOwnedCircles(), fetchOwnProfile(), fetchRounds()]), enabled: remoteEnabled, staleTime: 30_000 });
  useEffect(() => {
    if (!remoteHome.data || !session) return;
    const [remoteRooms, remoteAvailability, remoteFriends, remoteCircles, remoteProfile, remoteRounds] = remoteHome.data;
    const task = setTimeout(() => { setOwnProfile(remoteProfile); setPeople(remoteFriends); setRooms(remoteRooms); setAvailability(remoteAvailability); setCircles(remoteCircles); setRounds(remoteRounds); setNow(Date.now()); setLoadedFor(session.user.id); }, 0);
    return () => clearTimeout(task);
  }, [remoteHome.data, session]);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(timer); }, []);
  useEffect(() => { void AsyncStorage.getItem(dismissedKey).then((value) => { if (value) setDismissed(JSON.parse(value) as string[]); }).catch(() => undefined); }, []);
  const dismiss = useCallback((id: string) => setDismissed((items) => {
    const next = [...items.filter((item) => item !== id), id].slice(-100);
    void AsyncStorage.setItem(dismissedKey, JSON.stringify(next));
    return next;
  }), []);

  /** Saves online first. When that fails, someone else may have been faster, so the current state is fetched either way. */
  const changeRoom = useCallback(async (id: string, remote: () => Promise<void>, change: (room: Room) => Room) => {
    try {
      if (remoteEnabled) await remote();
      setRooms((items) => items.map((room) => room.id === id ? change(room) : room));
      queryClient.setQueryData<Room | null>(['room', id], (room) => room && change(room));
    } finally {
      void queryClient.invalidateQueries({ queryKey: ['home'] });
      void queryClient.invalidateQueries({ queryKey: ['room', id] });
    }
  }, [remoteEnabled]);
  const joined = useCallback((room: Room): Room => ({ ...room, joined: true, people: [...new Set([...room.people, viewerId])], declined: room.declined.filter((id) => id !== viewerId) }), [viewerId]);
  const joinRoom = useCallback((id: string, arrivalAt?: number) => changeRoom(id, () => joinRemoteRoom(id, arrivalAt ? new Date(arrivalAt) : undefined), (room) => {
    const others = without(room.arrivalByPerson, viewerId);
    return { ...joined(room), arrivalByPerson: arrivalAt ? { ...others, [viewerId]: arrivalAt } : others };
  }), [changeRoom, joined, viewerId]);
  const declineRoom = useCallback((id: string) => changeRoom(id, () => declineRemoteRoom(id), (room) => passTurn({
    ...room, joined: false, people: room.people.filter((person) => person !== viewerId), declined: [...new Set([...room.declined, viewerId])], arrivalByPerson: without(room.arrivalByPerson, viewerId), progressByPerson: without(room.progressByPerson, viewerId),
    times: room.times.map((time) => ({ ...time, votes: time.votes.filter((vote) => vote !== viewerId) })), items: room.items.map((item) => item.by === viewerId ? { ...item, by: undefined } : item),
  }, rounds.find((round) => round.id === room.round?.id))), [changeRoom, rounds, viewerId]);
  const callOffRoom = useCallback((id: string) => changeRoom(id, () => callOffRemoteRoom(id), (room) => ({ ...room, calledOff: true })), [changeRoom]);
  const pickPlace = useCallback((id: string, place: Place) => changeRoom(id, () => pickRemotePlace(id, place), (room) => ({ ...room, placeName: undefined, onlineDetails: undefined, ...place, round: room.round && { ...room.round, hostId: viewerId } })), [changeRoom, viewerId]);
  const voteTimes = useCallback((id: string, times: number[]) => changeRoom(id, () => voteRoomTimes(id, times), (room) => ({
    ...joined(room), times: room.times.map((time) => { const votes = time.votes.filter((vote) => vote !== viewerId); return { ...time, votes: times.includes(time.startsAt) ? [...votes, viewerId] : votes }; }),
  })), [changeRoom, joined, viewerId]);
  const pickTime = useCallback((id: string, startsAt: number) => changeRoom(id, () => pickRoomTime(id, startsAt), (room) => withTime(room, startsAt)), [changeRoom]);
  const setProgress = useCallback((id: string, progress: Progress | null) => changeRoom(id, () => setRoomProgress(id, progress), (room) => {
    const others = without(room.progressByPerson, viewerId);
    return { ...room, progressByPerson: progress ? { ...others, [viewerId]: progress } : others };
  }), [changeRoom, viewerId]);
  const addItem = useCallback((id: string, name: string) => {
    let itemId = `item-${Date.now()}`;
    return changeRoom(id, async () => { itemId = await addRoomItem(id, name); }, (room) => ({ ...room, items: [...room.items, { id: itemId, name: name.trim() }] }));
  }, [changeRoom]);
  const bringItem = useCallback((id: string, itemId: string, bring: boolean) => changeRoom(id, () => bringRoomItem(itemId, bring), (room) => ({ ...room, items: room.items.map((item) => item.id === itemId ? { ...item, by: bring ? viewerId : undefined } : item) })), [changeRoom, viewerId]);
  const removeItem = useCallback((id: string, itemId: string) => changeRoom(id, () => removeRoomItem(itemId), (room) => ({ ...room, items: room.items.filter((item) => item.id !== itemId) })), [changeRoom]);
  const addRoom = useCallback(async (draft: RoomDraft) => {
    const id = remoteEnabled ? (await createRemoteRoom(draft)).id : `room-${Date.now()}`;
    const { audience, profileIds, times, length, ...room } = draft;
    const startsAt = Math.max(...times);
    setRooms((items) => [...items, {
      ...room, id, startsAt, endAt: startsAt + length, creatorId: viewerId, people: [viewerId], guests: [], joined: true, arrivalByPerson: {}, progressByPerson: {}, items: [], asked: audience === 'people' ? profileIds : [], onlyLink: audience === 'link', declined: [], calledOff: false,
      times: times.length > 1 ? [...times].sort((a, b) => a - b).map((time) => ({ startsAt: time, votes: [viewerId] })) : [], chatEnabled: true, participantsCanInvite: true,
    }]);
    void queryClient.invalidateQueries({ queryKey: ['home'] });
    return id;
  }, [remoteEnabled, viewerId]);
  const { refetch } = remoteHome;
  /** The database works out what follows for the meetups, so everything is loaded again. */
  const reload = useCallback(async () => {
    const { data } = await refetch();
    if (data) { setRooms(data[0]); setRounds(data[5]); }
    void queryClient.invalidateQueries({ queryKey: ['room'] });
  }, [refetch]);
  /** Without the database: what it would do with a round right after a change (migration 0022). */
  const followUp = useCallback((round: Round) => {
    const { asked, next } = askNow(round, viewerId, Date.now());
    if (asked) setRooms((items) => [...items, asked]);
    setRounds((items) => items.some((item) => item.id === next.id) ? items.map((item) => item.id === next.id ? next : item) : [...items, next]);
  }, [viewerId]);
  const openMeetup = useCallback((id: string) => allRooms.find((room) => room.round?.id === id && !room.calledOff && room.startsAt > Date.now()), [allRooms]);
  const saveRound = useCallback(async ({ id, startsAt, profileIds, ...draft }: RoundDraft) => {
    if (remoteEnabled) { const saved = await saveRemoteRound({ id, startsAt, profileIds, ...draft }); await reload(); return saved; }
    const old = rounds.find((round) => round.id === id);
    const known = old?.members ?? [{ ...me, joined: true }];
    const members = [...known.filter((member) => member.id === me.id || profileIds.includes(member.id)), ...people.filter((person) => profileIds.includes(person.id) && !known.some((member) => member.id === person.id)).map((person) => ({ ...person, joined: false }))];
    const round: Round = { ...draft, id: old?.id ?? `round-${Date.now()}`, creatorId: me.id, members, regularAt: startsAt, nextAt: old?.regularAt === startsAt ? old.nextAt : startsAt, history: old?.history ?? [] };
    followUp(round);
    return round.id;
  }, [followUp, me, people, reload, remoteEnabled, rounds]);
  const dropRound = useCallback(async (id: string, remote: (id: string) => Promise<void>) => {
    if (remoteEnabled) { await remote(id); await reload(); return; }
    setRounds((items) => items.filter((round) => round.id !== id));
    setRooms((items) => remote === endRemoteRound ? items.map((room) => room.round?.id === id ? { ...room, round: undefined } : room) : items.filter((room) => room.round?.id !== id));
  }, [reload, remoteEnabled]);
  const leaveRound = useCallback((id: string) => dropRound(id, leaveRemoteRound), [dropRound]);
  const endRound = useCallback((id: string) => dropRound(id, endRemoteRound), [dropRound]);
  const moveRound = useCallback(async (id: string, startsAt: number) => {
    if (remoteEnabled) { await moveRemoteRound(id, startsAt); await reload(); return; }
    const open = openMeetup(id);
    const round = rounds.find((item) => item.id === id);
    if (open) setRooms((items) => items.map((room) => room === open ? { ...room, startsAt, endAt: startsAt + room.endAt - room.startsAt, joined: true, people: [viewerId], declined: [], arrivalByPerson: {} } : room));
    else if (round) followUp({ ...round, nextAt: startsAt });
  }, [followUp, openMeetup, reload, remoteEnabled, rounds, viewerId]);
  const skipRound = useCallback(async (id: string) => {
    if (remoteEnabled) { await skipRemoteRound(id); await reload(); return; }
    const open = openMeetup(id);
    if (open) setRooms((items) => items.map((room) => room === open && room.round ? { ...room, calledOff: true, round: { ...room.round, answerBy: undefined } } : room));
    else setRounds((items) => items.map((round) => { const next = weeksLater(round.regularAt, round.weeks); return round.id === id ? { ...round, regularAt: next, nextAt: next, history: [...round.history, { startsAt: round.nextAt, coming: 0, calledOff: true }] } : round; }));
  }, [openMeetup, reload, remoteEnabled]);
  const saveCircle = useCallback(async (circle: Circle) => {
    if (circle.id) {
      if (remoteEnabled) await updateRemoteCircle(circle);
      setCircles((items) => items.map((item) => item.id === circle.id ? circle : item));
      return;
    }
    const saved = remoteEnabled ? await createRemoteCircle(circle.name, circle.memberIds) : { ...circle, id: `circle-${Date.now()}` };
    setCircles((items) => [...items, saved]);
  }, [remoteEnabled]);
  const deleteCircle = useCallback(async (id: string) => {
    if (remoteEnabled) await deleteRemoteCircle(id);
    setCircles((items) => items.filter((item) => item.id !== id));
  }, [remoteEnabled]);
  const dropPerson = useCallback(async (id: string, remote: (id: string) => Promise<void>) => {
    if (remoteEnabled) { await remote(id); await queryClient.invalidateQueries(); return; }
    setPeople((items) => items.filter((item) => item.id !== id));
    setCircles((items) => items.map((circle) => ({ ...circle, memberIds: circle.memberIds.filter((member) => member !== id) })));
    setRooms((items) => items.filter((room) => room.creatorId !== id));
    setRounds((items) => items.filter((round) => round.creatorId !== id).map((round) => ({ ...round, members: round.members.filter((member) => member.id !== id) })));
    setAvailability((items) => items.filter((item) => item.personId !== id));
  }, [remoteEnabled]);
  const removeFriend = useCallback((id: string) => dropPerson(id, removeRemoteFriend), [dropPerson]);
  const blockPerson = useCallback((id: string) => dropPerson(id, blockRemotePerson), [dropPerson]);
  const addFriendByHandle = useCallback((handle: string) => {
    const normalized = handle.trim().toLowerCase();
    if (normalized === currentUser.id) return true;
    const person = seededPeople.find((item) => item.id === normalized);
    if (!person) return false;
    setPeople((items) => items.some((item) => item.id === person.id) ? items : [...items, person]);
    return true;
  }, []);
  const publishAvailability = useCallback(async ({ expiresAt, note, audience, profileIds }: FreeDraft) => {
    if (remoteEnabled) await publishRemoteAvailability({ expiresAt: new Date(expiresAt), note, audience, profileIds });
    setAvailability((items) => [{ id: `free-${Date.now()}`, personId: viewerId, expiresAt, note, audience, audienceIds: profileIds }, ...items.filter((item) => item.personId !== viewerId)]);
    void queryClient.invalidateQueries({ queryKey: ['home'] });
  }, [remoteEnabled, viewerId]);
  const clearAvailability = useCallback(async () => {
    if (remoteEnabled) await clearRemoteAvailability();
    setAvailability((items) => items.filter((item) => item.personId !== viewerId));
    void queryClient.invalidateQueries({ queryKey: ['home'] });
  }, [remoteEnabled, viewerId]);
  const updateProfile = useCallback(async (name: string, figure?: string) => {
    setOwnProfile(remoteEnabled ? await saveOwnProfile(name, figure) : { id: currentUser.id, name: name.trim(), figure });
    if (remoteEnabled) await queryClient.invalidateQueries({ queryKey: ['home'] });
  }, [remoteEnabled]);

  const remoteReady = remoteEnabled && loadedFor === viewerId;
  const visible = !remoteEnabled || remoteReady;
  useEffect(() => {
    if (!remoteReady) return;
    return followNews((kind) => { for (const key of kind === 'messages' ? ['room-messages'] : ['home', 'room', 'friend-requests']) void queryClient.invalidateQueries({ queryKey: [key] }); });
  }, [remoteReady]);
  const rooms = useMemo(() => allRooms.filter((room) => room.endAt > now).sort((a, b) => a.startsAt - b.startsAt), [allRooms, now]);
  const roomArchive = useMemo(() => allRooms.filter((room) => isRoomInArchive(room.endAt, now, roomArchivePolicy.durationHours)), [allRooms, now]);
  const availability = useMemo(() => allAvailability.filter((item) => item.expiresAt > now), [allAvailability, now]);
  const value: DemoContextValue = {
    me, needsName: remoteReady && !ownProfile, now, dismissed, dismiss,
    people: visible ? people : [], circles: visible ? circles : [], rooms: visible ? rooms : [], roomArchive: visible ? roomArchive : [], rounds: visible ? rounds : [], availability: visible ? availability : [],
    remoteActive: remoteReady, remoteLoading: remoteEnabled && !remoteReady && !remoteHome.isError, remoteError: remoteEnabled && remoteHome.isError, retryHome: remoteHome.refetch,
    joinRoom, declineRoom, callOffRoom, addRoom, saveRound, leaveRound, endRound, moveRound, skipRound, pickPlace, voteTimes, pickTime, setProgress, addItem, bringItem, removeItem, saveCircle, deleteCircle, removeFriend, blockPerson, addFriendByHandle, publishAvailability, clearAvailability, updateProfile,
  };
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo() {
  const value = useContext(DemoContext);
  if (!value) throw new Error('useDemo must be used inside DemoProvider');
  return value;
}
