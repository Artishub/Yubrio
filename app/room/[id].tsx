import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Celebration } from '@/components/celebration';
import { Face, Faces } from '@/components/figure';
import { ActivityIcon } from '@/components/icons';
import { Otter } from '@/components/otter';
import { PeoplePicker } from '@/components/people-picker';
import { PersonDetails } from '@/components/person-sheet';
import { otherMembers } from '@/components/plan-card';
import { LineInput } from '@/components/line-input';
import { ChatMessages } from '@/components/room-chat';
import { maxItems, RoomItems } from '@/components/room-items';
import { RoomLink } from '@/components/room-link';
import { SetTime, Times } from '@/components/room-times';
import { Sheet } from '@/components/sheet';
import { TimeSlider } from '@/components/time-slider';
import { Button, ButtonPair, ErrorText, IconButton, LoadingPage, Question, Row, tap, YText } from '@/components/ui';
import { Way } from '@/components/way';
import { copy } from '@/design/copy';
import { activityColors, fixed, maxWidth, radius, spacing, useColors, useDark } from '@/design/tokens';
import { roomMessages as demoMessages } from '@/data/demo';
import { queryClient } from '@/lib/query/client';
import { subscribeToRoom } from '@/lib/supabase/realtime';
import { fetchRoomById, fetchRoomMessages, inviteFriendsToRoom, removeRoomGuest, sendRoomMessage } from '@/lib/supabase/repositories';
import { canInviteToRoom, canSetOut, filterInvitableFriendIds, nextHalfHour, openTimes, parseLink } from '@/lib/validation/rules';
import { useDemo } from '@/stores/demo-store';
import { Guest, Message, Person, Room } from '@/types';
import { displayName, displayTitle, nameList } from '@/utils/names';
import { clock, inSentence, rangeLabel } from '@/utils/when';

export default function RoomScreen() {
  const router = useRouter();
  const { id, joined } = useLocalSearchParams<{ id: string; joined?: string }>();
  const { me, rooms, roomArchive, remoteActive, remoteLoading } = useDemo();
  const remote = useQuery({ queryKey: ['room', id], queryFn: () => fetchRoomById(id, me.id), enabled: remoteActive, staleTime: 15_000 });
  const room = remote.data ?? [...rooms, ...roomArchive].find((item) => item.id === id);
  const back = () => router.canGoBack() ? router.back() : router.replace('/');
  if (room) return <RoomPage room={room} justJoined={joined === '1'} onBack={back} />;
  if (remoteLoading || remote.isLoading) return <LoadingPage text={copy.room.loading} />;
  const picture = <View style={styles.picture}><Otter pose="think" size={200} /></View>;
  if (remote.isError) return <Question title={copy.room.failedTitle} onBack={back} footer={<Button label={copy.again} onPress={() => void remote.refetch()} />}>{picture}</Question>;
  return <Question title={copy.room.goneTitle} hint={copy.room.goneText} onBack={back} footer={<Button label={copy.room.toHome} onPress={() => router.replace('/')} />}>{picture}</Question>;
}

type Panel = { name: 'who' | 'chat' | 'late' | 'items' | 'time' | 'bring' | 'link' | 'leave' } | { name: 'person'; person: Person; message?: Message };

