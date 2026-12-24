import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { fixed, useColors } from '@/design/tokens';

const fur = '#AE6A3E', shade = '#8F5230', shine = '#C98A5B', dark = '#6F3F25', darkest = '#54301C', cream = '#FFE9CE', creamShade = '#F6D0A6', pads = '#F2A98C', blush = '#FF8E72', ink = '#2B1A10';
const coral = { main: '#FF6B4A', fold: '#D94A2C' }, blue = { main: '#3B5BFF', fold: '#2740C9' };
export type OtterPose = 'wave' | 'cheer' | 'think' | 'sleep' | 'float';
type Eyes = 'open' | 'up' | 'happy' | 'asleep';
type Mouth = 'laugh' | 'smile' | 'small';

function Line({ d, color = ink, width }: { d: string; color?: string; width: number }) { return <Path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />; }
function Arm({ d, width = 24 }: { d: string; width?: number }) { return <><G transform="translate(-1 4)"><Line d={d} color={shade} width={width} /></G><Line d={d} color={fur} width={width} /></>; }

/** A resting paw. */
function Paw({ at }: { at: string }) { return <G transform={at}><Ellipse cx="0" cy="0" rx="13.5" ry="11.5" fill={dark} /><Line d="M-4.5 9.5V4.5M4 9.5V4.5" color={darkest} width={2.4} /></G>; }
/** An open paw that shows its pads. */
function OpenPaw({ at }: { at: string }) {
  return <G transform={at}>
    {[[-10, -9], [-3.5, -13.5], [4.5, -13.5], [11, -8.5]].map(([x, y]) => <Circle key={x} cx={x} cy={y} r="6" fill={dark} />)}<Circle cx="0" cy="0" r="14" fill={dark} />
    {[[-9, -7.5], [-3.4, -11.6], [4, -11.6], [9.8, -7]].map(([x, y]) => <Circle key={x} cx={x} cy={y} r="2.6" fill={pads} />)}<Ellipse cx="0" cy="2.5" rx="7" ry="5.6" fill={pads} />
  </G>;
}
function Foot({ at }: { at: string }) { return <G transform={at}><Path d="M-21 5C-25-6-17-13-10-11-7-16 7-16 10-11 17-13 25-6 21 5 17 11-17 11-21 5Z" fill={dark} /><Line d="M-7.5 7V-1M7.5 7V-1" color={darkest} width={2.6} /></G>; }
function FootInTheAir({ at }: { at: string }) { return <G transform={at}><Path d="M-9 16C-16 0-15-16-8-19-3-23 6-23 9-18 16-15 14 2 9 14 5 21-6 21-9 14Z" fill={dark} /><Line d="M-2.5-12V-4M4.5-11V-4" color={darkest} width={2.4} /></G>; }

function OpenEyes({ up }: { up: boolean }) {
  const [x, y] = up ? [1.4, -1.6] : [0, 0];
  return [68, 132].map((eye) => <G key={eye}><Ellipse cx={eye} cy="74" rx="11" ry="13" fill={ink} /><Path d={`M${eye - 7.6} 79a8.6 8.6 0 0 0 15.2 0q-7.6 4.6-15.2 0Z`} fill="#7A4626" /><Circle cx={eye + 3.4 + x} cy={69 + y} r="4.5" fill="#fff" /><Circle cx={eye - 4 + x} cy={78.5 + y} r="2" fill="#fff" opacity={0.85} /></G>);
}
const brows = { open: 'M58 53Q66 47 75 50M125 50Q134 47 142 53', up: 'M57 55Q66 51 75 54M125 47Q134 41 143 48', happy: 'M57 54Q66 46 76 50M124 50Q134 46 143 54' };

