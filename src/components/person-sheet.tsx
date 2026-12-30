import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Face } from '@/components/figure';
import { useGoTo } from '@/components/motion';
import { Sheet } from '@/components/sheet';
import { Button, ButtonPair, ErrorText, Row, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { planColor, spacing, useColors } from '@/design/tokens';
import { reportPerson } from '@/lib/backend/repositories';
import { useDemo } from '@/stores/demo-store';
import { Person, ReportReason } from '@/types';
import { displayName, wishActivity, wishName } from '@/utils/names';
import { clock } from '@/utils/when';

type Step = 'start' | 'more' | 'remove' | 'block' | 'report' | 'reported';

export function PersonSheet({ person, onClose }: { person: Person; onClose: () => void }) {
  return <Sheet onClose={onClose}><PersonDetails person={person} onClose={onClose} /></Sheet>;
}

/** Everything you can do with one person. Opened from a chat message, a report includes that message. */
export function PersonDetails({ person, message, onClose }: { person: Person; message?: { id: string; body: string }; onClose: () => void }) {
  const goTo = useGoTo();
  const colors = useColors();
  const { people, availability, remoteActive, removeFriend, blockPerson } = useDemo();
  const isFriend = people.some((item) => item.id === person.id);
  const [step, setStep] = useState<Step>(isFriend && !message ? 'start' : 'more');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const name = displayName(person.name);
  const free = availability.find((item) => item.personId === person.id);

  const run = async (action: () => Promise<void>, done: () => void) => {
    setBusy(true); setFailed(false);
    try { await action(); done(); } catch { setFailed(true); } finally { setBusy(false); }
  };
  const go = (next: Step) => { setFailed(false); setStep(next); };
  const ask = () => { const what = free?.note ?? ''; onClose(); goTo(planColor(wishActivity(what), what), { pathname: '/new', params: { with: person.id, what } }); };
  const question = (text: string, confirm: string, action: () => Promise<void>, onCancel: () => void) => <><YText center>{text}</YText><ButtonPair>{[<Button key="yes" label={busy ? copy.busy : confirm} disabled={busy} onPress={() => void run(action, onClose)} />, <Button key="no" kind="quiet" label={copy.cancel} disabled={busy} onPress={onCancel} />]}</ButtonPair></>;

  return <>
    <View style={styles.person}><Face person={person} size={112} free={Boolean(free)} /><YText kind="title" center style={styles.name}>{name}</YText>{free || !isFriend ? <YText center color={colors.soft}>{free ? copy.person.freeUntil(clock(free.expiresAt), wishName(free.note)) : copy.person.notFriend}</YText> : null}</View>
    {step === 'start' ? <View style={styles.buttons}><Button label={copy.home.ask(name)} onPress={ask} /><Button kind="plain" label={copy.person.moreShort} accessibilityLabel={copy.person.more} onPress={() => go('more')} /></View> : null}
    {step === 'more' ? <View>
      {isFriend ? <Row first title={copy.person.remove} onPress={() => go('remove')} /> : null}
      <Row first={!isFriend} title={copy.person.block} onPress={() => go('block')} />
      {remoteActive ? <Row title={message ? copy.person.reportMessage : copy.person.report} onPress={() => go('report')} /> : null}
    </View> : null}
    {step === 'remove' ? question(copy.person.removeQuestion(name), copy.room.removeGuest, () => removeFriend(person.id), () => go('more')) : null}
    {step === 'block' ? question(copy.person.blockQuestion(name), copy.person.block, () => blockPerson(person.id), () => go('more')) : null}
    {step === 'report' ? <View style={styles.buttons}>
      <YText kind="strong" center>{copy.person.reportQuestion}</YText>
      {message ? <YText center numberOfLines={4}>{message.body}</YText> : null}
      <YText kind="small" center>{message ? copy.person.reportMessageHint : copy.person.reportHint}</YText>
      <View>{(Object.keys(copy.person.reasons) as ReportReason[]).map((reason, index) => <Row key={reason} first={!index} title={copy.person.reasons[reason]} onPress={() => { if (!busy) void run(() => reportPerson(person.id, reason, message?.id), () => setStep('reported')); }} />)}</View>
    </View> : null}
    {step === 'reported' ? question(copy.person.reported(name), copy.person.block, () => blockPerson(person.id), onClose) : null}
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </>;
}

const styles = StyleSheet.create({ person: { alignItems: 'center', gap: spacing.xs }, name: { marginTop: spacing.md }, buttons: { gap: spacing.md } });