function RoomPage({ room, justJoined, onBack }: { room: Room; justJoined: boolean; onBack: () => void }) {
  const router = useRouter();
  const colors = useColors();
  const dark = useDark();
  const insets = useSafeAreaInsets();
  const { me, people, now, remoteActive, dismissed, dismiss, joinRoom, leaveRoom, voteTimes, pickTime, setProgress, addItem } = useDemo();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [celebrating, setCelebrating] = useState<'in' | 'voted' | 'set' | null>(justJoined ? 'in' : null);
  /** Times tapped but not saved yet. */
  const [tapped, setTapped] = useState<number[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState('');
  const [written, setWritten] = useState<Message[]>([]);
  const over = room.endAt <= now;
  const mine = room.creatorId === me.id;
  const others = otherMembers(room, people, me);
  const coming = room.guests.filter((guest) => guest.answer !== 'no');
  const guestsAndMembers = [...others, ...coming];
  const names = [...others.map((person) => displayName(person.name)), ...coming.map((guest) => guest.name)];
  const canChat = room.chatEnabled && (room.joined || (over && remoteActive));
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
  const canGo = room.joined && canSetOut(room, now);
  const asked = people.filter((person) => room.asked.includes(person.id)).map((person) => displayName(person.name));
  const missing = room.items.filter((item) => !item.by).length;
  useEffect(() => {
    if (!remoteActive) return;
    return subscribeToRoom(room.id, () => { for (const key of [['home'], ['room', room.id], ['room-messages', room.id]]) void queryClient.invalidateQueries({ queryKey: key }); });
  }, [remoteActive, room.id]);

  const run = async (action: () => Promise<unknown>, done?: () => void) => {
    setBusy(true); setFailed(false);
    try { await action(); done?.(); } catch { setFailed(true); } finally { setBusy(false); }
  };
  const open = (next: Panel | null) => { setFailed(false); setNotice(''); setPanel(next); };
  const close = () => open(null);
  const come = (arrivalAt?: number) => void run(() => joinRoom(room.id, arrivalAt), close);
  const answer = () => voting
    ? void run(() => voteTimes(room.id, chosen), () => { setTapped(null); if (room.joined) setNotice(copy.room.votedTitle); else setCelebrating('voted'); })
    : void run(() => joinRoom(room.id), () => setCelebrating('in'));
  const send = async (body: string) => {
    if (!remoteActive) { setWritten((items) => [...items, { id: `${Date.now()}`, author: me, body }]); return; }
    await sendRoomMessage(room.id, body);
    await queryClient.invalidateQueries({ queryKey: ['room-messages', room.id] });
  };
  const whoIsIn = !names.length ? room.joined ? copy.room.onlyYou : copy.room.nobody
    : room.joined ? names.length === 1 ? copy.room.youAndOne(names[0]) : copy.room.youAnd(nameList(names)) : copy.room.others(nameList(names), names.length > 1);

  const creator = displayName([...people, ...others].find((person) => person.id === room.creatorId)?.name ?? '');
  const moments = { in: [copy.room.inTitle, copy.room.inText(creator)], voted: [copy.room.votedTitle, copy.room.votedText(creator)], set: [copy.room.isSet, copy.room.isSetText(inSentence(room.startsAt, now))] };
  if (celebrating) return <Celebration color={fixed.celebrate} title={moments[celebrating][0]} text={moments[celebrating][1]} offer={remoteActive ? copy.push.offerChanges : undefined} footer={<Button kind="white" label={copy.next} onPress={() => { setCelebrating(null); router.setParams({ joined: undefined }); }} />} />;
  const yes = voting ? <Button key="in" kind="green" label={busy ? copy.busy : copy.room.suits} disabled={busy || !chosen.length} onPress={answer} /> : <Button key="in" kind="green" label={busy ? copy.busy : copy.home.join} disabled={busy} onPress={answer} />;
  const footer = over ? null
    : !room.joined ? dismissed.includes(room.id) ? yes : <ButtonPair>{[yes, <Button key="not" kind="outline" label={copy.notNow} disabled={busy} onPress={() => { dismiss(room.id); onBack(); }} />]}</ButtonPair>
    : voting && changed ? <Button label={busy ? copy.busy : copy.room.changeTimes} disabled={busy || !chosen.length} onPress={answer} />
    : voting && mine ? <Button kind={guestsAndMembers.length ? 'blue' : 'outline'} label={copy.room.setTime} onPress={() => open({ name: 'time' })} />
    : canGo && progress !== 'there' ? <Button kind="green" label={busy ? copy.busy : progress ? copy.room.arrive : copy.room.go} disabled={busy} onPress={() => void run(() => setProgress(room.id, progress ? 'there' : 'on_the_way'))} />
    : null;
  return <View style={[styles.flex, { backgroundColor: colors.page }]}>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.page}>
      <View style={[styles.stage, { backgroundColor: dark ? colors.field : activityColors[room.activity], paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.back}><IconButton icon="back" label={copy.back} color={dark ? colors.text : fixed.ink} onPress={onBack} /></View>
        <ActivityIcon activity={room.activity} size={84} />
        <YText kind="title" center color={dark ? colors.text : fixed.ink} style={styles.title}>{displayTitle(room.title)}</YText>
        <YText center color={dark ? colors.soft : fixed.inkSoft}>{over ? copy.room.over : voting ? copy.room.voting : rangeLabel(room, now)}</YText>
        {link ? <Pressable accessibilityRole="link" onPress={() => { tap(); void Linking.openURL(link); }} style={styles.link}><YText kind="heading" center color={colors.blueText}>{copy.room.openLink}</YText></Pressable> : place ? <YText center selectable color={dark ? colors.soft : fixed.inkSoft}>{place}</YText> : null}
      </View>
      <View style={styles.content}>
        <View style={styles.who}>
          <Pressable accessibilityRole="button" accessibilityLabel={whoIsIn} accessibilityHint={copy.room.who} disabled={!names.length} onPress={() => { tap(); open({ name: 'who' }); }} style={[styles.who, styles.whoButton]}>
            {canGo ? null : <Faces people={[...(room.joined ? [me] : []), ...guestsAndMembers]} size={58} shown={5} />}<YText center color={colors.soft}>{whoIsIn}</YText>
          </Pressable>
          {asked.length && !over ? <YText kind="small" center>{copy.room.asked(nameList(asked), asked.length > 1)}</YText> : null}
        </View>
        {canGo ? <View style={styles.way}>
          <Way people={[me, ...guestsAndMembers]} progress={(person) => coming.find((guest) => guest.id === person.id)?.progress ?? room.progressByPerson[person.id]} meId={me.id} />
          {progress ? <View><YText center accessibilityLiveRegion="polite">{progress === 'there' ? copy.room.there : copy.room.onTheWay}</YText><Button small kind="plain" label={progress === 'there' ? copy.room.notThere : copy.room.notGone} disabled={busy} onPress={() => void run(() => setProgress(room.id, progress === 'there' ? 'on_the_way' : null))} /></View> : null}
        </View> : null}
        {voting ? <View style={styles.way}><YText kind="strong">{copy.room.times}</YText><Times times={times} all={guestsAndMembers.length + (room.joined || chosen.length ? 1 : 0)} chosen={chosen} onChange={setTapped} /></View> : null}
        {canChat || room.joined ? <View>
          {canChat ? <Row first title={copy.room.chat} detail={last ? `${last.author.id === me.id ? copy.you : displayName(last.author.name)}: ${last.body}` : copy.room.chatEmpty} onPress={() => open({ name: 'chat' })} /> : null}
          {room.joined && !over ? <>
            {!voting && room.locationMode !== 'online' ? <Row first={!canChat} title={copy.room.items} detail={!room.items.length ? copy.room.itemsNone : missing ? copy.room.itemsMissing(missing) : copy.room.itemsDone} onPress={() => open({ name: 'items' })} /> : null}
            {!voting && progress !== 'there' ? <Row title={copy.room.late} detail={arrival ? copy.room.lateSet(clock(arrival)) : undefined} onPress={() => open({ name: 'late' })} /> : null}
            {canInviteToRoom(room.creatorId ?? '', me.id, room.participantsCanInvite) && people.length ? <Row title={copy.room.bring} onPress={() => open({ name: 'bring' })} /> : null}
            {mine && remoteActive ? <Row title={copy.room.link} onPress={() => open({ name: 'link' })} /> : null}
            <Row title={copy.room.leave} onPress={() => open({ name: 'leave' })} />
          </> : null}
        </View> : null}
        {notice ? <YText kind="heading" center accessibilityLiveRegion="polite" color={colors.blueText}>{notice}</YText> : null}
      </View>
    </ScrollView>
    {footer || (failed && !panel) ? <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.xl }]}><ErrorText>{failed && !panel ? copy.failed : ''}</ErrorText>{footer}</View> : null}

    {panel?.name === 'who' ? <Sheet onClose={close}><Who room={room} others={others} onOpen={(person) => open({ name: 'person', person })} /></Sheet> : null}
    {panel?.name === 'person' ? <Sheet onClose={close}><PersonDetails person={panel.person} message={panel.message} onClose={close} /></Sheet> : null}
    {panel?.name === 'chat' ? <Sheet onClose={close} startAtEnd footer={over ? undefined : <LineInput label={copy.room.write} action={copy.room.send} icon="send" maxLength={1000} onSend={send} />}><ChatMessages messages={messages} loading={chat.isLoading} failed={chat.isError} onOpen={(message) => open({ name: 'person', person: message.author, message: remoteActive ? message : undefined })} /></Sheet> : null}
    {panel?.name === 'late' ? <Sheet onClose={close}><Late room={room} arrival={arrival} busy={busy} onChoose={come} /><ErrorText>{failed ? copy.failed : ''}</ErrorText></Sheet> : null}
    {panel?.name === 'items' ? <Sheet onClose={close} footer={room.items.length < maxItems ? <LineInput label={copy.room.itemNew} action={copy.room.itemAdd} icon="plus" maxLength={40} onSend={(name) => addItem(room.id, name)} /> : undefined}><RoomItems room={room} others={guestsAndMembers} /></Sheet> : null}
    {panel?.name === 'time' && voting ? <Sheet onClose={close}><SetTime times={times} others={guestsAndMembers} busy={busy} failed={failed} onSet={(startsAt) => void run(() => pickTime(room.id, startsAt), () => { close(); setCelebrating('set'); })} /></Sheet> : null}
    {panel?.name === 'bring' ? <Bring room={room} onClose={close} onDone={(text) => { close(); setNotice(text); }} /> : null}
    {panel?.name === 'link' ? <Sheet onClose={close}><RoomLink roomId={room.id} /></Sheet> : null}
    {panel?.name === 'leave' ? <Sheet onClose={close}><YText kind="strong" center>{copy.room.leaveQuestion}</YText><ButtonPair>{[<Button key="yes" label={busy ? copy.busy : copy.room.leave} disabled={busy} onPress={() => void run(() => leaveRoom(room.id), () => { dismiss(room.id); close(); })} />, <Button key="no" kind="outline" label={copy.cancel} disabled={busy} onPress={close} />]}</ButtonPair><ErrorText>{failed ? copy.failed : ''}</ErrorText></Sheet> : null}
  </View>;
}

