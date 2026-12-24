import React, { useId } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Otter, OtterPose } from '@/components/otter';
import { YText } from '@/components/ui';
import { fixed, maxWidth, nightWaves, sky, spacing, useColors, useDark } from '@/design/tokens';

const period = 130;

/** Clear at the crest, so that whoever swims shows through a little. */
export function Wave({ color, height, bottom, seconds, reverse }: { color: string; height: number; bottom: number; seconds: number; reverse?: boolean }) {
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const count = Math.ceil(width / period) + 1;
  const id = useId();
  const crest = `M0 ${height * 0.37}${`q${period / 4} ${height * -0.33} ${period / 2} 0t${period / 2} 0`.repeat(count)}`;
  return <Animated.View style={[styles.wave, { bottom }, still ? undefined : { animationName: { from: { transform: [{ translateX: 0 }] }, to: { transform: [{ translateX: -period }] } }, animationDuration: `${seconds}s`, animationIterationCount: 'infinite', animationTimingFunction: 'linear', animationDirection: reverse ? 'reverse' : 'normal' }]}><Svg width={count * period} height={height}>
    <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color} stopOpacity={0.78} /><Stop offset="0.6" stopColor={color} /></LinearGradient></Defs>
    <Path d={`${crest}V${height}H0Z`} fill={`url(#${id})`} /><Path d={crest} fill="none" stroke={fixed.white} strokeWidth="2.5" opacity={0.32} />
  </Svg></Animated.View>;
}

/** Sun and a cloud by day, moon and stars at night. Quiet, behind everything else. */
function Sky({ night }: { night: boolean }) {
  const id = useId();
  const still = useReducedMotion();
  return <View pointerEvents="none" aria-hidden style={styles.sky}>
    <Svg width={150} height={150} viewBox="0 0 150 150" style={styles.light}>
      <Defs><RadialGradient id={id} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={night ? fixed.moon : fixed.white} stopOpacity={night ? 0.3 : 0.95} /><Stop offset="0.3" stopColor={night ? fixed.moon : fixed.white} stopOpacity={night ? 0.18 : 0.6} /><Stop offset="1" stopColor={night ? fixed.moon : fixed.white} stopOpacity="0" /></RadialGradient></Defs>
      <Circle cx="75" cy="75" r="75" fill={`url(#${id})`} />{night ? <Path d="M83 58A18 18 0 1 0 93 84 15.5 15.5 0 0 1 83 58Z" fill={fixed.moon} /> : <Circle cx="75" cy="75" r="18" fill={fixed.sunlight} />}
    </Svg>
    {night ? <Svg width="100%" height={120} style={StyleSheet.absoluteFill}>{[[8, 92, 1.6], [24, 84, 1.2], [36, 40, 1.8], [47, 70, 1.2], [57, 28, 1.5], [68, 52, 1.1]].map(([x, y, r]) => <Circle key={x} cx={`${x}%`} cy={y} r={r} fill={fixed.white} opacity={0.75} />)}</Svg>
    : <Animated.View style={still ? undefined : { animationName: { from: { transform: [{ translateX: -10 }] }, to: { transform: [{ translateX: 16 }] } }, animationDuration: '18s', animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out' }}><Svg width={maxWidth} height={130}><Path d="M184 50a9 9 0 0 1 1-18 13 13 0 0 1 24-2 10 10 0 0 1 15 9 6 6 0 0 1-1 11Z" fill={fixed.white} opacity={0.75} /></Svg></Animated.View>}
  </View>;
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
    <Sky night={night || dark} />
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
  sky: { position: 'absolute', top: 0, width: '100%', maxWidth, height: 200, alignSelf: 'center' }, light: { position: 'absolute', right: -34, top: -36 },
  water: { position: 'absolute', bottom: 0, width: '100%', maxWidth, height: 200, alignSelf: 'center' },
  otter: { position: 'absolute', left: spacing.md, transformOrigin: '50% 90%' },
  content: { width: '100%', maxWidth, alignSelf: 'center', paddingHorizontal: spacing.xl, paddingBottom: 92, gap: spacing.md },
  bubble: { marginTop: 'auto', transformOrigin: '0% 80%', borderRadius: 22, paddingHorizontal: spacing.lg + 2, paddingVertical: spacing.lg, minHeight: 64, justifyContent: 'center' },
  tail: { position: 'absolute', left: -7, bottom: 26, width: 20, height: 20, borderRadius: 4, transform: [{ rotate: '45deg' }] },
  shore: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 26, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
});
