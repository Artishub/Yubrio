import React, { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { fixed, useColors } from '@/design/tokens';

const ink = '#24130C', pad = '#EFA388';
/** From the lightest to the darkest part of the fur. */
const brown = ['#D6935E', '#BE7747', '#AF693C', '#A8633A', '#98562F', '#87492A', '#744023', '#5F321D'];
const gold = ['#EFBB80', '#DDA05F', '#CE8C4B', '#C58443', '#B47439', '#9A6234', '#8C592D', '#754725'];
export type OtterPose = 'wave' | 'cheer' | 'think' | 'sleep' | 'float';
type Eyes = 'open' | 'up' | 'happy' | 'asleep';
type Mouth = 'laugh' | 'smile' | 'small';
/** Turns the name of a gradient into a fill. The ids differ per drawing, because the web shares them across the page. */
type Paint = (name: string) => string;
type Part = { paint: Paint };
const paintFor = (id: string): Paint => (name) => `url(#${id}${name})`;

function Gradients({ id, fur }: { id: string; fur: string[] }) {
  const [light, warm, main, side, low, dark, edge, darkest] = fur;
  const stops = (list: [number, string, number?][]) => list.map(([offset, color, opacity]) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity ?? 1} />);
  const down = { x1: '0', y1: '0', x2: '0', y2: '1' };
  return <Defs>
    <RadialGradient id={`${id}head`} cx="40%" cy="20%" r="90%">{stops([[0, light], [0.5, warm], [1, low]])}</RadialGradient>
    <RadialGradient id={`${id}face`} cx="50%" cy="42%" r="62%">{stops([[0, '#FFF7EA'], [0.62, '#FFEACF'], [1, '#F7D0A2']])}</RadialGradient>
    <RadialGradient id={`${id}shine`} cx="50%" cy="50%" r="50%">{stops([[0, '#FFFFFF', 0.24], [1, '#FFFFFF', 0]])}</RadialGradient>
    <RadialGradient id={`${id}blush`} cx="50%" cy="50%" r="50%">{stops([[0, '#FF8468', 0.7], [1, '#FF8468', 0]])}</RadialGradient>
    <RadialGradient id={`${id}ground`} cx="50%" cy="50%" r="50%">{stops([[0, '#1B2347', 0.2], [1, '#1B2347', 0]])}</RadialGradient>
    <LinearGradient id={`${id}ear`} {...down}>{stops([[0, side], [1, edge]])}</LinearGradient>
    <LinearGradient id={`${id}body`} {...down}>{stops([[0, dark], [0.2, main], [1, low]])}</LinearGradient>
    <LinearGradient id={`${id}belly`} {...down}>{stops([[0, '#EFC596'], [0.18, '#FBDCB6'], [0.6, '#FFEED6']])}</LinearGradient>
    <LinearGradient id={`${id}lyingBody`} {...down}>{stops([[0, warm], [1, dark]])}</LinearGradient>
    <LinearGradient id={`${id}lyingBelly`} {...down}>{stops([[0, '#FFF1DE'], [1, '#F4CB9B']])}</LinearGradient>
    <LinearGradient id={`${id}thigh`} {...down}>{stops([[0, main], [0.35, warm], [1, low]])}</LinearGradient>
    <LinearGradient id={`${id}tail`} x1="1" y1="0" x2="0" y2="1">{stops([[0, side], [1, edge]])}</LinearGradient>
    <LinearGradient id={`${id}raisedArm`} {...down}>{stops([[0, dark], [0.12, dark], [0.45, side], [0.8, main]])}</LinearGradient>
    <LinearGradient id={`${id}restingArm`} {...down}>{stops([[0, main, 0], [0.3, main], [0.7, main], [1, side]])}</LinearGradient>
    <LinearGradient id={`${id}frontArm`} {...down}>{stops([[0, warm], [1, side]])}</LinearGradient>
    <LinearGradient id={`${id}foot`} {...down}>{stops([[0, dark], [1, darkest]])}</LinearGradient>
    <LinearGradient id={`${id}eye`} {...down}>{stops([[0, '#170C08'], [0.5, '#28160E'], [1, '#8A5029']])}</LinearGradient>
    <LinearGradient id={`${id}nose`} {...down}>{stops([[0, '#513529'], [0.6, '#22140E'], [1, '#170D09']])}</LinearGradient>
    <LinearGradient id={`${id}mouth`} {...down}>{stops([[0, '#6A1622'], [1, '#96283A']])}</LinearGradient>
  </Defs>;
}