const progressText = { on_the_way: copy.room.isOnTheWay, there: copy.room.isThere };

function Who({ room, others, onOpen }: { room: Room; others: Person[]; onOpen: (person: Person) => void }) {
  const { me, now } = useDemo();
  const [asking, setAsking] = useState('');
  const [failed, setFailed] = useState(false);
  const detail = (id: string) => room.progressByPerson[id] ? progressText[room.progressByPerson[id]] : room.arrivalByPerson[id] ? copy.room.coming(clock(room.arrivalByPerson[id])) : id === room.creatorId ? copy.room.creator : copy.room.isIn;
  const order: Guest['answer'][] = ['in', 'later', 'no'];
  const canRemove = room.creatorId === me.id && room.endAt > now;
  const remove = async (id: string) => {
    if (asking !== id) { setAsking(id); return; }
    setFailed(false);
    try { await removeRoomGuest(id); await queryClient.invalidateQueries({ queryKey: ['room', room.id] }); void queryClient.invalidateQueries({ queryKey: ['home'] }); } catch { setFailed(true); } finally { setAsking(''); }
  };
  return <>
    <YText kind="title" center>{copy.room.who}</YText>
    <View>
      {others.map((person, index) => <Row key={person.id} first={!index} before={<Face person={person} size={48} />} title={displayName(person.name)} detail={detail(person.id)} onPress={() => onOpen(person)} />)}
      {[...room.guests].sort((a, b) => order.indexOf(a.answer) - order.indexOf(b.answer)).map((guest) => { const label = asking === guest.id ? copy.room.removeGuestConfirm : copy.room.removeGuest; return <View key={guest.id} style={styles.guest}><Face person={guest} size={48} /><View style={styles.flex}><YText kind="strong">{guest.name}</YText><YText kind="small">{guest.progress && guest.answer !== 'no' ? progressText[guest.progress] : copy.room.guest[guest.answer]}</YText></View>{canRemove ? <Button small kind="outline" label={label} accessibilityLabel={`${label} ${guest.name}`} onPress={() => void remove(guest.id)} /> : null}</View>; })}
    </View>
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </>;
}

