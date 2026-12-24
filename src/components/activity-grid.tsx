import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActivityIcon } from '@/components/icons';
import { tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { activityChoices, ActivityType, spacing, useColors } from '@/design/tokens';

export function ActivityGrid({ selected, onSelect }: { selected?: ActivityType; onSelect: (activity: ActivityType) => void }) {
  const colors = useColors();
  return <View style={styles.activities}>{activityChoices.map((activity) => <Pressable key={activity} accessibilityRole="button" accessibilityLabel={copy.activities[activity].name} aria-pressed={selected === activity} onPress={() => { tap(); onSelect(activity); }} style={[styles.activity, { backgroundColor: selected === activity ? colors.bluePale : colors.field, borderColor: selected === activity ? colors.blue : 'transparent' }]}><ActivityIcon activity={activity} size={56} /><YText kind="strong" center>{copy.activities[activity].name}</YText></Pressable>)}</View>;
}

const styles = StyleSheet.create({
  activities: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md + 2 },
  activity: { flexGrow: 1, flexBasis: '42%', alignItems: 'center', gap: spacing.sm + 2, paddingTop: spacing.xl - 2, paddingBottom: spacing.lg, borderRadius: 24, borderWidth: 3 },
});
