import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActivityGrid } from '@/components/activity-grid';
import { PeoplePicker } from '@/components/people-picker';
import { Sheet } from '@/components/sheet';
import { TimeDial } from '@/components/time-dial';
import { Button, Chip, Chips, Colored, ErrorText, Field, Footer, IconButton, Panel, tap, TopBar, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { activityColors, ActivityType, maxWidth, newColor, openPage, radius, spacing, type, useColors } from '@/design/tokens';
import { nextHalfHour, parseLink, suggestStartTimes } from '@/lib/validation/rules';
import { useDemo } from '@/stores/demo-store';
import { activityTitle, displayName, displayTitle, nameList, wishActivity } from '@/utils/names';
import { clock, day, inSentence } from '@/utils/when';

const hour = 60 * 60 * 1000;
/** The same number the database allows (migration 0018). */
const maxTimes = 6;
type Part = 'what' | 'when' | 'who';

/** Without the times that passed while this page was open. None left means now. */
function stillAhead(times: number[]) {
  const now = Date.now();
  const ahead = times.filter((time) => time > now);
  return ahead.length ? ahead : [now];
}

/** A new meetup is one sentence with three blanks: what, when, with whom. Tapping a blank shows its choices below. */
export default function NewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ with?: string; what?: string }>();
  const { people, circles, availability, addRoom } = useDemo();
  const [opened] = useState(Date.now);
  const [activity, setActivity] = useState<ActivityType | undefined>(() => wishActivity(params.what ?? ''));
  const [own, setOwn] = useState(() => wishActivity(params.what ?? '') ? '' : params.what ?? '');
  const [part, setPart] = useState<Part>(params.what ? 'when' : 'what');
  const [everyone, setEveryone] = useState(false);
  const [chosen, setChosen] = useState<string[]>(() => params.with ? [params.with] : []);
  /** One start, or several times to vote on. "Now" is always on its own. */
  const [start, setStart] = useState<'now' | number[]>([]);
  const [added, setAdded] = useState<number[]>([]);
  const [adding, setAdding] = useState(false);
  const [hours, setHours] = useState(3);
  const [where, setWhere] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const names = people.filter((person) => chosen.includes(person.id)).map((person) => displayName(person.name));
  const times = start === 'now' ? [] : start;
  const voting = times.length > 1;
  const today = (time: number) => day(time, opened) === copy.time.today;
  const filled: Record<Part, string> = {
    what: displayTitle(own) || (activity ? activityTitle(activity) : ''),
    when: start === 'now' ? copy.create.now : voting ? copy.create.choice(times.length) : times.length ? today(times[0]) ? copy.create.today(clock(times[0])) : inSentence(times[0], opened) : '',
    who: everyone ? copy.create.withWhom(copy.create.everyoneIn) : names.length ? copy.create.withWhom(names.length > 2 ? copy.create.andMore(names[0], names.length - 1) : nameList(names)) : '',
  };
  const ready = Boolean(filled.what && filled.when && (filled.who || !people.length));
  const next = (['what', 'when', 'who'] as Part[]).find((item) => item !== part && !filled[item]);

  const close = () => router.canGoBack() ? router.back() : router.replace('/');
  const create = async () => {
    setBusy(true); setFailed(false);
    const link = parseLink(where);
    try {
      const id = await addRoom({
        activity: own.trim() ? 'custom' : activity ?? 'custom', title: filled.what, times: stillAhead(times), length: hours * hour,
        locationMode: link ? 'online' : where.trim() ? 'in_person' : 'undecided', placeName: link ? undefined : where.trim() || undefined, onlineDetails: link ?? undefined,
        audience: everyone || !people.length ? 'everyone' : 'people', profileIds: chosen,
      });
      router.replace({ pathname: '/room/[id]', params: { id, sent: '1' } });
    } catch { setFailed(true); setBusy(false); }
  };

  const tomorrow = (at: number) => { const date = new Date(opened); date.setDate(date.getDate() + 1); return date.setHours(at, 0, 0, 0); };
  const toggle = (time: number) => setStart(times.includes(time) ? times.filter((item) => item !== time) : [...times, time]);
  const offered = [...new Set([...suggestStartTimes(new Date(opened)), ...[12, 18, 20].map(tomorrow), ...added])].sort((a, b) => a - b);
  const days = [...new Set([copy.time.today, ...offered.map((time) => day(time, opened))])];
  const groups = circles.filter((circle) => circle.memberIds.length);
  const inGroup = (ids: string[]) => ids.every((id) => chosen.includes(id));
  const isFree = (id: string) => Number(availability.some((item) => item.personId === id));
  const label = !people.length ? copy.create.create : everyone ? voting ? copy.create.voteEveryone : copy.create.askEveryone : names.length > 2 ? (voting ? copy.create.voteCount : copy.create.askCount)(names.length) : (voting ? copy.create.vote : copy.create.ask)(nameList(names));
  const colors = openPage(own.trim() ? activityColors.custom : activity ? activityColors[activity] : newColor);

  return <Colored page colors={colors}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.flex, { backgroundColor: colors.page, paddingTop: insets.top }]}>
    <TopBar label={copy.create.label} onClose={close} />
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.flex} contentContainerStyle={styles.content}>
      <View accessibilityRole="tablist" style={styles.sentence}>
        <Blank text={filled.what} question={copy.create.what} active={part === 'what'} onPress={() => setPart('what')} />
        <Blank text={filled.when} question={copy.create.when} active={part === 'when'} onPress={() => setPart('when')} />
        {people.length ? <Blank text={filled.who} question={copy.create.who} active={part === 'who'} onPress={() => setPart('who')} /> : null}
      </View>
      {part === 'what' ? <>
        <ActivityGrid selected={own.trim() ? undefined : activity} onSelect={(value) => { setActivity(value); setOwn(''); if (next) setPart(next); }} />
        <Field accessibilityLabel={copy.create.own} value={own} onChangeText={setOwn} maxLength={60} returnKeyType="next" onSubmitEditing={() => { if (own.trim() && next) setPart(next); }} placeholder={copy.create.own} />
      </> : null}
      {part === 'when' ? <>
        <YText>{copy.create.whenHint}</YText>
        {days.map((name) => <View key={name} style={styles.section}><YText kind="label">{name}</YText><View style={styles.tiles}>
          {name === copy.time.today ? <Tile label={copy.time.now} selected={start === 'now'} onPress={() => setStart(start === 'now' ? [] : 'now')} /> : null}
          {offered.filter((time) => day(time, opened) === name).map((time) => <Tile key={time} label={clock(time)} selected={times.includes(time)} disabled={!times.includes(time) && times.length >= maxTimes} onPress={() => toggle(time)} />)}
        </View></View>)}
        {times.length < maxTimes ? <Button kind="quiet" label={copy.create.other} onPress={() => setAdding(true)} /> : null}
        <Panel style={styles.length}><View style={styles.flex}><YText kind="strong">{times.length === 1 || start === 'now' ? copy.create.ends(clock((start === 'now' ? opened : times[0]) + hours * hour)) : copy.create.lasts(copy.create.hours(hours))}</YText>{times.length === 1 || start === 'now' ? <YText kind="small">{copy.create.hours(hours)}</YText> : null}</View><IconButton filled icon="minus" label={copy.create.shorter} onPress={() => setHours(Math.max(1, hours - 1))} /><IconButton filled icon="plus" label={copy.create.longer} onPress={() => setHours(Math.min(24, hours + 1))} /></Panel>
        <Field accessibilityLabel={copy.create.where} value={where} onChangeText={setWhere} maxLength={200} placeholder={copy.create.where} />
      </> : null}
      {part === 'who' ? <>
        <Chips><Chip label={copy.create.everyone} selected={everyone} onPress={() => { setEveryone(!everyone); setChosen(everyone ? [] : people.map((person) => person.id)); }} />
          {groups.map((group) => <Chip key={group.id} label={group.name} selected={!everyone && inGroup(group.memberIds)} onPress={() => { setChosen(!everyone && inGroup(group.memberIds) ? chosen.filter((id) => !group.memberIds.includes(id)) : [...new Set([...(everyone ? [] : chosen), ...group.memberIds])]); setEveryone(false); }} />)}</Chips>
        <PeoplePicker people={[...people].sort((a, b) => isFree(b.id) - isFree(a.id))} selected={chosen} onChange={(ids) => { setEveryone(false); setChosen(ids); }} />
      </> : null}
      {!people.length && ready ? <YText>{copy.create.noFriends}</YText> : null}
    </ScrollView>
    <Footer><ErrorText>{failed ? copy.failed : ''}</ErrorText>{ready ? <Button label={busy ? copy.busy : label} disabled={busy} onPress={() => void create()} /> : <Button label={copy.next} disabled={!filled[part] || !next} onPress={() => { if (next) setPart(next); }} />}</Footer>
  </KeyboardAvoidingView>
  {adding ? <OtherTime opened={opened} first={tomorrow(19)} onClose={() => setAdding(false)} onTake={(time) => { setAdding(false); setAdded([...added, time]); if (!times.includes(time)) toggle(time); }} /> : null}</Colored>;
}