/** Soon after now or after the start, whichever is later, or at any half hour until the end. */
function Late({ room, arrival, busy, onChoose }: { room: Room; arrival?: number; busy: boolean; onChoose: (arrivalAt?: number) => void }) {
  const [opened] = useState(Date.now);
  const from = Math.max(opened, room.startsAt);
  const min = nextHalfHour(new Date(from));
  const max = Math.floor(room.endAt / 1800000) * 1800000;
  const [time, setTime] = useState(arrival && arrival >= min && arrival <= max ? arrival : min);
  const [exact, setExact] = useState(false);
  const started = room.startsAt <= opened;
  return <>
    <YText kind="title" center>{copy.room.lateTitle}</YText>
    {exact ? <><TimeSlider label={copy.create.time} value={time} min={min} max={max} onChange={setTime} /><Button label={copy.room.lateAt(clock(time))} disabled={busy} onPress={() => onChoose(time)} /></> : <View style={styles.choices}>
      {[30, 60].map((minutes) => { const at = from + minutes * 60000; return at < room.endAt ? <Button key={minutes} label={started ? minutes === 30 ? copy.room.inHalfHour : copy.room.inAnHour : copy.room.lateAt(clock(at))} disabled={busy} onPress={() => onChoose(at)} /> : null; })}
      {max > min ? <Button kind="outline" label={copy.room.lateOther} onPress={() => setExact(true)} /> : null}
      {arrival ? <Button kind="plain" label={copy.room.onTime} disabled={busy} onPress={() => onChoose()} /> : null}
    </View>}
  </>;
}

