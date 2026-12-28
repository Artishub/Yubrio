import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Face } from '@/components/figure';
import { Icon } from '@/components/icons';
import { tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { spacing, useColors } from '@/design/tokens';
import { useDemo } from '@/stores/demo-store';
import { Person } from '@/types';
import { displayName } from '@/utils/names';
import { clock } from '@/utils/when';

/** People as a grid, four in a row. Tap to choose, tap again to undo. */
export function PeoplePicker({ people, selected, onChange }: { people: Person[]; selected: string[]; onChange: (ids: string[]) => void }) {
  const colors = useColors();
  const { availability } = useDemo();
  return <View style={styles.grid}>{people.map((person) => {
    const chosen = selected.includes(person.id);
    const name = displayName(person.name);
    const free = availability.find((item) => item.personId === person.id);
    const until = free ? copy.time.until(clock(free.expiresAt)) : '';
    return <Pressable key={person.id} accessibilityRole="checkbox" accessibilityLabel={free ? `${name}, ${copy.friends.free} ${until}` : name} aria-checked={chosen} onPress={() => { tap(); onChange(chosen ? selected.filter((id) => id !== person.id) : [...selected, person.id]); }} style={({ pressed }) => [styles.person, pressed && styles.pressed]}>
      <View style={[styles.face, { borderColor: chosen ? colors.main : 'transparent' }]}><Face person={person} size={60} />{chosen ? <View style={[styles.check, { backgroundColor: colors.main, borderColor: colors.page }]}><Icon name="check" size={13} color={colors.onMain} /></View> : null}</View>
      <YText kind="heading" center numberOfLines={1} style={styles.name}>{name}</YText>{until ? <YText kind="small" center numberOfLines={1} style={styles.name}>{until}</YText> : null}
    </Pressable>;
  })}</View>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.sm, rowGap: spacing.lg },
  person: { width: '25%', alignItems: 'center' }, pressed: { transform: [{ scale: 0.95 }] }, name: { width: '100%' },
  face: { borderRadius: 999, borderWidth: 4, padding: 3, marginBottom: spacing.xs }, check: { position: 'absolute', right: -5, bottom: -3, width: 28, height: 28, borderRadius: 14, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
});
