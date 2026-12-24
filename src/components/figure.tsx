import React, { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { YText } from '@/components/ui';
import { useColors } from '@/design/tokens';
import { Person } from '@/types';
import { displayName } from '@/utils/names';

const ink = '#1B1437';
export const skins = ['#FFD9B8', '#F2B98C', '#D08F5F', '#9A5F3C', '#6B3F28'];
export const hairs = ['#2A1A17', '#6B3A1E', '#C9762B', '#F2C14E', '#D9D3CF', '#E0457B'];
export const tops = ['#FF5B3A', '#FFD23F', '#2747E0', '#FFB3D0', '#00A88F', '#7B3FF2', '#8FD8FF', '#1B1437'];
export const backgrounds = tops.slice(0, 7);

/** What is behind the head, and what is in front of it. */
const styles: ((hair: string, top: string) => [React.ReactNode, React.ReactNode])[] = [
  (hair) => [null, <Path key="v" d="M-23-8C-26-34-8-42 4-41 22-40 27-24 23-8 21-16 17-21 12-23 2-18-12-18-17-22-21-18-22-13-23-8Z" fill={hair} />],
  (hair) => [<Path key="h" d="M-29 18C-34-20-24-42 0-42S34-20 29 18Q22 22 18 18V-10H-18V18Q-22 22-29 18Z" fill={hair} />, <Path key="v" d="M-23-6C-24-32-10-38 0-38S24-32 23-6C18-20 8-24-2-24-12-23-20-18-23-6Z" fill={hair} />],
  (hair) => [<G key="h" fill={hair}><Circle cx="-22" cy="-8" r="13" /><Circle cx="22" cy="-8" r="13" /><Circle cx="-26" cy="8" r="10" /><Circle cx="26" cy="8" r="10" /><Circle cx="0" cy="-30" r="15" /><Circle cx="-15" cy="-26" r="13" /><Circle cx="15" cy="-26" r="13" /></G>, <G key="v" fill={hair}><Circle cx="-12" cy="-23" r="8" /><Circle cx="1" cy="-26" r="8" /><Circle cx="13" cy="-22" r="8" /></G>],
  (hair) => [<Circle key="h" cx="0" cy="-44" r="12" fill={hair} />, <Path key="v" d="M-23-4C-26-32-12-38 0-38S26-32 23-4C20-20 10-28 0-28S-20-20-23-4Z" fill={hair} />],
  (hair) => [<Path key="h" d="M-27 44C-38-8-28-43 0-43S38-8 27 44Z" fill={hair} />, <Path key="v" d="M-23-2C-25-30-12-39 0-39S25-30 23-2C22-16 12-24 5-33-2-22-16-16-23-2Z" fill={hair} />],
  (hair, top) => [<Path key="h" d="M-25 12C-29-2-27-12-24-16H24C27-12 29-2 25 12Z" fill={hair} />, <G key="v"><Path d="M-26-14C-27-38-12-46 0-46S27-38 26-14Z" fill={top} /><Rect x="-28" y="-20" width="56" height="11" rx="5.5" fill="#fff" /><Circle cx="0" cy="-47" r="6" fill="#fff" /></G>],
  () => [null, null],
  (hair, top) => [<Path key="h" d="M-32 46C-40-10-30-44 0-44S40-10 32 46Z" fill={top} />, <Path key="v" d="M-31 30C-36-14-26-42 0-42S36-14 31 30C24 34 18 30 14 27 24 12 24-12 15-20 6-27-6-27-15-20-24-12-24 12-14 27-18 30-24 34-31 30Z" fill={top} />],
];
export const styleCount = styles.length;

export type Look = { style: number; hair: number; skin: number; top: number; background: number; beard: number; glasses: number };
const order = ['style', 'hair', 'skin', 'top', 'background', 'beard', 'glasses'] as const;
const sizes: Look = { style: styles.length, hair: hairs.length, skin: skins.length, top: tops.length, background: backgrounds.length, beard: 2, glasses: 2 };

/** The same seven digits the database checks in migration 0017. */
export function toCode(look: Look) { return order.map((part) => look[part]).join(''); }
export function toLook(code?: string): Look | null {
  if (!code || code.length !== order.length) return null;
  const look = Object.fromEntries(order.map((part, index) => [part, Number(code[index])])) as Look;
  return order.every((part) => look[part] < sizes[part]) ? look : null;
}
export function randomLook(): Look {
  const pick = (count: number) => Math.floor(Math.random() * count);
  return { style: pick(sizes.style), hair: pick(sizes.hair), skin: pick(sizes.skin), top: pick(sizes.top), background: pick(sizes.background), beard: Number(Math.random() > 0.7), glasses: Number(Math.random() > 0.7) };
}

export function Figure({ look, size }: { look: Look; size: number }) {
  const colors = useColors();
  const id = `figure${useId().replace(/\W/g, '')}`;
  const [skin, hair, top] = [skins[look.skin], hairs[look.hair], tops[look.top]];
  const [behind, front] = styles[look.style](hair, top);
  return <Svg width={size} height={size * 1.12} viewBox="-50 -62 100 112" aria-hidden>
    <Defs><ClipPath id={id}><Path d="M-46 4V-62H46V4A46 46 0 0 1-46 4Z" /></ClipPath></Defs>
    <Circle cx="0" cy="4" r="46" fill={backgrounds[look.background]} stroke={colors.page} strokeWidth="4" />
    <G clipPath={`url(#${id})`}>
      {behind}
      <Path d="M-40 62C-40 34-24 27 0 27S40 34 40 62Z" fill={top} /><Path d="M-9 12H9V28C9 36-9 36-9 28Z" fill={skin} /><Path d="M-9 22C-4 27 4 27 9 22V26C4 31-4 31-9 26Z" fill="#000" opacity={0.14} />
      <Circle cx="-22" cy="-1" r="5" fill={skin} /><Circle cx="22" cy="-1" r="5" fill={skin} /><Path d="M-22-8C-22-26-12-33 0-33S22-26 22-8C22 12 12 23 0 23S-22 12-22-8Z" fill={skin} />
      {look.beard ? <Path d="M-22-2C-21 16-12 25 0 25S21 16 22-2C19 6 12 7 7 5 3 3-3 3-7 5-12 7-19 6-22-2Z" fill={hair} /> : null}
      <Circle cx="-13" cy="5" r="4.4" fill="#FF5B3A" opacity={0.28} /><Circle cx="13" cy="5" r="4.4" fill="#FF5B3A" opacity={0.28} />
      <Circle cx="-8.5" cy="-4" r="2.7" fill={ink} /><Circle cx="8.5" cy="-4" r="2.7" fill={ink} />
      <Path d="M-7 8.5Q0 16 7 8.5" fill="#fff" stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      {front}
      {look.glasses ? <G fill="none" stroke={ink} strokeWidth="2.4"><Circle cx="-9" cy="-4" r="7.6" /><Circle cx="9" cy="-4" r="7.6" /><Path d="M-1.6-5h3.2" /></G> : null}
    </G>
  </Svg>;
}

/** Someone's figure, or the first letter of their name while they have none. */
export function Face({ person, size, free }: { person: Person; size: number; free?: boolean }) {
  const colors = useColors();
  const look = toLook(person.figure);
  const dot = Math.max(14, size * 0.26);
  return <View style={{ width: size, height: size * 1.12 }}>
    {look ? <Figure look={look} size={size} /> : <View style={[layout.letter, { width: size * 0.92, height: size * 0.92, borderRadius: size, marginTop: size * 0.2, marginLeft: size * 0.04, backgroundColor: colors.bluePale, borderColor: colors.page, borderWidth: size * 0.02 }]}><YText allowFontScaling={false} kind="button" color={colors.blueText} style={{ fontSize: size * 0.4, lineHeight: size * 0.52 }}>{person.name.trim() ? [...displayName(person.name)][0].toUpperCase() : ''}</YText></View>}
    {free ? <View style={[layout.dot, { width: dot, height: dot, borderRadius: dot, backgroundColor: colors.free, borderColor: colors.page }]} /> : null}
  </View>;
}

/** Several people, overlapping, with "+3" when there are more. */
export function Faces({ people, size, shown = 4 }: { people: Person[]; size: number; shown?: number }) {
  const colors = useColors();
  return <View style={layout.faces}>
    {people.slice(0, shown).map((person, index) => <View key={person.id} style={index ? { marginLeft: size * -0.2 } : undefined}><Face person={person} size={size} /></View>)}
    {people.length > shown ? <YText kind="heading" color={colors.text} style={layout.more}>{`+${people.length - shown}`}</YText> : null}
  </View>;
}

const layout = StyleSheet.create({
  letter: { alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', right: 0, bottom: 0, borderWidth: 3 },
  faces: { flexDirection: 'row', alignItems: 'flex-end' }, more: { marginLeft: 4, marginBottom: 4 },
});