function Bring({ room, onClose, onDone }: { room: Room; onClose: () => void; onDone: (notice: string) => void }) {
  const { me, people, remoteActive } = useDemo();
  const colors = useColors();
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
    <YText kind="title" center>{copy.room.bringTitle}</YText>
    {friends.length ? <PeoplePicker people={friends} selected={chosen} onChange={setChosen} /> : <YText center color={colors.soft}>{copy.room.bringNobody}</YText>}
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </Sheet>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 }, picture: { alignItems: 'center' },
  page: { paddingBottom: spacing.xl },
  stage: { alignItems: 'center', paddingHorizontal: spacing.xl, paddingBottom: spacing.xl + spacing.xs, borderBottomLeftRadius: radius.stage, borderBottomRightRadius: radius.stage },
  back: { alignSelf: 'stretch', marginLeft: -spacing.md, marginBottom: -spacing.sm }, title: { marginTop: spacing.lg, alignSelf: 'stretch' }, link: { minHeight: 44, justifyContent: 'center' },
  content: { width: '100%', maxWidth, alignSelf: 'center', padding: spacing.xl, paddingTop: spacing.xxl, gap: spacing.xxl },
  who: { alignItems: 'center', gap: spacing.md }, whoButton: { minHeight: 44, justifyContent: 'center' }, way: { gap: spacing.lg },
  footer: { width: '100%', maxWidth, alignSelf: 'center', paddingHorizontal: spacing.xl, paddingTop: spacing.md, gap: spacing.md },
  guest: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, minHeight: 72 }, choices: { gap: spacing.md },
});
