import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActivityGrid } from '@/components/activity-grid';
import { PageFill, Rise, useClosePage } from '@/components/motion';
import { PeopleAndGroups } from '@/components/people-picker';
import { Blank, LengthPicker, Sentence, Tile, Tiles } from '@/components/sentence';
import { TimeDial } from '@/components/time-dial';
import { Button, Chip, Chips, Colored, ErrorText, Field, Footer, TopBar, YText } from '@/components/ui';
import { copy, locale } from '@/design/copy';
import { ActivityType, maxWidth, openPage, planColor, spacing } from '@/design/tokens';
import { nextOn, parseLink, usualMinimum } from '@/lib/validation/rules';
import { useDemo } from '@/stores/demo-store';
import { Round } from '@/types';
import { activityTitle, displayName, displayTitle, nameList } from '@/utils/names';
import { rhythm, roundName } from '@/utils/rounds';
import { inSentence } from '@/utils/when';

const minute = 60 * 1000;
const weekdays = [1, 2, 3, 4, 5, 6, 0];
/** More than this are too many to choose from. */
const mostNumbers = 9;
type Begun = { activity?: ActivityType; own: string; chosen: string[] };
type Part = 'what' | 'when' | 'who' | 'minimum';

/** The first of February 2026 was a Sunday. */
function weekdayName(weekday: number, length: 'short' | 'long') {
  return new Date(2026, 1, 1 + weekday).toLocaleDateString(locale, { weekday: length });
}

export function OnceOrRegular({ regular, onChange }: { regular: boolean; onChange: () => void }) {
  return <Chips>{[false, true].map((value) => <Chip key={String(value)} label={value ? copy.round.regular : copy.round.once} selected={regular === value} onPress={() => { if (value !== regular) onChange(); }} />)}</Chips>;
}

