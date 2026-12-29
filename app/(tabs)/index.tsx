import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Face } from '@/components/figure';
import { ActivityIcon, Icon } from '@/components/icons';
import { InviteSheet } from '@/components/invite-sheet';
import { MomentCard } from '@/components/moment-card';
import { PersonSheet } from '@/components/person-sheet';
import { PlanCard, RoundCard } from '@/components/plan-card';
import { Ring, RingTime } from '@/components/ring';
import { Button, ButtonPair, Chips, Colored, ErrorText, Loading, Page, Panel, refreshing, tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { activityColors, brand, fixed, freeColor, newColor, openPage, radius, softCard, spacing, useColors, useDark } from '@/design/tokens';
import { bestTime, canSetOut, daysAway, openTimes } from '@/lib/validation/rules';
import { useDemo } from '@/stores/demo-store';
import { Person, Room } from '@/types';
import { displayName, displayTitle, nameList, wishName } from '@/utils/names';
import { roundNews, roundQuestion } from '@/utils/rounds';
import { answerSeats, arrivalSeats, comingSoFar, creatorName, emptySeats, isSettled, silentPeople } from '@/utils/seats';
import { clock, countdown, day } from '@/utils/when';

export default function HomeScreen() {
  const router = useRouter();
  const colors = useColors();
  const dark = useDark();
  const { me, people, rooms, rounds, availability, now, dismissed, dismiss, remoteActive, remoteLoading, remoteError, retryHome, joinRoom, declineRoom } = useDemo();
  const [inviting, setInviting] = useState(false);
  const [openPerson, setOpenPerson] = useState<Person | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pulled, setPulled] = useState(false);
  const refresh = async () => { setPulled(true); await retryHome(); setPulled(false); };
  const open = (room: Room, more: { joined?: '1'; chat?: '1' } = {}) => router.push({ pathname: '/room/[id]', params: { id: room.id, ...more } });
  const answer = async (action: () => Promise<void>) => {
    setBusy(true); setFailed(false);
    try { await action(); } catch { setFailed(true); } finally { setBusy(false); }
  };
  const join = (room: Room) => answer(async () => { await joinRoom(room.id); open(room, { joined: '1' }); });

  const mine = availability.find((item) => item.personId === me.id);
  const free = availability.flatMap((item) => { const person = people.find((entry) => entry.id === item.personId); return person ? [{ ...item, person }] : []; });
  const roundOf = (room: Room) => rounds.find((round) => round.id === room.round?.id);
  const seatsOf = (room: Room) => answerSeats(room, people, me, roundOf(room));
  const on = rooms.filter((room) => !room.calledOff);
  const declined = on.filter((room) => !room.joined && room.declined.includes(me.id));
  const later = rounds.filter((round) => !on.some((room) => room.round?.id === round.id));

  /** What matters most now, as one big card. `room` is then left out of the list below. */
  const moment = (): { room?: Room; card: React.ReactNode } => {
    const plain = (room: Room) => displayTitle(room.title).replace(/[?!.…\s]+$/, '');
    const notNow = (id: string) => <Button key="not" kind="quiet" label={copy.notNow} disabled={busy} onPress={() => dismiss(id)} />;
    const question = on.find((room) => !room.joined && !declined.includes(room));
    if (question) {
      const seats = seatsOf(question);
      const round = roundOf(question);
      const creator = creatorName(question, people);
      const voting = question.times.length > 0;
      const others = seats.filter((seat) => seat.filled).length;
      const running = question.startsAt <= now;
      return { room: question, card: <MomentCard key={question.id} colors={openPage(activityColors[question.activity])} label={round ? displayTitle(question.title) : copy.home.asks(creator)} title={round ? roundQuestion(question, round, now) : `${plain(question)}?`} onOpen={() => open(question)}
        text={voting ? copy.home.whenOpen : question.round ? `${roundNews(question, now)}.` : `${running ? copy.room.running : `${day(question.startsAt, now)}.`} ${comingSoFar(question, people, others)}.`}
        picture={(size) => voting ? <ActivityIcon activity={question.activity} size={size * 0.8} /> : <Ring seats={seats} size={size}><RingTime size={size} time={clock(running ? question.endAt : question.startsAt)} above={running ? copy.time.runningUntil : undefined} /></Ring>}>
        <ButtonPair>{[voting ? <Button key="times" label={copy.home.seeTimes} onPress={() => open(question)} /> : <Button key="in" label={busy ? copy.busy : copy.home.join} disabled={busy} onPress={() => void join(question)} />, <Button key="not" kind="quiet" label={copy.home.decline} disabled={busy} onPress={() => void answer(() => declineRoom(question.id))} />]}</ButtonPair>
      </MomentCard> };
    }
    // Asked again with every new answer, not only once.
    const answered = (room: Room) => `${room.id}-${room.people.length + room.guests.length}`;
    const ready = on.find((room) => room.creatorId === me.id && room.times.length && openTimes(room, now).some((time) => time.votes.some((id) => id !== me.id)) && !dismissed.includes(answered(room)));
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
    const next = on.find(isSettled);
    if (next && !match) {
      const running = next.startsAt <= now;
      const going = canSetOut(next, now);
      const left = countdown(next.startsAt, now);
      const seats = going ? arrivalSeats(next, people, me) : seatsOf(next);
      return { room: next, card: <MomentCard key={next.id} colors={openPage(activityColors[next.activity])} label={displayTitle(next.title)} title={running ? copy.room.running : copy.room.isSet(day(next.startsAt, now))} text={`${running ? '' : `${left[0].toUpperCase()}${left.slice(1)}. `}${copy.home.count(seatsOf(next).filter((seat) => seat.filled).length)}.`} onOpen={() => open(next)}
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
    const alone = on.find((room) => room.joined && (room.round || room.creatorId === me.id) && !room.times.length && !isSettled(room));
    if (alone) {
      const round = roundOf(alone);
      const asked = silentPeople(alone, people, me, round).map((item) => displayName(item.name));
      return { room: alone, card: <MomentCard key={alone.id} colors={openPage(activityColors[alone.activity])} label={alone.round ? displayTitle(alone.title) : copy.room.yours} title={round ? roundQuestion(alone, round, now) : plain(alone)} text={alone.round ? `${roundNews(alone, now)}.` : `${day(alone.startsAt, now)}. ${asked.length ? copy.room.asked(nameList(asked), asked.length > 1) : copy.room.onlyYou}.`} onOpen={() => open(alone)}
        picture={(size) => <Ring seats={seatsOf(alone)} size={size}><RingTime size={size} time={clock(alone.startsAt)} /></Ring>}>
        {remoteActive && !alone.round && !people.length ? <Button label={copy.room.link} onPress={() => open(alone)} /> : null}
      </MomentCard> };
    }
    return { card: on.length > declined.length || later.length ? null : <MomentCard colors={openPage(newColor)} title={copy.home.quietTitle} text={copy.home.quietText} picture={(size) => <Ring seats={emptySeats(me)} size={size}><Icon name="plus" size={34} color={fixed.ink} /></Ring>}><Button label={copy.home.askSomeone} onPress={() => router.push('/new')} /></MomentCard> };
  };
  const { room: shown, card } = moment();
  /** Everything else by day, rounds that have not asked yet among the meetups. */
  const list = [
    ...rooms.filter((room) => room !== shown && !declined.includes(room) && (room.joined || !room.calledOff)).map((room) => ({ at: room.startsAt, card: <PlanCard key={room.id} room={room} /> })),
    ...later.map((round) => ({ at: round.nextAt, card: <RoundCard key={round.id} round={round} /> })),
  ].sort((one, other) => one.at - other.at);
  const days = [copy.home.stillToday, copy.time.tomorrow, copy.home.later].map((title, index) => ({ title, cards: list.filter(({ at }) => Math.min(2, Math.max(0, daysAway(new Date(at), new Date(now)))) === index).map((item) => item.card) })).filter(({ cards }) => cards.length);

  return <><Page title={copy.tabs.home} action={<Pressable accessibilityRole="button" accessibilityLabel={copy.tabs.you} onPress={() => { tap(); router.push('/you'); }} style={styles.me}><Face person={me} size={46} /></Pressable>} refresh={remoteActive ? refreshing(pulled, () => void refresh(), colors.text) : undefined}>
    {remoteLoading ? <Loading /> : remoteError ? <Panel style={styles.offline}><YText center>{copy.home.offline}</YText><Button label={copy.again} onPress={() => void retryHome()} /></Panel> : <>
      {people.length ? <Chips>
        <Pressable accessibilityRole="button" accessibilityLabel={mine ? `${copy.home.iAmFree} ${copy.time.until(clock(mine.expiresAt))}` : copy.home.iAmFree} onPress={() => { tap(); router.push('/free'); }} style={[styles.person, styles.own]}>{mine ? <Face person={me} size={70} free /> : <View style={[styles.add, { backgroundColor: freeColor }]}><Icon name="plus" size={28} color={fixed.ink} /></View>}<YText kind="heading" center numberOfLines={1} style={styles.name}>{mine ? copy.you : copy.home.iAmFree}</YText>{mine ? <YText kind="small" center>{copy.time.until(clock(mine.expiresAt))}</YText> : null}</Pressable>
        {free.map((item) => { const name = displayName(item.person.name); const until = copy.time.until(clock(item.expiresAt)); return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${name}, ${copy.friends.free} ${until}`} onPress={() => { tap(); setOpenPerson(item.person); }} style={styles.person}><Face person={item.person} size={70} free /><YText kind="heading" center numberOfLines={1} style={styles.name}>{name}</YText><YText kind="small" center>{until}</YText></Pressable>; })}
      </Chips> : null}
      {free.length > 1 ? <Colored colors={softCard(freeColor, dark)}><View style={[styles.together, { backgroundColor: softCard(freeColor, dark).page }]}><YText kind="strong" style={styles.words}>{copy.home.allFree(free.length, clock(Math.min(...free.map((item) => item.expiresAt))))}</YText><Button small label={copy.home.askAllFree} onPress={() => router.push({ pathname: '/new', params: { with: free.map((item) => item.personId).join() } })} /></View></Colored> : null}
      <View style={styles.cards}>{card}<ErrorText>{failed ? copy.failed : ''}</ErrorText></View>
      {days.map(({ title, cards }) => <View key={title} style={styles.cards}><YText kind="label" style={styles.heading}>{title}</YText>{cards}</View>)}
      {declined.length ? <View style={styles.cards}><YText kind="label" style={styles.heading}>{copy.home.declined}</YText>{declined.map((room) => <PlanCard key={room.id} room={room} />)}</View> : null}
    </>}
  </Page>
  {inviting ? <InviteSheet onClose={() => setInviting(false)} /> : null}
  {openPerson ? <PersonSheet person={openPerson} onClose={() => setOpenPerson(null)} /> : null}</>;
}

const styles = StyleSheet.create({
  me: { borderRadius: 999 }, offline: { padding: spacing.xl, gap: spacing.lg }, buttons: { gap: spacing.sm },
  person: { width: 78, alignItems: 'center' }, own: { width: 96, marginLeft: -spacing.sm }, name: { marginTop: spacing.sm, width: '100%' }, add: { width: 70, height: 70, borderRadius: 35, alignItems: 'center', justifyContent: 'center' },
  together: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginHorizontal: -spacing.md, borderRadius: radius.panel, paddingLeft: spacing.lg + 2, paddingRight: spacing.md, paddingVertical: spacing.md }, words: { flex: 1 },
  cards: { gap: spacing.sm, marginHorizontal: -spacing.md }, heading: { marginHorizontal: spacing.md, marginBottom: spacing.xs },
});
