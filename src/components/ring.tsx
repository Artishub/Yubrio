import React, { useEffect, useRef, useState } from 'react';
import { PixelRatio, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { AnimatedStyle, useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { Face } from '@/components/figure';
import { ActivityIcon } from '@/components/icons';
import { soft, spring } from '@/components/motion';
import { YText } from '@/components/ui';
import { ActivityType, useColors } from '@/design/tokens';
import { Seat } from '@/utils/seats';

const turn = 2 * Math.PI;
const most = 8;

/** Runs from `start` to `to` when the ring appears, and later to every new value. */
function useRunning(to: number, start: number, wait: number, ms: number) {
  const still = useReducedMotion();
  const [value, setValue] = useState(still ? to : start);
  const current = useRef(value);
  useEffect(() => {
    const from = current.current;
    if (from === to) return;
    const started = Date.now();
    let frame = requestAnimationFrame(function step() {
      const time = still ? 1 : Math.min(1, Math.max(0, Date.now() - started - wait) / ms);
      current.current = from + (to - from) * (1 - (1 - time) ** 3);
      setValue(current.current);
      if (time < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [ms, still, to, wait]);
  return value;
}

/** One line from your place to the last yes. Your own part runs the other way and closes the ring. */
function Line({ size, radius, width, step, mine, others, entering, closing }: { size: number; radius: number; width: number; step: number; mine: boolean; others: number; entering: boolean; closing: boolean }) {
  const colors = useColors();
  const middle = size / 2;
  const open = step / 2, start = mine ? -step / 2 : open, end = open + others * step;
  const from = useRunning(start, entering || closing ? open : start, closing ? 540 : 160, 650);
  const to = useRunning(end, entering ? open : end, 160, 420 + others * 60);
  const at = (value: number) => `${middle + radius * Math.cos(turn / 4 + value)} ${middle + radius * Math.sin(turn / 4 + value)}`;
  return <Svg width={size} height={size} style={StyleSheet.absoluteFill} aria-hidden>
    <Circle cx={middle} cy={middle} r={radius} fill="none" stroke={colors.main} strokeOpacity={0.18} strokeWidth={width} />
    {to - from > turn - 0.01 ? <Circle cx={middle} cy={middle} r={radius} fill="none" stroke={colors.main} strokeWidth={width} /> : to - from > 0.001 ? <Path d={`M${at(from)}A${radius} ${radius} 0 ${to - from > Math.PI ? 1 : 0} 1 ${at(to)}`} fill="none" stroke={colors.main} strokeWidth={width} /> : null}
  </Svg>;
}

const pop: AnimatedStyle<ViewStyle> = { animationName: { from: { opacity: 0, transform: [{ scale: 0.4 }] }, '40%': { opacity: 1 }, to: { opacity: 1, transform: [{ scale: 1 }] } }, animationDuration: '420ms', animationTimingFunction: spring, animationFillMode: 'backwards' };

/** Someone's place in the ring, as wide as `size`. Whoever comes in while you look pops up, `late` says that they had no place before. */
function Place({ x, y, size, order, faded, late, entering, jump, children }: { x: number; y: number; size: number; order: number; faded: boolean; late: boolean; entering: boolean; /** The way there and back when everyone jumps. */ jump?: { x: number; y: number }; children: React.ReactNode }) {
  const colors = useColors();
  const still = useReducedMotion();
  const [wasFaded] = useState(faded);
  const home = { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] };
  const moving: AnimatedStyle<ViewStyle> | null = still ? null
    : jump && !faded ? { animationName: { from: home, '35%': { transform: [{ translateX: jump.x }, { translateY: jump.y }, { scale: 1.16 }] }, to: home }, animationDuration: '460ms', animationDelay: `${order * 70}ms`, animationTimingFunction: soft }
    : late || (wasFaded && !faded) ? pop
    : entering ? { ...pop, animationDelay: `${120 + order * 60}ms` } : null;
  const edge = { width: size, height: size };
  return <Animated.View style={[styles.place, edge, { transform: [{ translateX: PixelRatio.roundToNearestPixel(x - size / 2) }, { translateY: PixelRatio.roundToNearestPixel(y - size / 2) }], transitionProperty: 'transform', transitionDuration: still ? '0ms' : '420ms', transitionTimingFunction: soft }]}>
    <Animated.View style={[styles.seat, edge, { backgroundColor: colors.page }, moving]}><View style={faded && styles.faded}>{children}</View></Animated.View>
  </Animated.View>;
}

type RingProps = { seats: Seat[]; size: number; children?: React.ReactNode; /** The line runs around and the faces come in one after the other. */ entering?: boolean; /** Your own part closes after a moment. */ closing?: boolean; /** Everyone jumps once, one after the other. */ party?: boolean };
/** Everyone around one meetup. The first seat is at the bottom and closest to the button, that is you. The ring closes with every yes. */
export function Ring({ seats, size, entering = false, closing = false, party = false, children }: RingProps) {
  const colors = useColors();
  const still = useReducedMotion();
  const shown = seats.length > most ? seats.slice(0, most - 1) : seats;
  const hidden = seats.length - shown.length;
  const count = shown.length + (hidden ? 1 : 0);
  const step = turn / count;
  const face = Math.min(size * 0.24, count > 2 ? size * 0.56 * Math.sin(Math.PI / count) : size);
  const own = face * 1.2;
  const width = Math.max(6, size * 0.042);
  const cut = Math.max(3, size * 0.017);
  const middle = size / 2;
  const line = middle - own / 2 - cut;
  const others = shown.slice(1).filter((seat) => seat.filled).length + (hidden && seats[seats.length - 1].filled ? 1 : 0);
  const [early] = useState(() => shown.map(({ person }) => person.id));
  const place = (index: number, diameter: number, key: string, faded: boolean, content: React.ReactNode) => {
    const x = Math.cos(turn / 4 + index * step), y = Math.sin(turn / 4 + index * step);
    return <Place key={key} x={middle + line * x} y={middle + line * y} size={diameter + cut * 2} order={index} faded={faded} late={key !== 'more' && !early.includes(key)} entering={entering} jump={party ? { x: x * size * 0.05, y: y * size * 0.05 } : undefined}>{content}</Place>;
  };
  return <View style={{ width: size, height: size }}>
    <Animated.View style={[StyleSheet.absoluteFill, party && !still ? { animationName: { from: { transform: [{ scale: 1 }] }, '30%': { transform: [{ scale: 1.045 }] }, to: { transform: [{ scale: 1 }] } }, animationDuration: '420ms', animationTimingFunction: soft } : null]}><Line size={size} radius={line} width={width} step={step} mine={Boolean(seats[0]?.filled)} others={others} entering={entering} closing={closing} /></Animated.View>
    <View style={[styles.middle, { paddingBottom: own * 0.36 }]}>{children}</View>
    <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
      {shown.map(({ person, faded }, index) => { const diameter = index ? face : own; return place(index, diameter, person.id, faded, <Face person={person} size={diameter} />); })}
      {hidden ? place(most - 1, face, 'more', false, <View style={[styles.seat, { width: face, height: face, backgroundColor: colors.quiet }]}><YText allowFontScaling={false} kind="label">{`+${hidden}`}</YText></View>) : null}
    </View>
  </View>;
}

/** What stands inside the ring: the time as large as it fits, with a word above or below. */
export function RingTime({ size, time, above, below, activity }: { size: number; time: string; above?: string; below?: string; activity?: ActivityType }) {
  const fontSize = Math.min(size * (activity ? 0.13 : 0.18), size * (time.length > 5 ? 0.38 : 0.42) / (time.length * 0.56));
  const note = { fontSize: Math.max(13, size * 0.05), lineHeight: Math.max(17, size * 0.066) };
  return <>
    {activity ? <ActivityIcon activity={activity} size={size * 0.2} /> : null}
    {above ? <YText kind="heading" allowFontScaling={false} style={note}>{above}</YText> : null}
    <YText kind="title" accessibilityRole="text" allowFontScaling={false} style={{ fontSize, lineHeight: fontSize * 1.12 }}>{time}</YText>
    {below ? <YText kind="heading" allowFontScaling={false} style={note}>{below}</YText> : null}
  </>;
}

/** The ring without faces, for a small card or one of several times: how many are in. */
export function SmallRing({ filled, of, size, text }: { filled: number; of: number; size: number; text?: string }) {
  const colors = useColors();
  const width = size * 0.15;
  const line = (size - width) / 2;
  return <View aria-hidden style={{ width: size, height: size }}>
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={StyleSheet.absoluteFill}><G transform={`rotate(-90 ${size / 2} ${size / 2})`}><Circle cx={size / 2} cy={size / 2} r={line} fill="none" stroke={colors.main} strokeOpacity={0.2} strokeWidth={width} />{filled ? <Circle cx={size / 2} cy={size / 2} r={line} fill="none" stroke={colors.main} strokeWidth={width} strokeDasharray={[turn * line * Math.min(1, filled / of), turn * line]} /> : null}</G></Svg>
    <View style={styles.middle}><YText allowFontScaling={false} kind="label">{text ?? filled}</YText></View>
  </View>;
}

const styles = StyleSheet.create({
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  place: { position: 'absolute', left: 0, top: 0 }, seat: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' }, faded: { opacity: 0.42 },
});
