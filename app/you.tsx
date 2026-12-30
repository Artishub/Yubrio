import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Face, faceColor } from '@/components/figure';
import { LegalLinks } from '@/components/legal-links';
import { useGoTo } from '@/components/motion';
import { NotificationsSheet, usePushStatus } from '@/components/notifications-sheet';
import { Sheet, Sheets } from '@/components/sheet';
import { Button, ErrorText, Field, Panel, Row, tap, TopBar, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { maxWidth, radius, spacing, useColors } from '@/design/tokens';
import { queryClient } from '@/lib/query/client';
import { deleteAccount, fetchBlockedPeople, unblockPerson } from '@/lib/backend/repositories';
import { useAuth } from '@/stores/auth-store';
import { useDemo } from '@/stores/demo-store';
import { Person } from '@/types';
import { displayName } from '@/utils/names';

export default function YouScreen() {
  const router = useRouter();
  const goTo = useGoTo();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { me, remoteActive } = useDemo();
  const { session, signOut } = useAuth();
  const [sheet, setSheet] = useState<'name' | 'push' | 'blocked' | 'delete' | null>(null);
  const [failed, setFailed] = useState(false);
  const blocked = useQuery({ queryKey: ['blocked-people'], queryFn: fetchBlockedPeople, enabled: remoteActive, staleTime: 60_000 });
  const push = usePushStatus(remoteActive);
  const leave = async () => { setFailed(false); try { await signOut(); } catch { setFailed(true); } };
  const close = () => setSheet(null);

  const back = () => router.canGoBack() ? router.back() : router.replace('/');

  return <><View style={[styles.page, { backgroundColor: colors.page, paddingTop: insets.top }]}><TopBar onClose={back} /><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
    <Pressable accessibilityRole="button" accessibilityLabel={copy.profile.figure} onPress={() => { tap(); goTo(faceColor(me), '/figure'); }} style={styles.self}><Face person={me} size={148} /><YText kind="title" center style={styles.name}>{displayName(me.name)}</YText><View style={[styles.change, { backgroundColor: colors.quiet }]}><YText kind="heading">{copy.profile.figure}</YText></View></Pressable>
    <Panel>
      <Row first title={copy.profile.name} detail={displayName(me.name)} onPress={() => setSheet('name')} />
      {push !== 'unavailable' ? <Row title={copy.push.title} detail={push === 'on' ? copy.push.on : copy.push.off} onPress={() => setSheet('push')} /> : null}
      {blocked.data?.length ? <Row title={copy.profile.blocked} onPress={() => setSheet('blocked')} /> : null}
    </Panel>
    {session ? <Panel><Row first title={copy.profile.signOut} onPress={() => void leave()} /><Row title={copy.profile.remove} onPress={() => setSheet('delete')} /></Panel> : null}
    <LegalLinks />
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </ScrollView></View>
  <Sheets open={sheet}>{(sheet) => <>
    {sheet === 'name' ? <NameSheet onClose={close} /> : null}
    {sheet === 'push' ? <NotificationsSheet onClose={close} /> : null}
    {sheet === 'blocked' ? <BlockedSheet people={blocked.data ?? []} onUnblock={async (person) => { await unblockPerson(person.id); await blocked.refetch(); }} onClose={close} /> : null}
    {sheet === 'delete' ? <DeleteSheet onClose={close} /> : null}
  </>}</Sheets></>;
}

function NameSheet({ onClose }: { onClose: () => void }) {
  const { me, updateProfile } = useDemo();
  const [name, setName] = useState(me.name);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const save = async () => {
    if (!name.trim() || busy) return;
    setBusy(true); setFailed(false);
    try { await updateProfile(name, me.figure); onClose(); } catch { setFailed(true); setBusy(false); }
  };
  return <Sheet onClose={onClose} footer={<Button label={busy ? copy.busy : copy.group.save} disabled={busy || !name.trim()} onPress={() => void save()} />}>
    <YText kind="title">{copy.name.title}</YText>
    <Field accessibilityLabel={copy.name.placeholder} value={name} onChangeText={setName} autoCapitalize="words" autoCorrect={false} maxLength={60} returnKeyType="done" onSubmitEditing={() => void save()} placeholder={copy.name.placeholder} />
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </Sheet>;
}

function BlockedSheet({ people, onUnblock, onClose }: { people: Person[]; onUnblock: (person: Person) => Promise<void>; onClose: () => void }) {
  const [failed, setFailed] = useState(false);
  const unblock = async (person: Person) => { setFailed(false); try { await onUnblock(person); if (people.length === 1) onClose(); } catch { setFailed(true); } };
  return <Sheet onClose={onClose}>
    <YText kind="title">{copy.profile.blocked}</YText>
    {people.map((person) => { const name = displayName(person.name); return <View key={person.id} style={styles.blocked}><Face person={person} size={44} /><YText kind="strong" style={styles.blockedName}>{name}</YText><Button small kind="quiet" label={copy.profile.unblock} accessibilityLabel={`${copy.profile.unblock}: ${name}`} onPress={() => void unblock(person)} /></View>; })}
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </Sheet>;
}

function DeleteSheet({ onClose }: { onClose: () => void }) {
  const { forgetAccount } = useAuth();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const remove = async () => {
    setBusy(true); setFailed(false);
    try {
      await deleteAccount();
      queryClient.clear();
      forgetAccount();
    } catch { setFailed(true); setBusy(false); }
  };
  return <Sheet onClose={onClose} footer={<View style={styles.buttons}><Button label={copy.group.keep} disabled={busy} onPress={onClose} /><Button kind="quiet" label={busy ? copy.busy : copy.profile.removeConfirm} disabled={busy} onPress={() => void remove()} /></View>}>
    <YText kind="title">{copy.profile.remove}</YText><YText>{copy.profile.removeQuestion}</YText>
    <ErrorText>{failed ? copy.profile.removeFailed : ''}</ErrorText>
  </Sheet>;
}

const styles = StyleSheet.create({
  page: { flex: 1 }, content: { width: '100%', maxWidth, alignSelf: 'center', paddingHorizontal: spacing.xl, paddingBottom: spacing.huge, gap: spacing.lg },
  self: { alignItems: 'center', gap: spacing.sm, paddingBottom: spacing.lg }, name: { marginTop: spacing.sm }, change: { borderRadius: radius.round, minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.lg },
  blocked: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg }, blockedName: { flex: 1 }, buttons: { gap: spacing.md },
});
