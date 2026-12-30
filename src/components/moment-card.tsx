import React, { useRef } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { notePicture } from '@/components/motion';
import { BigText, Colored, tap, YText } from '@/components/ui';
import { Colors, maxWidth, PageColors, radius, spacing } from '@/design/tokens';

const wide = 390;

/** The one thing that matters most right now: a picture on the right and the answers on the card itself. */
export function MomentCard({ colors, label, title, text, picture, onOpen, children }: { colors: Colors; label?: string; title: string; text: string; picture: (size: number) => React.ReactNode; onOpen?: () => void; children: React.ReactNode }) {
  const place = useRef<View>(null);
  const width = Math.min(useWindowDimensions().width, maxWidth) - 2 * (spacing.md + spacing.lg);
  const size = width < wide - 70 ? 138 : 164;
  const content = <>
    <View style={styles.words}>
      {label ? <YText kind="label" color={colors.main} numberOfLines={2}>{label}</YText> : null}
      <BigText kind="title" letters={(width - size - spacing.sm) / 20.5}>{title}</BigText>
      <YText>{text}</YText>
    </View>
    <View ref={place}>{picture(size)}</View>
  </>;
  return <Colored colors={colors}><View onStartShouldSetResponderCapture={() => { notePicture(place.current, size, <PageColors value={colors}>{picture(size)}</PageColors>); return false; }} style={[styles.card, { backgroundColor: colors.page }]}>
    {onOpen ? <Pressable accessibilityRole="button" accessibilityLabel={[label, title, text].filter(Boolean).join('. ')} onPress={() => { tap(); onOpen(); }} style={styles.top}>{content}</Pressable> : <View style={styles.top}>{content}</View>}
    {children}
  </View></Colored>;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, padding: spacing.lg, gap: spacing.lg },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: spacing.xs }, words: { flex: 1, gap: spacing.sm },
});
