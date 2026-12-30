import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActivityIcon } from '@/components/icons';
import { Rise } from '@/components/motion';
import { tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { activityChoices, ActivityType, radius, spacing, useColors } from '@/design/tokens';

export function ActivityGrid({ selected, onSelect }: { selected?: ActivityType; onSelect: (activity: ActivityType) => void }) {
  const colors = useColors();
  return <View style={styles.activities}>{activityChoices.map((activity, index) => { const chosen = selected === activity; return <Rise key={activity} order={index + 2} style={styles.place}><Pressable accessibilityRole="button" accessibilityLabel={copy.activities[activity].name} aria-pressed={chosen} onPress={() => { tap(); onSelect(activity); }} style={({ pressed }) => [styles.activity, { backgroundColor: chosen ? colors.main : colors.field }, pressed && styles.pressed]}><ActivityIcon activity={activity} size={58} /><YText kind="label" center numberOfLines={1} maxFontSizeMultiplier={1.3} color={chosen ? colors.onMain : colors.text}>{copy.activities[activity].name}</YText></Pressable></Rise>; })}</View>;
}

const styles = StyleSheet.create({
  activities: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  place: { flexGrow: 1, flexBasis: '30%' }, activity: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.lg, paddingBottom: spacing.md, borderRadius: radius.panel }, pressed: { transform: [{ scale: 0.96 }] },
});
