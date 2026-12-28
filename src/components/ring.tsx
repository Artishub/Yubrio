import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { Face } from '@/components/figure';
import { ActivityIcon } from '@/components/icons';
import { YText } from '@/components/ui';
import { ActivityType, useColors } from '@/design/tokens';
import { Seat } from '@/utils/seats';

const turn = 2 * Math.PI;
const most = 8;

/** Runs from 0 to 1 when `on` becomes true, and back. `fromStart` also runs when the ring appears. */
function useClosing(on: boolean, fromStart: boolean) {
  const still = useReducedMotion();
  const [part, setPart] = useState(on && !(fromStart && !still) ? 1 : 0);
  const current = useRef(part);
  useEffect(() => {
    const from = current.current;
    const to = on ? 1 : 0;
    if (from === to) return;
    const started = Date.now();
    let frame = requestAnimationFrame(function step() {
      const time = still ? 1 : Math.min(1, (Date.now() - started) / 650);
      current.current = from + (to - from) * (1 - (1 - time) ** 3);
      setPart(current.current);
      if (time < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [on, still]);
  return part;
}

/** Everyone around one meetup. The first seat is at the bottom and closest to the button, that is you. The ring closes with every yes. */
export function Ring({ seats, size, closing = false, children }: { seats: Seat[]; size: number; closing?: boolean; children?: React.ReactNode }) {
  const colors = useColors();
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
  const grown = useClosing(Boolean(seats[0]?.filled), closing);
  const others = shown.slice(1).filter((seat) => seat.filled).length + (hidden && seats[seats.length - 1].filled ? 1 : 0);
  const angle = (seat: number) => turn / 4 + seat * step;
  const at = (value: number) => `${middle + line * Math.cos(value)} ${middle + line * Math.sin(value)}`;
  // One line from your place to the last yes. Only your own part of it moves.
  const start = angle(0) + step / 2 - grown * step;
  const sweep = others * step + grown * step;
  const seat = (index: number, diameter: number, content: React.ReactNode, faded: boolean, key: string) => <View key={key} style={[styles.seat, { width: diameter + cut * 2, height: diameter + cut * 2, backgroundColor: colors.page, left: middle + line * Math.cos(angle(index)) - diameter / 2 - cut, top: middle + line * Math.sin(angle(index)) - diameter / 2 - cut }]}><View style={faded && styles.faded}>{content}</View></View>;
  return <View style={{ width: size, height: size }}>
    <Svg width={size} height={size} style={StyleSheet.absoluteFill} aria-hidden>
      <Circle cx={middle} cy={middle} r={line} fill="none" stroke={colors.main} strokeOpacity={0.18} strokeWidth={width} />
      {sweep > turn - 0.01 ? <Circle cx={middle} cy={middle} r={line} fill="none" stroke={colors.main} strokeWidth={width} /> : sweep > 0.001 ? <Path d={`M${at(start)}A${line} ${line} 0 ${sweep > Math.PI ? 1 : 0} 1 ${at(start + sweep)}`} fill="none" stroke={colors.main} strokeWidth={width} /> : null}
    </Svg>
    <View style={[styles.middle, { paddingBottom: own * 0.36 }]}>{children}</View>
    <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
      {shown.map(({ person, faded }, index) => { const diameter = index ? face : own; return seat(index, diameter, <Face person={person} size={diameter} />, faded, person.id); })}
      {hidden ? seat(most - 1, face, <View style={[styles.seat, styles.more, { width: face, height: face, backgroundColor: colors.quiet }]}><YText allowFontScaling={false} kind="label">{`+${hidden}`}</YText></View>, false, 'more') : null}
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
  seat: { position: 'absolute', borderRadius: 999, alignItems: 'center', justifyContent: 'center' }, faded: { opacity: 0.42 }, more: { position: 'relative' },
});
