import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Face } from '@/components/figure';
import { ActivityIcon, Icon } from '@/components/icons';
import { InviteSheet } from '@/components/invite-sheet';
import { MomentCard } from '@/components/moment-card';
import { PersonSheet } from '@/components/person-sheet';
import { PlanCard } from '@/components/plan-card';
import { Ring, RingTime } from '@/components/ring';
import { Button, ButtonPair, Chips, ErrorText, Loading, Page, Panel, refreshing, tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { activityColors, brand, fixed, freeColor, newColor, openPage, settledPage, spacing, useColors } from '@/design/tokens';
import { bestTime, canSetOut, openTimes } from '@/lib/validation/rules';
import { useDemo } from '@/stores/demo-store';
import { Person, Room } from '@/types';
import { displayName, displayTitle, nameList, wishName } from '@/utils/names';
import { answerSeats, arrivalSeats, emptySeats, isSettled } from '@/utils/seats';
import { clock, countdown, day } from '@/utils/when';

export default function HomeScreen() {
  const router = useRouter();
  const colors = useColors();
  const { me, people, rooms, availability, now, dismissed, dismiss, remoteActive, remoteLoading, remoteError, retryHome, joinRoom } = useDemo();
  const [inviting, setInviting] = useState(false);
  const [openPerson, setOpenPerson] = useState<Person | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pulled, setPulled] = useState(false);
  const refresh = async () => { setPulled(true); await retryHome(); setPulled(false); };
  const open = (room: Room, more: { joined?: '1'; chat?: '1' } = {}) => router.push({ pathname: '/room/[id]', params: { id: room.id, ...more } });
  const join = async (room: Room) => {
    setBusy(true); setFailed(false);
    try { await joinRoom(room.id); open(room, { joined: '1' }); } catch { setFailed(true); } finally { setBusy(false); }
  };

  const mine = availability.find((item) => item.personId === me.id);
  const free = availability.flatMap((item) => { const person = people.find((entry) => entry.id === item.personId); return person ? [{ ...item, person }] : []; });
  const maybe = rooms.filter((room) => !room.joined && dismissed.includes(room.id));

  /** What matters most now, as one big card. `room` is then left out of the list below. */
  const moment = (): { room?: Room; card: React.ReactNode } => {
    const plain = (room: Room) => displayTitle(room.title).replace(/[?!.…\s]+$/, '');
    const notNow = (id: string) => <Button key="not" kind="quiet" label={copy.notNow} disabled={busy} onPress={() => dismiss(id)} />;
    const question = rooms.find((room) => !room.joined && !maybe.includes(room));
    if (question) {
      const seats = answerSeats(question, people, me);
      const creator = displayName(seats.find((seat) => seat.person.id === question.creatorId)?.person.name ?? '');
      const voting = question.times.length > 0;
      const others = seats.filter((seat) => seat.filled).length;
      const running = question.startsAt <= now;
      return { room: question, card: <MomentCard key={question.id} colors={openPage(activityColors[question.activity])} label={copy.home.asks(creator)} title={`${plain(question)}?`} onOpen={() => open(question)}
        text={voting ? copy.home.whenOpen : `${running ? copy.time.running(clock(question.endAt)) : day(question.startsAt, now)}. ${others > 1 ? copy.home.count(others) : copy.home.creatorIn(creator)}.`}
        picture={(size) => voting ? <ActivityIcon activity={question.activity} size={size * 0.8} /> : <Ring seats={seats} size={size}><RingTime size={size} time={clock(question.startsAt)} /></Ring>}>
        <ButtonPair>{[voting ? <Button key="times" label={copy.home.seeTimes} onPress={() => open(question)} /> : <Button key="in" label={busy ? copy.busy : copy.home.join} disabled={busy} onPress={() => void join(question)} />, notNow(question.id)]}</ButtonPair>
      </MomentCard> };
    }
    // Asked again with every new answer, not only once.
    const answered = (room: Room) => `${room.id}-${room.people.length + room.guests.length}`;
    const ready = rooms.find((room) => room.creatorId === me.id && room.times.length && openTimes(room, now).some((time) => time.votes.some((id) => id !== me.id)) && !dismissed.includes(answered(room)));
    if (ready) {
      const { startsAt } = bestTime(openTimes(ready, now));
      return { room: ready, card: <MomentCard key={answered(ready)} colors={openPage(activityColors[ready.activity])} label={copy.room.yours} title={plain(ready)} text={copy.home.bestSoFar(`${day(startsAt, now)} ${clock(startsAt)}`)} onOpen={() => open(ready)} picture={(size) => <ActivityIcon activity={ready.activity} size={size * 0.8} />}>
        <ButtonPair>{[<Button key="set" label={copy.room.setTime} onPress={() => open(ready)} />, notNow(answered(ready))]}</ButtonPair>
      </MomentCard> };
    }
    if (!people.length && !rooms.length) return { card: <MomentCard colors={openPage(brand)} title={copy.home.emptyTitle} text={copy.home.emptyText} picture={(size) => <Ring seats={emptySeats(me)} size={size}><Icon name="plus" size={34} color={fixed.ink} /></Ring>}>
      <View style={styles.buttons}><Button label={copy.home.inviteFriends} onPress={() => setInviting(true)} /><Button kind="quiet" label={copy.home.planWithLink} onPress={() => router.push('/new')} /></View>
    </MomentCard> };
    // Someone who wants the same as you comes before the next meetup, anyone else who has time after it.
    const waiting = free.filter((item) => !dismissed.includes(item.id));
    const match = waiting.find((item) => mine?.note && item.note === mine.note);
    const next = rooms.find(isSettled);
    if (next && !match) {
      const color = activityColors[next.activity];
      const running = next.startsAt <= now;
      const going = canSetOut(next, now);
      const left = countdown(next.startsAt, now);
      const seats = going ? arrivalSeats(next, people, me) : answerSeats(next, people, me);
      return { room: next, card: <MomentCard key={next.id} colors={settledPage(color, colors.card)} label={displayTitle(next.title)} title={running ? copy.room.running : copy.room.isSet(day(next.startsAt, now))} text={`${running ? '' : `${left[0].toUpperCase()}${left.slice(1)}. `}${copy.home.count(answerSeats(next, people, me).filter((seat) => seat.filled).length)}.`} onOpen={() => open(next)}
        picture={(size) => <Ring seats={seats} size={size}><RingTime size={size} time={clock(running ? next.endAt : next.startsAt)} above={running ? copy.time.runningUntil : undefined} /></Ring>}>
        {going && next.progressByPerson[me.id] !== 'there' ? <Button label={next.progressByPerson[me.id] ? copy.room.arrive : copy.room.go} onPress={() => open(next)} /> : next.chatEnabled ? <Button label={copy.home.write} onPress={() => open(next, { chat: '1' })} /> : null}
      </MomentCard> };
    }
    const person = match ?? waiting[0];
    if (person) {
      const name = displayName(person.person.name);
      return { card: <MomentCard key={person.id} colors={openPage(freeColor)} title={copy.home.hasTime(name)} text={copy.home.until(clock(person.expiresAt), wishName(person.note))} onOpen={() => setOpenPerson(person.person)} picture={(size) => <Face person={person.person} size={size * 0.78} />}>
        <ButtonPair>{[<Button key="ask" label={copy.home.ask(name)} onPress={() => router.push({ pathname: '/new', params: { with: person.personId, what: person.note } })} />, notNow(person.id)]}</ButtonPair>
      </MomentCard> };
    }
    const alone = rooms.find((room) => room.creatorId === me.id && !room.times.length && !isSettled(room));
    if (alone) {
      const asked = people.filter((item) => alone.asked.includes(item.id)).map((item) => displayName(item.name));
      return { room: alone, card: <MomentCard key={alone.id} colors={openPage(activityColors[alone.activity])} label={copy.room.yours} title={plain(alone)} text={`${day(alone.startsAt, now)}. ${asked.length ? copy.room.asked(nameList(asked), asked.length > 1) : copy.room.onlyYou}.`} onOpen={() => open(alone)}
        picture={(size) => <Ring seats={answerSeats(alone, people, me)} size={size}><RingTime size={size} time={clock(alone.startsAt)} /></Ring>}>
        {remoteActive && !asked.length ? <Button label={copy.room.link} onPress={() => open(alone)} /> : null}
      </MomentCard> };
    }
    return { card: rooms.length > maybe.length ? null : <MomentCard colors={openPage(newColor)} title={copy.home.quietTitle} text={copy.home.quietText} picture={(size) => <Ring seats={emptySeats(me)} size={size}><Icon name="plus" size={34} color={fixed.ink} /></Ring>}><Button label={copy.home.askSomeone} onPress={() => router.push('/new')} /></MomentCard> };
  };
  const { room: shown, card } = moment();
  const list = rooms.filter((room) => room !== shown && !maybe.includes(room));

  return <><Page title={copy.tabs.home} action={<Pressable accessibilityRole="button" accessibilityLabel={copy.tabs.you} onPress={() => { tap(); router.push('/you'); }} style={styles.me}><Face person={me} size={46} /></Pressable>} refresh={remoteActive ? refreshing(pulled, () => void refresh(), colors.text) : undefined}>
    {remoteLoading ? <Loading /> : remoteError ? <Panel style={styles.offline}><YText center>{copy.home.offline}</YText><Button label={copy.again} onPress={() => void retryHome()} /></Panel> : <>
      {people.length ? <Chips>
        <Pressable accessibilityRole="button" accessibilityLabel={mine ? `${copy.home.iAmFree} ${copy.time.until(clock(mine.expiresAt))}` : copy.home.iAmFree} onPress={() => { tap(); router.push('/free'); }} style={[styles.person, styles.own]}>{mine ? <Face person={me} size={70} free /> : <View style={[styles.add, { backgroundColor: freeColor }]}><Icon name="plus" size={28} color={fixed.ink} /></View>}<YText kind="heading" center numberOfLines={1} style={styles.name}>{mine ? copy.you : copy.home.iAmFree}</YText>{mine ? <YText kind="small" center>{copy.time.until(clock(mine.expiresAt))}</YText> : null}</Pressable>
        {free.map((item) => { const name = displayName(item.person.name); const until = copy.time.until(clock(item.expiresAt)); return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${name}, ${copy.friends.free} ${until}`} onPress={() => { tap(); setOpenPerson(item.person); }} style={styles.person}><Face person={item.person} size={70} free /><YText kind="heading" center numberOfLines={1} style={styles.name}>{name}</YText><YText kind="small" center>{until}</YText></Pressable>; })}
      </Chips> : null}
      <View style={styles.cards}>{card}<ErrorText>{failed ? copy.failed : ''}</ErrorText>{list.map((room) => <PlanCard key={room.id} room={room} />)}</View>
      {maybe.length ? <View style={styles.cards}><YText kind="strong" style={styles.heading}>{copy.home.maybe}</YText>{maybe.map((room) => <PlanCard key={room.id} room={room} />)}</View> : null}
    </>}
  </Page>
  {inviting ? <InviteSheet onClose={() => setInviting(false)} /> : null}
  {openPerson ? <PersonSheet person={openPerson} onClose={() => setOpenPerson(null)} /> : null}</>;
}

const styles = StyleSheet.create({
  me: { borderRadius: 999 }, offline: { padding: spacing.xl, gap: spacing.lg }, buttons: { gap: spacing.sm },
  person: { width: 78, alignItems: 'center' }, own: { width: 96, marginLeft: -spacing.sm }, name: { marginTop: spacing.sm, width: '100%' }, add: { width: 70, height: 70, borderRadius: 35, alignItems: 'center', justifyContent: 'center' },
  cards: { gap: spacing.sm, marginHorizontal: -spacing.md }, heading: { marginHorizontal: spacing.md, marginBottom: spacing.xs },
});
