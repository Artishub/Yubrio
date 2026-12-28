import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ActivityIcon } from '@/components/icons';
import { SmallRing } from '@/components/ring';
import { Colored, tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { activityColors, openPage, radius, spacing } from '@/design/tokens';
import { useDemo } from '@/stores/demo-store';
import { Room, Round } from '@/types';
import { displayName, displayTitle } from '@/utils/names';
import { answerSeats } from '@/utils/seats';
import { askedOn, roundQuestion } from '@/utils/rounds';
import { clock, day, onDay, startLabel } from '@/utils/when';

/** One meetup in a list, in the color of its activity. */
export function PlanCard({ room }: { room: Room }) {
  const router = useRouter();
  const { me, people, rounds, now } = useDemo();
  const round = rounds.find((item) => item.id === room.round?.id);
  const seats = answerSeats(room, people, me, round);
  const filled = seats.filter((seat) => seat.filled).length;
  const title = displayTitle(room.title);
  const time = room.round?.calledOff ? copy.round.off : round && !room.joined && !room.declined.includes(me.id) ? roundQuestion(room, round, now) : room.times.length ? copy.time.open : startLabel(room, now);
  const creator = seats.find((seat) => seat.person.id === room.creatorId)?.person.name ?? '';
  const when = room.joined || room.round ? time : copy.home.asksWhen(displayName(creator), time);
  const color = activityColors[room.activity];
  return <Colored colors={openPage(color)}><Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${when}. ${copy.home.count(filled)}`} onPress={() => { tap(); router.push({ pathname: '/room/[id]', params: { id: room.id } }); }} style={({ pressed }) => [styles.card, { backgroundColor: color }, pressed && styles.pressed]}>
    <ActivityIcon activity={room.activity} size={54} />
    <View style={styles.text}><YText kind="strong" numberOfLines={2}>{title}</YText><YText kind="heading" numberOfLines={2}>{when}</YText></View>
    <SmallRing filled={filled} of={seats.length} size={48} />
  </Pressable></Colored>;
}

/** A round nobody has been asked about yet. */
export function RoundCard({ round }: { round: Round }) {
  const router = useRouter();
  const { now } = useDemo();
  const color = activityColors[round.activity];
  const lines = [displayTitle(round.title), `${day(round.nextAt, now)} ${clock(round.nextAt)}`, copy.home.question(onDay(askedOn(round), now))];
  return <Colored colors={openPage(color)}><Pressable accessibilityRole="button" accessibilityLabel={lines.join('. ')} onPress={() => { tap(); router.push({ pathname: '/round/[id]', params: { id: round.id } }); }} style={({ pressed }) => [styles.card, { backgroundColor: color }, pressed && styles.pressed]}>
    <ActivityIcon activity={round.activity} size={54} />
    <View style={styles.text}><YText kind="strong" numberOfLines={2}>{lines[0]}</YText><YText kind="heading">{lines[1]}</YText><YText kind="small">{lines[2]}</YText></View>
  </Pressable></Colored>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md + 2, borderRadius: radius.panel, paddingHorizontal: spacing.lg + 2, paddingVertical: spacing.lg, minHeight: 88 },
  text: { flex: 1, gap: 1 }, pressed: { transform: [{ scale: 0.98 }], opacity: 0.85 },
});
