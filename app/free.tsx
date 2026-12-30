import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Faces } from '@/components/figure';
import { PageFill, Rise, useClosePage } from '@/components/motion';
import { PeoplePicker } from '@/components/people-picker';
import { Sheet, Sheets } from '@/components/sheet';
import { TimeDial } from '@/components/time-dial';
import { BigText, Button, Chip, Chips, Colored, ErrorText, Field, Footer, LoadingPage, Panel, Row, TopBar, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { activityChoices, freeColor, maxWidth, openPage, PageColors, spacing } from '@/design/tokens';
import { freeUntilRange } from '@/lib/validation/rules';
import { useDemo } from '@/stores/demo-store';
import { displayName, nameList, wishActivity } from '@/utils/names';

export default function FreeScreen() {
  const { remoteLoading } = useDemo();
  return remoteLoading ? <LoadingPage /> : <FreeTime />;
}

/** "I'm free until": the time, and if you like what for and who sees it. */
function FreeTime() {
  const insets = useSafeAreaInsets();
  const { me, people, availability, publishAvailability, clearAvailability } = useDemo();
  const [mine] = useState(() => availability.find((item) => item.personId === me.id));
  const [{ min, max }] = useState(() => freeUntilRange(new Date()));
  const [until, setUntil] = useState(() => mine && mine.expiresAt >= min && mine.expiresAt <= max ? mine.expiresAt : Math.min(max, min + 3 * 60 * 60 * 1000));
  const [note, setNote] = useState(mine?.note ?? '');
  const [chosen, setChosen] = useState<string[] | null>(() => mine?.audience === 'people' ? mine.audienceIds : null);
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const close = useClosePage(freeColor);
  const run = async (action: () => Promise<void>) => {
    setBusy(true); setFailed(false);
    try { await action(); close(); } catch { setFailed(true); setBusy(false); }
  };
  const activity = wishActivity(note);
  const audience = people.filter((person) => !chosen || chosen.includes(person.id));
  const colors = openPage(freeColor);

  return <Colored page colors={colors}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.flex, { paddingTop: insets.top }]}>
    <PageFill color={colors.page} />
    <TopBar onClose={close} />
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.flex} contentContainerStyle={styles.content}>
      <Rise><BigText letters={12}>{copy.free.title}</BigText></Rise>
      <Rise order={1}><TimeDial label={copy.free.slider} value={until} min={min} max={max} onChange={setUntil} /></Rise>
      <Rise order={2} style={styles.wish}><YText kind="label">{copy.free.wish}</YText>
        <Chips>{activityChoices.map((item) => <Chip key={item} label={copy.activities[item].name} selected={activity === item} onPress={() => setNote(activity === item ? '' : item)} />)}</Chips>
        <Field accessibilityLabel={copy.free.own} value={activity ? '' : note} onChangeText={setNote} maxLength={60} placeholder={copy.free.own} />
      </Rise>
      {people.length ? <Rise order={3}><Panel><Row first title={copy.free.who} detail={chosen ? nameList(audience.map((person) => displayName(person.name))) : copy.everyone} before={<PageColors value={{ ...colors, page: colors.field }}><Faces people={audience} size={42} /></PageColors>} onPress={() => setChoosing(true)} /></Panel></Rise> : null}
    </ScrollView>
    <Rise order={4}><Footer><ErrorText>{failed ? copy.failed : ''}</ErrorText><Button label={busy ? copy.busy : copy.free.start} disabled={busy} onPress={() => void run(() => publishAvailability({ expiresAt: until, note: note.trim(), audience: chosen ? 'people' : 'everyone', profileIds: chosen ?? [] }))} />{mine ? <Button kind="plain" label={copy.free.stop} disabled={busy} onPress={() => void run(clearAvailability)} /> : null}</Footer></Rise>
  </KeyboardAvoidingView>
  <Sheets open={choosing}>{() => <Sheet onClose={() => { if (!chosen?.length) setChosen(null); setChoosing(false); }} footer={<Button label={copy.done} disabled={chosen?.length === 0} onPress={() => setChoosing(false)} />}>
    <YText kind="title">{copy.free.whoTitle}</YText>
    <Chips><Chip label={copy.everyone} selected={!chosen} onPress={() => setChosen(chosen ? null : [])} /></Chips>
    <PeoplePicker people={people} selected={chosen ?? people.map((person) => person.id)} onChange={setChosen} />
  </Sheet>}</Sheets></Colored>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 }, wish: { gap: spacing.md },
  content: { width: '100%', maxWidth, alignSelf: 'center', paddingHorizontal: spacing.xl, paddingBottom: spacing.lg, gap: spacing.xl },
});
