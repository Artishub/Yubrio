import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityGrid } from '@/components/activity-grid';
import { Celebration } from '@/components/celebration';
import { Otter } from '@/components/otter';
import { PeoplePicker } from '@/components/people-picker';
import { shareRoomLink } from '@/components/room-link';
import { TimeSlider } from '@/components/time-slider';
import { Button, Chip, Chips, ErrorText, Field, IconButton, Question, tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { ActivityType, fixed, spacing, useColors } from '@/design/tokens';
import { nextHalfHour, parseLink, suggestStartTimes } from '@/lib/validation/rules';
import { useDemo } from '@/stores/demo-store';
import { activityTitle, displayName, nameList, wishActivity } from '@/utils/names';
import { clock, day } from '@/utils/when';

const hour = 60 * 60 * 1000;

/** A new meetup in three questions: what, who, when. */
export default function NewScreen() {
  const router = useRouter();
  const colors = useColors();
  const params = useLocalSearchParams<{ with?: string; what?: string }>();
  const { people, circles, availability, remoteActive, addRoom } = useDemo();
  const [opened] = useState(Date.now);
  const [step, setStep] = useState(0);
  const [activity, setActivity] = useState<ActivityType | undefined>(() => wishActivity(params.what ?? ''));
  const [own, setOwn] = useState(() => wishActivity(params.what ?? '') ? '' : params.what ?? '');
  const [everyone, setEveryone] = useState(false);
  const [chosen, setChosen] = useState<string[]>(() => params.with ? [params.with] : []);
  const [start, setStart] = useState<number | 'now'>('now');
  const [otherTime, setOtherTime] = useState(false);
  const [hours, setHours] = useState(3);
  const [where, setWhere] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sentId, setSentId] = useState('');
  const [notice, setNotice] = useState('');

  const names = people.filter((person) => chosen.includes(person.id)).map((person) => displayName(person.name));
  const startsAt = start === 'now' ? opened : start;
  const back = () => step ? setStep(step - 1) : router.canGoBack() ? router.back() : router.replace('/');
  const create = async () => {
    setBusy(true); setFailed(false);
    const from = start === 'now' ? Date.now() : Math.max(start, Date.now());
    const link = parseLink(where);
    try {
      setSentId(await addRoom({
        activity: activity ?? 'custom', title: own.trim() || activityTitle(activity ?? 'custom'), startsAt: from, endAt: from + hours * hour,
        locationMode: link ? 'online' : where.trim() ? 'in_person' : 'undecided', placeName: link ? undefined : where.trim() || undefined, onlineDetails: link ?? undefined,
        audience: everyone || !people.length ? 'everyone' : 'people', profileIds: chosen,
      }));
    } catch { setFailed(true); } finally { setBusy(false); }
  };
  const open = () => router.replace({ pathname: '/room/[id]', params: { id: sentId } });
  const send = async () => { try { setNotice(await shareRoomLink(sentId)); } catch { setNotice(copy.failed); } };

  if (step === 0) return <Question title={copy.create.what} step={0} steps={3} onBack={back} footer={<Button label={copy.next} disabled={!activity && !own.trim()} onPress={() => setStep(1)} />}>
    <ActivityGrid selected={activity} onSelect={(next) => setActivity(next === activity ? undefined : next)} />
    <Field accessibilityLabel={copy.create.own} value={own} onChangeText={setOwn} maxLength={60} placeholder={copy.create.own} />
  </Question>;

  if (step === 1) {
    const groups = circles.filter((circle) => circle.memberIds.length);
    const inGroup = (ids: string[]) => ids.every((id) => chosen.includes(id));
    const label = everyone || !names.length ? copy.next : names.length > 2 ? copy.create.nextWithCount(names.length) : copy.create.nextWith(nameList(names));
    return <Question title={copy.create.who} hint={people.length && availability.length ? <><View style={[styles.dot, { backgroundColor: colors.free }]} />{` ${copy.create.hasTime}`}</> : undefined} step={1} steps={3} onBack={back} footer={<Button label={label} disabled={!everyone && !chosen.length && people.length > 0} onPress={() => setStep(2)} />}>
      {people.length ? <>
        <Chips><Chip label={copy.create.everyone} selected={everyone} onPress={() => { setEveryone(!everyone); setChosen(everyone ? [] : people.map((person) => person.id)); }} />
          {groups.map((group) => <Chip key={group.id} label={group.name} selected={!everyone && inGroup(group.memberIds)} onPress={() => { setChosen(!everyone && inGroup(group.memberIds) ? chosen.filter((id) => !group.memberIds.includes(id)) : [...new Set([...(everyone ? [] : chosen), ...group.memberIds])]); setEveryone(false); }} />)}</Chips>
        <PeoplePicker people={[...people].sort((a, b) => Number(availability.some((item) => item.personId === b.id)) - Number(availability.some((item) => item.personId === a.id)))} selected={chosen} onChange={(ids) => { setEveryone(false); setChosen(ids); }} />
      </> : <View style={styles.alone}><Otter pose="float" size={150} /><YText center color={colors.soft}>{copy.create.noFriends}</YText></View>}
    </Question>;
  }

  const tomorrow = (hours: number) => { const date = new Date(opened); date.setDate(date.getDate() + 1); return date.setHours(hours, 0, 0, 0); };
  const tile = (value: number | 'now') => <Pressable key={value} accessibilityRole="radio" aria-checked={!otherTime && start === value} onPress={() => { tap(); setOtherTime(false); setStart(value); }} style={[styles.tile, { backgroundColor: !otherTime && start === value ? colors.bluePale : colors.field, borderColor: !otherTime && start === value ? colors.blue : 'transparent' }]}><YText kind="strong" center color={!otherTime && start === value ? colors.blueText : colors.text}>{value === 'now' ? copy.time.now : clock(value)}</YText></Pressable>;
  const label = !people.length ? copy.create.create : everyone ? copy.create.askEveryone : names.length > 2 ? copy.create.askCount(names.length) : copy.create.ask(nameList(names));
  if (sentId) return <Celebration color={fixed.sent} title={copy.create.sent} text={notice || (!people.length ? copy.create.sentAlone : everyone ? copy.create.sentToEveryone : copy.create.sentTo(nameList(names), names.length > 1))} footer={!people.length && remoteActive ? <><Button kind="white" label={copy.room.link} onPress={() => void send()} /><Button kind="glass" label={copy.create.toMeet} onPress={open} /></> : <Button kind="white" label={copy.create.toMeet} onPress={open} />} />;
  return <Question title={copy.create.when} step={2} steps={3} onBack={back} footer={<><ErrorText>{failed ? copy.failed : ''}</ErrorText><Button label={busy ? copy.busy : label} disabled={busy} onPress={() => void create()} /></>}>
    <View accessibilityRole="radiogroup" style={styles.section}><YText kind="heading">{copy.time.today}</YText><View style={styles.tiles}>{tile('now')}{suggestStartTimes(new Date(opened)).map(tile)}</View></View>
    <View accessibilityRole="radiogroup" style={styles.section}><YText kind="heading">{copy.time.tomorrow}</YText><View style={styles.tiles}>{[12, 18, 20].map((hours) => tile(tomorrow(hours)))}</View></View>
    {otherTime ? <OtherTime opened={opened} value={startsAt} onChange={setStart} /> : <Button kind="outline" label={copy.create.other} onPress={() => { setStart(tomorrow(19)); setOtherTime(true); }} />}
    <View style={styles.length}><View style={styles.lengthText}><YText kind="strong">{copy.create.ends(clock(startsAt + hours * hour))}</YText><YText kind="small">{copy.create.hours(hours)}</YText></View><IconButton filled icon="minus" label={copy.create.shorter} color={colors.text} onPress={() => setHours(Math.max(1, hours - 1))} /><IconButton filled icon="plus" label={copy.create.longer} color={colors.text} onPress={() => setHours(Math.min(24, hours + 1))} /></View>
    <Field accessibilityLabel={copy.create.where} value={where} onChangeText={setWhere} maxLength={200} placeholder={copy.create.where} />
  </Question>;
}

