import React, { useLayoutEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import { ActivityIcon } from '@/components/icons';
import { finger, soft, Swap } from '@/components/motion';
import { IconButton, Panel, tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { ActivityType, maxWidth, radius, spacing, type, useColors } from '@/design/tokens';

const pictureSize = 44;

/** What someone plans, as a sentence with blanks to fill in. */
export function Sentence({ children }: { children: React.ReactNode }) {
  return <View accessibilityRole="tablist" style={styles.sentence}>{children}</View>;
}

/** How much room there is between the edges of the page. */
function useColumn() {
  return Math.min(useWindowDimensions().width, maxWidth) - 2 * spacing.xl;
}

/** The picture of an activity flies in an arc from the finger to the end of the line. */
function Landing({ activity }: { activity: ActivityType }) {
  const place = useRef<View>(null);
  const [from, setFrom] = useState<{ x: number; y: number }>();
  useLayoutEffect(() => { place.current?.measureInWindow((x, y, width, height) => setFrom({ x: finger.x - x - width / 2, y: finger.y - y - height / 2 })); }, []);
  return <View ref={place} style={styles.picture}>{from ? <Animated.View style={{ animationName: { from: { transform: [{ translateX: from.x }] }, to: { transform: [{ translateX: 0 }] } }, animationDuration: '560ms', animationTimingFunction: cubicBezier(0.3, 0, 0.3, 1) }}>
    <Animated.View style={{ animationName: { from: { transform: [{ translateY: from.y }, { scale: 1.3 }, { rotate: '0deg' }] }, '78%': { transform: [{ translateY: -5 }, { scale: 1.16 }, { rotate: '-16deg' }] }, to: { transform: [{ translateY: 0 }, { scale: 1 }, { rotate: '0deg' }] } }, animationDuration: '720ms', animationTimingFunction: soft }}><ActivityIcon activity={activity} size={pictureSize} /></Animated.View>
  </Animated.View> : null}</View>;
}

/** One line of the sentence, with the picture of the chosen activity behind it. Empty, it shows the question instead. */
export function Blank({ text, question, active, picture, onPress }: { text: string; question: string; active: boolean; picture?: ActivityType; onPress: () => void }) {
  const still = useReducedMotion();
  const [first] = useState(picture);
  const colors = useColors();
  const width = useColumn() - (picture ? pictureSize + spacing.sm : 0);
  return <Pressable accessibilityRole="tab" accessibilityLabel={text ? `${question} ${text}` : question} aria-selected={active} onPress={() => { tap(); onPress(); }} style={[styles.blank, { borderBottomColor: colors.line }, picture && styles.withPicture]}>
    <Swap text={text || question}>{(line) => { const fontSize = Math.max(24, Math.min(36, width / (line.length * 0.54))); return <YText kind="title" accessibilityRole="text" maxFontSizeMultiplier={1.25} style={[{ fontSize, lineHeight: fontSize * 1.15, letterSpacing: type.title.letterSpacing }, line === question && styles.empty]}>{line}</YText>; }}</Swap>
    {picture ? still || picture === first ? <View style={styles.picture}><ActivityIcon activity={picture} size={pictureSize} /></View> : <Landing key={picture} activity={picture} /> : null}
    <Animated.View style={[styles.line, { backgroundColor: colors.text, transform: [{ scaleX: active ? 1 : 0 }], transitionProperty: 'transform', transitionDuration: still ? '0ms' : active ? '520ms' : '260ms', transitionTimingFunction: soft }]} />
  </Pressable>;
}

export function Tile({ label, name = label, inRow = 3, selected, disabled, onPress }: { label: string; name?: string; inRow?: number; selected: boolean; disabled?: boolean; onPress: () => void }) {
  const colors = useColors();
  const width = Math.floor((useColumn() - (inRow - 1) * spacing.sm) / inRow);
  return <Pressable accessibilityRole="checkbox" accessibilityLabel={name} aria-checked={selected} aria-disabled={disabled} disabled={disabled} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [styles.tile, { width, backgroundColor: selected ? colors.main : colors.field }, (pressed || disabled) && styles.dim]}><YText kind="strong" center color={selected ? colors.onMain : colors.text}>{label}</YText></Pressable>;
}

/** How long it goes, in whole hours. */
export function LengthPicker({ title, detail, hours, onChange }: { title: string; detail?: string; hours: number; onChange: (hours: number) => void }) {
  return <Panel style={styles.length}><View style={styles.words}><YText kind="strong">{title}</YText>{detail ? <YText kind="small">{detail}</YText> : null}</View><IconButton filled icon="minus" label={copy.create.shorter} onPress={() => onChange(Math.max(1, hours - 1))} /><IconButton filled icon="plus" label={copy.create.longer} onPress={() => onChange(Math.min(24, hours + 1))} /></Panel>;
}

export function Tiles({ children }: { children: React.ReactNode }) {
  return <View style={styles.tiles}>{children}</View>;
}

const styles = StyleSheet.create({
  sentence: { gap: spacing.xs, paddingBottom: spacing.sm }, blank: { minHeight: 58, justifyContent: 'center', borderBottomWidth: 4, paddingVertical: spacing.xs }, empty: { opacity: 0.72 },
  withPicture: { paddingRight: pictureSize + spacing.sm }, picture: { position: 'absolute', right: 0, top: 7, width: pictureSize, height: pictureSize }, line: { position: 'absolute', left: 0, right: 0, bottom: -4, height: 4, transformOrigin: 'left' },
  length: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 74, paddingRight: spacing.md }, words: { flex: 1 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, tile: { minHeight: 58, borderRadius: radius.field, alignItems: 'center', justifyContent: 'center' }, dim: { opacity: 0.55 },
});
