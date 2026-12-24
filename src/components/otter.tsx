import React, { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { fixed, useColors } from '@/design/tokens';

const ink = '#2A170F', pad = '#F0A58A';
/** From the lightest to the darkest part of the fur. */
const brown = ['#CF8A56', '#BC7547', '#AD673B', '#A8633A', '#9C5931', '#8A4C2B', '#7C4425', '#673620'];
const gold = ['#E8AE72', '#DA9A5B', '#CB8849', '#C4823F', '#B97840', '#9A6234', '#98602F', '#7A4A26'];
export type OtterPose = 'wave' | 'cheer' | 'think' | 'sleep' | 'float';
type Eyes = 'open' | 'up' | 'happy' | 'asleep';
type Mouth = 'laugh' | 'smile' | 'small';
/** Turns the name of a gradient into a fill. The ids differ per drawing, because the web shares them across the page. */
type Paint = (name: string) => string;
const paintFor = (id: string): Paint => (name) => `url(#${id}${name})`;

function Gradients({ id, fur }: { id: string; fur: string[] }) {
  const [light, warm, main, side, low, dark, edge, darkest] = fur;
  const stops = (list: [number, string, number?][]) => list.map(([offset, color, opacity]) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity ?? 1} />);
  const down = { x1: '0', y1: '0', x2: '0', y2: '1' };
  return <Defs>
    <RadialGradient id={`${id}head`} cx="42%" cy="22%" r="85%">{stops([[0, light], [0.55, warm], [1, low]])}</RadialGradient>
    <RadialGradient id={`${id}face`} cx="50%" cy="40%" r="62%">{stops([[0, '#FFF4E3'], [0.7, '#FFE7CA'], [1, '#F8D3A8']])}</RadialGradient>
    <RadialGradient id={`${id}blush`} cx="50%" cy="50%" r="50%">{stops([[0, '#FF8A6B', 0.75], [1, '#FF8A6B', 0]])}</RadialGradient>
    <LinearGradient id={`${id}body`} {...down}>{stops([[0, dark], [0.22, main], [1, low]])}</LinearGradient>
    <LinearGradient id={`${id}belly`} {...down}>{stops([[0, '#EBC08F'], [0.2, '#FBDDB8'], [0.6, '#FFEBD0']])}</LinearGradient>
    <LinearGradient id={`${id}lyingBody`} {...down}>{stops([[0, warm], [1, dark]])}</LinearGradient>
    <LinearGradient id={`${id}lyingBelly`} {...down}>{stops([[0, '#FFEFDA'], [1, '#F6CFA0']])}</LinearGradient>
    <LinearGradient id={`${id}tail`} x1="1" y1="0" x2="0" y2="1">{stops([[0, side], [1, edge]])}</LinearGradient>
    <LinearGradient id={`${id}arm`} {...down}>{stops([[0, side], [0.45, main], [1, side]])}</LinearGradient>
    <LinearGradient id={`${id}restingArm`} {...down}>{stops([[0, main, 0], [0.3, main], [1, side]])}</LinearGradient>
    <LinearGradient id={`${id}frontArm`} {...down}>{stops([[0, main], [1, warm]])}</LinearGradient>
    <LinearGradient id={`${id}foot`} {...down}>{stops([[0, dark], [1, darkest]])}</LinearGradient>
    <LinearGradient id={`${id}eye`} {...down}>{stops([[0, '#1C100A'], [0.55, '#2B1810'], [1, '#7A4526']])}</LinearGradient>
    <LinearGradient id={`${id}nose`} {...down}>{stops([[0, '#4A2E22'], [1, '#1C100B']])}</LinearGradient>
  </Defs>;
}

function Line({ d, color = ink, width }: { d: string; color?: string; width: number }) { return <Path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />; }
/** A soft shadow that lies a little lower than the part it belongs to. */
function Shadow({ d, at, width }: { d: string; at: string; width?: number }) { return <G transform={at} opacity={0.22}>{width ? <Line d={d} color="#7C4425" width={width} /> : <Path d={d} fill="#7C4425" />}</G>; }

function OpenEyes({ paint, up }: { paint: Paint; up: boolean }) {
  return [-50, 50].map((x) => <G key={x}><Ellipse cx={x} cy="4" rx="16.5" ry="19.5" fill={paint('eye')} /><Ellipse cx={x + (up ? 6.5 : 5)} cy={up ? -5.5 : -3.5} rx="6.4" ry="7.2" fill="#fff" /><Ellipse cx={x - (up ? 4 : 6)} cy={up ? 11.5 : 12.5} rx="2.8" ry="2.8" fill="#fff" opacity={0.9} /></G>);
}
const brows = { open: 'M-62-29Q-52-37-42-34M42-34Q52-37 62-29', up: 'M-62-27Q-52-34-41-31M40-40Q52-46 63-36', happy: 'M-63-27Q-52-37-40-33M40-33Q52-37 63-27' };