/** Open eyes are missing here: they are a layer of their own, so they can blink. */
function Head({ eyes, mouth }: { eyes: Eyes; mouth: Mouth }) {
  return <>
    {[39, 161].map((x) => <G key={x}><Circle cx={x} cy="52" r="12.5" fill={shade} /><Circle cx={x < 100 ? x + 1 : x - 1} cy="53" r="6.5" fill={dark} /></G>)}
    <Path d="M100 20C136 20 157 35 163 61 180 73 182 99 163 114 147 126 122 129 100 129S53 126 37 114C18 99 20 73 37 61 43 35 64 20 100 20Z" fill={shade} />
    <Path d="M100 20C136 20 157 35 163 61 177 72 179 93 165 106 149 118 122 121 100 121S51 118 35 106C21 93 23 72 37 61 43 35 64 20 100 20Z" fill={fur} />
    <Path d="M89 23C85 15 89 9 95 6 94 12 97 14 99 15 102 10 107 8 113 10 108 13 109 18 110 23Z" fill={fur} /><Line d="M56 47Q62 35 75 30" color={shine} width={6} />
    <Path d="M100 85C108 72 157 71 160 97 161 119 128 126 100 126S39 119 40 97C43 71 92 72 100 85Z" fill={creamShade} /><Path d="M100 87C107 76 152 75 154 96 155 111 130 117 115 115 107 114 102 111 100 108 98 111 93 114 85 115 70 117 45 111 46 96 48 75 93 76 100 87Z" fill={cream} />
    {[41, 159].map((x) => <Ellipse key={x} cx={x} cy="92" rx="9" ry="6.5" fill={blush} opacity={0.6} />)}
    {mouth === 'laugh' ? <><Path d="M82 108Q91 115 100 109 109 115 118 108C120 122 111 130 100 130S80 122 82 108Z" fill="#7A1F2B" /><Path d="M87.5 122Q93 115.5 100 118.5 107 115.5 112.5 122 107.5 130 100 130T87.5 122Z" fill="#FF7A85" /></> : <Line d={mouth === 'smile' ? 'M87 109Q94 117 100 110 106 117 113 109' : 'M93 113Q101 117 108 111'} width={4} />}
    <Line d="M100 96V108" width={3} /><Path d="M81 83C82 73 118 73 119 83 120 92 109 100 100 100S80 92 81 83Z" fill={ink} /><Ellipse cx="92" cy="81.5" rx="5.5" ry="2.6" fill="#fff" opacity={0.6} />
    <Line d="M36 99Q25 96 15 98M38 106Q28 108 19 113M164 99Q175 96 185 98M162 106Q172 108 181 113" color={dark} width={2.6} />
    {[[66, 98], [73, 103], [64, 105], [134, 98], [127, 103], [136, 105]].map(([x, y]) => <Circle key={x} cx={x} cy={y} r="1.8" fill={creamShade} />)}
    {eyes === 'asleep' ? <Line d="M56 73Q68 84 80 73M120 73Q132 84 144 73" width={5.5} /> : <Line d={brows[eyes]} color={dark} width={4.6} />}
    {eyes === 'happy' ? <Line d="M56 78Q68 61 80 78M120 78Q132 61 144 78" width={6.5} /> : null}
  </>;
}

function Body() {
  return <><Path d="M100 114C134 114 152 146 153 176 154 205 134 215 100 215S46 205 47 176C48 146 66 114 100 114Z" fill={shade} /><Path d="M98 112C130 112 146 144 147 174 148 201 130 211 98 211S46 203 47 174C48 144 66 112 98 112Z" fill={fur} />
    <Path d="M99 144C122 144 131 162 131 180 131 199 119 208 99 208S68 199 68 180C68 162 76 144 99 144Z" fill={creamShade} /><Path d="M97 142C119 142 126 160 126 177 126 195 115 204 97 204S68 196 68 177C68 160 75 142 97 142Z" fill={cream} /></>;
}
function Scarf({ main, fold }: { main: string; fold: string }) {
  return <><Path d="M64 146Q100 164 136 146 128 172 100 172T64 146Z" fill={shade} opacity={0.38} />
    <Path d="M112 146C122 156 128 170 126 186L112 189C112 174 108 162 102 152Z" fill={fold} /><Path d="M122 144C134 150 144 162 148 176L136 183C130 168 122 160 112 154Z" fill={main} />
    <Path d="M55 124Q100 150 145 124C151 130 151 139 145 144Q100 168 55 144C49 139 49 130 55 124Z" fill={main} /><Line d="M64 139Q82 149 98 150" color={fold} width={3} />
    <Path d="M108 141C114 138 124 138 127 144 130 152 124 160 116 159 107 158 102 146 108 141Z" fill={main} stroke={fold} strokeWidth="3" strokeLinejoin="round" /></>;
}
const restingArm = <><Arm d="M61 157Q50 172 66 179" width={23} /><Paw at="translate(74 180) rotate(-58)" /></>;

