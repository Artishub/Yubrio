import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Face } from '@/components/figure';
import { LineInput } from '@/components/line-input';
import { Land, PageFill, Rise, Swap, useClosePage, useGoTo } from '@/components/motion';
import { PushOffer } from '@/components/notifications-sheet';
import { PeoplePicker } from '@/components/people-picker';
import { PersonDetails } from '@/components/person-sheet';
import { Ring, RingTime } from '@/components/ring';
import { ChatMessages } from '@/components/room-chat';
import { maxItems, RoomItems } from '@/components/room-items';
import { RoomLink, shareRoomLink } from '@/components/room-link';
import { SetTime, Times } from '@/components/room-times';
import { Sheet, Sheets } from '@/components/sheet';
import { TimeDial } from '@/components/time-dial';
import { BigText, Button, ButtonPair, Colored, ErrorText, Field, Footer, LoadingPage, Panel, Question, Row, success, tap, TopBar, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { activityColors, maxWidth, openPage, radius, spacing, useColors } from '@/design/tokens';
import { roomMessages as demoMessages } from '@/data/demo';
import { addToCalendar } from '@/lib/calendar';
import { queryClient } from '@/lib/query/client';
import { fetchRoomById, fetchRoomMessages, inviteFriendsToRoom, removeRoomGuest, sendRoomMessage } from '@/lib/backend/repositories';
import { canInviteToRoom, canSetOut, filterInvitableFriendIds, nextQuarter, openTimes, parseLink } from '@/lib/validation/rules';
import { useDemo } from '@/stores/demo-store';
import { Guest, Message, Person, Progress, Room } from '@/types';
import { clashText } from '@/utils/clash';
import { displayName, displayTitle, nameList } from '@/utils/names';
import { askedOn, rhythm, roundNews, roundQuestion } from '@/utils/rounds';
import { answerSeats, arrivalSeats, comingGuests, creatorName, isSettled, otherMembers, silentPeople } from '@/utils/seats';
import { clock, countdown, day, onDay, rangeLabel } from '@/utils/when';

export default function RoomScreen() {
  const router = useRouter();
  const { id, joined, sent, chat } = useLocalSearchParams<{ id: string; joined?: string; sent?: string; chat?: string }>();
  const { me, rooms, roomArchive, remoteActive, remoteLoading } = useDemo();
  const remote = useQuery({ queryKey: ['room', id], queryFn: () => fetchRoomById(id, me.id), enabled: remoteActive, staleTime: 15_000 });
  const room = remote.data ?? [...rooms, ...roomArchive].find((item) => item.id === id);
  const back = () => router.canGoBack() ? router.back() : router.replace('/');
  if (room) return <RoomPage room={room} arrived={sent === 'link' || sent === 'friends' ? sent : joined === '1' ? 'joined' : undefined} chatOpen={chat === '1'} />;
  if (remoteLoading || remote.isLoading) return <LoadingPage />;
  if (remote.isError) return <Question title={copy.room.failedTitle} onClose={back} footer={<Button label={copy.again} onPress={() => void remote.refetch()} />} />;
  return <Question title={copy.room.goneTitle} hint={copy.room.goneText} onClose={back} footer={<Button label={copy.room.toHome} onPress={() => router.replace('/')} />} />;
}

type Panels = { name: 'who' | 'chat' | 'late' | 'items' | 'time' | 'bring' | 'link' | 'leave' | 'place' } | { name: 'person'; person: Person; message?: Message };

/** In the color of its activity from the first question to the end. Only a meetup that is off loses it. */
function RoomPage({ room, arrived, chatOpen }: { room: Room; arrived?: 'joined' | 'link' | 'friends'; chatOpen: boolean }) {
  const router = useRouter();
  const goTo = useGoTo();
  const still = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const standard = useColors();
  const { me, people, rooms, rounds, now, remoteActive, joinRoom, declineRoom, callOffRoom, voteTimes, pickTime, setProgress, addItem } = useDemo();
  const canChat = room.chatEnabled && (room.joined || (room.endAt <= now && remoteActive));
  const [panel, setPanel] = useState<Panels | null>(chatOpen && canChat ? { name: 'chat' } : null);
  /** What just happened, for the jump once it is settled and the one question about notifications. */
  const [moment, setMoment] = useState(arrived);
  const [saidYesBefore] = useState(arrived === 'joined');
  /** Times tapped but not saved yet. */
  const [tapped, setTapped] = useState<number[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const over = room.endAt <= now;
  const mine = room.creatorId === me.id;
  const round = rounds.find((item) => item.id === room.round?.id);
  const off = room.calledOff;
  const declined = !room.joined && room.declined.includes(me.id);
  const others = otherMembers(room, people, me);
  const coming = comingGuests(room);
  const guestsAndMembers = [...others, ...coming];
  const names = guestsAndMembers.map((person) => displayName(person.name));
  const asked = silentPeople(room, people, me, round).map((person) => displayName(person.name));
  const [notice, setNotice] = useState(arrived !== 'friends' ? '' : asked.length ? copy.create.sentTo(nameList(asked), asked.length > 1) : copy.create.sentToEveryone);
  const [written, setWritten] = useState<Message[]>([]);
  // Coming back to this page later must not celebrate again.
  useEffect(() => { if (arrived || chatOpen) router.setParams({ joined: undefined, sent: undefined, chat: undefined }); }, [arrived, chatOpen, router]);
  const chat = useQuery({ queryKey: ['room-messages', room.id], queryFn: () => fetchRoomMessages(room.id), enabled: remoteActive && canChat, staleTime: 15_000 });
  const messages = remoteActive ? chat.data ?? [] : [...(demoMessages[room.id] ?? []), ...written];
  const last = messages[messages.length - 1];
  const link = parseLink(room.onlineDetails ?? room.placeName ?? '');
  const place = room.placeName ?? room.onlineDetails;
  const arrival = room.arrivalByPerson[me.id];
  const times = over ? [] : openTimes(room, now);
  const voting = times.length > 0;
  const saved = times.filter((time) => time.votes.includes(me.id)).map((time) => time.startsAt);
  const chosen = (tapped ?? saved).filter((time) => times.some((item) => item.startsAt === time));
  const changed = chosen.length !== saved.length || chosen.some((time) => !saved.includes(time));
  const progress = room.progressByPerson[me.id];
  const going = room.joined && !off && canSetOut(room, now);
  /** Whoever has just said yes sees the ring close first, and only then who has set out. */
  const travelling = going && !moment;
  const running = !voting && !over && room.startsAt <= now;
  const settled = over || isSettled(room);
  const missing = room.items.filter((item) => !item.by).length;
  /** Nobody was asked in the app, so only the link brings people in. */
  const onlyLink = mine && !room.round && remoteActive && !over && !off && (!people.length || room.onlyLink) && !names.length;
  /** Whoever asked picks the place, also later. In a round without a fixed place it is someone else each time, and the creator may step in. */
  const host = over || off || !round ? undefined : round.members.find((member) => member.id === room.round?.hostId);
  const picks = !over && !off && (host?.id === me.id || mine);

  const run = async (action: () => Promise<unknown>, done?: () => void) => {
    setBusy(true); setFailed(false);
    try { await action(); done?.(); } catch { setFailed(true); } finally { setBusy(false); }
  };
  const open = (next: Panels | null) => { setFailed(false); setNotice(''); setPanel(next); };
  const close = () => open(null);
  const come = (arrivalAt?: number) => void run(() => joinRoom(room.id, arrivalAt), close);
  const creator = creatorName(room, people);
  const answer = () => voting
    ? void run(() => voteTimes(room.id, chosen), () => { setTapped(null); setNotice(room.joined ? copy.room.voted : copy.room.votedText(creator)); if (!room.joined) setMoment('joined'); })
    : void run(() => joinRoom(room.id), () => setMoment('joined'));
  const send = async (body: string) => {
    if (!remoteActive) { setWritten((items) => [...items, { id: `${Date.now()}`, author: me, body }]); return; }
    await sendRoomMessage(room.id, body);
    await queryClient.invalidateQueries({ queryKey: ['room-messages', room.id] });
  };
  const shareLink = () => void run(async () => setNotice(await shareRoomLink(room.id)));
  const whoIsIn = !names.length ? room.joined ? copy.room.onlyYou : copy.room.nobody
    : room.joined ? names.length === 1 ? copy.room.youAndOne(names[0]) : copy.room.youAnd(nameList(names)) : copy.room.others(nameList(names), names.length > 1);
  const progressOf = (id: string) => coming.find((guest) => guest.id === id)?.progress ?? room.progressByPerson[id];
  const at = (wanted: Progress) => [me, ...guestsAndMembers].filter((person) => progressOf(person.id) === wanted).map((person) => person.id === me.id ? copy.you : displayName(person.name));
  const arrivals = travelling ? [at('there').length ? copy.room.arrived(nameList(at('there'))) : '', at('on_the_way').length ? copy.room.moving(nameList(at('on_the_way'))) : ''].filter(Boolean) : [];

  const color = activityColors[room.activity];
  const onClose = useClosePage(off ? standard.page : color);
  const title = displayTitle(room.title);
  const plain = title.replace(/[?!.…\s]+$/, '');
  const hero = off ? round ? copy.round.offTitle : copy.room.offTitle : over ? copy.room.over : round && !settled ? roundQuestion(room, round, now) : !room.joined ? `${plain}?` : !settled ? plain : running ? copy.room.running : travelling && room.startsAt - now < 60 * 60 * 1000 ? copy.room.soon : copy.room.isSet(day(room.startsAt, now));
  /** You were in before the last yes came, so the page already had a headline of its own. */
  const [inBefore] = useState(room.joined && !(saidYesBefore && settled));
  /** The ring closes first. Then everyone jumps and the headline changes. */
  const celebrating = Boolean(moment && settled && !over);
  const [party, setParty] = useState(false);
  const waiting = celebrating && !party && !still;
  const label = (settled && !(waiting && inBefore)) || round || off ? title : mine ? copy.room.yours : copy.home.asks(creator);
  useEffect(() => {
    if (!celebrating) return;
    const timer = setTimeout(() => { setParty(true); setNotice(''); success(); }, still ? 0 : saidYesBefore ? 1200 : 780);
    return () => clearTimeout(timer);
  }, [celebrating, saidYesBefore, still]);
  const headline = waiting ? round ? roundQuestion(room, round, now) : inBefore ? plain : `${plain}?` : hero;
  const size = Math.round(Math.max(232, Math.min(332, width - 58, height * 0.4)));
  const yes = <Button key="in" label={busy ? copy.busy : voting ? copy.room.suits : copy.home.join} disabled={busy || (voting && !chosen.length)} onPress={answer} />;
  const again = people.filter((person) => room.people.includes(person.id)).map((person) => person.id);
  const footer = off ? null
    : over ? room.joined && !room.round && again.length ? <Button kind="quiet" label={copy.round.again} onPress={() => goTo(color, { pathname: '/new', params: { regular: '1', with: again.join(), what: room.activity === 'custom' ? room.title : room.activity } })} /> : null
    : !room.joined ? declined ? yes : <>{yes}<Button key="not" kind="plain" label={copy.home.decline} disabled={busy} onPress={() => void run(() => declineRoom(room.id), onClose)} /></>
    : voting && changed ? <Button label={busy ? copy.busy : copy.room.changeTimes} disabled={busy || !chosen.length} onPress={answer} />
    : voting && mine && names.length ? <Button label={copy.room.setTime} onPress={() => open({ name: 'time' })} />
    : onlyLink ? <Button label={busy ? copy.busy : copy.room.link} disabled={busy} onPress={shareLink} />
    : going && names.length ? progress ? <>{progress === 'there' ? null : <Button label={busy ? copy.busy : copy.room.arrive} disabled={busy} onPress={() => void run(() => setProgress(room.id, 'there'))} />}<Button kind="plain" label={progress === 'there' ? copy.room.notThere : copy.room.notGone} disabled={busy} onPress={() => void run(() => setProgress(room.id, progress === 'there' ? 'on_the_way' : null))} /></> : <Button label={busy ? copy.busy : copy.room.go} disabled={busy} onPress={() => void run(() => setProgress(room.id, 'on_the_way'), () => setMoment(undefined))} />
    : null;
  const colors = off ? standard : openPage(color);
  const seats = answerSeats(room, people, me, round);
  const clash = over || off || declined ? '' : clashText({ rooms, rounds, me: me.id, times: voting ? chosen : room.joined ? [] : [room.startsAt], length: room.endAt - room.startsAt, room });
  const whoOrNext = off && round ? copy.round.nextTime(`${day(round.nextAt, now)} ${clock(round.nextAt)}`) : off ? mine ? copy.room.youCalledOff : copy.room.calledOff(creator) : whoIsIn;
  const who = <YText kind="strong" center selectable={Boolean(notice)} accessibilityLiveRegion="polite" color={notice ? colors.link : undefined}>{notice || whoOrNext}</YText>;
  return <Colored page colors={colors}><View style={[styles.flex, { paddingTop: insets.top }]}>
    <PageFill color={colors.page} />
    <Rise><TopBar label={label} color={colors.main} onClose={onClose} /></Rise>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.page}>
      <Rise order={1}><Swap text={headline}>{(text) => <BigText letters={Math.min(width, maxWidth) / 29}>{text}</BigText>}</Swap></Rise>
      {voting ? <View style={styles.times}><YText kind="strong">{copy.room.times}</YText><Times times={times} all={guestsAndMembers.length + (room.joined || chosen.length ? 1 : 0)} chosen={chosen} onChange={setTapped} /></View>
      : <Pressable accessibilityRole="button" accessibilityLabel={`${rangeLabel(room, now)}. ${off ? copy.room.off : whoIsIn}`} accessibilityHint={copy.room.who} disabled={!names.length} onPress={() => { tap(); open({ name: 'who' }); }} style={({ pressed }) => [styles.ring, pressed && styles.pressed]}>
        <Land>{(flies) => <Ring key={travelling ? 'arrivals' : 'answers'} seats={travelling ? arrivalSeats(room, people, me) : off ? seats.map((seat) => ({ ...seat, filled: false, faded: true })) : seats} size={size} entering={!flies} closing={saidYesBefore} party={party}>
          <RingTime size={size} time={clock(running ? room.endAt : room.startsAt)} activity={settled || off ? undefined : room.activity} above={running ? copy.time.runningUntil : undefined} below={over || off || running || !settled ? undefined : countdown(room.startsAt, now)} />
        </Ring>}</Land>
      </Pressable>}
      <Rise order={4} style={styles.lines}>
        {arrivals.length ? arrivals.map((line) => <YText key={line} kind="strong" center accessibilityLiveRegion="polite">{line}</YText>) : voting && names.length ? <Pressable accessibilityRole="button" accessibilityHint={copy.room.who} onPress={() => { tap(); open({ name: 'who' }); }} style={styles.whoButton}>{who}</Pressable> : who}
        {declined && !over && !off && !notice ? <YText center>{copy.room.declined}</YText> : null}
        {room.round && !settled && !off ? <YText center>{`${roundNews(room, now)}.`}</YText> : asked.length && !over && !off && !notice ? <YText center>{copy.room.asked(nameList(asked), asked.length > 1)}</YText> : null}
        {off && round ? <YText center>{copy.home.question(onDay(askedOn(round), now))}</YText> : null}
        {voting || off ? null : <YText center>{rangeLabel(room, now)}</YText>}
        {place && !link && !off ? <YText center selectable>{place}</YText> : null}
        {host && !place ? <YText center>{host.id === me.id ? copy.round.yourTurn : copy.round.turn(displayName(host.name))}</YText> : null}
      </Rise>
      {link && !off ? <Button kind="quiet" label={copy.room.openLink} onPress={() => void Linking.openURL(link)} /> : null}
      {host?.id === me.id && !place && room.joined ? <Button kind="quiet" label={copy.round.pick} onPress={() => open({ name: 'place' })} /> : null}
      {onlyLink ? <YText center>{copy.create.sentAlone}</YText> : null}
      {moment && remoteActive && people.length ? <PushOffer text={moment === 'joined' ? copy.push.offerChanges : asked.length ? copy.push.offerAnswer(nameList(asked), asked.length > 1) : copy.push.offerAnyone} /> : null}
      {canChat || room.joined || round ? <Rise order={6}><Panel>
        {canChat ? <Row first title={copy.room.chat} detail={last ? `${last.author.id === me.id ? copy.you : displayName(last.author.name)}: ${last.body}` : copy.room.chatEmpty} onPress={() => open({ name: 'chat' })} /> : null}
        {round ? <Row first={!canChat} title={displayTitle(round.title)} detail={rhythm(round.regularAt, round.weeks)} onPress={() => goTo(color, { pathname: '/round/[id]', params: { id: round.id } })} /> : null}
        {picks && (place || host?.id !== me.id) ? <Row title={place ? copy.round.repick : round ? copy.round.pick : copy.room.addPlace} onPress={() => open({ name: 'place' })} /> : null}
        {room.joined && !over && !off ? <>
          {settled ? <Row first={!canChat && !round} title={copy.room.calendar} onPress={() => void addToCalendar(room).catch(() => setNotice(copy.room.calendarFailed))} /> : null}
          {!voting && room.locationMode !== 'online' ? <Row first={!canChat && !round && !settled} title={copy.room.items} detail={!room.items.length ? copy.room.itemsNone : missing ? copy.room.itemsMissing(missing) : copy.room.itemsDone} onPress={() => open({ name: 'items' })} /> : null}
          {!voting && progress !== 'there' ? <Row title={copy.room.late} detail={arrival ? copy.room.lateSet(clock(arrival)) : undefined} onPress={() => open({ name: 'late' })} /> : null}
          {canInviteToRoom(room.creatorId ?? '', me.id, room.participantsCanInvite) && people.length ? <Row title={copy.room.bring} onPress={() => open({ name: 'bring' })} /> : null}
          {mine && remoteActive && !onlyLink ? <Row title={copy.room.link} onPress={() => open({ name: 'link' })} /> : null}
          <Row title={mine && !round ? copy.room.callOff : copy.room.leave} onPress={() => open({ name: 'leave' })} />
        </> : null}
      </Panel></Rise> : null}
    </ScrollView>
    {footer || (failed && !panel) ? <Rise order={5}><Footer><ErrorText>{failed && !panel ? copy.failed : ''}</ErrorText>{clash ? <YText center accessibilityLiveRegion="polite">{clash}</YText> : null}{footer}</Footer></Rise> : null}

    <Sheets open={panel}>{(panel) => <>
      {panel.name === 'who' ? <Sheet onClose={close}><Who room={room} others={others} onOpen={(person) => open({ name: 'person', person })} /></Sheet> : null}
      {panel.name === 'person' ? <Sheet onClose={close}><PersonDetails person={panel.person} message={panel.message} onClose={close} /></Sheet> : null}
      {panel.name === 'chat' ? <Sheet onClose={close} startAtEnd footer={over ? undefined : <LineInput label={copy.room.write} action={copy.room.send} icon="send" maxLength={1000} onSend={send} />}><ChatMessages messages={messages} loading={chat.isLoading} failed={chat.isError} onOpen={(message) => open({ name: 'person', person: message.author, message: remoteActive ? message : undefined })} /></Sheet> : null}
      {panel.name === 'late' ? <Sheet onClose={close}><Late room={room} arrival={arrival} busy={busy} onChoose={come} /><ErrorText>{failed ? copy.failed : ''}</ErrorText></Sheet> : null}
      {panel.name === 'items' ? <Sheet onClose={close} footer={room.items.length < maxItems ? <LineInput label={copy.room.itemNew} action={copy.room.itemAdd} icon="plus" maxLength={40} onSend={(name) => addItem(room.id, name)} /> : undefined}><RoomItems room={room} others={guestsAndMembers} /></Sheet> : null}
      {panel.name === 'time' && voting ? <Sheet onClose={close}><SetTime times={times} others={guestsAndMembers} busy={busy} failed={failed} onSet={(startsAt) => void run(() => pickTime(room.id, startsAt), () => { close(); setMoment('joined'); })} /></Sheet> : null}
      {panel.name === 'bring' ? <Bring room={room} onClose={close} onDone={(text) => { close(); setNotice(text); }} /> : null}
      {panel.name === 'link' ? <Sheet onClose={close}><RoomLink roomId={room.id} /></Sheet> : null}
      {panel.name === 'place' ? <PickPlace room={room} onClose={close} /> : null}
      {panel.name === 'leave' && mine && !round ? <Sheet onClose={close}>
        <YText kind="title">{names.length ? copy.room.callOffTitle : copy.room.callOff}</YText><YText>{copy.room.callOffText}</YText>
        {coming.length ? <YText>{copy.room.callOffGuests(nameList(coming.map((guest) => displayName(guest.name))), coming.length > 1)}</YText> : null}
        <View style={styles.choices}>
          <Button label={busy ? copy.busy : copy.room.callOffAll} disabled={busy} onPress={() => void run(() => callOffRoom(room.id), close)} />
          {names.length ? <Button kind="quiet" label={copy.room.onlyMe} disabled={busy} onPress={() => void run(() => declineRoom(room.id), close)} /> : null}
          <Button kind="plain" label={copy.cancel} disabled={busy} onPress={close} />
        </View><ErrorText>{failed ? copy.failed : ''}</ErrorText>
      </Sheet> : panel.name === 'leave' ? <Sheet onClose={close}><YText kind="title">{copy.room.leave}</YText><YText>{copy.room.leaveQuestion}</YText><ButtonPair>{[<Button key="yes" label={busy ? copy.busy : copy.room.leave} disabled={busy} onPress={() => void run(() => declineRoom(room.id), close)} />, <Button key="no" kind="quiet" label={copy.cancel} disabled={busy} onPress={close} />]}</ButtonPair><ErrorText>{failed ? copy.failed : ''}</ErrorText></Sheet> : null}
    </>}</Sheets>
  </View></Colored>;
}

const progressText = { on_the_way: copy.room.isOnTheWay, there: copy.room.isThere };

function Who({ room, others, onOpen }: { room: Room; others: Person[]; onOpen: (person: Person) => void }) {
  const { me, people, rounds, now } = useDemo();
  const [asking, setAsking] = useState('');
  const [failed, setFailed] = useState(false);
  const detail = (id: string) => room.progressByPerson[id] ? progressText[room.progressByPerson[id]] : room.arrivalByPerson[id] ? copy.room.coming(clock(room.arrivalByPerson[id])) : id === room.creatorId ? copy.room.creator : copy.room.isIn;
  const order: Guest['answer'][] = ['in', 'later', 'no'];
  const known = [...people, ...(rounds.find((round) => round.id === room.round?.id)?.members ?? []).filter((member) => !people.some((person) => person.id === member.id))];
  const cannot = known.filter((person) => person.id !== me.id && room.declined.includes(person.id));
  const canRemove = room.creatorId === me.id && room.endAt > now;
  const remove = async (id: string) => {
    if (asking !== id) { setAsking(id); return; }
    setFailed(false);
    try { await removeRoomGuest(id); await queryClient.invalidateQueries({ queryKey: ['room', room.id] }); void queryClient.invalidateQueries({ queryKey: ['home'] }); } catch { setFailed(true); } finally { setAsking(''); }
  };
  return <>
    <YText kind="title">{copy.room.who}</YText>
    <View>
      {[...others, ...cannot].map((person, index) => <Row key={person.id} first={!index} before={<Face person={person} size={48} />} title={displayName(person.name)} detail={cannot.includes(person) ? copy.room.cannot : detail(person.id)} onPress={() => onOpen(person)} />)}
      {[...room.guests].sort((a, b) => order.indexOf(a.answer) - order.indexOf(b.answer)).map((guest) => { const label = asking === guest.id ? copy.room.removeGuestConfirm : copy.room.removeGuest; return <View key={guest.id} style={styles.guest}><Face person={guest} size={48} /><View style={styles.flex}><YText kind="strong">{guest.name}</YText><YText kind="small">{guest.progress && guest.answer !== 'no' ? progressText[guest.progress] : copy.room.guest[guest.answer]}</YText></View>{canRemove ? <Button small kind="quiet" label={label} accessibilityLabel={`${label} ${guest.name}`} onPress={() => void remove(guest.id)} /> : null}</View>; })}
    </View>
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </>;
}

/** Soon after now or after the start, whichever is later, or at any time until the end. */
function Late({ room, arrival, busy, onChoose }: { room: Room; arrival?: number; busy: boolean; onChoose: (arrivalAt?: number) => void }) {
  const [opened] = useState(Date.now);
  const from = Math.max(opened, room.startsAt);
  const min = nextQuarter(new Date(from));
  const max = room.endAt;
  const [time, setTime] = useState(arrival && arrival >= min && arrival <= max ? arrival : min);
  const [exact, setExact] = useState(false);
  const started = room.startsAt <= opened;
  return <>
    <YText kind="title">{copy.room.lateTitle}</YText>
    {exact ? <><TimeDial label={copy.create.time} value={time} min={min} max={max} onChange={setTime} /><Button label={copy.room.lateAt(clock(time))} disabled={busy} onPress={() => onChoose(time)} /></> : <View style={styles.choices}>
      {[30, 60].map((minutes) => { const at = from + minutes * 60000; return at < room.endAt ? <Button key={minutes} label={started ? minutes === 30 ? copy.room.inHalfHour : copy.room.inAnHour : copy.room.lateAt(clock(at))} disabled={busy} onPress={() => onChoose(at)} /> : null; })}
      {max > min ? <Button kind="quiet" label={copy.room.lateOther} onPress={() => setExact(true)} /> : null}
      {arrival ? <Button kind="plain" label={copy.room.onTime} disabled={busy} onPress={() => onChoose()} /> : null}
    </View>}
  </>;
}

function PickPlace({ room, onClose }: { room: Room; onClose: () => void }) {
  const { pickPlace } = useDemo();
  const [where, setWhere] = useState(room.placeName ?? room.onlineDetails ?? '');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const save = async () => {
    setBusy(true); setFailed(false);
    const link = parseLink(where);
    try { await pickPlace(room.id, link ? { locationMode: 'online', onlineDetails: link } : { locationMode: 'in_person', placeName: where.trim() }); onClose(); } catch { setFailed(true); setBusy(false); }
  };
  return <Sheet onClose={onClose} footer={<Button label={busy ? copy.busy : copy.round.pickSave} disabled={busy || !where.trim()} onPress={() => void save()} />}>
    <YText kind="title">{copy.round.pickTitle}</YText>
    <Field accessibilityLabel={copy.round.pickField} value={where} onChangeText={setWhere} maxLength={200} placeholder={copy.round.pickField} />
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </Sheet>;
}

function Bring({ room, onClose, onDone }: { room: Room; onClose: () => void; onDone: (notice: string) => void }) {
  const { me, people, remoteActive } = useDemo();
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const ids = filterInvitableFriendIds(people.map((person) => person.id), me.id, room.people, room.asked);
  const friends = people.filter((person) => ids.includes(person.id));
  const send = async () => {
    setBusy(true); setFailed(false);
    const names = friends.filter((person) => chosen.includes(person.id)).map((person) => displayName(person.name));
    try { if (remoteActive) await inviteFriendsToRoom(room.id, chosen); onDone(copy.room.brought(nameList(names), names.length > 1)); } catch { setFailed(true); setBusy(false); }
  };
  return <Sheet onClose={onClose} footer={friends.length ? <Button label={busy ? copy.busy : copy.room.bringSend} disabled={busy || !chosen.length} onPress={() => void send()} /> : undefined}>
    <YText kind="title">{copy.room.bringTitle}</YText>
    {friends.length ? <PeoplePicker people={friends} selected={chosen} onChange={setChosen} /> : <YText>{copy.room.bringNobody}</YText>}
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </Sheet>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { width: '100%', maxWidth, alignSelf: 'center', paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.xl },
  ring: { alignSelf: 'center', borderRadius: radius.round }, pressed: { transform: [{ scale: 0.98 }] },
  times: { gap: spacing.md }, lines: { gap: spacing.xs }, whoButton: { minHeight: 44, justifyContent: 'center' },
  guest: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, minHeight: 72 }, choices: { gap: spacing.md },
});