/** The same sentence as for a single meetup, but with a weekday, and with how many people it takes. */
export function RoundForm({ begun, round, onOnce }: { begun: Begun; round?: Round; onOnce?: (values: Begun) => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { me, people, saveRound } = useDemo();
  const [opened] = useState(Date.now);
  const usual = round && new Date(round.regularAt);
  const [activity, setActivity] = useState(round?.activity ?? begun.activity);
  const [own, setOwn] = useState(round ? round.title === roundName(round.regularAt) ? '' : round.title : begun.own);
  const [weekday, setWeekday] = useState(usual?.getDay());
  const [minutes, setMinutes] = useState(usual ? usual.getHours() * 60 + usual.getMinutes() : 19 * 60 + 30);
  const [weeks, setWeeks] = useState(round?.weeks ?? 1);
  const [hours, setHours] = useState(round ? Math.round(round.length / (60 * minute)) : 3);
  const [where, setWhere] = useState(round?.placeName ?? round?.onlineDetails ?? '');
  const [chosen, setChosen] = useState(round ? round.members.flatMap((member) => member.id === me.id ? [] : [member.id]) : begun.chosen);
  const [least, setLeast] = useState(round?.minimum);
  const [part, setPart] = useState<Part>(activity || own ? 'when' : 'what');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const midnight = new Date(opened).setHours(0, 0, 0, 0);
  const names = people.filter((person) => chosen.includes(person.id)).map((person) => displayName(person.name));
  const everyone = names.length + 1;
  const minimum = Math.min(everyone, least ?? usualMinimum(everyone));
  const sameTime = usual && usual.getDay() === weekday && usual.getHours() * 60 + usual.getMinutes() === minutes;
  const startsAt = weekday === undefined ? 0 : sameTime ? round!.regularAt : nextOn(weekday, minutes, new Date(opened));
  const small = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
  const filled: Record<Part, string> = {
    what: displayTitle(own) || (activity ? activityTitle(activity) : ''),
    when: startsAt ? small(rhythm(startsAt, weeks)) : '',
    who: names.length ? copy.create.withWhom(names.length > 2 ? copy.create.andMore(names[0], names.length - 1) : nameList(names)) : '',
    minimum: names.length ? copy.round.from(minimum) : '',
  };
  const next = (['what', 'when', 'who'] as Part[]).find((item) => item !== part && !filled[item]);
  const ready = Boolean(filled.what && filled.when && filled.who);
  const color = planColor(activity, own);
  const colors = openPage(color);

  const close = useClosePage(color);
  const save = async () => {
    setBusy(true); setFailed(false);
    const link = parseLink(where);
    try {
      const id = await saveRound({
        id: round?.id, activity: activity ?? 'custom', title: displayTitle(own) || roundName(startsAt), startsAt, weeks, length: hours * 60 * minute, minimum,
        locationMode: link ? 'online' : where.trim() ? 'in_person' : 'undecided', placeName: link ? undefined : where.trim() || undefined, onlineDetails: link ?? undefined, profileIds: chosen,
      });
      if (round) close(); else router.replace({ pathname: '/round/[id]', params: { id, started: '1' } });
    } catch { setFailed(true); setBusy(false); }
  };

  return <Colored page colors={colors}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.flex, { paddingTop: insets.top }]}>
    <PageFill color={color} />
    <TopBar label={round ? copy.round.change : copy.round.label} onClose={close} />
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.flex} contentContainerStyle={styles.content}>
      {onOnce ? <Rise><OnceOrRegular regular onChange={() => onOnce({ activity, own, chosen })} /></Rise> : null}
      <Rise order={1}><Sentence>
        <Blank picture={activity} text={filled.what} question={copy.create.what} active={part === 'what'} onPress={() => setPart('what')} />
        <Blank text={filled.when} question={copy.create.when} active={part === 'when'} onPress={() => setPart('when')} />
        <Blank text={filled.who} question={copy.create.who} active={part === 'who'} onPress={() => setPart('who')} />
        {filled.minimum ? <Blank text={filled.minimum} question={copy.round.minimum} active={part === 'minimum'} onPress={() => setPart('minimum')} /> : null}
      </Sentence></Rise>
      {part === 'what' ? <>
        <ActivityGrid selected={activity} onSelect={(value) => { setActivity(value); if (next) setPart(next); }} />
        <Rise order={6}><Field accessibilityLabel={copy.round.name} value={own} onChangeText={setOwn} maxLength={60} returnKeyType="next" onSubmitEditing={() => { if (own.trim() && next) setPart(next); }} placeholder={copy.round.name} /></Rise>
      </> : null}
      {part === 'when' ? <Rise wait={120} style={styles.part}>
        <YText kind="label">{copy.round.weekday}</YText>
        <Tiles>{weekdays.map((value) => <Tile key={value} inRow={4} label={weekdayName(value, 'short')} name={weekdayName(value, 'long')} selected={weekday === value} onPress={() => setWeekday(value)} />)}</Tiles>
        {weekday === undefined ? null : <>
          <TimeDial label={copy.create.time} value={midnight + minutes * minute} min={midnight} wheelFrom={midnight + 6 * 60 * minute} max={midnight + (24 * 60 - 1) * minute} onChange={(time) => setMinutes((time - midnight) / minute)} />
          <Chips>{[1, 2, 4].map((value) => <Chip key={value} label={copy.round.every(value)} selected={weeks === value} onPress={() => setWeeks(value)} />)}</Chips>
          <LengthPicker title={copy.create.lasts(copy.create.hours(hours))} hours={hours} onChange={setHours} />
          <View style={styles.place}><YText>{copy.round.place}</YText><Field accessibilityLabel={copy.round.placeField} value={where} onChangeText={setWhere} maxLength={200} placeholder={copy.round.placeField} /></View>
        </>}
      </Rise> : null}
      {part === 'who' ? <Rise wait={120} style={styles.part}><PeopleAndGroups everyone={names.length === people.length} chosen={chosen} onChange={(ids) => setChosen(ids)} /></Rise> : null}
      {part === 'minimum' ? <Rise wait={120} style={styles.part}>
        <YText kind="label">{copy.round.minimumTitle}</YText>
        <Tiles>{Array.from({ length: Math.min(mostNumbers, everyone - 1) }, (_, index) => index + 2).map((value) => <Tile key={value} inRow={4} label={String(value)} selected={minimum === value} onPress={() => setLeast(value)} />)}</Tiles>
      </Rise> : null}
      {ready && !round ? <YText>{copy.round.first(inSentence(startsAt, opened))} {copy.round.asks}</YText> : null}
    </ScrollView>
    <Footer><ErrorText>{failed ? copy.failed : ''}</ErrorText>{ready ? <Button label={busy ? copy.busy : round ? copy.round.save : copy.round.start} disabled={busy} onPress={() => void save()} /> : <Button label={copy.next} disabled={!filled[part] || !next} onPress={() => { if (next) setPart(next); }} />}</Footer>
  </KeyboardAvoidingView></Colored>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { width: '100%', maxWidth, alignSelf: 'center', paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.lg },
  part: { gap: spacing.lg }, place: { gap: spacing.md },
});