/** Open eyes are missing here: they are a layer of their own, so they can blink. */
function Head({ paint, eyes, mouth }: { paint: Paint; eyes: Eyes; mouth: Mouth }) {
  return <>
    {[-1, 1].map((side) => <G key={side}><Ellipse cx={84 * side} cy="-40" rx="17" ry="17" fill="#8B4B2A" /><Ellipse cx={83 * side} cy="-37" rx="9" ry="9" fill="#E59A7C" /></G>)}
    <Path d="M0-80C50-80 84-52 91-12 94 4 103 16 100 38 95 66 54 80 0 80S-95 66-100 38C-103 16-94 4-91-12-84-52-50-80 0-80Z" fill={paint('head')} />
    <Path d="M0 6C10-16 46-20 61 1 69 13 84 22 84 40 83 54 77 63 68.4 69.5 50.8 76.5 27 80 0 80S-50.8 76.5-68.4 69.5C-77 63-83 54-84 40-84 22-69 13-61 1-46-20-10-16 0 6Z" fill={paint('face')} />
    {eyes === 'asleep' ? <Line d="M-67 2Q-50 20-33 2M33 2Q50 20 67 2" width={6.5} /> : <Line d={brows[eyes]} color="#7C4425" width={5.4} />}
    {eyes === 'happy' ? <Line d="M-68 10Q-50-17-32 10M32 10Q50-17 68 10" width={7.5} /> : null}
    {[-77, 77].map((x) => <Ellipse key={x} cx={x} cy="31" rx="17" ry="12" fill={paint('blush')} />)}
    <Line d="M0 24V35" width={3.4} />
    {mouth === 'laugh' ? <><Path d="M-20 35Q-9 43 0 35 9 43 20 35C20 54 11 62 0 62S-20 54-20 35Z" fill="#7F1F2D" /><Path d="M-12.5 56Q0 45 12.5 56 7 62 0 62T-12.5 56Z" fill="#FF7C86" /><Line d="M-25 33Q-10 45 0 34 10 45 25 33" width={4.6} /></>
    : <Line d={mouth === 'smile' ? 'M-23 34Q-9 47 0 36 9 47 23 34' : 'M-9 42Q2 47 12 39'} width={4.7} />}
    <Path d="M-19 11C-19 1 19 1 19 11 19 22 9 28 0 28S-19 22-19 11Z" fill={paint('nose')} /><Ellipse cx="-6" cy="8.5" rx="6" ry="2.6" fill="#fff" opacity={0.55} />
  </>;
}

