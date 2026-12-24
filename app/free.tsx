import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ActivityGrid } from '@/components/activity-grid';
import { Otter } from '@/components/otter';
import { PeoplePicker } from '@/components/people-picker';
import { Sheet } from '@/components/sheet';
import { TimeSlider } from '@/components/time-slider';
import { Button, Chip, Chips, ErrorText, Field, LoadingPage, Question, Row, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { spacing } from '@/design/tokens';
import { freeUntilRange } from '@/lib/validation/rules';
import { useDemo } from '@/stores/demo-store';
import { displayName, nameList, wishActivity } from '@/utils/names';

export default function FreeScreen() {
  const { remoteLoading } = useDemo();
  return remoteLoading ? <LoadingPage /> : <FreeTime />;
}

/** "I'm free": until when, for whom, and what for. */
function FreeTime() {
  const router = useRouter();
  const { me, people, availability, publishAvailability, clearAvailability } = useDemo();
  const [mine] = useState(() => availability.find((item) => item.personId === me.id));
  const [{ min, max }] = useState(() => freeUntilRange(new Date()));
  const [step, setStep] = useState(0);
  const [until, setUntil] = useState(() => mine && mine.expiresAt >= min && mine.expiresAt <= max ? mine.expiresAt : Math.min(max, min + 3 * 60 * 60 * 1000));
  const [note, setNote] = useState(mine?.note ?? '');
  const [chosen, setChosen] = useState<string[] | null>(() => mine?.audience === 'people' ? mine.audienceIds : null);
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const close = () => router.canGoBack() ? router.back() : router.replace('/');
  const run = async (action: () => Promise<void>) => {
    setBusy(true); setFailed(false);
    try { await action(); close(); } catch { setFailed(true); setBusy(false); }
  };
  const activity = wishActivity(note);
  const names = people.filter((person) => chosen?.includes(person.id)).map((person) => displayName(person.name));

  if (step === 0) return <><Question title={copy.free.until} hint={copy.free.hint} step={0} steps={2} onBack={close} footer={<><ErrorText>{failed ? copy.failed : ''}</ErrorText><Button label={copy.next} disabled={busy} onPress={() => setStep(1)} />{mine ? <Button kind="plain" label={copy.free.stop} disabled={busy} onPress={() => void run(clearAvailability)} /> : null}</>}>
    <TimeSlider label={copy.free.slider} value={until} min={min} max={max} onChange={setUntil} />
    {people.length ? <Row first title={copy.free.who} detail={chosen ? nameList(names) : copy.everyone} onPress={() => setChoosing(true)} /> : null}
    <View style={styles.otter}><Otter pose="wave" size={170} /></View>
  </Question>
  {choosing ? <Sheet onClose={() => { if (!chosen?.length) setChosen(null); setChoosing(false); }} footer={<Button label={copy.done} disabled={chosen?.length === 0} onPress={() => setChoosing(false)} />}>
    <YText kind="title" center>{copy.free.whoTitle}</YText>
    <Chips><Chip label={copy.everyone} selected={!chosen} onPress={() => setChosen(chosen ? null : [])} /></Chips>
    <PeoplePicker people={people} selected={chosen ?? people.map((person) => person.id)} onChange={setChosen} />
  </Sheet> : null}</>;

  return <Question title={copy.free.wish} hint={copy.free.wishHint} step={1} steps={2} onBack={() => setStep(0)} footer={<><ErrorText>{failed ? copy.failed : ''}</ErrorText><Button label={busy ? copy.busy : note.trim() ? copy.done : copy.free.skip} disabled={busy} onPress={() => void run(() => publishAvailability({ expiresAt: until, note: note.trim(), audience: chosen ? 'people' : 'everyone', profileIds: chosen ?? [] }))} /></>}>
    <ActivityGrid selected={activity} onSelect={(next) => setNote(next === activity ? '' : next)} />
    <Field accessibilityLabel={copy.create.own} value={activity ? '' : note} onChangeText={setNote} maxLength={60} placeholder={copy.create.own} />
  </Question>;
}

const styles = StyleSheet.create({ otter: { alignItems: 'center', paddingTop: spacing.sm } });
