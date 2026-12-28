import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { backgrounds, Figure, Look, randomLook } from '@/components/figure';
import { Button, tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { heads, skinColors } from '@/design/pictures';
import { spacing, useColors } from '@/design/tokens';

/** Pick a head, a skin color and a background. The page around it takes the background color. */
export function FigureBuilder({ look, onChange }: { look: Look; onChange: (look: Look) => void }) {
  const colors = useColors();
  const option = (key: number, label: string, chosen: boolean, next: Partial<Look>, width: `${number}%`, picture: React.ReactNode) => <Pressable key={key} accessibilityRole="button" accessibilityLabel={label} aria-pressed={chosen} onPress={() => { tap(); onChange({ ...look, ...next }); }} style={[styles.option, { width }]}><View style={[styles.ring, { borderColor: chosen ? colors.main : 'transparent' }]}>{picture}</View></Pressable>;
  const dot = (color: string) => <View style={[styles.dot, { backgroundColor: color, borderColor: colors.line }]} />;
  return <>
    <View style={styles.figure}><View accessible accessibilityRole="image" accessibilityLabel={copy.figure.names[look.head]} style={[styles.big, { backgroundColor: colors.field }]}><Figure look={look} size={172} /></View><Button small kind="quiet" label={copy.figure.shuffle} onPress={() => onChange(randomLook())} /></View>
    <View style={styles.part}><YText kind="strong">{copy.figure.head}</YText><View style={styles.options}>{heads.map((_, head) => option(head, copy.figure.names[head], look.head === head, { head }, '25%', <View style={[styles.head, { backgroundColor: colors.field }]}><Figure look={{ ...look, head }} size={62} /></View>))}</View></View>
    <View style={styles.part}><YText kind="strong">{copy.figure.skin}</YText><View style={styles.options}>{skinColors.map((color, skin) => option(skin, copy.figure.choice(copy.figure.skin, skin + 1), look.skin === skin, { skin }, '20%', dot(color)))}</View></View>
    <View style={styles.part}><YText kind="strong">{copy.figure.color}</YText><View style={styles.options}>{backgrounds.map((color, background) => option(background, copy.figure.choice(copy.figure.color, background + 1), look.background === background, { background }, '14.28%', dot(color)))}</View></View>
  </>;
}

const styles = StyleSheet.create({
  figure: { alignItems: 'center', gap: spacing.lg }, big: { borderRadius: 999, padding: 8 }, head: { borderRadius: 999 },
  part: { gap: spacing.md }, options: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.sm, rowGap: spacing.sm },
  option: { alignItems: 'center', minHeight: 48, justifyContent: 'center' }, ring: { borderRadius: 999, borderWidth: 4, padding: 3 }, dot: { width: 34, height: 34, borderRadius: 17, borderWidth: 1 },
});