/** The raised arm with its open paw. It turns around the shoulder. */
function RaisedArm({ paint }: { paint: Paint }) {
  return <G transform="translate(7 2)"><Path d="M240 200C282 214 306 196 313 164 301 156 298 140 307 133 307 120 322 116 328 124 333 113 348 116 349 128 361 126 366 139 360 149 358 155 355 160 353 167 350 220 312 264 258 274Z" fill={paint('arm')} /><Path d="M331 137C340 136 346 143 345 150 344 156 337 155 332 155S320 157 318 151C316 144 322 138 331 137Z" fill={pad} /></G>;
}
const restingArm = 'M140 216C118 244 114 276 142 287 162 294 189 292 190 276 190 263 172 263 165 254 158 244 156 232 154 218Z';
function Body({ paint, resting }: { paint: Paint; resting: boolean }) {
  return <>
    <Path d="M160 168C152 196 126 226 119 272 112 330 136 370 200 370S288 330 281 272C274 226 248 196 240 168Z" fill={paint('body')} />
    <Path d="M170 168C166 200 152 230 149 276 146 332 162 371 200 371S254 332 251 276C248 230 234 200 230 168Z" fill={paint('belly')} />
    <Path d="M160 176H240L245 192Q200 228 155 192Z" fill="#A8683E" opacity={0.26} />
    {[152, 248].map((x) => <G key={x} transform={`translate(${x} 362)`}><Path d="M-37 6C-38-14-20-26 0-26S38-14 37 6C37 17 26 20 18 14 12 20-12 20-18 14-26 20-37 17-37 6Z" fill={paint('foot')} /><G opacity={0.45}><Line d="M-18 11V5M18 11V5" color="#4F2715" width={3.2} /></G></G>)}
    {resting ? <><Shadow at="translate(2 7)" d="M121 256C120 280 130 287 146 291 166 295 190 292 190 276 189 266 178 262 170 258Z" /><Path d={restingArm} fill={paint('restingArm')} /></> : null}
  </>;
}
function Tail({ paint }: { paint: Paint }) { return <Path d="M250 336C292 350 322 338 336 306 344 284 358 266 375 269 394 274 392 306 374 332 352 362 306 378 244 369Z" fill={paint('tail')} />; }
/** The paw on the chin, for thinking. */
function ThinkingArm({ paint }: { paint: Paint }) {
  return <><Shadow at="translate(-3 6)" width={30} d="M250 226C272 262 250 284 236 262 228 248 224 232 224 212" /><Line d="M249 222C272 258 250 281 236 260 228 246 224 230 224 208" color={paint('frontArm')} width={30} /><Path d="M206 206C204 194 214 188 221 191 227 185 238 187 241 194 247 201 243 214 236 220 226 224 208 220 206 206Z" fill={paint('frontArm')} /></>;
}
function Sole({ paint, at }: { paint: Paint; at: string }) {
  return <G transform={at}><Path d="M-20 26C-30 8-34-6-28-15-23-22-14-21-11-15-9-27 9-27 11-15 14-21 23-22 28-15 34-6 30 8 20 26 12 36-12 36-20 26Z" fill={paint('foot')} /><Path d="M0-6C10-6 15 0 13 7 11 13 6 11 0 11S-11 13-13 7C-15 0-10-6 0-6Z" fill="#E39B80" /></G>;
}

const lyingHead = 'translate(118 158) rotate(-10) scale(0.94)';
/** On the back in the water, as otters do: head left, belly up. */
function Lying({ paint, eyes, mouth }: { paint: Paint; eyes: Eyes; mouth: Mouth }) {
  return <>
    <Path d="M280 226C346 246 370 228 379 206 386 188 404 194 402 214 397 258 352 290 262 264Z" fill={paint('tail')} /><Sole paint={paint} at="translate(356 172) rotate(34) scale(0.94)" />
    <Path d="M92 210C110 158 200 140 272 156 332 168 364 200 350 238 334 278 232 292 158 280 104 270 80 246 92 210Z" fill={paint('lyingBody')} />
    <Path d="M150 186C186 164 246 166 288 180 324 192 332 214 312 228 280 246 200 246 164 234 138 224 130 202 150 186Z" fill={paint('lyingBelly')} /><Sole paint={paint} at="translate(290 146) rotate(2) scale(0.94)" />
    <Shadow at="translate(2 6)" width={30} d="M196 178Q206 208 236 206" /><Line d="M196 178Q206 208 236 206" color={paint('frontArm')} width={30} />
    <G transform={lyingHead}><Head paint={paint} eyes={eyes} mouth={mouth} /></G>
  </>;
}

const waveHead = 'translate(200 112) rotate(-5)', thinkHead = 'translate(200 112) rotate(5)';
type Pose = { drawing: (paint: Paint) => React.ReactNode; left?: boolean; right?: boolean; eyes?: { up: boolean; at: string } };
const poses: Record<OtterPose, Pose> = {
  wave: { drawing: (paint) => <><Tail paint={paint} /><Body paint={paint} resting /><G transform={waveHead}><Head paint={paint} eyes="open" mouth="laugh" /></G></>, right: true, eyes: { up: false, at: waveHead } },
  cheer: { drawing: (paint) => <><Tail paint={paint} /><Body paint={paint} resting={false} /><G transform="translate(200 108)"><Head paint={paint} eyes="happy" mouth="laugh" /></G></>, left: true, right: true },
  think: { drawing: (paint) => <><Tail paint={paint} /><Body paint={paint} resting /><G transform={thinkHead}><Head paint={paint} eyes="up" mouth="small" /></G><ThinkingArm paint={paint} /></>, eyes: { up: true, at: thinkHead } },
  sleep: { drawing: (paint) => <><Lying paint={paint} eyes="asleep" mouth="smile" /><Line d="M236 78h22l-22 26h22M276 46h15l-15 18h15" color="#8A93B8" width={6.5} /></> },
  float: { drawing: (paint) => <Lying paint={paint} eyes="open" mouth="laugh" />, eyes: { up: false, at: lyingHead } },
};

