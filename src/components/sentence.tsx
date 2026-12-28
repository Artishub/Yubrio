import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { IconButton, Panel, tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { maxWidth, radius, spacing, type, useColors } from '@/design/tokens';

/** What someone plans, as a sentence with blanks to fill in. */
export function Sentence({ children }: { children: React.ReactNode }) {
  return <View accessibilityRole="tablist" style={styles.sentence}>{children}</View>;
}

/** How much room there is between the edges of the page. */
function useColumn() {
  return Math.min(useWindowDimensions().width, maxWidth) - 2 * spacing.xl;
}

/** One line of the sentence. Empty, it shows the question instead. */
export function Blank({ text, question, active, onPress }: { text: string; question: string; active: boolean; onPress: () => void }) {
  const colors = useColors();
  const width = useColumn();
  const line = text || question;
  const fontSize = Math.max(24, Math.min(36, width / (line.length * 0.54)));
  return <Pressable accessibilityRole="tab" accessibilityLabel={text ? `${question} ${text}` : question} aria-selected={active} onPress={() => { tap(); onPress(); }} style={[styles.blank, { borderBottomColor: active ? colors.text : colors.line }]}>
    <YText kind="title" accessibilityRole="text" maxFontSizeMultiplier={1.25} style={[{ fontSize, lineHeight: fontSize * 1.15, letterSpacing: type.title.letterSpacing }, !text && styles.empty]}>{line}</YText>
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
  length: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 74, paddingRight: spacing.md }, words: { flex: 1 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, tile: { minHeight: 58, borderRadius: radius.field, alignItems: 'center', justifyContent: 'center' }, dim: { opacity: 0.55 },
});
