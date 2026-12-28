import React from 'react';
import { PanResponder, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Svg, { Circle, G } from 'react-native-svg';
import { YText } from '@/components/ui';
import { fixed, useColors } from '@/design/tokens';
import { clock } from '@/utils/when';

const thumb = 54;
const band = 30;
const halfHour = 30 * 60 * 1000;
const turn = 2 * Math.PI;

/** A big time inside a wheel that snaps to half hours. Works with drag, tap, arrow keys and screen reader gestures. */
export function TimeDial({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (time: number) => void }) {
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const size = Math.round(Math.max(210, Math.min(310, width - 90, height * 0.4)));
  const middle = size / 2;
  const line = middle - thumb / 2;
  const part = (value - min) / Math.max(halfHour, max - min);
  const change = (time: number) => {
    const next = Math.min(max, Math.max(min, time));
    if (next === value) return;
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    onChange(next);
  };
  /** From the top, clockwise. A drag stops at both ends instead of jumping from one to the other. */
  const follow = (x: number, y: number, dragging: boolean) => {
    const touched = (Math.atan2(y - middle, x - middle) / turn + 1.25) % 1;
    const nearTop = touched < 0.04 || touched > 0.96;
    const next = (dragging || nearTop) && Math.abs(touched - part) > 0.5 ? Math.round(part) : touched;
    change(min + Math.round(next * (max - min) / halfHour) * halfHour);
  };
  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: ({ nativeEvent }) => follow(nativeEvent.locationX, nativeEvent.locationY, false),
    onPanResponderMove: ({ nativeEvent }) => follow(nativeEvent.locationX, nativeEvent.locationY, true),
  });
  const keyboard = Platform.OS === 'web' ? { tabIndex: 0 as const, onKeyDown: (event: { key: string; preventDefault: () => void }) => {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 0;
    if (step) { event.preventDefault(); change(value + step * halfHour); }
  } } : {};
  const text = clock(value);
  const hole = size - 2 * thumb;
  const fontSize = Math.min(68, hole / (text.length * 0.56));
  return <View style={[styles.dial, { width: size, height: size }]}>
    <View
      {...responder.panHandlers} {...keyboard}
      accessible role="slider" aria-label={label} aria-valuemin={0} aria-valuemax={(max - min) / halfHour} aria-valuenow={(value - min) / halfHour} aria-valuetext={text}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(event) => change(value + (event.nativeEvent.actionName === 'increment' ? halfHour : -halfHour))}
      style={[styles.dial, { width: size, height: size }, Platform.OS === 'web' && ({ touchAction: 'none', cursor: 'pointer' } as object)]}
    >
      <Svg pointerEvents="none" width={size} height={size} viewBox={`0 0 ${size} ${size}`}><G transform={`rotate(-90 ${middle} ${middle})`}>
        <Circle cx={middle} cy={middle} r={line} fill="none" stroke={colors.main} strokeOpacity={0.15} strokeWidth={band} />
        {part ? <Circle cx={middle} cy={middle} r={line} fill="none" stroke={colors.main} strokeWidth={band} strokeLinecap="round" strokeDasharray={[turn * line * part, turn * line]} /> : null}
      </G></Svg>
      <View pointerEvents="none" style={[styles.thumb, { left: middle + line * Math.sin(part * turn) - thumb / 2, top: middle - line * Math.cos(part * turn) - thumb / 2 }]} />
    </View>
    {/* On top of the wheel, so that a swipe through the middle still scrolls the page. */}
    <View aria-hidden style={[styles.hole, { left: thumb, top: thumb, width: hole, height: hole }]}><YText kind="clock" allowFontScaling={false} style={{ fontSize, lineHeight: fontSize * 1.1 }}>{text}</YText></View>
  </View>;
}

const styles = StyleSheet.create({
  dial: { alignSelf: 'center', borderRadius: 999 },
  thumb: { position: 'absolute', width: thumb, height: thumb, borderRadius: thumb / 2, backgroundColor: fixed.white, boxShadow: fixed.shadow },
  hole: { position: 'absolute', borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
});