function Sitting({ eyes, mouth, tilt, children }: { eyes: Eyes; mouth: Mouth; tilt?: string; children?: React.ReactNode }) {
  return <>
    <Path d="M126 186C150 196 164 186 168 166 170 152 184 148 192 158 202 176 188 215 146 216L118 214Z" fill={shade} /><Path d="M126 182C152 192 163 182 168 164 171 151 184 149 191 158 197 172 184 204 146 207Z" fill={fur} />
    <Body /><Foot at="translate(68 207) rotate(-14)" /><Foot at="translate(130 207) rotate(14)" /><Scarf {...coral} /><G transform={tilt}><Head eyes={eyes} mouth={mouth} /></G>{children}
  </>;
}

const lyingHead = 'translate(-19 26) scale(0.7) rotate(-9 100 74)';
/** On the back in the water, as otters do: head left, belly up. */
function Lying({ eyes, mouth }: { eyes: Eyes; mouth: Mouth }) {
  return <>
    <Path d="M151 126C175 130 187 116 193 98 197 88 209 91 208 102 205 130 183 152 151 150Z" fill={shade} /><FootInTheAir at="translate(177 102) rotate(34)" />
    <Path d="M35 122C47 92 95 82 133 90 163 96 177 114 171 134 163 154 115 162 77 158 51 155 31 142 35 122Z" fill={shade} /><Path d="M35 118C47 89 95 79 133 87 162 93 175 110 169 128 159 147 113 154 77 150 51 147 31 137 35 118Z" fill={fur} />
    <Path d="M63 108C79 90 109 84 133 91 154 97 162 110 154 120 139 133 91 136 73 128 63 123 57 116 63 108Z" fill={cream} /><FootInTheAir at="translate(157 92) rotate(16)" />
    <Arm d="M83 112Q95 118 113 110" width={17} /><Paw at="translate(121 106) scale(0.78) rotate(-76)" />
    <G transform={lyingHead}><Path d="M132 118C152 112 166 116 176 128 170 132 160 134 150 134Z" fill={coral.fold} /><Path d="M60 121Q100 152 150 112C158 118 158 130 150 138Q106 166 62 144C54 139 53 126 60 121Z" fill={coral.main} /><Head eyes={eyes} mouth={mouth} /></G>
  </>;
}

const raisedLeft = <><Arm d="M64 160Q22 154 11 122" /><OpenPaw at="translate(6 104) rotate(-18)" /></>;
const raisedRight = <><Arm d="M136 160Q178 154 189 122" /><OpenPaw at="translate(194 104) rotate(18)" /></>;
const waveTilt = 'rotate(-5 100 126)', thinkTilt = 'rotate(4 100 126)';
const poses: Record<OtterPose, { drawing: React.ReactNode; left?: boolean; right?: boolean; eyes?: { up: boolean; at: string } }> = {
  wave: { drawing: <Sitting eyes="open" mouth="laugh" tilt={waveTilt}>{restingArm}</Sitting>, right: true, eyes: { up: false, at: waveTilt } },
  cheer: { drawing: <Sitting eyes="happy" mouth="laugh" />, left: true, right: true },
  think: { drawing: <Sitting eyes="up" mouth="small" tilt={thinkTilt}>{restingArm}<Arm d="M146 156Q162 178 146 176 138 172 130 146" width={22} /><Paw at="translate(127 134) rotate(76)" /></Sitting>, eyes: { up: true, at: thinkTilt } },
  sleep: { drawing: <><Lying eyes="asleep" mouth="smile" /><Line d="M122 34h13l-13 15h13M144 16h9l-9 11h9" color="#8A93B8" width={4} /></> },
  float: { drawing: <Lying eyes="open" mouth="laugh" />, eyes: { up: false, at: lyingHead } },
};

