import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Text } from 'react-native-svg';

const fur = '#A4623A', darkFur = '#7C4526', belly = '#FFE3C2', ink = '#33200F';
export type OtterPose = 'wave' | 'cheer' | 'think' | 'sleep' | 'float' | 'hand';

function Arm({ d }: { d: string }) { return <Path d={d} fill="none" stroke={fur} strokeWidth="23" strokeLinecap="round" />; }
const leftArm = <Arm d="M62 158Q42 172 52 190" />;

/** Arms that stay still, and arms that move around the shoulder. */
const arms: Record<OtterPose, { still?: React.ReactNode; left?: React.ReactNode; right?: React.ReactNode }> = {
  wave: { still: leftArm, right: <><Arm d="M140 156Q168 146 172 116" /><Circle cx="172" cy="112" r="6" fill={belly} /></> },
  cheer: { left: <Arm d="M60 156Q30 144 26 112" />, right: <Arm d="M140 156Q170 144 174 112" /> },
  think: { still: <>{leftArm}<Arm d="M138 158Q158 146 134 126" /></> },
  sleep: { still: <><Arm d="M64 164Q70 186 92 180" /><Arm d="M136 164Q130 186 108 180" /></> },
  float: { still: <><Arm d="M62 152Q40 150 34 134" /><Arm d="M138 152Q160 150 166 134" /></> },
  hand: { still: <>{leftArm}<Arm d="M138 160Q166 166 192 160" /></> },
};

const wave = { animationName: { from: { transform: [{ rotate: '-7deg' }] }, to: { transform: [{ rotate: '9deg' }] } }, animationDuration: '1100ms', animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out' } as const;
const blink = { animationName: { '0%': { transform: [{ scaleY: 1 }] }, '94%': { transform: [{ scaleY: 1 }] }, '97%': { transform: [{ scaleY: 0.1 }] }, '100%': { transform: [{ scaleY: 1 }] } }, animationDuration: '4200ms', animationIterationCount: 'infinite' } as const;

/** Yubi. Eyes and waving arms are layers of their own, so they can move on every platform. */
export function Otter({ pose, size, scarf = '#FF6B4A' }: { pose: OtterPose; size: number; scarf?: string }) {
  const still = useReducedMotion();
  const layer = (children: React.ReactNode) => <Svg width={size} height={size * 1.12} viewBox="0 0 200 224" style={styles.overflow}>{children}</Svg>;
  const { left, right, still: stillArms } = arms[pose];
  return <View aria-hidden pointerEvents="none" style={{ width: size, height: size * 1.12 }}>
    {layer(<>
      {pose === 'hand' ? null : <Path d="M136 190C176 196 188 176 186 158 198 176 196 214 150 214 136 214 128 206 126 200Z" fill={darkFur} />}
      <Ellipse cx="76" cy="212" rx="23" ry="11" fill={darkFur} /><Ellipse cx="124" cy="212" rx="23" ry="11" fill={darkFur} />
      <Path d="M100 112C140 112 152 146 152 174 152 202 132 214 100 214S48 202 48 174C48 146 60 112 100 112Z" fill={fur} /><Path d="M100 136C124 136 130 160 130 178 130 198 118 206 100 206S70 198 70 178C70 160 76 136 100 136Z" fill={belly} />
      <Circle cx="44" cy="48" r="16" fill={fur} /><Circle cx="44" cy="48" r="7.5" fill={darkFur} /><Circle cx="156" cy="48" r="16" fill={fur} /><Circle cx="156" cy="48" r="7.5" fill={darkFur} />
      <Path d="M100 18C148 18 168 48 168 82 168 116 140 134 100 134S32 116 32 82C32 48 52 18 100 18Z" fill={fur} /><Path d="M100 86C118 74 150 82 150 102 150 122 126 130 100 130S50 122 50 102C50 82 82 74 100 86Z" fill={belly} />
      <Ellipse cx="52" cy="96" rx="9" ry="6" fill="#FF8E72" opacity={0.7} /><Ellipse cx="148" cy="96" rx="9" ry="6" fill="#FF8E72" opacity={0.7} />
      {pose === 'sleep' ? <Path d="M93 112q7 6 14 0" fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round" /> : <><Path d="M82 104Q100 112 118 104 117 124 100 125 83 124 82 104Z" fill="#7A1F2B" /><Path d="M89 118Q100 110 111 118 107 125 100 125 93 125 89 118Z" fill="#FF7A85" /></>}
      <Path d="M86 86C88 80 112 80 114 86 116 93 106 101 100 101S84 93 86 86Z" fill={ink} /><Ellipse cx="95" cy="87" rx="4.5" ry="2.2" fill="#fff" opacity={0.5} />
      <Path d="M42 106 22 102M43 114 25 118M158 106 178 102M157 114 175 118" stroke={darkFur} strokeWidth="3" strokeLinecap="round" />
      <Path d="M58 130Q100 152 142 130L144 140Q100 164 56 140Z" fill={scarf} /><Path d="M92 146 108 146 100 172Z" fill={scarf} />
      {pose === 'sleep' ? <G stroke={ink} strokeWidth="5" strokeLinecap="round" fill="none"><Path d="M58 76q10 9 20 0" /><Path d="M122 76q10 9 20 0" /></G> : null}
      {pose === 'cheer' ? <G stroke={ink} strokeWidth="6" strokeLinecap="round" fill="none"><Path d="M58 79q10-15 20 0" /><Path d="M122 79q10-15 20 0" /></G> : null}
      {stillArms}
      {pose === 'sleep' ? <G fill="#8A93B8" fontWeight="900"><Text x="164" y="36" fontSize="26">z</Text><Text x="180" y="18" fontSize="19">z</Text></G> : null}
    </>)}
    {pose === 'sleep' || pose === 'cheer' ? null : <Animated.View style={[styles.layer, styles.eyes, still ? undefined : blink]}>{layer([68, 132].map((x) => <G key={x}><Ellipse cx={x} cy="74" rx="9.5" ry="11.5" fill={ink} /><Circle cx={x + 3} cy="69.5" r="3.8" fill="#fff" /></G>))}</Animated.View>}
    {left ? <Animated.View style={[styles.layer, styles.leftShoulder, still ? undefined : wave, { animationDirection: 'alternate-reverse' }]}>{layer(left)}</Animated.View> : null}
    {right ? <Animated.View style={[styles.layer, styles.rightShoulder, still ? undefined : wave]}>{layer(right)}</Animated.View> : null}
  </View>;
}

/** Two otters holding hands, for everything about friends. */
export function OtterPair({ size }: { size: number }) {
  return <View style={styles.pair}><Otter pose="hand" size={size} /><View style={styles.mirrored}><Otter pose="hand" size={size} scarf="#3B5BFF" /></View></View>;
}

const styles = StyleSheet.create({
  overflow: { overflow: 'visible' },
  layer: { position: 'absolute', left: 0, top: 0 },
  eyes: { transformOrigin: '50% 33%' }, leftShoulder: { transformOrigin: '30% 69.6%' }, rightShoulder: { transformOrigin: '70% 69.6%' },
  pair: { flexDirection: 'row', justifyContent: 'center', paddingTop: 8 }, mirrored: { transform: [{ scaleX: -1 }], marginLeft: -9 },
});
