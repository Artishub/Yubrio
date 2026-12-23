import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionButton, Avatar, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { colors, radius, spacing } from '@/design/tokens';
import { reportPerson } from '@/lib/supabase/repositories';
import { useDemo } from '@/stores/demo-store';
import { Person, ReportReason } from '@/types';
import { displayName } from '@/utils/display-name';

type Step = 'menu' | 'remove' | 'block' | 'report' | 'reported';

/** Everything you can do with one person. Opened from a chat message, a report includes that message. */
export function PersonSheet({ person, message, onClose }: { person: Person; message?: { id: string; body: string }; onClose: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { people, remoteActive, removeFriend, blockPerson } = useDemo();
  const [step, setStep] = useState<Step>('menu');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const isFriend = people.some((item) => item.id === person.id);
  const name = displayName(person.name);

  const run = async (action: () => Promise<void>, done: () => void) => {
    setBusy(true); setFailed(false);
    try { await action(); done(); } catch { setFailed(true); } finally { setBusy(false); }
  };
  const go = (next: Step) => { setFailed(false); setStep(next); };
  const suggest = () => { onClose(); router.navigate({ pathname: '/(tabs)/create', params: { with: person.id } }); };
  const report = (reason: ReportReason) => run(() => reportPerson(person.id, reason, message?.id), () => setStep('reported'));

  return <Modal visible animationType="slide" transparent onRequestClose={onClose}><View style={styles.backdrop}>
    <Pressable accessibilityRole="button" accessibilityLabel={copy.person.close} onPress={onClose} style={StyleSheet.absoluteFill} />
    <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.xl }]}><ScrollView showsVerticalScrollIndicator={false}>
      <View style={styles.header}><Avatar person={person} size={48} /><View style={styles.headerCopy}><YText style={styles.name}>{name}</YText><YText style={styles.hint}>{isFriend ? copy.person.friend : copy.person.notFriend}</YText></View><Pressable accessibilityRole="button" accessibilityLabel={copy.person.close} onPress={onClose} style={styles.close}><Ionicons name="close" size={22} color={colors.ink} /></Pressable></View>
      {step === 'menu' && <>
        {isFriend && <ActionButton label={copy.person.suggest} icon="add" onPress={suggest} style={styles.suggest} />}
        {isFriend && <Row label={copy.person.remove} onPress={() => go('remove')} />}
        <Row label={copy.person.block} onPress={() => go('block')} />
        {remoteActive && <Row label={message ? copy.person.reportMessage : copy.person.report} onPress={() => go('report')} />}
      </>}
      {step === 'remove' && <Question text={copy.person.removeQuestion(name)} confirm={copy.person.remove} busy={busy} onConfirm={() => void run(() => removeFriend(person.id), onClose)} onCancel={() => go('menu')} />}
      {step === 'block' && <Question text={copy.person.blockQuestion(name)} confirm={copy.person.block} busy={busy} onConfirm={() => void run(() => blockPerson(person.id), onClose)} onCancel={() => go('menu')} />}
      {step === 'report' && <>
        <YText style={styles.question}>{copy.person.reportQuestion}</YText>
        {message ? <YText style={styles.quote} numberOfLines={4}>{message.body}</YText> : null}
        <YText style={styles.hint}>{message ? copy.person.reportMessageHint : copy.person.reportHint}</YText>
        {(Object.keys(copy.person.reasons) as ReportReason[]).map((reason) => <Row key={reason} label={copy.person.reasons[reason]} disabled={busy} onPress={() => void report(reason)} />)}
      </>}
      {step === 'reported' && <Question text={copy.person.reported(name)} confirm={copy.person.block} busy={busy} onConfirm={() => void run(() => blockPerson(person.id), onClose)} onCancel={onClose} />}
      {failed ? <YText accessibilityRole="alert" style={styles.error}>{copy.person.error}</YText> : null}
    </ScrollView></View>
  </View></Modal>;
}

function Row({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.row, (pressed || disabled) && styles.dimmed]}><YText style={styles.rowText}>{label}</YText><Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>;
}

function Question({ text, confirm, busy, onConfirm, onCancel }: { text: string; confirm: string; busy: boolean; onConfirm: () => void; onCancel: () => void }) {
  return <><YText style={styles.question}>{text}</YText><View style={styles.choices}><ActionButton label={busy ? copy.person.busy : confirm} disabled={busy} onPress={onConfirm} style={styles.choice} /><ActionButton label={copy.person.cancel} variant="secondary" disabled={busy} onPress={onCancel} style={styles.choice} /></View></>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  sheet: { maxHeight: '88%', backgroundColor: colors.canvas, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, padding: spacing.xl, borderWidth: 1, borderColor: colors.glassBorder },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  headerCopy: { flex: 1 },
  name: { fontSize: 20, fontWeight: '800' },
  hint: { color: colors.muted, fontSize: 14, lineHeight: 20, fontWeight: '600', marginTop: 2 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  suggest: { marginBottom: spacing.md },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.line },
  rowText: { flex: 1, fontSize: 16, fontWeight: '700' },
  dimmed: { opacity: 0.6 },
  question: { fontSize: 16, lineHeight: 23, fontWeight: '700' },
  quote: { fontSize: 15, lineHeight: 21, fontWeight: '600', backgroundColor: colors.surface, borderRadius: radius.button, padding: spacing.md, marginTop: spacing.md },
  choices: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
  choice: { flex: 1 },
  error: { color: colors.coral, fontSize: 14, lineHeight: 20, fontWeight: '700', marginTop: spacing.md },
});