const wave = { animationName: { from: { transform: [{ rotate: '-7deg' }] }, to: { transform: [{ rotate: '9deg' }] } }, animationDuration: '1100ms', animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out' } as const;
const blink = { animationName: { '0%': { transform: [{ scaleY: 1 }] }, '94%': { transform: [{ scaleY: 1 }] }, '97%': { transform: [{ scaleY: 0.1 }] }, '100%': { transform: [{ scaleY: 1 }] } }, animationDuration: '4200ms', animationIterationCount: 'infinite' } as const;
const drift = { animationName: { from: { transform: [{ translateY: -3 }, { rotate: '-1deg' }] }, to: { transform: [{ translateY: 3 }, { rotate: '1deg' }] } }, animationDuration: '3200ms', animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out' } as const;

/** Yubi. Eyes and raised arms are layers of their own, so they can move on every platform. */
export function Otter({ pose, size }: { pose: OtterPose; size: number }) {
  const still = useReducedMotion();
  const height = size * 224 / 228;
  const layer = (children: React.ReactNode) => <Svg width={size} height={height} viewBox="-14 0 228 224">{children}</Svg>;
  const { drawing, left, right, eyes } = poses[pose];
  return <View aria-hidden pointerEvents="none" style={{ width: size, height }}>
    {left ? <Animated.View style={[styles.layer, styles.leftShoulder, still ? undefined : wave, { animationDirection: 'alternate-reverse' }]}>{layer(raisedLeft)}</Animated.View> : null}
    {right ? <Animated.View style={[styles.layer, styles.rightShoulder, still ? undefined : wave]}>{layer(raisedRight)}</Animated.View> : null}
    {layer(drawing)}
    {eyes ? <Animated.View style={[styles.layer, pose === 'float' ? styles.lyingEyes : styles.eyes, still ? undefined : blink]}>{layer(<G transform={eyes.at}><OpenEyes up={eyes.up} /></G>)}</Animated.View> : null}
  </View>;
}

function Floating({ eyes, scarf, paw }: { eyes: Eyes; scarf: typeof coral; paw: string }) {
  return <>
    <Path d="M84 196C86 226 92 246 100 250 108 246 114 226 116 196Z" fill={shade} /><Path d="M86 196C88 222 93 240 100 245 105 240 110 222 111 196Z" fill={fur} /><Arm d="M138 160Q166 166 190 156" width={22} />
    <Body /><Foot at="translate(64 207) rotate(28)" /><Foot at="translate(136 207) rotate(-28)" /><Scarf {...scarf} /><G transform="rotate(6 100 126)"><Head eyes={eyes} mouth="smile" /></G>{restingArm}<Paw at={paw} />
  </>;
}

/** Two otters seen from above, holding paws so that nobody drifts away. For everything about friends. */
export function OtterPair({ size }: { size: number }) {
  const still = useReducedMotion();
  const colors = useColors();
  const layer = (children: React.ReactNode) => <Svg width={size} height={size * 270 / 420} viewBox="-37 0 420 270">{children}</Svg>;
  return <View aria-hidden pointerEvents="none" style={styles.pair}>
    {layer(<><Path d="M172 26C262 14 366 58 376 138 384 214 300 262 196 262 96 264-22 236-30 148-36 68 70 36 172 26Z" fill={colors.waveBack} /><Line d="M150 226q17 9 36 1M184 244q12 5 24 0" color={fixed.white} width={6} /></>)}
    <Animated.View style={[styles.layer, still ? undefined : drift]}>{layer(<><G transform="translate(-24 0)"><Floating eyes="happy" scarf={coral} paw="translate(192 157) rotate(-70)" /></G><G transform="translate(368 0) scale(-1 1)"><Floating eyes="asleep" scarf={blue} paw="translate(186 160) rotate(-84)" /></G></>)}</Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0 },
  eyes: { transformOrigin: '50% 33%' }, lyingEyes: { transformOrigin: '28.5% 34.7%' }, leftShoulder: { transformOrigin: '34.2% 71.4%' }, rightShoulder: { transformOrigin: '65.8% 71.4%' },
  pair: { alignSelf: 'center' },
});
