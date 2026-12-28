import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ActivityIcon } from '@/components/icons';
import { SmallRing } from '@/components/ring';
import { Colored, tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { activityColors, openPage, radius, spacing } from '@/design/tokens';
import { useDemo } from '@/stores/demo-store';
import { Room } from '@/types';
import { displayName, displayTitle } from '@/utils/names';
import { answerSeats } from '@/utils/seats';
import { startLabel } from '@/utils/when';

/** One meetup in a list, in the color of its activity. */
export function PlanCard({ room }: { room: Room }) {
  const router = useRouter();
  const { me, people, now } = useDemo();
  const seats = answerSeats(room, people, me);
  const filled = seats.filter((seat) => seat.filled).length;
  const title = displayTitle(room.title);
  const time = room.times.length ? copy.time.open : startLabel(room, now);
  const creator = seats.find((seat) => seat.person.id === room.creatorId)?.person.name ?? '';
  const when = room.joined ? time : copy.home.asksWhen(displayName(creator), time);
  const color = activityColors[room.activity];
  return <Colored colors={openPage(color)}><Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${when}. ${copy.home.count(filled)}`} onPress={() => { tap(); router.push({ pathname: '/room/[id]', params: { id: room.id } }); }} style={({ pressed }) => [styles.card, { backgroundColor: color }, pressed && styles.pressed]}>
    <ActivityIcon activity={room.activity} size={54} />
    <View style={styles.text}><YText kind="strong" numberOfLines={2}>{title}</YText><YText kind="heading" numberOfLines={2}>{when}</YText></View>
    <SmallRing filled={filled} of={seats.length} size={48} />
  </Pressable></Colored>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md + 2, borderRadius: radius.panel, paddingHorizontal: spacing.lg + 2, paddingVertical: spacing.lg, minHeight: 88 },
  text: { flex: 1, gap: 1 }, pressed: { transform: [{ scale: 0.98 }], opacity: 0.85 },
});
