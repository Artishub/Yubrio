import React, { useState } from 'react';
import { PanResponder, Platform, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { YText } from '@/components/ui';
import { fixed, radius, spacing, useColors } from '@/design/tokens';
import { clock } from '@/utils/when';

const thumb = 46;
const halfHour = 30 * 60 * 1000;

/** A big time and a slider that snaps to half hours. Works with drag, tap, arrow keys and screen reader gestures. */
export function TimeSlider({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (time: number) => void }) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const change = (time: number) => {
    const next = Math.min(max, Math.max(min, time));
    if (next === value) return;
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    onChange(next);
  };
  const track = Math.max(1, width - thumb);
  const follow = (x: number) => change(min + Math.round((x - thumb / 2) / track * (max - min) / halfHour) * halfHour);
  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (event) => follow(event.nativeEvent.locationX),
    onPanResponderMove: (event) => follow(event.nativeEvent.locationX),
  });
  const keyboard = Platform.OS === 'web' ? { tabIndex: 0 as const, onKeyDown: (event: { key: string; preventDefault: () => void }) => {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 0;
    if (step) { event.preventDefault(); change(value + step * halfHour); }
  } } : {};
  return <View style={[styles.card, { backgroundColor: colors.field }]}>
    <YText kind="huge" center aria-hidden>{clock(value)}</YText>
    <View
      {...responder.panHandlers} {...keyboard}
      accessible role="slider" aria-label={label} aria-valuemin={0} aria-valuemax={(max - min) / halfHour} aria-valuenow={(value - min) / halfHour} aria-valuetext={clock(value)}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(event) => change(value + (event.nativeEvent.actionName === 'increment' ? halfHour : -halfHour))}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={[styles.slider, Platform.OS === 'web' && ({ touchAction: 'none', cursor: 'pointer' } as object)]}
    >
      <View pointerEvents="none" style={[styles.track, { backgroundColor: colors.waveFront }]} />
      <View pointerEvents="none" style={[styles.thumb, { borderColor: colors.blue, left: (value - min) / (max - min) * track }]} />
    </View>
    <View style={styles.ends}><YText kind="small">{clock(min)}</YText><YText kind="small">{clock(max)}</YText></View>
  </View>;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, padding: spacing.xl, gap: spacing.sm },
  slider: { height: 52, justifyContent: 'center' },
  track: { height: 18, borderRadius: 9 },
  thumb: { position: 'absolute', top: 3, width: thumb, height: thumb, borderRadius: thumb / 2, borderWidth: 7, backgroundColor: fixed.white },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
});
