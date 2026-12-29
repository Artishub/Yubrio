import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Face, faceColor } from '@/components/figure';
import { Button, Colored, ErrorText, LoadingPage, Question } from '@/components/ui';
import { copy } from '@/design/copy';
import { openPage, spacing } from '@/design/tokens';
import { currentUser, people as demoPeople } from '@/data/demo';
import { rememberFriendLink } from '@/lib/friend-link';
import { queryClient } from '@/lib/query/client';
import { requestFriendByLink, resolveFriendLink } from '@/lib/backend/repositories';
import { useAuth } from '@/stores/auth-store';
import { useDemo } from '@/stores/demo-store';
import { displayName } from '@/utils/names';

/** What a friend link opens. Works before signing in; the link then waits until there is an account. */
export default function AddFriendScreen() {
  const router = useRouter();
  const { handle = '', open } = useLocalSearchParams<{ handle: string; open?: string }>();
  const { session, demoMode } = useAuth();
  const { me, people, addFriendByHandle } = useDemo();
  const [requested, setRequested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const link = useQuery({ queryKey: ['friend-link-owner', handle], queryFn: () => demoMode ? [currentUser, ...demoPeople].find((person) => person.id === handle.toLowerCase()) ?? null : resolveFriendLink(handle), staleTime: 60 * 60 * 1000 });
  const signInFirst = useCallback(async () => { await rememberFriendLink(handle); router.replace('/'); }, [handle, router]);
  /** Coming from the light page in the browser (api/add/[token].ts), which has already said who is asking. */
  const known = open !== undefined && !demoMode && !session;
  useEffect(() => { if (known) void signInFirst(); }, [known, signInFirst]);
  const person = link.data;
  const name = displayName(person?.name ?? '');
  const toFriends = <Button label={copy.add.toFriends} onPress={() => router.replace('/friends')} />;
  const add = async () => {
    setBusy(true); setFailed(false);
    try {
      if (demoMode) addFriendByHandle(handle);
      else if (!session) { await signInFirst(); return; }
      else { await requestFriendByLink(handle); setRequested(true); await queryClient.invalidateQueries({ queryKey: ['home'] }); void queryClient.invalidateQueries({ queryKey: ['friend-requests'] }); }
    } catch { setFailed(true); } finally { setBusy(false); }
  };

  if (known || link.isPending) return <LoadingPage />;
  const close = () => router.canGoBack() ? router.back() : router.replace('/');
  if (link.isError) return <Question title={copy.add.failed} onClose={close} footer={<Button label={copy.again} onPress={() => void link.refetch()} />}></Question>;
  if (!person) return <Question title={copy.add.gone} hint={copy.add.goneText} onClose={close} footer={toFriends} />;
  const picture = <View style={styles.picture}><Face person={person} size={200} /></View>;
  const colors = openPage(faceColor(person));
  if (person.id === me.id) return <Colored page colors={colors}><Question title={copy.add.self} hint={copy.add.selfText} onClose={close} footer={toFriends}>{picture}</Question></Colored>;
  const connected = people.some((item) => item.id === person.id);
  if (connected || requested) return <Colored page colors={colors}><Question title={connected ? copy.add.connected(name) : copy.add.sent(name)} onClose={close} footer={toFriends}>{picture}</Question></Colored>;
  return <Colored page colors={colors}><Question title={copy.add.title(name)} hint={copy.add.text} onClose={close} footer={<><ErrorText>{failed ? copy.failed : ''}</ErrorText><Button label={busy ? copy.busy : session || demoMode ? copy.add.button(name) : copy.add.signIn} disabled={busy} onPress={() => void add()} /></>}>{picture}</Question></Colored>;
}

const styles = StyleSheet.create({ picture: { alignItems: 'center', gap: spacing.xl, paddingTop: spacing.lg } });
