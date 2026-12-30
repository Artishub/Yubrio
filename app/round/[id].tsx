import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Face } from '@/components/figure';
import { FadeAway, Rise, useClosePage, useGoTo } from '@/components/motion';
import { PushOffer } from '@/components/notifications-sheet';
import { OtherTime } from '@/components/other-time';
import { PlanCard } from '@/components/plan-card';
import { SmallRing } from '@/components/ring';
import { Sheet, Sheets } from '@/components/sheet';
import { BigText, Button, ButtonPair, Chips, Colored, ErrorText, LoadingPage, Panel, Question, Row, TopBar, YText } from '@/components/ui';
import { copy, locale } from '@/design/copy';
import { activityColors, maxWidth, openPage, radius, spacing, useColors } from '@/design/tokens';
import { daysAway, weeksLater } from '@/lib/validation/rules';
import { useDemo } from '@/stores/demo-store';
import { Room, Round } from '@/types';
import { displayName, displayTitle } from '@/utils/names';
import { askedOn, rhythm } from '@/utils/rounds';
import { clock, day, onDay } from '@/utils/when';

const halfHour = 30 * 60 * 1000;
const mostRings = 12;

export default function RoundScreen() {
  const router = useRouter();
  const { id, started } = useLocalSearchParams<{ id: string; started?: string }>();
  const { rounds, rooms, now, remoteLoading } = useDemo();
  const round = rounds.find((item) => item.id === id);
  const back = () => router.canGoBack() ? router.back() : router.replace('/');
  if (round) return <RoundPage key={round.id} round={round} open={rooms.find((room) => room.round?.id === id && !room.calledOff && room.endAt > now)} started={started === '1'} />;
  if (remoteLoading) return <LoadingPage />;
  return <Question title={copy.round.goneTitle} hint={copy.round.goneText} onClose={back} footer={<Button label={copy.room.toHome} onPress={() => router.replace('/')} />} />;
}

/** Who is in it, whose turn it is, when it is next, and how it went so far. `open` is the meetup people are answering now. */
function RoundPage({ round, open, started }: { round: Round; open?: Room; started: boolean }) {
  const router = useRouter();
  const goTo = useGoTo();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const width = Math.min(useWindowDimensions().width, maxWidth);
  const { me, now, remoteActive, leaveRound, endRound, skipRound } = useDemo();
  const [panel, setPanel] = useState<'move' | 'skip' | 'end' | null>(null);
  const [fresh] = useState(started);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // Coming back to this page later must not say it again.
  useEffect(() => { if (started) router.setParams({ started: undefined }); }, [router, started]);

  const mine = round.creatorId === me.id;
  const place = round.placeName ?? round.onlineDetails;
  const turn = place ? undefined : open ? round.members.find((member) => member.id === open.round?.hostId) : round.members.find((member) => member.joined);
  /** One time may be changed by the creator and by whoever picks the place. */
  const leads = mine || turn?.id === me.id;
  const color = activityColors[round.activity];
  const head = openPage(color);
  const onClose = useClosePage(color);
  const took = round.history.filter((meetup) => !meetup.calledOff).length;
  const most = Math.max(round.members.length, ...round.history.map((meetup) => meetup.coming));
  const month = (time: number) => new Date(time).toLocaleDateString(locale, { month: 'long' });
  const date = (time: number) => new Date(time).toLocaleDateString(locale, { day: 'numeric', month: 'long' });

  const show = (next: typeof panel) => { setFailed(false); setPanel(next); };
  const run = async (action: () => Promise<unknown>, done: () => void) => {
    setBusy(true); setFailed(false);
    try { await action(); done(); } catch { setFailed(true); } finally { setBusy(false); }
  };
  const question = (title: string, text: string, confirm: string, action: () => Promise<unknown>, done: () => void) => <Sheet onClose={() => show(null)}>
    <YText kind="title">{`${title}?`}</YText><YText>{text}</YText>
    <ButtonPair>{[<Button key="yes" label={busy ? copy.busy : confirm} disabled={busy} onPress={() => void run(action, done)} />, <Button key="no" kind="quiet" label={copy.round.keep} disabled={busy} onPress={() => show(null)} />]}</ButtonPair>
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </Sheet>;

  return <View style={[styles.flex, { backgroundColor: colors.page }]}>
    <FadeAway color={color} />
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}>
      <Colored colors={head}><View style={[styles.head, { backgroundColor: color, paddingTop: insets.top }]}><View style={styles.column}>
        <TopBar label={copy.round.yours} onClose={onClose} />
        <Rise style={styles.words}>
          <BigText letters={width / 29}>{displayTitle(round.title)}</BigText>
          <View><YText>{rhythm(round.regularAt, round.weeks)}</YText><YText>{copy.round.takes(round.minimum)}</YText></View>
          {place ? <YText selectable>{copy.round.always(place)}</YText> : null}
        </Rise>
        <Rise order={2} style={styles.people}><Chips>{round.members.map((member) => {
          const name = member.id === me.id ? copy.you : displayName(member.name);
          const isTurn = member.id === turn?.id;
          return <View key={member.id} accessible accessibilityLabel={[name, isTurn ? copy.round.now : '', member.joined ? '' : copy.round.waiting].filter(Boolean).join(', ')} style={styles.person}>
            <View style={[styles.face, { borderColor: isTurn ? head.main : color }, !member.joined && styles.faded]}><Face person={member} size={58} /></View>
            <YText kind="heading" center numberOfLines={1} style={styles.name}>{name}</YText>
            {isTurn ? <YText kind="small" center>{copy.round.now}</YText> : null}
          </View>;
        })}</Chips></Rise>
      </View></View></Colored>
      <Rise order={4} style={[styles.column, styles.body]}>
        {fresh ? <YText kind="strong" accessibilityLiveRegion="polite">{open ? copy.round.startedNow : copy.round.started(onDay(askedOn(round), now))}</YText> : null}
        {open ? <View style={styles.wide}><PlanCard room={open} /></View> : <Panel style={styles.next}><YText>{copy.round.next}</YText><YText kind="strong">{`${day(round.nextAt, now)} ${clock(round.nextAt)}`}</YText><YText>{copy.home.question(onDay(askedOn(round), now))}</YText></Panel>}
        {fresh && remoteActive ? <PushOffer text={copy.push.offerAnyone} /> : null}
        <View style={styles.history}>
          <View><YText kind="strong">{took ? copy.round.met(took) : copy.round.metNone}</YText><YText>{round.history.length ? copy.round.since(round.history.length - took, month(round.history[0].startsAt)) : copy.round.historyEmpty}</YText></View>
          {round.history.length ? <Colored colors={{ ...colors, main: color }}><View style={styles.rings}>{round.history.slice(-mostRings).map((meetup) => <View key={meetup.startsAt} accessible accessibilityLabel={meetup.calledOff ? copy.round.eveningOff(date(meetup.startsAt)) : copy.round.evening(date(meetup.startsAt), meetup.coming)} style={styles.ring}><SmallRing filled={meetup.calledOff ? 0 : meetup.coming} of={most} size={62} text={meetup.calledOff ? '–' : undefined} /></View>)}</View></Colored> : null}
        </View>
        <Panel>
          {leads ? <><Row first title={copy.round.otherTime} onPress={() => show('move')} /><Row title={copy.round.skip} onPress={() => show('skip')} /></> : null}
          {mine ? <Row title={copy.round.change} onPress={() => goTo(color, { pathname: '/new', params: { round: round.id } })} /> : null}
          <Row first={!leads} title={mine ? copy.round.end : copy.round.leave} onPress={() => show('end')} />
        </Panel>
      </Rise>
    </ScrollView>

    <Sheets open={panel}>{(panel) => <>
      {panel === 'move' ? <Move round={round} open={open} onClose={() => show(null)} /> : null}
      {panel === 'skip' ? question(copy.round.skip, copy.round.skipQuestion, copy.round.skipConfirm, () => skipRound(round.id), () => show(null)) : null}
      {panel === 'end' ? question(mine ? copy.round.end : copy.round.leave, mine ? copy.round.endQuestion : copy.round.leaveQuestion, mine ? copy.round.endConfirm : copy.round.leaveConfirm, () => mine ? endRound(round.id) : leaveRound(round.id), onClose) : null}
    </>}</Sheets>
  </View>;
}

