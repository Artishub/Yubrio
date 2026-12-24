import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Face } from '@/components/figure';
import { InviteSheet } from '@/components/invite-sheet';
import { OtterPose } from '@/components/otter';
import { PersonSheet } from '@/components/person-sheet';
import { PlanCard } from '@/components/plan-card';
import { Button, ButtonPair, Chips, ErrorText, refreshing, tap, YText } from '@/components/ui';
import { WaterScene } from '@/components/water';
import { copy } from '@/design/copy';
import { maxWidth, spacing, useColors } from '@/design/tokens';
import { queryClient } from '@/lib/query/client';
import { subscribeToHome } from '@/lib/supabase/realtime';
import { bestTime, openTimes } from '@/lib/validation/rules';
import { useDemo } from '@/stores/demo-store';
import { Person, Room } from '@/types';
import { displayName, displayTitle, wishName } from '@/utils/names';
import { clock, day, inSentence } from '@/utils/when';

/** What Yubi says, and the answers to it. `who` is printed bold in front. */
type Moment = { key: string; pose: OtterPose; who?: string; text: string; answers: React.ReactNode };

export default function HomeScreen() {
  const router = useRouter();
  const colors = useColors();
  const { me, people, rooms, availability, now, dismissed, dismiss, remoteActive, remoteLoading, remoteError, retryHome, joinRoom, clearAvailability } = useDemo();
  const [inviting, setInviting] = useState(false);
  const [openPerson, setOpenPerson] = useState<Person | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pulled, setPulled] = useState(false);
  useEffect(() => {
    if (!remoteActive) return;
    return subscribeToHome(me.id, () => { void queryClient.invalidateQueries({ queryKey: ['home'] }); });
  }, [me.id, remoteActive]);

  const run = async (action: () => Promise<unknown>, done?: () => void) => {
    setBusy(true); setFailed(false);
    try { await action(); done?.(); } catch { setFailed(true); } finally { setBusy(false); }
  };
  const refresh = async () => { setPulled(true); await retryHome(); setPulled(false); };
  const personOf = (id?: string, room?: Room) => [...people, ...(room?.participantDetails ?? [])].find((person) => person.id === id);

  const mine = availability.find((item) => item.personId === me.id);
  const free = availability.flatMap((item) => { const person = people.find((entry) => entry.id === item.personId); return person ? [{ ...item, person }] : []; });
  const next = rooms.find((room) => room.joined);

  const moment = (): Moment => {
    if (remoteLoading) return { key: 'loading', pose: 'float', text: copy.home.loading, answers: null };
    if (remoteError) return { key: 'offline', pose: 'think', text: copy.home.offline, answers: <Button label={copy.again} onPress={() => void retryHome()} /> };
    const open = (room: Room) => router.push({ pathname: '/room/[id]', params: { id: room.id } });
    const plain = (room: Room) => displayTitle(room.title).replace(/[?!.…\s]+$/, '');
    const question = rooms.find((room) => !room.joined && !dismissed.includes(room.id));
    if (question) {
      const title = plain(question);
      const voting = question.times.length > 0;
      return {
        key: question.id, pose: 'wave', who: copy.home.asks(displayName(personOf(question.creatorId, question)?.name ?? '')),
        text: voting ? copy.home.questionOpen(title) : question.startsAt <= now ? copy.home.running(title, clock(question.endAt)) : copy.home.question(title, inSentence(question.startsAt, now)),
        answers: <ButtonPair>{[voting ? <Button key="times" label={copy.home.seeTimes} onPress={() => open(question)} /> : <Button key="in" kind="green" label={busy ? copy.busy : copy.home.join} disabled={busy} onPress={() => void run(() => joinRoom(question.id), () => router.push({ pathname: '/room/[id]', params: { id: question.id, joined: '1' } }))} />, <Button key="not" kind="outline" label={copy.notNow} disabled={busy} onPress={() => dismiss(question.id)} />]}</ButtonPair>,
      };
    }
    // Asked again with every new answer, not only once.
    const answered = (room: Room) => `${room.id}-${room.people.length + room.guests.length}`;
    const ready = rooms.find((room) => room.creatorId === me.id && room.times.length && openTimes(room, now).some((time) => time.votes.some((id) => id !== me.id)) && !dismissed.includes(answered(room)));
    if (ready) {
      const { startsAt } = bestTime(openTimes(ready, now));
      return { key: answered(ready), pose: 'cheer', text: copy.home.bestSoFar(plain(ready), `${day(startsAt, now)} ${clock(startsAt)}`), answers: <ButtonPair>{[<Button key="set" label={copy.room.setTime} onPress={() => open(ready)} />, <Button key="not" kind="outline" label={copy.notNow} onPress={() => dismiss(answered(ready))} />]}</ButtonPair> };
    }
    if (!people.length) return { key: 'empty', pose: 'float', text: copy.home.empty, answers: <><Button label={copy.home.inviteFriends} onPress={() => setInviting(true)} /><Button kind="plain" label={copy.home.planWithLink} onPress={() => router.push('/new')} /></> };
    const match = free.find((item) => !dismissed.includes(item.id) && mine?.note && item.note === mine.note) ?? free.find((item) => !dismissed.includes(item.id));
    if (match) {
      const name = displayName(match.person.name);
      const wish = wishName(match.note);
      const same = Boolean(mine?.note && mine.note === match.note);
      return {
        key: match.id, pose: same ? 'cheer' : 'think', who: name,
        text: same ? copy.home.wantsToo(wish) : wish ? copy.home.freeAndWants(clock(match.expiresAt), wish) : copy.home.freeUntil(clock(match.expiresAt)),
        answers: <ButtonPair>{[<Button key="ask" label={copy.home.ask(name)} onPress={() => router.push({ pathname: '/new', params: { with: match.personId, what: match.note } })} />, <Button key="not" kind="outline" label={copy.notNow} onPress={() => dismiss(match.id)} />]}</ButtonPair>,
      };
    }
    if (mine) return { key: mine.id, pose: 'cheer', text: (mine.audience === 'everyone' ? copy.home.youAreFree : copy.home.youAreFreeForSome)(clock(mine.expiresAt)), answers: <Button kind="outline" label={copy.free.stop} disabled={busy} onPress={() => void run(clearAvailability)} /> };
    if (!next && !free.length) return { key: 'quiet', pose: 'sleep', text: copy.home.quiet, answers: <Button label={copy.home.iAmFree} onPress={() => router.push('/free')} /> };
    return { key: 'done', pose: 'float', text: copy.home.allDone, answers: <Button kind="outline" label={copy.home.iAmFree} onPress={() => router.push('/free')} /> };
  };
  const { key, pose, who, text, answers } = moment();

  return <><ScrollView showsVerticalScrollIndicator={false} refreshControl={remoteActive ? refreshing(pulled, () => void refresh(), colors.blueText) : undefined} style={{ backgroundColor: colors.page }}>
    <WaterScene pose={pose} hour={new Date(now).getHours()} sentenceKey={key}><YText kind="strong">{who ? <YText kind="button">{`${who} `}</YText> : null}{text}</YText></WaterScene>
    <View style={styles.content}>
      {answers || failed ? <View style={styles.answers}>{answers}<ErrorText>{failed ? copy.failed : ''}</ErrorText></View> : null}
      {free.length ? <View style={styles.section}>
        <View style={styles.sectionHead}><YText kind="heading" style={styles.sectionTitle}>{copy.home.freeNow}</YText><Pressable accessibilityRole="button" onPress={() => { tap(); router.push('/free'); }} style={styles.sectionAction}><YText kind="heading" color={colors.blueText}>{mine ? copy.home.meUntil(clock(mine.expiresAt)) : copy.home.meToo}</YText></Pressable></View>
        <Chips>{free.map((item) => { const name = displayName(item.person.name); const until = copy.time.until(clock(item.expiresAt)); return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${name}, ${until}`} onPress={() => { tap(); setOpenPerson(item.person); }} style={styles.person}><Face person={item.person} size={62} /><YText kind="heading" color={colors.text} center numberOfLines={1} style={styles.name}>{name}</YText><YText kind="small" center>{until}</YText></Pressable>; })}</Chips>
      </View> : null}
      {next ? <View style={styles.section}><YText kind="heading">{copy.home.next}</YText><PlanCard room={next} /></View> : null}
    </View>
  </ScrollView>
  {inviting ? <InviteSheet onClose={() => setInviting(false)} /> : null}
  {openPerson ? <PersonSheet person={openPerson} onClose={() => setOpenPerson(null)} /> : null}</>;
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth, alignSelf: 'center', paddingHorizontal: spacing.xl, paddingBottom: spacing.huge, gap: spacing.xxl },
  answers: { gap: spacing.md },
  section: { gap: spacing.lg }, sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: spacing.md }, sectionTitle: { flexShrink: 1 },
  sectionAction: { minHeight: 44, justifyContent: 'center', marginVertical: -spacing.sm },
  person: { width: 82, alignItems: 'center' }, name: { marginTop: spacing.sm, width: '100%' },
});
