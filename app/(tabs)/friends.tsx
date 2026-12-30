import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Face, Faces } from '@/components/figure';
import { Icon } from '@/components/icons';
import { InviteSheet } from '@/components/invite-sheet';
import { PeoplePicker } from '@/components/people-picker';
import { PersonSheet } from '@/components/person-sheet';
import { Ring } from '@/components/ring';
import { Sheet, Sheets } from '@/components/sheet';
import { Button, ButtonPair, ErrorText, Field, IconButton, Loading, Page, Panel, Row, tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { PageColors, spacing, useColors } from '@/design/tokens';
import { queryClient } from '@/lib/query/client';
import { fetchPendingFriendRequests, removeFriend, respondToFriendRequest } from '@/lib/backend/repositories';
import { useDemo } from '@/stores/demo-store';
import { Circle, FriendRequest, Person } from '@/types';
import { displayName } from '@/utils/names';
import { emptySeats } from '@/utils/seats';
import { clock } from '@/utils/when';

export default function FriendsScreen() {
  const colors = useColors();
  const { me, people, circles, availability, remoteActive, remoteLoading } = useDemo();
  const [inviting, setInviting] = useState(false);
  const [openPerson, setOpenPerson] = useState<Person | null>(null);
  const [openGroup, setOpenGroup] = useState<Circle | null>(null);
  const freeUntil = (person: Person) => availability.find((item) => item.personId === person.id)?.expiresAt ?? 0;
  const sorted = [...people].sort((a, b) => Number(freeUntil(b) > 0) - Number(freeUntil(a) > 0) || a.name.localeCompare(b.name));

  return <><Page title={copy.friends.title} action={<IconButton filled icon="plus" label={copy.friends.add} onPress={() => setInviting(true)} />}>
    {remoteActive ? <Requests onOpen={setOpenPerson} /> : null}
    {remoteLoading ? <Loading /> : !people.length ? <View style={styles.empty}>
      <Ring seats={emptySeats(me)} size={240}><Icon name="plus" size={52} color={colors.text} /></Ring>
      <View style={styles.emptyText}><YText kind="title" center>{copy.friends.emptyTitle}</YText><YText center color={colors.soft}>{copy.friends.emptyText}</YText></View>
      <Button label={copy.friends.add} onPress={() => setInviting(true)} style={styles.wide} />
    </View> : <>
      <View style={styles.grid}>{sorted.map((person) => { const name = displayName(person.name); const until = freeUntil(person) ? copy.time.until(clock(freeUntil(person))) : ''; return <Pressable key={person.id} accessibilityRole="button" accessibilityLabel={until ? `${name}, ${copy.friends.free} ${until}` : name} onPress={() => { tap(); setOpenPerson(person); }} style={({ pressed }) => [styles.person, pressed && styles.pressed]}><Face person={person} size={92} free={Boolean(until)} /><YText kind="strong" center numberOfLines={1} style={styles.name}>{name}</YText>{until ? <YText kind="small" center>{until}</YText> : null}</Pressable>; })}</View>
      <View style={styles.groups}><YText kind="title">{copy.friends.groups}</YText><Panel>
        {circles.map((circle, index) => { const members = people.filter((person) => circle.memberIds.includes(person.id)); return <Row key={circle.id} first={!index} title={circle.name} detail={members.length ? copy.group.people(members.length) : copy.group.empty} before={members.length ? <PageColors value={{ ...colors, page: colors.field }}><Faces people={members} size={42} /></PageColors> : undefined} onPress={() => setOpenGroup(circle)} />; })}
        <Row first={!circles.length} title={copy.group.create} onPress={() => setOpenGroup({ id: '', name: '', memberIds: [] })} />
      </Panel></View>
    </>}
  </Page>
  <Sheets open={inviting}>{() => <InviteSheet onClose={() => setInviting(false)} />}</Sheets>
  <Sheets open={openPerson}>{(person) => <PersonSheet person={person} onClose={() => setOpenPerson(null)} />}</Sheets>
  <Sheets open={openGroup}>{(circle) => <GroupSheet circle={circle} onClose={() => setOpenGroup(null)} />}</Sheets></>;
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
    {requests.isError ? <><ErrorText>{copy.friends.requestsFailed}</ErrorText><Button kind="quiet" label={copy.again} onPress={() => void requests.refetch()} /></> : null}
    {open.map((request) => { const name = displayName(request.person.name); const incoming = request.direction === 'incoming'; return <Panel key={request.id} style={styles.request}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${name} ${incoming ? copy.friends.wants : copy.friends.sent}`} onPress={() => { tap(); onOpen(request.person); }} style={styles.requestPerson}><Face person={request.person} size={56} /><View style={styles.requestText}><YText kind="strong">{name}</YText><YText kind="small">{incoming ? copy.friends.wants : copy.friends.sent}</YText></View></Pressable>
      {incoming ? <ButtonPair>{[<Button key="yes" small label={copy.friends.accept} onPress={() => void answer(request, () => respondToFriendRequest(request.id, 'accepted'))} />, <Button key="no" small kind="quiet" label={copy.friends.decline} onPress={() => void answer(request, () => respondToFriendRequest(request.id, 'declined'))} />]}</ButtonPair>
      : <Button small kind="quiet" label={copy.friends.withdraw} accessibilityLabel={`${copy.friends.withdraw}: ${name}`} onPress={() => void answer(request, () => removeFriend(request.person.id))} />}
    </Panel>; })}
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
  return <Sheet onClose={onClose} footer={asking ? <View style={styles.footer}><YText center>{copy.group.removeQuestion}</YText><ButtonPair>{[<Button key="yes" label={copy.group.removeConfirm} disabled={busy} onPress={() => void run(() => deleteCircle(circle.id))} />, <Button key="no" kind="quiet" label={copy.group.keep} disabled={busy} onPress={() => setAsking(false)} />]}</ButtonPair></View> : <View style={styles.footer}>
    <Button label={busy ? copy.busy : copy.group.save} disabled={busy || !name.trim()} onPress={() => void run(() => saveCircle({ id: circle.id, name: name.trim(), memberIds }))} />
    {circle.id ? <Button kind="plain" label={copy.group.remove} disabled={busy} onPress={() => setAsking(true)} /> : null}
  </View>}>
    <YText kind="title">{circle.id ? copy.group.edit : copy.group.create}</YText>
    <View style={styles.footer}><Field accessibilityLabel={copy.group.name} value={name} onChangeText={setName} maxLength={60} placeholder={copy.group.name} /><YText kind="small">{copy.group.hint}</YText></View>
    <PeoplePicker people={people} selected={memberIds} onChange={setMemberIds} />
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </Sheet>;
}

const styles = StyleSheet.create({
  empty: { gap: spacing.xl, alignItems: 'center' }, emptyText: { gap: spacing.sm }, wide: { alignSelf: 'stretch' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.xl, marginHorizontal: -spacing.sm }, person: { width: '33.33%', alignItems: 'center', paddingHorizontal: spacing.xs }, pressed: { transform: [{ scale: 0.95 }] }, name: { marginTop: spacing.sm, width: '100%' },
  groups: { gap: spacing.md, marginTop: spacing.sm },
  requests: { gap: spacing.md }, request: { gap: spacing.md, padding: spacing.lg + 2 }, requestPerson: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg }, requestText: { flex: 1 },
  footer: { gap: spacing.md },
});
