import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/icons';
import { SmallRing } from '@/components/ring';
import { Button, Colored, ErrorText, tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { radius, spacing, useColors } from '@/design/tokens';
import { bestTime } from '@/lib/validation/rules';
import { useDemo } from '@/stores/demo-store';
import { Person, RoomTime } from '@/types';
import { displayName, nameList } from '@/utils/names';
import { clock, day } from '@/utils/when';

function Time({ time, all, selected, role, detail, onPress }: { time: RoomTime; all: number; selected: boolean; role: 'checkbox' | 'radio'; detail?: string; onPress: () => void }) {
  const colors = useColors();
  const { now } = useDemo();
  const when = `${day(time.startsAt, now)} ${clock(time.startsAt)}`;
  // A chosen time swaps its two colors, so the ring on it stays readable.
  const own = selected ? { ...colors, main: colors.onMain, text: colors.onMain, soft: colors.onMain, onMain: colors.main } : colors;
  return <Colored colors={own}><Pressable accessibilityRole={role} accessibilityLabel={[when, copy.room.votes(time.votes.length, all), detail].filter(Boolean).join(', ')} aria-checked={selected} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [styles.time, { backgroundColor: selected ? colors.main : colors.field }, pressed && styles.pressed]}>
    <SmallRing filled={time.votes.length} of={Math.max(1, all)} size={46} />
    <View style={styles.flex}><YText kind="strong">{when}</YText><YText kind="small">{detail ?? copy.room.votes(time.votes.length, all)}</YText></View>
    {selected ? <Icon name="check" size={24} color={own.main} /> : null}
  </Pressable></Colored>;
}

/** Every time on offer with its votes. Tapping changes `chosen`, which already counts here before it is saved. */
export function Times({ times, all, chosen, onChange }: { times: RoomTime[]; all: number; chosen: number[]; onChange: (times: number[]) => void }) {
  const { me } = useDemo();
  const counted = times.map((time) => { const votes = time.votes.filter((id) => id !== me.id); return { ...time, votes: chosen.includes(time.startsAt) ? [...votes, me.id] : votes }; });
  return <View style={styles.list}>{counted.map((time) => { const selected = chosen.includes(time.startsAt); return <Time key={time.startsAt} role="checkbox" time={time} all={all} selected={selected} onPress={() => onChange(selected ? chosen.filter((item) => item !== time.startsAt) : [...chosen, time.startsAt])} />; })}</View>;
}

/** The creator picks one time and sees who cannot make it. */
export function SetTime({ times, others, busy, failed, onSet }: { times: RoomTime[]; others: Person[]; busy: boolean; failed: boolean; onSet: (startsAt: number) => void }) {
  const { now } = useDemo();
  const best = bestTime(times);
  const [chosen, setChosen] = useState(best.startsAt);
  const missing = (time: RoomTime) => others.filter((person) => !time.votes.includes(person.id)).map((person) => displayName(person.name));
  const time = times.find((item) => item.startsAt === chosen) ?? best;
  return <>
    <YText kind="title">{copy.room.setTitle}</YText>
    <View accessibilityRole="radiogroup" style={styles.list}>{times.map((item) => { const names = missing(item); return <Time key={item.startsAt} role="radio" time={item} all={others.length + 1} selected={item === time} detail={!others.length ? undefined : names.length ? copy.room.without(nameList(names)) : copy.room.suitsAll} onPress={() => setChosen(item.startsAt)} />; })}</View>
    {missing(time).length ? <YText kind="small">{copy.room.setHint}</YText> : null}
    <Button label={busy ? copy.busy : copy.room.setTo(`${day(time.startsAt, now)} ${clock(time.startsAt)}`)} disabled={busy} onPress={() => onSet(time.startsAt)} />
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 }, list: { gap: spacing.sm },
  time: { flexDirection: 'row', alignItems: 'center', gap: spacing.md + 2, minHeight: 74, borderRadius: radius.panel, paddingHorizontal: spacing.lg, paddingVertical: spacing.md }, pressed: { opacity: 0.8 },
});