/** Any day of the next week, any half hour. */
function OtherTime({ opened, value, onChange }: { opened: number; value: number; onChange: (time: number) => void }) {
  const at = (days: number, hours: number) => { const date = new Date(opened); date.setDate(date.getDate() + days); return date.setHours(hours, 0, 0, 0); };
  const sameDay = (days: number) => new Date(at(days, 0)).toDateString() === new Date(value).toDateString();
  const lastToday = at(0, 23) + hour / 2;
  const first = nextHalfHour(new Date(opened));
  const days = Array.from({ length: 8 }, (_, index) => index).filter((index) => index || first < lastToday);
  const today = sameDay(0);
  return <View style={styles.section}>
    <Chips>{days.map((index) => <Chip key={index} label={day(at(index, 12), opened)} selected={sameDay(index)} onPress={() => { const next = new Date(value); onChange(Math.max(index ? 0 : first, new Date(at(index, 0)).setHours(next.getHours(), next.getMinutes(), 0, 0))); }} />)}</Chips>
    <TimeSlider label={copy.create.time} value={value} min={today ? first : new Date(value).setHours(6, 0, 0, 0)} max={new Date(value).setHours(23, 30, 0, 0)} onChange={onChange} />
  </View>;
}

const styles = StyleSheet.create({
  dot: { width: 11, height: 11, borderRadius: 6 },
  alone: { alignItems: 'center', gap: spacing.lg },
  section: { gap: spacing.md }, tiles: { flexDirection: 'row', gap: spacing.md }, tile: { flex: 1, minHeight: 60, borderRadius: 19, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  length: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, lengthText: { flex: 1 },
});