/** One line of the sentence. Empty, it shows the question instead. */
function Blank({ text, question, active, onPress }: { text: string; question: string; active: boolean; onPress: () => void }) {
  const colors = useColors();
  const width = Math.min(useWindowDimensions().width, maxWidth) - 2 * spacing.xl;
  const line = text || question;
  const fontSize = Math.max(24, Math.min(36, width / (line.length * 0.54)));
  return <Pressable accessibilityRole="tab" accessibilityLabel={text ? `${question} ${text}` : question} aria-selected={active} onPress={() => { tap(); onPress(); }} style={[styles.blank, { borderBottomColor: active ? colors.text : colors.line }]}>
    <YText kind="title" accessibilityRole="text" maxFontSizeMultiplier={1.25} style={[{ fontSize, lineHeight: fontSize * 1.15, letterSpacing: type.title.letterSpacing }, !text && styles.empty]}>{line}</YText>
  </Pressable>;
}

function Tile({ label, selected, disabled, onPress }: { label: string; selected: boolean; disabled?: boolean; onPress: () => void }) {
  const colors = useColors();
  return <Pressable accessibilityRole="checkbox" accessibilityLabel={label} aria-checked={selected} aria-disabled={disabled} disabled={disabled} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [styles.tile, { backgroundColor: selected ? colors.main : colors.field }, (pressed || disabled) && styles.dim]}><YText kind="strong" center color={selected ? colors.onMain : colors.text}>{label}</YText></Pressable>;
}

