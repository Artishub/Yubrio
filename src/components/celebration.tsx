import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Otter } from '@/components/otter';
import { Button, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { fixed, maxWidth, spacing } from '@/design/tokens';
import { connectDevice, declinePush, mayOfferPush } from '@/lib/notifications/device';

/** Takes the place of a whole page for one good moment. The confetti falls once. `offer` is Yubi's question whether to send notifications, asked only if nobody answered it before. */
export function Celebration({ color, title, text, offer, footer }: { color: string; title: string; text: string; offer?: string; footer: React.ReactNode }) {
  const [offering, setOffering] = useState(false);
  const canOffer = Boolean(offer);
  useEffect(() => { if (canOffer) void mayOfferPush().then(setOffering).catch(() => undefined); }, [canOffer]);
  const answer = (yes: boolean) => { setOffering(false); void (yes ? connectDevice(true) : declinePush()).catch(() => undefined); };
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
      <Animated.View style={still ? undefined : { animationName: { from: { transform: [{ translateY: 60 }, { scale: 0.5 }] }, '65%': { transform: [{ translateY: -6 }, { scale: 1.06 }] }, to: { transform: [{ translateY: 0 }, { scale: 1 }] } }, animationDuration: '550ms', animationTimingFunction: 'ease-out' }}><Otter pose="cheer" size={240} /></Animated.View>
      <YText kind="celebrate" center color={fixed.white} style={styles.title}>{title}</YText>
      <YText kind="strong" center color={fixed.white}>{offering ? offer : text}</YText>
    </ScrollView>
    <View style={styles.footer}>{offering ? <><Button kind="white" label={copy.push.yes} onPress={() => answer(true)} /><Button kind="glass" label={copy.push.no} onPress={() => answer(false)} /></> : footer}</View>
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  confetti: { position: 'absolute', top: -24, width: 11, height: 17, borderRadius: 3 },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md }, title: { marginTop: spacing.lg },
  footer: { width: '100%', maxWidth, alignSelf: 'center', paddingHorizontal: spacing.xl, gap: spacing.md },
});
