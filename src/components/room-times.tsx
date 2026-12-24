import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/icons';
import { Button, ErrorText, tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { fixed, radius, spacing, useColors } from '@/design/tokens';
import { bestTime } from '@/lib/validation/rules';
import { useDemo } from '@/stores/demo-store';
import { Person, RoomTime } from '@/types';
import { displayName, nameList } from '@/utils/names';
import { clock, day } from '@/utils/when';

function Time({ time, all, best, selected, role, detail, onPress }: { time: RoomTime; all: number; best: boolean; selected: boolean; role: 'checkbox' | 'radio'; detail?: string; onPress: () => void }) {
  const colors = useColors();
  const { now } = useDemo();
  const when = `${day(time.startsAt, now)} ${clock(time.startsAt)}`;
  const votes = copy.room.votes(time.votes.length, all);
  return <Pressable accessibilityRole={role} accessibilityLabel={[when, votes, detail].filter(Boolean).join(', ')} aria-checked={selected} onPress={() => { tap(); onPress(); }} style={[styles.time, { backgroundColor: selected ? colors.bluePale : colors.field, borderColor: selected ? colors.blue : 'transparent' }]}>
    <View style={styles.line}>
      <View style={[styles.mark, role === 'radio' && styles.round, selected ? { backgroundColor: colors.blue, borderColor: colors.blue } : { borderColor: colors.soft }]}>{selected ? <Icon name="check" size={16} color={fixed.white} /> : null}</View>
      <YText kind="strong" style={styles.flex}>{when}</YText><YText kind="heading">{votes}</YText>
    </View>
    <View style={[styles.track, { backgroundColor: colors.line }]}><View style={[styles.bar, { backgroundColor: best ? colors.free : colors.bar, width: `${all ? time.votes.length / all * 100 : 0}%` }]} /></View>
    {detail ? <YText kind="small">{detail}</YText> : null}
  </Pressable>;
}

/** Every time on offer with its votes. Tapping changes `chosen`, which already counts here before it is saved. */
export function Times({ times, all, chosen, onChange }: { times: RoomTime[]; all: number; chosen: number[]; onChange: (times: number[]) => void }) {
  const { me } = useDemo();
  const counted = times.map((time) => { const votes = time.votes.filter((id) => id !== me.id); return { ...time, votes: chosen.includes(time.startsAt) ? [...votes, me.id] : votes }; });
  const best = bestTime(counted);
  return <View style={styles.list}>{counted.map((time) => { const selected = chosen.includes(time.startsAt); return <Time key={time.startsAt} role="checkbox" time={time} all={all} best={time === best && time.votes.length > 0} selected={selected} onPress={() => onChange(selected ? chosen.filter((item) => item !== time.startsAt) : [...chosen, time.startsAt])} />; })}</View>;
}

/** The creator picks one time and sees who cannot make it. */
export function SetTime({ times, others, busy, failed, onSet }: { times: RoomTime[]; others: Person[]; busy: boolean; failed: boolean; onSet: (startsAt: number) => void }) {
  const colors = useColors();
  const { now } = useDemo();
  const best = bestTime(times);
  const [chosen, setChosen] = useState(best.startsAt);
  const missing = (time: RoomTime) => others.filter((person) => !time.votes.includes(person.id)).map((person) => displayName(person.name));
  const time = times.find((item) => item.startsAt === chosen) ?? best;
  return <>
    <YText kind="title" center>{copy.room.setTitle}</YText>
    <View accessibilityRole="radiogroup" style={styles.list}>{times.map((item) => { const names = missing(item); return <Time key={item.startsAt} role="radio" time={item} all={others.length + 1} best={item === best} selected={item === time} detail={!others.length ? undefined : names.length ? copy.room.without(nameList(names)) : copy.room.suitsAll} onPress={() => setChosen(item.startsAt)} />; })}</View>
    {missing(time).length ? <YText center color={colors.soft}>{copy.room.setHint}</YText> : null}
    <Button label={busy ? copy.busy : copy.room.setTo(`${day(time.startsAt, now)} ${clock(time.startsAt)}`)} disabled={busy} onPress={() => onSet(time.startsAt)} />
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 }, list: { gap: spacing.md },
  time: { borderRadius: radius.button, borderWidth: 3, padding: spacing.lg - 1, gap: spacing.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  mark: { width: 26, height: 26, borderRadius: 9, borderWidth: 2, alignItems: 'center', justifyContent: 'center' }, round: { borderRadius: 13 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' }, bar: { height: 8, borderRadius: 4 },
});
