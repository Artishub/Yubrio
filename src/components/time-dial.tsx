import React, { useState } from 'react';
import { PanResponder, Platform, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Svg, { Circle, G } from 'react-native-svg';
import { YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { fixed, radius, spacing, type, useColors } from '@/design/tokens';
import { quarterHour, typedTime } from '@/lib/validation/rules';
import { clock } from '@/utils/when';

const thumb = 54;
const band = 30;
const turn = 2 * Math.PI;

/**
 * A big time inside a wheel that snaps to quarter hours. Works with drag, tap, arrow keys and screen reader gestures.
 * The time itself is a field: any minute from `min` to `max` can be typed. The wheel can start later, at `wheelFrom`.
 */
export function TimeDial({ label, value, min, max, wheelFrom = min, onChange }: { label: string; value: number; min: number; max: number; wheelFrom?: number; onChange: (time: number) => void }) {
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const size = Math.round(Math.max(210, Math.min(310, width - 90, height * 0.4)));
  const middle = size / 2;
  const line = middle - thumb / 2;
  const first = Math.ceil(wheelFrom / quarterHour) * quarterHour;
  const last = Math.max(first, Math.floor(max / quarterHour) * quarterHour);
  const part = Math.min(1, Math.max(0, (value - first) / Math.max(quarterHour, last - first)));
  /** What is in the field while someone types. It starts empty, with the time so far behind it. */
  const [typed, setTyped] = useState<string>();
  const [wrong, setWrong] = useState(false);
  const change = (time: number) => {
    const next = Math.min(last, Math.max(first, time));
    setTyped(undefined); setWrong(false);
    if (next === value) return;
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    onChange(next);
  };
  /** From the top, clockwise. A drag stops at both ends instead of jumping from one to the other. */
  const follow = (x: number, y: number, dragging: boolean) => {
    const touched = (Math.atan2(y - middle, x - middle) / turn + 1.25) % 1;
    const nearTop = touched < 0.04 || touched > 0.96;
    const next = (dragging || nearTop) && Math.abs(touched - part) > 0.5 ? Math.round(part) : touched;
    change(first + Math.round(next * (last - first) / quarterHour) * quarterHour);
  };
  /** Up to the next quarter hour, also from a time in between. */
  const step = (forward: boolean) => change((forward ? Math.floor(value / quarterHour) + 1 : Math.ceil(value / quarterHour) - 1) * quarterHour);
  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: ({ nativeEvent }) => follow(nativeEvent.locationX, nativeEvent.locationY, false),
    onPanResponderMove: ({ nativeEvent }) => follow(nativeEvent.locationX, nativeEvent.locationY, true),
  });
  const keyboard = Platform.OS === 'web' ? { tabIndex: 0 as const, onKeyDown: (event: { key: string; preventDefault: () => void }) => {
    const forward = event.key === 'ArrowRight' || event.key === 'ArrowUp';
    if (forward || event.key === 'ArrowLeft' || event.key === 'ArrowDown') { event.preventDefault(); step(forward); }
  } } : {};
  const text = clock(value);
  const twelve = /[ap]m$/i.test(text);
  /** The time counts with every digit, because on a phone a tap on the button does not leave the field first. */
  const write = (line: string) => {
    const time = typedTime(line, { min, max, current: value, twelve });
    setTyped(line); setWrong(time === null && /\d\D*\d\d\D*$/.test(line));
    if (time !== null) onChange(time);
  };
  const leave = () => { setWrong(Boolean(typed?.trim()) && typedTime(typed!, { min, max, current: value, twelve }) === null); setTyped(undefined); };
  const hole = size - 2 * thumb;
  const fontSize = Math.min(68, (hole - 2 * spacing.lg) / (text.length * 0.56));
  return <View style={styles.all}><View style={[styles.dial, { width: size, height: size }]}>
    <View
      {...responder.panHandlers} {...keyboard}
      accessible role="slider" aria-label={label} aria-valuemin={0} aria-valuemax={(last - first) / quarterHour} aria-valuenow={Math.round(part * (last - first) / quarterHour)} aria-valuetext={text}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(event) => step(event.nativeEvent.actionName === 'increment')}
      style={[styles.dial, { width: size, height: size }, Platform.OS === 'web' && ({ touchAction: 'none', cursor: 'pointer' } as object)]}
    >
      <Svg pointerEvents="none" width={size} height={size} viewBox={`0 0 ${size} ${size}`}><G transform={`rotate(-90 ${middle} ${middle})`}>
        <Circle cx={middle} cy={middle} r={line} fill="none" stroke={colors.main} strokeOpacity={0.15} strokeWidth={band} />
        {part ? <Circle cx={middle} cy={middle} r={line} fill="none" stroke={colors.main} strokeWidth={band} strokeLinecap="round" strokeDasharray={[turn * line * part, turn * line]} /> : null}
      </G></Svg>
      <View pointerEvents="none" style={[styles.thumb, { left: middle + line * Math.sin(part * turn) - thumb / 2, top: middle - line * Math.cos(part * turn) - thumb / 2 }]} />
    </View>
    {/* On top of the wheel, so that a swipe through the middle still scrolls the page. */}
    <View style={[styles.hole, { left: thumb, top: thumb, width: hole, height: hole }]}>
      <TextInput accessibilityLabel={copy.create.typeTime} value={typed ?? text} onChangeText={write} onFocus={() => setTyped('')} onBlur={leave} placeholder={text} placeholderTextColor={colors.soft} keyboardType={twelve ? 'default' : 'number-pad'} returnKeyType="done" maxLength={12} allowFontScaling={false} selectionColor={colors.main}
        style={[type.clock, styles.time, { width: hole - spacing.lg, fontSize, height: fontSize * 1.4, lineHeight: fontSize * 1.1, color: colors.text, backgroundColor: colors.quiet }]} />
    </View>
  </View>
    <YText kind="small" center accessibilityLiveRegion="polite" color={wrong ? colors.redText : undefined}>{wrong ? copy.create.timeWrong : copy.create.timeHint}</YText>
  </View>;
}

const styles = StyleSheet.create({
  all: { gap: spacing.md },
  dial: { alignSelf: 'center', borderRadius: 999 },
  thumb: { position: 'absolute', width: thumb, height: thumb, borderRadius: thumb / 2, backgroundColor: fixed.white, boxShadow: fixed.shadow },
  hole: { position: 'absolute', borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  time: { textAlign: 'center', padding: 0, borderRadius: radius.field },
});
