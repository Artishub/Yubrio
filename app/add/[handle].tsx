import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Face } from '@/components/figure';
import { Otter } from '@/components/otter';
import { Button, ErrorText, LoadingPage, Question } from '@/components/ui';
import { copy } from '@/design/copy';
import { spacing } from '@/design/tokens';
import { currentUser, people as demoPeople } from '@/data/demo';
import { rememberFriendLink } from '@/lib/friend-link';
import { queryClient } from '@/lib/query/client';
import { requestFriendByLink, resolveFriendLink } from '@/lib/supabase/repositories';
import { useAuth } from '@/stores/auth-store';
import { useDemo } from '@/stores/demo-store';
import { displayName } from '@/utils/names';

/** What a friend link opens. Works before signing in; the link then waits until there is an account. */
export default function AddFriendScreen() {
  const router = useRouter();
  const { handle = '' } = useLocalSearchParams<{ handle: string }>();
  const { session, demoMode } = useAuth();
  const { me, people, addFriendByHandle } = useDemo();
  const [requested, setRequested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const link = useQuery({ queryKey: ['friend-link-owner', handle], queryFn: () => demoMode ? [currentUser, ...demoPeople].find((person) => person.id === handle.toLowerCase()) ?? null : resolveFriendLink(handle), staleTime: 60 * 60 * 1000 });
  const person = link.data;
  const name = displayName(person?.name ?? '');
  const toFriends = <Button label={copy.add.toFriends} onPress={() => router.replace('/friends')} />;
  const add = async () => {
    setBusy(true); setFailed(false);
    try {
      if (demoMode) addFriendByHandle(handle);
      else if (!session) { await rememberFriendLink(handle); router.replace('/'); return; }
      else { await requestFriendByLink(handle); setRequested(true); await queryClient.invalidateQueries({ queryKey: ['home'] }); void queryClient.invalidateQueries({ queryKey: ['friend-requests'] }); }
    } catch { setFailed(true); } finally { setBusy(false); }
  };

  if (link.isPending) return <LoadingPage />;
  const close = () => router.canGoBack() ? router.back() : router.replace('/');
  if (link.isError) return <Question title={copy.add.failed} onBack={close} footer={<Button label={copy.again} onPress={() => void link.refetch()} />}><View style={styles.picture}><Otter pose="think" size={170} /></View></Question>;
  if (!person) return <Question title={copy.add.gone} hint={copy.add.goneText} onBack={close} footer={toFriends}><View style={styles.picture}><Otter pose="think" size={170} /></View></Question>;
  if (person.id === me.id) return <Question title={copy.add.self} hint={copy.add.selfText} onBack={close} footer={toFriends}><View style={styles.picture}><Face person={person} size={150} /></View></Question>;
  const connected = people.some((item) => item.id === person.id);
  const picture = <View style={styles.picture}><Face person={person} size={150} /></View>;
  if (connected || requested) return <Question title={connected ? copy.add.connected(name) : copy.add.sent(name)} onBack={close} footer={toFriends}>{picture}</Question>;
  return <Question title={copy.add.title(name)} hint={copy.add.text} onBack={close} footer={<><ErrorText>{failed ? copy.failed : ''}</ErrorText><Button label={busy ? copy.busy : session || demoMode ? copy.add.button(name) : copy.add.signIn} disabled={busy} onPress={() => void add()} /></>}>{picture}</Question>;
}

const styles = StyleSheet.create({ picture: { alignItems: 'center', gap: spacing.xl, paddingTop: spacing.lg } });
