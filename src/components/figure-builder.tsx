import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { backgrounds, Figure, hairs, Look, randomLook, skins, styleCount, tops } from '@/components/figure';
import { Icon } from '@/components/icons';
import { Chip, Chips, tap } from '@/components/ui';
import { copy } from '@/design/copy';
import { fixed, spacing, useColors } from '@/design/tokens';

const swatches = { hair: hairs, skin: skins, top: tops, background: backgrounds };
type Part = keyof typeof copy.figure.parts;

/** Build yourself: the figure on top, one part at a time underneath. */
export function FigureBuilder({ look, onChange }: { look: Look; onChange: (look: Look) => void }) {
  const colors = useColors();
  const [part, setPart] = useState<Part>('style');
  const option = (key: string, label: string, chosen: boolean, next: Partial<Look>, picture: React.ReactNode) => <Pressable key={key} accessibilityRole="button" accessibilityLabel={label} aria-pressed={chosen} onPress={() => { tap(); onChange({ ...look, ...next }); }} style={[styles.option, { borderColor: chosen ? colors.blue : 'transparent' }, chosen && { backgroundColor: colors.bluePale }]}>{picture}</Pressable>;
  return <>
    <View accessible accessibilityRole="image" accessibilityLabel={copy.figure.label} style={styles.figure}><Figure look={look} size={180} /></View>
    <Pressable accessibilityRole="button" accessibilityLabel={copy.figure.shuffle} onPress={() => { tap(); onChange(randomLook()); }} style={({ pressed }) => [styles.shuffle, { backgroundColor: colors.blue }, pressed && styles.turned]}><Icon name="shuffle" size={26} color={fixed.white} second={colors.blue} /></Pressable>
    <Chips>{(Object.keys(copy.figure.parts) as Part[]).map((key) => <Chip key={key} label={copy.figure.parts[key]} selected={part === key} onPress={() => setPart(key)} />)}</Chips>
    <View style={styles.options}>
      {part === 'style' ? Array.from({ length: styleCount }, (_, style) => option(`${style}`, copy.figure.styles[style], look.style === style, { style }, <Figure look={{ ...look, style }} size={60} />))
      : part === 'extras' ? [option('glasses', copy.figure.glasses, Boolean(look.glasses), { glasses: 1 - look.glasses }, <Figure look={{ ...look, glasses: 1 }} size={60} />), option('beard', copy.figure.beard, Boolean(look.beard), { beard: 1 - look.beard }, <Figure look={{ ...look, beard: 1 }} size={60} />)]
      : swatches[part].map((color, index) => option(color, copy.figure.choice(copy.figure.parts[part], index + 1), look[part] === index, { [part]: index }, <View style={[styles.swatch, { backgroundColor: color }]} />))}
    </View>
  </>;
}

const styles = StyleSheet.create({
  figure: { alignItems: 'center' },
  shuffle: { position: 'absolute', right: spacing.xl, top: 96, width: 52, height: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center' }, turned: { transform: [{ rotate: '90deg' }] },
  options: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md },
  option: { width: '25%', minHeight: 82, alignItems: 'center', justifyContent: 'center', borderRadius: 20, borderWidth: 3 },
  swatch: { width: 50, height: 50, borderRadius: 25, borderWidth: 2, borderColor: 'rgba(0, 0, 0, 0.1)' },
});