/** Another time, just this once. It has to stay before the date after that. */
function Move({ round, open, onClose }: { round: Round; open?: Room; onClose: () => void }) {
  const { moveRound } = useDemo();
  const [opened] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const planned = open?.startsAt ?? round.nextAt;
  const away = (time: number) => daysAway(new Date(time), new Date(opened));
  const last = away(open ? round.regularAt : weeksLater(round.regularAt, round.weeks)) - 1;
  const from = Math.max(0, away(planned) - 2);
  const days = Array.from({ length: Math.min(10, last - from + 1) }, (_, index) => from + index);
  const move = async (time: number) => {
    setBusy(true); setFailed(false);
    try { await moveRound(round.id, time); onClose(); } catch { setFailed(true); setBusy(false); }
  };
  return <OtherTime title={copy.round.otherTimeTitle} opened={opened} min={opened + halfHour} first={planned} days={days} take={copy.round.move} isOff={(time) => busy || time === planned} onClose={onClose} onTake={(time) => void move(time)}>
    {open ? <YText center>{copy.round.moveHint}</YText> : null}
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </OtherTime>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 }, column: { width: '100%', maxWidth, alignSelf: 'center' },
  head: { borderBottomLeftRadius: radius.sheet, borderBottomRightRadius: radius.sheet, paddingBottom: spacing.xl },
  words: { paddingHorizontal: spacing.xl, gap: spacing.sm }, people: { paddingHorizontal: spacing.xl, paddingTop: spacing.xl },
  person: { width: 74, alignItems: 'center' }, face: { borderWidth: 4, borderRadius: radius.round }, faded: { opacity: 0.42 }, name: { width: '100%', marginTop: spacing.xs },
  body: { paddingHorizontal: spacing.xl, paddingTop: spacing.xl, gap: spacing.xl }, wide: { marginHorizontal: -spacing.md }, next: { padding: spacing.xl, gap: spacing.xs },
  history: { gap: spacing.lg }, rings: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.lg }, ring: { width: '25%', alignItems: 'center' },
});
