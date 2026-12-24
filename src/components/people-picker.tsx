import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Face } from '@/components/figure';
import { tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { spacing, useColors } from '@/design/tokens';
import { useDemo } from '@/stores/demo-store';
import { Person } from '@/types';
import { displayName } from '@/utils/names';

/** People as a grid, three in a row. Tap to choose, tap again to undo. */
export function PeoplePicker({ people, selected, onChange }: { people: Person[]; selected: string[]; onChange: (ids: string[]) => void }) {
  const colors = useColors();
  const { availability } = useDemo();
  const isFree = (person: Person) => availability.some((item) => item.personId === person.id);
  return <View style={styles.grid}>{people.map((person) => {
    const chosen = selected.includes(person.id);
    const name = displayName(person.name);
    return <View key={person.id} style={styles.cell}><Pressable accessibilityRole="checkbox" accessibilityLabel={isFree(person) ? `${name}, ${copy.friends.free}` : name} aria-checked={chosen} onPress={() => { tap(); onChange(chosen ? selected.filter((id) => id !== person.id) : [...selected, person.id]); }} style={[styles.person, { borderColor: chosen ? colors.blue : 'transparent' }, chosen && { backgroundColor: colors.bluePale }]}>
      <Face person={person} size={64} free={isFree(person)} /><YText kind="heading" center color={colors.text} numberOfLines={1}>{name}</YText>
    </Pressable></View>;
  })}</View>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs, rowGap: spacing.md },
  cell: { width: '33.33%', paddingHorizontal: spacing.xs },
  person: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md, borderRadius: 22, borderWidth: 3 },
});
