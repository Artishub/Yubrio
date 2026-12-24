import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Face } from '@/components/figure';
import { NotificationsSheet, usePushStatus } from '@/components/notifications-sheet';
import { Sheet } from '@/components/sheet';
import { Button, ErrorText, Field, Page, Row, tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { spacing, useColors } from '@/design/tokens';
import { queryClient } from '@/lib/query/client';
import { supabase } from '@/lib/supabase/client';
import { deleteAccount, fetchBlockedPeople, unblockPerson } from '@/lib/supabase/repositories';
import { useAuth } from '@/stores/auth-store';
import { useDemo } from '@/stores/demo-store';
import { Person } from '@/types';
import { displayName } from '@/utils/names';

export default function YouScreen() {
  const router = useRouter();
  const colors = useColors();
  const { me, remoteActive } = useDemo();
  const { session, signOut } = useAuth();
  const [sheet, setSheet] = useState<'name' | 'push' | 'blocked' | 'delete' | null>(null);
  const [failed, setFailed] = useState(false);
  const blocked = useQuery({ queryKey: ['blocked-people'], queryFn: fetchBlockedPeople, enabled: remoteActive, staleTime: 60_000 });
  const push = usePushStatus(remoteActive);
  const leave = async () => { setFailed(false); try { await signOut(); } catch { setFailed(true); } };
  const close = () => setSheet(null);

  return <><Page>
    <Pressable accessibilityRole="button" accessibilityLabel={copy.profile.figure} onPress={() => { tap(); router.push('/figure'); }} style={styles.self}><Face person={me} size={138} /><YText kind="title" center style={styles.name}>{displayName(me.name)}</YText><YText kind="heading" center color={colors.blueText}>{copy.profile.figure}</YText></Pressable>
    <View>
      <Row first title={copy.profile.name} onPress={() => setSheet('name')} />
      {push !== 'unavailable' ? <Row title={copy.push.title} detail={push === 'on' ? copy.push.on : copy.push.off} onPress={() => setSheet('push')} /> : null}
      {blocked.data?.length ? <Row title={copy.profile.blocked} onPress={() => setSheet('blocked')} /> : null}
      {session ? <Row title={copy.profile.signOut} onPress={() => void leave()} /> : null}
      {session ? <Row title={copy.profile.remove} onPress={() => setSheet('delete')} /> : null}
    </View>
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </Page>
  {sheet === 'name' ? <NameSheet onClose={close} /> : null}
  {sheet === 'push' ? <NotificationsSheet onClose={close} /> : null}
  {sheet === 'blocked' ? <BlockedSheet people={blocked.data ?? []} onUnblock={async (person) => { await unblockPerson(person.id); await blocked.refetch(); }} onClose={close} /> : null}
  {sheet === 'delete' ? <DeleteSheet onClose={close} /> : null}</>;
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
    <YText kind="title" center>{copy.name.title}</YText>
    <Field accessibilityLabel={copy.name.placeholder} value={name} onChangeText={setName} autoCapitalize="words" autoCorrect={false} maxLength={60} returnKeyType="done" onSubmitEditing={() => void save()} placeholder={copy.name.placeholder} />
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </Sheet>;
}

function BlockedSheet({ people, onUnblock, onClose }: { people: Person[]; onUnblock: (person: Person) => Promise<void>; onClose: () => void }) {
  const [failed, setFailed] = useState(false);
  const unblock = async (person: Person) => { setFailed(false); try { await onUnblock(person); if (people.length === 1) onClose(); } catch { setFailed(true); } };
  return <Sheet onClose={onClose}>
    <YText kind="title" center>{copy.profile.blocked}</YText>
    {people.map((person) => { const name = displayName(person.name); return <View key={person.id} style={styles.blocked}><Face person={person} size={44} /><YText kind="strong" style={styles.blockedName}>{name}</YText><Button small kind="outline" label={copy.profile.unblock} accessibilityLabel={`${copy.profile.unblock}: ${name}`} onPress={() => void unblock(person)} /></View>; })}
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </Sheet>;
}

function DeleteSheet({ onClose }: { onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const remove = async () => {
    setBusy(true); setFailed(false);
    try {
      await deleteAccount();
      queryClient.clear();
      // Only this device: the server no longer knows the session.
      await supabase.auth.signOut({ scope: 'local' });
    } catch { setFailed(true); setBusy(false); }
  };
  return <Sheet onClose={onClose} footer={<View style={styles.buttons}><Button label={copy.group.keep} disabled={busy} onPress={onClose} /><Button kind="outline" label={busy ? copy.busy : copy.profile.removeConfirm} disabled={busy} onPress={() => void remove()} /></View>}>
    <YText kind="title" center>{copy.profile.remove}</YText><YText center>{copy.profile.removeQuestion}</YText>
    <ErrorText>{failed ? copy.profile.removeFailed : ''}</ErrorText>
  </Sheet>;
}

const styles = StyleSheet.create({
  self: { alignItems: 'center', gap: spacing.xs, paddingTop: spacing.xl }, name: { marginTop: spacing.md },
  blocked: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg }, blockedName: { flex: 1 }, buttons: { gap: spacing.md },
});
