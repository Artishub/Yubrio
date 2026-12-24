import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Faces } from '@/components/figure';
import { ActivityIcon } from '@/components/icons';
import { tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { activityColors, fixed, radius, spacing, useColors, useDark } from '@/design/tokens';
import { useDemo } from '@/stores/demo-store';
import { Person, Room } from '@/types';
import { displayTitle } from '@/utils/names';
import { startLabel } from '@/utils/when';

/** Everyone in a meetup, as far as this person may see them, without yourself. */
export function otherMembers(room: Room, friends: Person[], me: Person) {
  const known = new Map([...friends, ...(room.participantDetails ?? [])].map((person) => [person.id, person]));
  return room.people.flatMap((id) => id !== me.id && known.has(id) ? [known.get(id)!] : []);
}

export function PlanCard({ room, open }: { room: Room; open?: boolean }) {
  const colors = useColors();
  const dark = useDark();
  const router = useRouter();
  const { me, people, now } = useDemo();
  const title = displayTitle(room.title);
  const when = room.times.length ? copy.time.open : startLabel(room, now);
  return <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${when}${open ? `. ${copy.plans.answer}` : ''}`} onPress={() => { tap(); router.push({ pathname: '/room/[id]', params: { id: room.id } }); }} style={({ pressed }) => [styles.card, { backgroundColor: dark ? colors.field : activityColors[room.activity] }, pressed && styles.pressed]}>
    <ActivityIcon activity={room.activity} size={46} />
    <View style={styles.text}><YText kind="strong" numberOfLines={2} color={dark ? colors.text : fixed.ink}>{title}</YText><YText kind="small" color={dark ? colors.soft : fixed.inkSoft}>{when}</YText></View>
    {open ? <YText kind="heading" color={colors.blueText}>{copy.plans.answer}</YText> : <Faces people={otherMembers(room, people, me)} size={32} shown={2} />}
  </Pressable>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, borderRadius: radius.card, padding: spacing.lg + 2 },
  text: { flex: 1, gap: 2 }, pressed: { opacity: 0.7 },
});
