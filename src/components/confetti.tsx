import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { activityColors } from '@/design/tokens';

const colors = Object.values(activityColors);

/** Falls once over the whole page: someone said yes, or a meetup went out. */
export function Confetti() {
  const { height } = useWindowDimensions();
  const still = useReducedMotion();
  if (still) return null;
  return <View pointerEvents="none" aria-hidden style={styles.sky}>{Array.from({ length: 22 }, (_, index) => <Animated.View key={index} style={[styles.piece, index % 3 ? null : styles.round, {
    left: `${(index * 61.8 + 7) % 100}%`, backgroundColor: colors[index % colors.length],
    animationName: { from: { transform: [{ translateY: 0 }, { rotate: `${index * 47}deg` }] }, to: { transform: [{ translateY: height + 60 }, { rotate: `${index * 47 + 540}deg` }] } },
    animationDuration: `${1700 + (index * 31) % 11 * 120}ms`, animationDelay: `${(index * 7919) % 23 * 40}ms`, animationTimingFunction: 'ease-in', animationFillMode: 'both',
  }]} />)}</View>;
}

const styles = StyleSheet.create({
  sky: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  piece: { position: 'absolute', top: -24, width: 11, height: 18, borderRadius: 4 }, round: { width: 14, height: 14, borderRadius: 7 },
});