/** Any day of the next week, any half hour. */
function OtherTime({ opened, first, onClose, onTake }: { opened: number; first: number; onClose: () => void; onTake: (time: number) => void }) {
  const [value, setValue] = useState(first);
  const at = (days: number, hours: number) => { const date = new Date(opened); date.setDate(date.getDate() + days); return date.setHours(hours, 0, 0, 0); };
  const sameDay = (days: number) => new Date(at(days, 0)).toDateString() === new Date(value).toDateString();
  const lastToday = at(0, 23) + hour / 2;
  const soon = nextHalfHour(new Date(opened));
  const days = Array.from({ length: 8 }, (_, index) => index).filter((index) => index || soon < lastToday);
  return <Sheet onClose={onClose} footer={<Button label={copy.create.take(`${day(value, opened)} ${clock(value)}`)} onPress={() => onTake(value)} />}>
    <YText kind="title">{copy.create.other}</YText>
    <Chips>{days.map((index) => <Chip key={index} label={day(at(index, 12), opened)} selected={sameDay(index)} onPress={() => { const next = new Date(value); setValue(Math.max(index ? 0 : soon, new Date(at(index, 0)).setHours(next.getHours(), next.getMinutes(), 0, 0))); }} />)}</Chips>
    <TimeDial label={copy.create.time} value={value} min={sameDay(0) ? soon : new Date(value).setHours(6, 0, 0, 0)} max={new Date(value).setHours(23, 30, 0, 0)} onChange={setValue} />
  </Sheet>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { width: '100%', maxWidth, alignSelf: 'center', paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.lg },
  sentence: { gap: spacing.xs, paddingBottom: spacing.sm }, blank: { minHeight: 58, justifyContent: 'center', borderBottomWidth: 4, paddingVertical: spacing.xs }, empty: { opacity: 0.72 },
  section: { gap: spacing.sm }, tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, tile: { flexGrow: 1, flexBasis: '30%', maxWidth: '33%', minHeight: 58, borderRadius: radius.field, alignItems: 'center', justifyContent: 'center' }, dim: { opacity: 0.55 },
  length: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 74, paddingRight: spacing.md },
});
