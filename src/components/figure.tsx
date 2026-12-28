import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { YText } from '@/components/ui';
import { heads } from '@/design/pictures';
import { fixed, useColors } from '@/design/tokens';
import { Person } from '@/types';
import { displayName } from '@/utils/names';

export const backgrounds = ['#FFD23F', '#7BD8FF', '#B9F18C', '#FFB3DA', '#C9B6FF', '#FFAE8C', '#8FE3CF'];
export type Look = { head: number; skin: number; background: number };

/** The same four digits the database checks in migration 0021: two for the head, then skin and background. */
export function toCode({ head, skin, background }: Look) { return `${String(head).padStart(2, '0')}${skin}${background}`; }
export function toLook(code?: string): Look | null {
  if (!code || !/^\d{4}$/.test(code)) return null;
  const look = { head: Number(code.slice(0, 2)), skin: Number(code[2]), background: Number(code[3]) };
  return look.head < heads.length && look.skin < heads[0].length && look.background < backgrounds.length ? look : null;
}
export function randomLook(): Look {
  const pick = (count: number) => Math.floor(Math.random() * count);
  return { head: pick(heads.length), skin: pick(heads[0].length), background: pick(backgrounds.length) };
}

export function Figure({ look, size }: { look: Look; size: number }) {
  return <View aria-hidden style={[styles.disc, { width: size, height: size, backgroundColor: backgrounds[look.background] }]}><Image source={heads[look.head][look.skin]} style={{ width: size * 0.88, height: size * 0.88, marginBottom: size * -0.03 }} /></View>;
}

/** The color behind someone's head or letter. */
export function faceColor(person: Person) {
  return backgrounds[toLook(person.figure)?.background ?? person.id.charCodeAt(person.id.length - 1) % backgrounds.length];
}

/** Someone's head, or the first letter of their name while they have none. A green ring means they have time right now. */
export function Face({ person, size, free }: { person: Person; size: number; free?: boolean }) {
  const colors = useColors();
  const look = toLook(person.figure);
  const inner = free ? size - 12 : size;
  const face = look ? <Figure look={look} size={inner} /> : <View style={[styles.letter, { width: inner, height: inner, backgroundColor: faceColor(person) }]}><YText allowFontScaling={false} kind="button" style={[styles.onFace, { fontSize: inner * 0.44, lineHeight: inner * 0.56 }]}>{person.name.trim() ? [...displayName(person.name)][0].toUpperCase() : ''}</YText></View>;
  return free ? <View style={[styles.free, { width: size, height: size, borderColor: colors.free }]}>{face}</View> : face;
}

/** The first three of several people, overlapping. */
export function Faces({ people, size }: { people: Person[]; size: number }) {
  const colors = useColors();
  return <View style={styles.faces}>
    {people.slice(0, 3).map((person, index) => <View key={person.id} style={[styles.cut, { borderColor: colors.page, marginLeft: index ? size * -0.24 : -3 }]}><Face person={person} size={size} /></View>)}
  </View>;
}

const styles = StyleSheet.create({
  disc: { borderRadius: 999, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  letter: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' }, onFace: { color: fixed.ink },
  free: { borderRadius: 999, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  faces: { flexDirection: 'row', alignItems: 'center' }, cut: { borderRadius: 999, borderWidth: 3 },
});
