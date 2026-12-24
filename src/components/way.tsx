import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { Face } from '@/components/figure';
import { YText } from '@/components/ui';
import { Wave } from '@/components/water';
import { copy } from '@/design/copy';
import { radius, spacing, useColors } from '@/design/tokens';
import { Person, Progress } from '@/types';
import { displayName, nameList } from '@/utils/names';

const face = 42;
const step = 24;
const placeOf = (progress?: Progress | null) => progress === 'there' ? 2 : progress === 'on_the_way' ? 1 : 0;

/** Everyone starts on the left bank, swims, and gets out on the right. People say it themselves, there is no location. */
export function Way({ people, progress, meId }: { people: Person[]; progress: (person: Person) => Progress | null | undefined; meId: string }) {
  const colors = useColors();
  const still = useReducedMotion();
  const [width, setWidth] = useState(0);
  const places = [0, 1, 2].map((place) => people.filter((person) => placeOf(progress(person)) === place));
  const mine = places.findIndex((place) => place.some((person) => person.id === meId));
  const label = places.flatMap((place, index) => place.length ? [`${copy.room.places[index]}: ${nameList(place.map((person) => person.id === meId ? copy.you : displayName(person.name)), 10)}`] : []).join('. ');
  /** Three fit next to each other. With more, the last spot says how many. */
  const spots = places.flatMap((place, column) => {
    const shown = place.length > 3 ? 2 : place.length;
    const count = Math.min(3, place.length);
    const left = (index: number) => width / 3 * (column + 0.5) - (face + step * (count - 1)) / 2 + step * index;
    return [...place.slice(0, shown).map((person, index) => ({ key: person.id, column, x: left(index), index, content: <Face person={person} size={face} /> })),
      ...(place.length > 3 ? [{ key: `more-${column}`, column, x: left(2), index: 2, content: <View style={[styles.more, { backgroundColor: colors.page }]}><YText allowFontScaling={false} kind="small" color={colors.text}>{`+${place.length - shown}`}</YText></View> }] : [])];
  });
  return <View accessible accessibilityLabel={label} style={styles.way}>
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={[styles.river, { backgroundColor: colors.waveBack }]}>
      <View style={styles.front}><Wave color={colors.waveFront} height={42} bottom={0} seconds={9} /></View>
      <View style={[styles.bank, styles.left, { backgroundColor: colors.sand }]} /><View style={[styles.bank, styles.right, { backgroundColor: colors.sand }]} />
      {width ? spots.map((spot) => <Animated.View key={spot.key} style={[styles.spot, { zIndex: (spot.column === 1 ? 0 : 20) + 5 - spot.index, transform: [{ translateX: spot.x }, { translateY: spot.column === 1 ? 3 : 0 }] }, still ? undefined : { transitionProperty: 'transform', transitionDuration: '900ms', transitionTimingFunction: 'ease-in-out' }]}>{spot.content}</Animated.View>) : null}
    </View>
    <View style={styles.labels}>{copy.room.places.map((place, index) => <YText key={place} kind="small" center color={index === mine ? colors.blueText : colors.soft} style={styles.label}>{place}</YText>)}</View>
  </View>;
}

const styles = StyleSheet.create({
  way: { gap: spacing.sm },
  river: { height: 104, borderRadius: radius.card, overflow: 'hidden' },
  front: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 10 },
  bank: { position: 'absolute', bottom: -34, width: '44%', height: 76, borderRadius: 60, zIndex: 12 }, left: { left: '-8%' }, right: { right: '-8%' },
  spot: { position: 'absolute', left: 0, bottom: 28 },
  more: { width: face - 4, height: face - 4, borderRadius: face, margin: 2, alignItems: 'center', justifyContent: 'center' },
  labels: { flexDirection: 'row' }, label: { flex: 1 },
});