const wave = { animationName: { from: { transform: [{ rotate: '-7deg' }] }, to: { transform: [{ rotate: '9deg' }] } }, animationDuration: '1100ms', animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out' } as const;
const blink = { animationName: { '0%': { transform: [{ scaleY: 1 }] }, '94%': { transform: [{ scaleY: 1 }] }, '97%': { transform: [{ scaleY: 0.1 }] }, '100%': { transform: [{ scaleY: 1 }] } }, animationDuration: '4200ms', animationIterationCount: 'infinite' } as const;
const drift = { animationName: { from: { transform: [{ translateY: -3 }, { rotate: '-1deg' }] }, to: { transform: [{ translateY: 3 }, { rotate: '1deg' }] } }, animationDuration: '3200ms', animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out' } as const;

/** Yubi. Eyes and raised arms are layers of their own, so they can move on every platform. */
export function Otter({ pose, size }: { pose: OtterPose; size: number }) {
  const still = useReducedMotion();
  const id = useId();
  const paint = paintFor(id);
  const height = size * 373 / 380;
  const layer = (children: React.ReactNode) => <Svg width={size} height={height} viewBox="20 22 380 373"><Gradients id={id} fur={brown} />{children}</Svg>;
  const { drawing, left, right, eyes } = poses[pose];
  return <View aria-hidden pointerEvents="none" style={{ width: size, height }}>
    {left ? <Animated.View style={[styles.layer, styles.leftShoulder, still ? undefined : wave, { animationDirection: 'alternate-reverse' }]}>{layer(<G transform="translate(400 0) scale(-1 1)"><RaisedArm paint={paint} /></G>)}</Animated.View> : null}
    {right ? <Animated.View style={[styles.layer, styles.rightShoulder, still ? undefined : wave]}>{layer(<RaisedArm paint={paint} />)}</Animated.View> : null}
    {layer(drawing(paint))}
    {eyes ? <Animated.View style={[styles.layer, pose === 'float' ? styles.lyingEyes : styles.eyes, still ? undefined : blink]}>{layer(<G transform={eyes.at}><OpenEyes paint={paint} up={eyes.up} /></G>)}</Animated.View> : null}
  </View>;
}

const nearHead = 'translate(200 112) rotate(6)';
/** One of the pair, reaching out to the right. */
function Holding({ paint, eyes }: { paint: Paint; eyes: Eyes }) {
  return <><G transform="translate(400 0) scale(-1 1)"><Tail paint={paint} /></G><Body paint={paint} resting /><G transform={nearHead}><Head paint={paint} eyes={eyes} mouth="laugh" />{eyes === 'open' ? <OpenEyes paint={paint} up={false} /> : null}</G><Line d="M251 212Q272 262 342 246" color={paint('frontArm')} width={34} /></>;
}

/** Two otters holding paws so that nobody drifts away. For everything about friends. */
export function OtterPair({ size }: { size: number }) {
  const still = useReducedMotion();
  const colors = useColors();
  const id = useId();
  const layer = (children: React.ReactNode) => <Svg width={size} height={size * 412 / 690} viewBox="0 8 690 412"><Gradients id={id} fur={brown} /><Gradients id={`${id}g`} fur={gold} />{children}</Svg>;
  const paint = paintFor(id);
  return <View aria-hidden pointerEvents="none" style={styles.pair}>
    {layer(<><Path d="M330 34C500 14 664 84 682 216 692 340 540 418 360 414 176 422 14 378 8 236 2 100 156 42 330 34Z" fill={colors.waveBack} /><Line d="M282 390q22 12 48 2M372 386q16 8 34 0" color={fixed.white} width={8} /></>)}
    <Animated.View style={[styles.layer, still ? undefined : drift]}>{layer(<><G transform="translate(4 0)"><Holding paint={paint} eyes="open" /></G><G transform="translate(686 0) scale(-1 1)"><Holding paint={paintFor(`${id}g`)} eyes="happy" /></G><G transform="translate(345 247)"><Path d="M-19 4C-22-10-12-18-3-15 5-21 20-15 20-2 21 12 11 17 1 16-9 18-17 13-19 4Z" fill={paint('frontArm')} /></G></>)}</Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0 },
  eyes: { transformOrigin: '47.4% 25.2%' }, lyingEyes: { transformOrigin: '26% 37.5%' }, leftShoulder: { transformOrigin: '30.8% 57.9%' }, rightShoulder: { transformOrigin: '64% 57.9%' },
  pair: { alignSelf: 'center' },
});
