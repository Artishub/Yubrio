import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActivityIcon } from '@/components/icons';
import { tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { activityChoices, ActivityType, radius, spacing, useColors } from '@/design/tokens';

export function ActivityGrid({ selected, onSelect }: { selected?: ActivityType; onSelect: (activity: ActivityType) => void }) {
  const colors = useColors();
  return <View style={styles.activities}>{activityChoices.map((activity) => { const chosen = selected === activity; return <Pressable key={activity} accessibilityRole="button" accessibilityLabel={copy.activities[activity].name} aria-pressed={chosen} onPress={() => { tap(); onSelect(activity); }} style={({ pressed }) => [styles.activity, { backgroundColor: chosen ? colors.main : colors.field }, pressed && styles.pressed]}><ActivityIcon activity={activity} size={58} /><YText kind="label" center numberOfLines={1} maxFontSizeMultiplier={1.3} color={chosen ? colors.onMain : colors.text}>{copy.activities[activity].name}</YText></Pressable>; })}</View>;
}

const styles = StyleSheet.create({
  activities: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  activity: { flexGrow: 1, flexBasis: '30%', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.lg, paddingBottom: spacing.md, borderRadius: radius.panel }, pressed: { transform: [{ scale: 0.96 }] },
});
