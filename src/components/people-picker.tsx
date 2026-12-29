import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Face } from '@/components/figure';
import { Icon } from '@/components/icons';
import { Chip, Chips, tap, YText } from '@/components/ui';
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

/** Groups as a shortcut, and below them everyone, those who have time first. `children` are more shortcuts. */
export function PeopleAndGroups({ everyone, chosen, onChange, children }: { everyone: boolean; chosen: string[]; onChange: (ids: string[], everyone: boolean) => void; children?: React.ReactNode }) {
  const { people, circles, availability } = useDemo();
  const groups = circles.filter((circle) => circle.memberIds.length);
  const inGroup = (ids: string[]) => !everyone && ids.every((id) => chosen.includes(id));
  const isFree = (id: string) => Number(availability.some((item) => item.personId === id));
  return <>
    <Chips><Chip label={copy.create.everyone} selected={everyone} onPress={() => onChange(everyone ? [] : people.map((person) => person.id), !everyone)} />
      {children}
      {groups.map((group) => <Chip key={group.id} label={group.name} selected={inGroup(group.memberIds)} onPress={() => onChange(inGroup(group.memberIds) ? chosen.filter((id) => !group.memberIds.includes(id)) : [...new Set([...(everyone ? [] : chosen), ...group.memberIds])], false)} />)}</Chips>
    <PeoplePicker people={[...people].sort((a, b) => isFree(b.id) - isFree(a.id))} selected={chosen} onChange={(ids) => onChange(ids, false)} />
  </>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.sm, rowGap: spacing.lg },
  person: { width: '25%', alignItems: 'center' }, pressed: { transform: [{ scale: 0.95 }] }, name: { width: '100%' },
  face: { borderRadius: 999, borderWidth: 4, padding: 3, marginBottom: spacing.xs }, check: { position: 'absolute', right: -5, bottom: -3, width: 28, height: 28, borderRadius: 14, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
});
