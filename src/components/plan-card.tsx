import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActivityIcon } from '@/components/icons';
import { useGoTo } from '@/components/motion';
import { SmallRing } from '@/components/ring';
import { Colored, tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { activityColors, openPage, radius, softCard, spacing, useDark } from '@/design/tokens';
import { useDemo } from '@/stores/demo-store';
import { Room, Round } from '@/types';
import { displayTitle } from '@/utils/names';
import { answerSeats, creatorName } from '@/utils/seats';
import { askedOn, roundQuestion } from '@/utils/rounds';
import { clock, day, onDay, startLabel } from '@/utils/when';

/** One meetup in a list. It is only in full color while it waits for your answer. */
export function PlanCard({ room }: { room: Room }) {
  const goTo = useGoTo();
  const dark = useDark();
  const { me, people, rounds, now } = useDemo();
  const round = rounds.find((item) => item.id === room.round?.id);
  const seats = answerSeats(room, people, me, round);
  const filled = seats.filter((seat) => seat.filled).length;
  const title = displayTitle(room.title);
  const waits = !room.joined && !room.calledOff && !room.declined.includes(me.id);
  const time = room.calledOff ? room.round ? copy.round.off : copy.room.off : round && waits ? roundQuestion(room, round, now) : room.times.length ? copy.time.open : startLabel(room, now);
  const when = room.joined || room.round || room.calledOff || room.creatorId === me.id ? time : copy.home.asksWhen(creatorName(room, people), time);
  const colors = waits ? openPage(activityColors[room.activity]) : softCard(activityColors[room.activity], dark);
  return <Colored colors={colors}><Pressable accessibilityRole="button" accessibilityLabel={room.calledOff ? `${title}, ${when}` : `${title}, ${when}. ${copy.home.count(filled)}`} onPress={() => { tap(); goTo(activityColors[room.activity], { pathname: '/room/[id]', params: { id: room.id } }); }} style={({ pressed }) => [styles.card, { backgroundColor: colors.page }, pressed && styles.pressed]}>
    <ActivityIcon activity={room.activity} size={54} />
    <View style={styles.text}><YText kind="strong" numberOfLines={2}>{title}</YText><YText kind="heading" numberOfLines={2}>{when}</YText></View>
    {room.calledOff ? null : <SmallRing filled={filled} of={seats.length} size={48} />}
  </Pressable></Colored>;
}

/** A round nobody has been asked about yet. */
export function RoundCard({ round }: { round: Round }) {
  const goTo = useGoTo();
  const { now } = useDemo();
  const colors = softCard(activityColors[round.activity], useDark());
  const lines = [displayTitle(round.title), `${day(round.nextAt, now)} ${clock(round.nextAt)}`, copy.home.question(onDay(askedOn(round), now))];
  return <Colored colors={colors}><Pressable accessibilityRole="button" accessibilityLabel={lines.join('. ')} onPress={() => { tap(); goTo(activityColors[round.activity], { pathname: '/round/[id]', params: { id: round.id } }); }} style={({ pressed }) => [styles.card, { backgroundColor: colors.page }, pressed && styles.pressed]}>
    <ActivityIcon activity={round.activity} size={54} />
    <View style={styles.text}><YText kind="strong" numberOfLines={2}>{lines[0]}</YText><YText kind="heading">{lines[1]}</YText><YText kind="small">{lines[2]}</YText></View>
  </Pressable></Colored>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md + 2, borderRadius: radius.panel, paddingHorizontal: spacing.lg + 2, paddingVertical: spacing.lg, minHeight: 88 },
  text: { flex: 1, gap: 1 }, pressed: { transform: [{ scale: 0.98 }], opacity: 0.85 },
});
