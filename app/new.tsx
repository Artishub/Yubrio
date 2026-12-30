import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActivityGrid } from '@/components/activity-grid';
import { PageFill, Rise, useClosePage } from '@/components/motion';
import { OtherTime } from '@/components/other-time';
import { PeopleAndGroups } from '@/components/people-picker';
import { OnceOrRegular, RoundForm } from '@/components/round-form';
import { Blank, LengthPicker, Sentence, Tile, Tiles } from '@/components/sentence';
import { Sheets } from '@/components/sheet';
import { Button, Chip, Colored, ErrorText, Field, Footer, LoadingPage, TopBar, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { ActivityType, maxWidth, openPage, planColor, spacing } from '@/design/tokens';
import { parseLink, suggestStartTimes } from '@/lib/validation/rules';
import { useDemo } from '@/stores/demo-store';
import { clashText } from '@/utils/clash';
import { activityTitle, displayName, displayTitle, nameList, wishActivity } from '@/utils/names';
import { clock, day, inSentence } from '@/utils/when';

const hour = 60 * 60 * 1000;
/** The same number the database allows (migration 0018). */
const maxTimes = 6;
type Part = 'what' | 'when' | 'who';
export type Begun = { activity?: ActivityType; own: string; chosen: string[] };

/** Without the times that passed while this page was open. None left means now. */
function stillAhead(times: number[]) {
  const now = Date.now();
  const ahead = times.filter((time) => time > now);
  return ahead.length ? ahead : [now];
}

/** Once, or again and again. What is already filled in stays when someone switches. */
export default function NewScreen() {
  const params = useLocalSearchParams<{ with?: string; what?: string; regular?: string; round?: string }>();
  const { rounds, remoteLoading } = useDemo();
  const [regular, setRegular] = useState(params.regular === '1');
  const [begun, setBegun] = useState<Begun>(() => {
    const activity = wishActivity(params.what ?? '');
    return { activity, own: activity ? '' : params.what ?? '', chosen: params.with ? params.with.split(',') : [] };
  });
  const round = rounds.find((item) => item.id === params.round);
  if (params.round) return round ? <RoundForm begun={begun} round={round} /> : remoteLoading ? <LoadingPage /> : <Redirect href="/" />;
  const change = (values: Begun) => { setBegun(values); setRegular(!regular); };
  return regular ? <RoundForm begun={begun} onOnce={change} /> : <Once begun={begun} onRegular={change} />;
}

/** A new meetup is one sentence with three blanks: what, when, with whom. Tapping a blank shows its choices below. */
function Once({ begun, onRegular }: { begun: Begun; onRegular: (values: Begun) => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { me, people, rooms, rounds, remoteActive, addRoom } = useDemo();
  const [opened] = useState(Date.now);
  const [activity, setActivity] = useState(begun.activity);
  const [own, setOwn] = useState(begun.own || (begun.activity ? activityTitle(begun.activity) : ''));
  const [part, setPart] = useState<Part>(begun.activity || begun.own ? 'when' : 'what');
  const [everyone, setEveryone] = useState(false);
  const [chosen, setChosen] = useState(begun.chosen);
  const [linkChosen, setLinkChosen] = useState(false);
  /** One start, or several times to vote on. "Now" is always on its own. */
  const [start, setStart] = useState<'now' | number[]>([]);
  const [added, setAdded] = useState<number[]>([]);
  const [adding, setAdding] = useState(false);
  const [hours, setHours] = useState(3);
  const [where, setWhere] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  /** No friend is asked, only whoever gets the link. Without friends there is no other way. */
  const onlyLink = linkChosen || !people.length;
  const names = people.filter((person) => chosen.includes(person.id)).map((person) => displayName(person.name));
  const times = start === 'now' ? [] : start;
  const voting = times.length > 1;
  const today = (time: number) => day(time, opened) === copy.time.today;
  const filled: Record<Part, string> = {
    what: displayTitle(own) || (activity ? activityTitle(activity) : ''),
    when: start === 'now' ? copy.create.now : voting ? copy.create.choice(times.length) : times.length ? today(times[0]) ? copy.create.today(clock(times[0])) : inSentence(times[0], opened) : '',
    who: onlyLink ? copy.create.byLink : everyone ? copy.create.withWhom(copy.create.everyoneIn) : names.length ? copy.create.withWhom(names.length > 2 ? copy.create.andMore(names[0], names.length - 1) : nameList(names)) : '',
  };
  const ready = Boolean(filled.what && filled.when && filled.who);
  const next = (['what', 'when', 'who'] as Part[]).find((item) => item !== part && !filled[item]);

  /** The words of the chosen activity, not changed yet. */
  const untouched = Boolean(activity) && own.trim() === activityTitle(activity!);
  /** Fills in the words of an activity, but keeps words of your own. A second tap takes it away again. */
  const choose = (value: ActivityType) => {
    const off = value === activity;
    if (!own.trim() || untouched) setOwn(off ? '' : activityTitle(value));
    setActivity(off ? undefined : value);
    if (!off && next) setPart(next);
  };

  const color = planColor(activity, own);
  const close = useClosePage(color);
  const create = async () => {
    setBusy(true); setFailed(false);
    const link = parseLink(where);
    try {
      const id = await addRoom({
        activity: activity ?? 'custom', title: filled.what, times: stillAhead(times), length: hours * hour,
        locationMode: link ? 'online' : where.trim() ? 'in_person' : 'undecided', placeName: link ? undefined : where.trim() || undefined, onlineDetails: link ?? undefined,
        audience: linkChosen ? 'link' : everyone || !people.length ? 'everyone' : 'people', profileIds: chosen,
      });
      router.replace({ pathname: '/room/[id]', params: { id, sent: onlyLink ? 'link' : 'friends' } });
    } catch { setFailed(true); setBusy(false); }
  };

  const tomorrow = (at: number) => { const date = new Date(opened); date.setDate(date.getDate() + 1); return date.setHours(at, 0, 0, 0); };
  const toggle = (time: number) => setStart(times.includes(time) ? times.filter((item) => item !== time) : [...times, time]);
  const offered = [...new Set([...suggestStartTimes(new Date(opened)), ...[12, 18, 20].map(tomorrow), ...added])].sort((a, b) => a - b);
  const days = [...new Set([copy.time.today, ...offered.map((time) => day(time, opened))])];
  const label = onlyLink ? copy.create.create : everyone ? voting ? copy.create.voteEveryone : copy.create.askEveryone : names.length > 2 ? (voting ? copy.create.voteCount : copy.create.askCount)(names.length) : (voting ? copy.create.vote : copy.create.ask)(nameList(names));
  const clash = clashText({ rooms, rounds, me: me.id, times: start === 'now' ? [opened] : times, length: hours * hour });
  const colors = openPage(color);

  return <Colored page colors={colors}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.flex, { paddingTop: insets.top }]}>
    <PageFill color={color} />
    <TopBar label={copy.create.label} onClose={close} />
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.flex} contentContainerStyle={styles.content}>
      {people.length ? <Rise><OnceOrRegular regular={false} onChange={() => onRegular({ activity, own: untouched ? '' : own, chosen })} /></Rise> : null}
      <Rise order={1}><Sentence>
        <Blank picture={activity} text={filled.what} question={copy.create.what} active={part === 'what'} onPress={() => setPart('what')} />
        <Blank text={filled.when} question={copy.create.when} active={part === 'when'} onPress={() => setPart('when')} />
        {people.length ? <Blank text={filled.who} question={copy.create.who} active={part === 'who'} onPress={() => setPart('who')} /> : null}
      </Sentence></Rise>
      {part === 'what' ? <>
        <ActivityGrid selected={activity} onSelect={choose} />
        <Rise order={6}><Field accessibilityLabel={activity ? copy.create.change : copy.create.own} value={own} onChangeText={setOwn} maxLength={60} returnKeyType="next" onSubmitEditing={() => { if (own.trim() && next) setPart(next); }} placeholder={copy.create.own} /></Rise>
      </> : null}
      {part === 'when' ? <>
        <Rise wait={120}><YText>{copy.create.whenHint}</YText></Rise>
        {days.map((name, index) => <Rise key={name} wait={120} order={index + 1} style={styles.section}><YText kind="label">{name}</YText><Tiles>
          {name === copy.time.today ? <Tile label={copy.time.now} selected={start === 'now'} onPress={() => setStart(start === 'now' ? [] : 'now')} /> : null}
          {offered.filter((time) => day(time, opened) === name).map((time) => <Tile key={time} label={clock(time)} selected={times.includes(time)} disabled={!times.includes(time) && times.length >= maxTimes} onPress={() => toggle(time)} />)}
        </Tiles></Rise>)}
        <Rise wait={120} order={3} style={styles.more}>
          {times.length < maxTimes ? <Button kind="quiet" label={copy.create.other} onPress={() => setAdding(true)} /> : null}
          <LengthPicker title={times.length === 1 || start === 'now' ? copy.create.ends(clock((start === 'now' ? opened : times[0]) + hours * hour)) : copy.create.lasts(copy.create.hours(hours))} detail={times.length === 1 || start === 'now' ? copy.create.hours(hours) : undefined} hours={hours} onChange={setHours} />
          <Field accessibilityLabel={copy.create.where} value={where} onChangeText={setWhere} maxLength={200} placeholder={copy.create.where} />
        </Rise>
      </> : null}
      {part === 'who' ? <Rise wait={120} style={styles.more}><PeopleAndGroups everyone={everyone} chosen={chosen} onChange={(ids, all) => { setChosen(ids); setEveryone(all); setLinkChosen(false); }}>
        {remoteActive ? <Chip label={copy.create.onlyLink} selected={linkChosen} onPress={() => { setChosen([]); setEveryone(false); setLinkChosen(!linkChosen); }} /> : null}
      </PeopleAndGroups></Rise> : null}
      {onlyLink && ready ? <YText>{copy.create.linkNext}</YText> : null}
    </ScrollView>
    <Footer><ErrorText>{failed ? copy.failed : ''}</ErrorText>{clash ? <YText center accessibilityLiveRegion="polite">{clash}</YText> : null}{ready ? <Button label={busy ? copy.busy : label} disabled={busy} onPress={() => void create()} /> : <Button label={copy.next} disabled={!filled[part] || !next} onPress={() => { if (next) setPart(next); }} />}</Footer>
  </KeyboardAvoidingView>
  <Sheets open={adding}>{() => <OtherTime title={copy.create.other} opened={opened} min={opened} first={tomorrow(19)} days={[0, 1, 2, 3, 4, 5, 6, 7]} take={copy.create.take} onClose={() => setAdding(false)} onTake={(time) => { setAdding(false); setAdded([...added, time]); if (!times.includes(time)) toggle(time); }} />}</Sheets></Colored>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { width: '100%', maxWidth, alignSelf: 'center', paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.lg },
  section: { gap: spacing.sm }, more: { gap: spacing.lg },
});
