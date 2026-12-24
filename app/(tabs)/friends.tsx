import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Face, Faces } from '@/components/figure';
import { InviteSheet } from '@/components/invite-sheet';
import { OtterPair } from '@/components/otter';
import { PeoplePicker } from '@/components/people-picker';
import { PersonSheet } from '@/components/person-sheet';
import { Sheet } from '@/components/sheet';
import { Button, ButtonPair, ErrorText, Field, IconButton, Loading, Page, Row, Segments, tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { spacing, useColors } from '@/design/tokens';
import { queryClient } from '@/lib/query/client';
import { subscribeToFriendships } from '@/lib/supabase/realtime';
import { fetchPendingFriendRequests, removeFriend, respondToFriendRequest } from '@/lib/supabase/repositories';
import { useDemo } from '@/stores/demo-store';
import { Circle, FriendRequest, Person } from '@/types';
import { displayName } from '@/utils/names';

export default function FriendsScreen() {
  const colors = useColors();
  const { me, people, circles, availability, remoteActive, remoteLoading } = useDemo();
  const [view, setView] = useState<'people' | 'groups'>('people');
  const [inviting, setInviting] = useState(false);
  const [openPerson, setOpenPerson] = useState<Person | null>(null);
  const [openGroup, setOpenGroup] = useState<Circle | null>(null);
  const isFree = (person: Person) => availability.some((item) => item.personId === person.id);
  const sorted = [...people].sort((a, b) => Number(isFree(b)) - Number(isFree(a)) || a.name.localeCompare(b.name));
  useEffect(() => {
    if (!remoteActive) return;
    return subscribeToFriendships(me.id, () => { void queryClient.invalidateQueries({ queryKey: ['friend-requests'] }); void queryClient.invalidateQueries({ queryKey: ['home'] }); });
  }, [me.id, remoteActive]);

  return <><Page title={copy.friends.title} action={<IconButton filled icon="plus" label={copy.friends.add} color={colors.text} onPress={() => setInviting(true)} />}>
    {remoteActive ? <Requests onOpen={setOpenPerson} /> : null}
    {people.length ? <Segments value={view} onChange={setView} options={[{ key: 'people', label: copy.friends.people }, { key: 'groups', label: copy.friends.groups }]} /> : null}
    {remoteLoading ? <Loading /> : !people.length ? <View style={styles.empty}>
      <OtterPair size={280} /><YText kind="title" center>{copy.friends.emptyTitle}</YText><YText center color={colors.soft}>{copy.friends.emptyText}</YText>
      <Button label={copy.friends.add} onPress={() => setInviting(true)} />
    </View> : view === 'people' ? <View style={styles.grid}>{sorted.map((person) => { const name = displayName(person.name); return <Pressable key={person.id} accessibilityRole="button" accessibilityLabel={isFree(person) ? `${name}, ${copy.friends.free}` : name} onPress={() => { tap(); setOpenPerson(person); }} style={styles.person}><Face person={person} size={82} free={isFree(person)} /><YText kind="heading" color={colors.text} center numberOfLines={1} style={styles.name}>{name}</YText></Pressable>; })}</View>
    : <View>
      {circles.map((circle, index) => { const members = people.filter((person) => circle.memberIds.includes(person.id)); return <Row key={circle.id} first={!index} title={circle.name} detail={members.length ? copy.group.people(members.length) : copy.group.empty} before={members.length ? <Faces people={members} size={44} shown={3} /> : undefined} onPress={() => setOpenGroup(circle)} />; })}
      <View style={styles.newGroup}><Button kind="outline" label={copy.group.create} onPress={() => setOpenGroup({ id: '', name: '', memberIds: [] })} /></View>
    </View>}
  </Page>
  {inviting ? <InviteSheet onClose={() => setInviting(false)} /> : null}
  {openPerson ? <PersonSheet person={openPerson} onClose={() => setOpenPerson(null)} /> : null}
  {openGroup ? <GroupSheet circle={openGroup} onClose={() => setOpenGroup(null)} /> : null}</>;
}

function Requests({ onOpen }: { onOpen: (person: Person) => void }) {
  const requests = useQuery({ queryKey: ['friend-requests'], queryFn: fetchPendingFriendRequests, staleTime: 15_000 });
  const [answered, setAnswered] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const answer = async (request: FriendRequest, action: () => Promise<void>) => {
    setFailed(false);
    setAnswered((ids) => [...ids, request.id]);
    try { await action(); await queryClient.invalidateQueries({ queryKey: ['friend-requests'] }); await queryClient.invalidateQueries({ queryKey: ['home'] }); }
    catch { setAnswered((ids) => ids.filter((id) => id !== request.id)); setFailed(true); }
  };
  const open = (requests.data ?? []).filter((request) => !answered.includes(request.id));
  if (!open.length && !failed && !requests.isError) return null;
  return <View style={styles.requests}>
    {requests.isError ? <><ErrorText>{copy.friends.requestsFailed}</ErrorText><Button kind="outline" label={copy.again} onPress={() => void requests.refetch()} /></> : null}
    {open.map((request) => { const name = displayName(request.person.name); const incoming = request.direction === 'incoming'; return <View key={request.id} style={styles.request}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${name} ${incoming ? copy.friends.wants : copy.friends.sent}`} onPress={() => { tap(); onOpen(request.person); }} style={styles.requestPerson}><Face person={request.person} size={56} /><View style={styles.requestText}><YText kind="strong">{name}</YText><YText kind="small">{incoming ? copy.friends.wants : copy.friends.sent}</YText></View></Pressable>
      {incoming ? <ButtonPair>{[<Button key="yes" small label={copy.friends.accept} onPress={() => void answer(request, () => respondToFriendRequest(request.id, 'accepted'))} />, <Button key="no" small kind="outline" label={copy.friends.decline} onPress={() => void answer(request, () => respondToFriendRequest(request.id, 'declined'))} />]}</ButtonPair>
      : <Button small kind="outline" label={copy.friends.withdraw} accessibilityLabel={`${copy.friends.withdraw}: ${name}`} onPress={() => void answer(request, () => removeFriend(request.person.id))} />}
    </View>; })}
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </View>;
}

function GroupSheet({ circle, onClose }: { circle: Circle; onClose: () => void }) {
  const { people, saveCircle, deleteCircle } = useDemo();
  const [name, setName] = useState(circle.name);
  const [memberIds, setMemberIds] = useState(circle.memberIds);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = async (action: () => Promise<void>) => {
    setBusy(true); setFailed(false);
    try { await action(); onClose(); } catch { setFailed(true); setBusy(false); }
  };
  return <Sheet onClose={onClose} footer={asking ? <View style={styles.footer}><YText center>{copy.group.removeQuestion}</YText><ButtonPair>{[<Button key="yes" label={copy.group.removeConfirm} disabled={busy} onPress={() => void run(() => deleteCircle(circle.id))} />, <Button key="no" kind="outline" label={copy.group.keep} disabled={busy} onPress={() => setAsking(false)} />]}</ButtonPair></View> : <View style={styles.footer}>
    <Button label={busy ? copy.busy : copy.group.save} disabled={busy || !name.trim()} onPress={() => void run(() => saveCircle({ id: circle.id, name: name.trim(), memberIds }))} />
    {circle.id ? <Button kind="plain" label={copy.group.remove} disabled={busy} onPress={() => setAsking(true)} /> : null}
  </View>}>
    <YText kind="title" center>{circle.id ? copy.group.edit : copy.group.create}</YText>
    <View style={styles.footer}><Field accessibilityLabel={copy.group.name} value={name} onChangeText={setName} maxLength={60} placeholder={copy.group.name} /><YText kind="small" center>{copy.group.hint}</YText></View>
    <PeoplePicker people={people} selected={memberIds} onChange={setMemberIds} />
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </Sheet>;
}

const styles = StyleSheet.create({
  empty: { gap: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.xxl }, person: { width: '33.33%', alignItems: 'center', paddingHorizontal: spacing.xs }, name: { marginTop: spacing.md, width: '100%' },
  newGroup: { paddingTop: spacing.lg },
  requests: { gap: spacing.xl }, request: { gap: spacing.md }, requestPerson: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg }, requestText: { flex: 1 },
  footer: { gap: spacing.md },
});
