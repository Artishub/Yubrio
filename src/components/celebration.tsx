import React from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Otter } from '@/components/otter';
import { YText } from '@/components/ui';
import { fixed, maxWidth, spacing } from '@/design/tokens';

/** Takes the place of a whole page for one good moment. The confetti falls once. */
export function Celebration({ color, title, text, footer }: { color: string; title: string; text: string; footer: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const still = useReducedMotion();
  return <View style={[styles.root, { backgroundColor: color, paddingTop: insets.top, paddingBottom: insets.bottom + spacing.xl }]}>
    <StatusBar style="light" />
    {still ? null : Array.from({ length: 16 }, (_, index) => <Animated.View key={index} aria-hidden style={[styles.confetti, {
      left: `${(index * 61.8 + 7) % 100}%`, backgroundColor: fixed.confetti[index % fixed.confetti.length],
      animationName: { from: { transform: [{ translateY: 0 }, { rotate: `${index * 47}deg` }] }, to: { transform: [{ translateY: height + 60 }, { rotate: `${index * 47 + 540}deg` }] } },
      animationDuration: `${1800 + (index * 31) % 11 * 120}ms`, animationDelay: `${(index * 7919) % 23 * 50}ms`, animationTimingFunction: 'ease-in', animationFillMode: 'both',
    }]} />)}
    <ScrollView contentContainerStyle={styles.content}>
      <Animated.View style={still ? undefined : { animationName: { from: { transform: [{ translateY: 60 }, { scale: 0.5 }] }, '65%': { transform: [{ translateY: -6 }, { scale: 1.06 }] }, to: { transform: [{ translateY: 0 }, { scale: 1 }] } }, animationDuration: '550ms', animationTimingFunction: 'ease-out' }}><Otter pose="cheer" size={210} /></Animated.View>
      <YText kind="celebrate" center color={fixed.white} style={styles.title}>{title}</YText>
      <YText kind="strong" center color={fixed.white}>{text}</YText>
    </ScrollView>
    <View style={styles.footer}>{footer}</View>
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  confetti: { position: 'absolute', top: -24, width: 11, height: 17, borderRadius: 3 },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md }, title: { marginTop: spacing.lg },
  footer: { width: '100%', maxWidth, alignSelf: 'center', paddingHorizontal: spacing.xl, gap: spacing.md },
});
