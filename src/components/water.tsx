import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Otter, OtterPose } from '@/components/otter';
import { YText } from '@/components/ui';
import { fixed, maxWidth, nightWaves, sky, spacing, useColors, useDark } from '@/design/tokens';

const period = 130;

export function Wave({ color, height, bottom, seconds, reverse }: { color: string; height: number; bottom: number; seconds: number; reverse?: boolean }) {
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const count = Math.ceil(width / period) + 1;
  const path = `M0 ${height * 0.37}${`q${period / 4} ${height * -0.33} ${period / 2} 0t${period / 2} 0`.repeat(count)}V${height}H0Z`;
  return <Animated.View style={[styles.wave, { bottom }, still ? undefined : { animationName: { from: { transform: [{ translateX: 0 }] }, to: { transform: [{ translateX: -period }] } }, animationDuration: `${seconds}s`, animationIterationCount: 'infinite', animationTimingFunction: 'linear', animationDirection: reverse ? 'reverse' : 'normal' }]}><Svg width={count * period} height={height}><Path d={path} fill={color} /></Svg></Animated.View>;
}

/** Yubi in the water, saying one thing at a time. The scene grows when the text is long or large. */
export function WaterScene({ pose, hour, sentenceKey, children }: { pose: OtterPose; hour: number; sentenceKey: string; children: React.ReactNode }) {
  const colors = useColors();
  const dark = useDark();
  const still = useReducedMotion();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const night = hour < 6 || hour >= 20;
  const { top, bottom } = dark ? sky.dark : night ? sky.night : hour < 11 ? sky.morning : sky.day;
  const small = width < 360;
  const otter = small ? 142 : 184;
  return <><View style={[styles.above, { backgroundColor: top }]} /><View style={styles.scene}>
    {night && focused ? <StatusBar style="light" /> : null}
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none"><Defs><LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={top} /><Stop offset="0.78" stopColor={bottom} /></LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#sky)" /></Svg>
    <Wave color={!dark && night ? nightWaves.back : colors.waveBack} height={88} bottom={22} seconds={14} />
    <View pointerEvents="none" style={styles.water}><Animated.View style={[styles.otter, { bottom: 50 - otter * 0.4 }, still ? undefined : { animationName: { from: { transform: [{ translateY: 0 }, { rotate: '-2deg' }] }, to: { transform: [{ translateY: -7 }, { rotate: '2deg' }] } }, animationDuration: '3200ms', animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out' }]}><Otter pose={pose} size={otter} /></Animated.View></View>
    <Wave color={!dark && night ? nightWaves.front : colors.waveFront} height={78} bottom={0} seconds={10} reverse />
    <View style={[styles.shore, { backgroundColor: colors.page }]} />
    <View style={[styles.content, { minHeight: insets.top + 252, paddingTop: insets.top + spacing.lg }]}>
      <YText kind="title" color={dark || night ? fixed.white : fixed.wordmark}>yubrio</YText>
      <Animated.View key={sentenceKey} style={[styles.bubble, { backgroundColor: colors.page, marginLeft: otter * 0.86 }, still ? undefined : { animationName: { from: { opacity: 0, transform: [{ scale: 0.8 }] }, to: { opacity: 1, transform: [{ scale: 1 }] } }, animationDuration: '260ms', animationTimingFunction: 'ease-out' }]}>
        <View style={[styles.tail, { backgroundColor: colors.page }]} />
        <View accessibilityLiveRegion="polite">{children}</View>
      </Animated.View>
    </View>
  </View></>;
}

const styles = StyleSheet.create({
  /** Pulling the page down shows more sky. */
  above: { position: 'absolute', left: 0, right: 0, top: -800, height: 801 },
  scene: { overflow: 'hidden' },
  wave: { position: 'absolute', left: 0 },
  water: { position: 'absolute', bottom: 0, width: '100%', maxWidth, height: 200, alignSelf: 'center' },
  otter: { position: 'absolute', left: spacing.md, transformOrigin: '50% 90%' },
  content: { width: '100%', maxWidth, alignSelf: 'center', paddingHorizontal: spacing.xl, paddingBottom: 92, gap: spacing.md },
  bubble: { marginTop: 'auto', transformOrigin: '0% 80%', borderRadius: 22, paddingHorizontal: spacing.lg + 2, paddingVertical: spacing.lg, minHeight: 64, justifyContent: 'center' },
  tail: { position: 'absolute', left: -7, bottom: 26, width: 20, height: 20, borderRadius: 4, transform: [{ rotate: '45deg' }] },
  shore: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 26, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
});