function Line({ d, color = ink, width, opacity }: { d: string; color?: string; width: number; opacity?: number }) { return <Path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" opacity={opacity} />; }
/** A soft shadow that lies a little next to the part it belongs to. */
function Shadow({ d, at, strength = 0.2 }: { d: string; at: string; strength?: number }) { return <G transform={at} opacity={strength}><Path d={d} fill="#6B3A20" /></G>; }

function OpenEyes({ paint, up }: Part & { up: boolean }) {
  const [x, y] = up ? [2, -3] : [0, 0];
  return [-49, 49].map((eye) => <G key={eye}><Ellipse cx={eye} cy="3" rx="17.5" ry="21" fill={paint('eye')} /><Ellipse cx={eye + 5.5 + x} cy={-5 + y} rx="7" ry="8" fill="#fff" /><Circle cx={eye - 6 + x} cy={13 + y * 0.4} r="3.2" fill="#fff" opacity={0.85} /></G>);
}
const brows = { open: 'M-63-32Q-53-41-42-38M42-38Q53-41 63-32', up: 'M-63-30Q-53-37-42-34M40-44Q52-51 64-41', happy: 'M-64-30Q-53-41-40-37M40-37Q53-41 64-30' };

/** Open eyes are missing here: they are a layer of their own, so they can blink. */
function Head({ paint, eyes, mouth }: Part & { eyes: Eyes; mouth: Mouth }) {
  return <>
    {[-1, 1].map((side) => <G key={side} transform={`scale(${side} 1) translate(83 -45) rotate(28)`}><Ellipse cx="0" cy="0" rx="16.5" ry="19" fill={paint('ear')} /><Ellipse cx="-1" cy="3" rx="9" ry="11.5" fill="#E39A7D" /><Ellipse cx="-1.5" cy="-0.5" rx="9" ry="9.5" fill="#7A4125" opacity={0.25} /></G>)}
    <Path d="M0-80C47-80 80-56 90-20 94-4 102 8 102 28 102 57 66 73 35 77 23 82-23 82-35 77-66 73-102 57-102 28-102 8-94-4-90-20-80-56-47-80 0-80Z" fill={paint('head')} />
    <G transform="rotate(-14 -26 -52)"><Ellipse cx="-26" cy="-52" rx="44" ry="20" fill={paint('shine')} /></G>
    <Path d="M0 4C9-19 47-24 62-1 70 12 85 21 85 40 85 57 72 66 58 71 50 74 42 76 35 77 23 82-23 82-35 77-42 76-50 74-58 71-72 66-85 57-85 40-85 21-70 12-62-1-47-24-9-19 0 4Z" fill={paint('face')} />
    {eyes === 'asleep' ? <Line d="M-66 1Q-49 19-32 1M32 1Q49 19 66 1" width={6.6} /> : <Line d={brows[eyes]} color="#744023" width={5.2} />}
    {eyes === 'happy' ? <Line d="M-67 9Q-49-19-31 9M31 9Q49-19 67 9" width={7.6} /> : null}
    {[-1, 1].map((side) => <G key={side}><Ellipse cx={78 * side} cy="32" rx="18" ry="12" fill={paint('blush')} />{[[40, 33], [48, 40], [38, 43]].map(([x, y]) => <Circle key={x} cx={x * side} cy={y} r="1.9" fill="#DDAA78" />)}</G>)}
    <Line d="M0 24V35" width={3.2} />
    {mouth === 'laugh' ? <><Path d="M-21 35Q-10 43 0 35 10 43 21 35C22 56 12 66 0 66S-22 56-21 35Z" fill={paint('mouth')} /><Path d="M-14 58Q-6 48 0 51 6 48 14 58 8 66 0 66T-14 58Z" fill="#FF7F89" /><Line d="M-26 32Q-11 45 0 34 11 45 26 32" width={4.4} /></>
    : <Line d={mouth === 'smile' ? 'M-23 33Q-10 46 0 35 10 46 23 33' : 'M-9 43Q2 48 12 40'} width={4.5} />}
    <Path d="M-20 9C-20-2 20-2 20 9 20 20 9 27 0 27S-20 20-20 9Z" fill={paint('nose')} /><G transform="rotate(-6 -7 5.5)"><Ellipse cx="-7" cy="5.5" rx="7" ry="2.8" fill="#fff" opacity={0.5} /></G>
  </>;
}

/** A paw from the inside, with its pads. */
function OpenPaw({ color, pads }: { color: string; pads: string }) {
  return <>
    {[[-15.5, -10, 8.5], [-5.5, -18.5, 9], [7, -18.5, 9], [17, -10, 8.5]].map(([x, y, r]) => <Ellipse key={x} cx={x} cy={y} rx={r} ry={r + 1} fill={color} />)}<Ellipse cx="0.5" cy="2" rx="21" ry="18.5" fill={color} />
    <Path d="M0-5C9-5 13 1 12 7 10 13 5 11 0 11S-10 13-12 7C-13 1-9-5 0-5Z" fill={pads} />{[[-14, -10], [-5, -18], [6.5, -18], [15.5, -10]].map(([x, y]) => <Ellipse key={x} cx={x} cy={y} rx="3.7" ry="4.3" fill={pads} />)}
  </>;
}
/** The raised arm turns around the shoulder. */
function RaisedArm({ paint }: Part) { return <><Path d="M238 200C280 214 308 196 319 152L354 160C351 220 312 266 256 276Z" fill={paint('raisedArm')} /><G transform="translate(337 148) rotate(13)"><OpenPaw color={brown[5]} pads={pad} /></G></>; }
/** The arm on the belly. */
function RestingArm({ paint }: Part) {
  return <><Shadow at="translate(1 7)" d="M122 262C124 288 146 298 168 297 188 296 198 286 196 276Z" /><Path d="M148 202C136 226 120 244 120 266 121 284 136 291 152 292 157 293 162 293 166 292 170 298 182 298 184 291 193 292 197 283 192 277 196 268 188 262 180 263 172 262 166 258 162 250 158 240 157 226 157 210Z" fill={paint('restingArm')} /><Line d="M172 291Q176 288 176 283M183 288Q187 284 186 279" color={brown[5]} width={2.6} opacity={0.55} /></>;
}
/** The arm with its paw on the chin. */
function ThinkingArm({ paint }: Part) {
  return <><Shadow at="translate(-4 6)" d="M270 250C280 280 264 300 244 292 224 282 214 250 209 222Z" /><Path d="M274 256C282 284 262 300 243 291 224 281 214 250 209 220L239 211C243 225 249 231 258 234 268 238 272 246 274 256Z" fill={paint('frontArm')} />{[[211, 207, 8], [220, 201, 8.5], [231, 201, 8.5], [240, 207, 8]].map(([x, y, r]) => <Ellipse key={x} cx={x} cy={y} rx={r} ry={r + 1.5} fill={paint('frontArm')} />)}<Ellipse cx="225" cy="213" rx="18" ry="14" fill={paint('frontArm')} /></>;
}
function Tail({ paint }: Part) { return <Path d="M236 322C284 344 322 338 340 304 350 284 362 260 382 250 396 246 402 260 398 278 388 330 344 380 236 370Z" fill={paint('tail')} />; }
const thigh = 'M112 326C110 296 128 280 146 282 168 285 178 306 176 334 174 358 160 370 138 370 120 369 113 350 112 326Z';
function Body({ paint }: Part) {
  const leg = <><Shadow at="translate(3 1)" d={thigh} strength={0.16} /><Path d={thigh} fill={paint('thigh')} /><G transform="translate(136 362) rotate(5)"><Path d="M-36 1C-36-17-18-26 0-26S36-17 36 1C39 13 29 21 18 16 11 23-11 23-18 16-29 21-39 13-36 1Z" fill={paint('foot')} /><Line d="M-18 15C-19 11-18 7-16 4M18 15C19 11 18 7 16 4" color="#3F1F10" width={2.8} opacity={0.42} /></G></>;
  return <>
    <Path d="M160 166C152 196 128 228 120 270 111 320 128 368 200 368S289 320 280 270C272 228 248 196 240 166Z" fill={paint('body')} />
    <Path d="M171 166C167 200 155 232 152 274 149 330 164 366 200 366S251 330 248 274C245 232 233 200 229 166Z" fill={paint('belly')} />
    <Path d="M158 174H242L247 190Q200 230 153 190Z" fill="#8A4C28" opacity={0.24} />
    {leg}<Mirrored>{leg}</Mirrored>
  </>;
}
function Mirrored({ children }: { children: React.ReactNode }) { return <G transform="translate(400 0) scale(-1 1)">{children}</G>; }

const lyingHead = 'translate(118 156) rotate(-10) scale(0.94)';
/** On the back in the water, as otters do: head left, belly up. */
function Lying({ paint, eyes, mouth }: Part & { eyes: Eyes; mouth: Mouth }) {
  const sole = (at: string) => <G transform={at}><Ellipse cx="0" cy="20" rx="16" ry="20" fill={paint('foot')} /><OpenPaw color="#6F3B22" pads="#D98F74" /></G>;
  return <>
    <Path d="M280 224C340 244 366 226 376 200 384 182 398 178 401 194 402 246 356 288 262 262Z" fill={paint('tail')} />{sole('translate(358 168) rotate(32)')}
    <Path d="M92 210C110 158 200 138 272 154 334 166 366 198 352 238 336 280 232 294 158 280 104 270 80 246 92 210Z" fill={paint('lyingBody')} />
    <Path d="M150 184C188 162 246 164 288 178 326 190 334 214 314 228 282 246 200 246 164 234 138 224 130 200 150 184Z" fill={paint('lyingBelly')} />{sole('translate(290 142) rotate(4)')}
    <Shadow at="translate(3 8)" strength={0.16} d="M190 168C194 194 212 208 240 206L240 212Q206 220 190 190Z" /><Path d="M184 160C186 200 212 220 236 217 242 222 252 219 252 212 260 209 259 199 252 197 250 189 242 188 236 191 222 192 212 184 210 166Z" fill={paint('frontArm')} />
    <G transform={lyingHead}><Head paint={paint} eyes={eyes} mouth={mouth} /></G>
  </>;
}

const waveHead = 'translate(200 112) rotate(-5)', thinkHead = 'translate(200 112) rotate(5)';
type Pose = { drawing: (paint: Paint) => React.ReactNode; left?: boolean; right?: boolean; eyes?: { up: boolean; at: string } };
const poses: Record<OtterPose, Pose> = {
  wave: { drawing: (paint) => <><Tail paint={paint} /><Body paint={paint} /><RestingArm paint={paint} /><G transform={waveHead}><Head paint={paint} eyes="open" mouth="laugh" /></G></>, right: true, eyes: { up: false, at: waveHead } },
  cheer: { drawing: (paint) => <><Tail paint={paint} /><Body paint={paint} /><G transform="translate(200 108)"><Head paint={paint} eyes="happy" mouth="laugh" /></G></>, left: true, right: true },
  think: { drawing: (paint) => <><Tail paint={paint} /><Body paint={paint} /><RestingArm paint={paint} /><G transform={thinkHead}><Head paint={paint} eyes="up" mouth="small" /></G><ThinkingArm paint={paint} /></>, eyes: { up: true, at: thinkHead } },
  sleep: { drawing: (paint) => <><Lying paint={paint} eyes="asleep" mouth="smile" /><Line d="M236 74h22l-22 26h22M276 42h15l-15 18h15" color="#8A93B8" width={6.5} /></> },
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
  const height = size * 377 / 384;
  const layer = (children: React.ReactNode) => <Svg width={size} height={height} viewBox="20 22 384 377"><Gradients id={id} fur={brown} />{children}</Svg>;
  const { drawing, left, right, eyes } = poses[pose];
  const lying = pose === 'float' || pose === 'sleep';
  return <View aria-hidden pointerEvents="none" style={{ width: size, height }}>
    {lying ? null : <View style={styles.layer}>{layer(<Ellipse cx="212" cy="378" rx="150" ry="15" fill={paint('ground')} />)}</View>}
    {left ? <Animated.View style={[styles.layer, styles.leftShoulder, still ? undefined : wave, { animationDirection: 'alternate-reverse' }]}>{layer(<Mirrored><RaisedArm paint={paint} /></Mirrored>)}</Animated.View> : null}
    {right ? <Animated.View style={[styles.layer, styles.rightShoulder, still ? undefined : wave]}>{layer(<RaisedArm paint={paint} />)}</Animated.View> : null}
    {layer(drawing(paint))}
    {eyes ? <Animated.View style={[styles.layer, lying ? styles.lyingEyes : styles.eyes, still ? undefined : blink]}>{layer(<G transform={eyes.at}><OpenEyes paint={paint} up={eyes.up} /></G>)}</Animated.View> : null}
  </View>;
}

/** One of the pair, reaching out to the right. */
function Holding({ paint, eyes, arm }: Part & { eyes: Eyes; arm: string }) {
  return <><Mirrored><Tail paint={paint} /></Mirrored><Body paint={paint} /><RestingArm paint={paint} /><Path d="M246 176C264 222 298 238 344 230L344 262C300 272 266 262 249 238Z" fill={arm} /><G transform="translate(200 112) rotate(6)"><Head paint={paint} eyes={eyes} mouth="laugh" />{eyes === 'open' ? <OpenEyes paint={paint} up={false} /> : null}</G></>;
}

/** Two otters holding paws so that nobody drifts away. For everything about friends. */
export function OtterPair({ size }: { size: number }) {
  const still = useReducedMotion();
  const colors = useColors();
  const id = useId();
  const layer = (children: React.ReactNode) => <Svg width={size} height={size * 412 / 690} viewBox="0 8 690 412"><Gradients id={id} fur={brown} /><Gradients id={`${id}g`} fur={gold} />{children}</Svg>;
  return <View aria-hidden pointerEvents="none" style={styles.pair}>
    {layer(<><Path d="M330 34C500 14 664 84 682 216 692 340 540 418 360 414 176 422 14 378 8 236 2 100 156 42 330 34Z" fill={colors.waveBack} /><Line d="M282 396q22 10 48 2M372 392q16 7 34 0" color={fixed.white} width={8} /></>)}
    <Animated.View style={[styles.layer, still ? undefined : drift]}>{layer(<><G transform="translate(4 0)"><Holding paint={paintFor(id)} arm={brown[2]} eyes="open" /></G><G transform="translate(686 0) scale(-1 1)"><Holding paint={paintFor(`${id}g`)} arm={gold[2]} eyes="happy" /></G>
      <G transform="translate(346 246)"><Ellipse cx="6" cy="1" rx="20" ry="18" fill={gold[3]} /><Ellipse cx="-6" cy="0" rx="19" ry="18" fill={brown[3]} />{[[5, -11], [10, -3], [10, 6], [4, 13]].map(([x, y]) => <Ellipse key={y} cx={x} cy={y} rx="9" ry="6" fill={brown[3]} />)}<Line d="M6-7.5Q13-7 14-7M7 1.5H16M6 10Q12 10 13 9" color={brown[5]} width={2.2} opacity={0.6} /></G></>)}</Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0 },
  eyes: { transformOrigin: '46.9% 24.7%' }, lyingEyes: { transformOrigin: '25.6% 36.3%' }, leftShoulder: { transformOrigin: '31.5% 56.8%' }, rightShoulder: { transformOrigin: '62.2% 56.8%' },
  pair: { alignSelf: 'center' },
});
