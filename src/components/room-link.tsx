import React, { useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { ActionButton, PersonRow, YText } from '@/components/ui';
import { roomLinkUrl } from '@/config/links';
import { copy } from '@/design/copy';
import { colors, radius, spacing } from '@/design/tokens';
import { queryClient } from '@/lib/query/client';
import { createRoomLink, deleteRoomLink, fetchRoomLink, removeRoomGuest } from '@/lib/supabase/repositories';
import { Guest } from '@/types';

/** Only for the creator: send the link to friends without the app, or turn it off. */
export function RoomLink({ roomId }: { roomId: string }) {
  const link = useQuery({ queryKey: ['room-link', roomId], queryFn: () => fetchRoomLink(roomId) });
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [notice, setNotice] = useState('');
  const [failed, setFailed] = useState(false);
  const url = link.data ? roomLinkUrl(link.data) : '';

  const change = async (action: () => Promise<void>) => {
    setBusy(true); setFailed(false); setNotice('');
    try { await action(); } catch { setFailed(true); } finally { setBusy(false); }
  };
  const send = () => change(async () => {
    const token = link.data ?? await fetchRoomLink(roomId) ?? await createRoomLink(roomId);
    queryClient.setQueryData(['room-link', roomId], token);
    await share(roomLinkUrl(token));
  });
  const share = async (address: string) => {
    const message = `${copy.link.message} ${address}`;
    if (Platform.OS !== 'web') { await Share.share({ message }); return; }
    // The address stays visible below, so a browser that allows neither is not a dead end.
    if (navigator.share) await navigator.share({ text: message }).catch(() => undefined);
    else await navigator.clipboard.writeText(message).then(() => setNotice(copy.link.copied), () => undefined);
  };
  const turnOff = () => change(async () => {
    await deleteRoomLink(roomId);
    queryClient.setQueryData(['room-link', roomId], null);
    setAsking(false);
    setNotice(copy.link.turnedOff);
  });

  return <View style={styles.card}>
    <YText style={styles.title}>{copy.link.title}</YText>
    <YText style={styles.hint}>{copy.link.hint}</YText>
    <ActionButton label={busy ? copy.link.sending : copy.link.send} icon="share-outline" disabled={busy} onPress={() => void send()} style={styles.send} />
    {url ? <YText selectable style={styles.hint}>{url}</YText> : null}
    {notice ? <YText accessibilityLiveRegion="polite" style={styles.notice}>{notice}</YText> : null}
    {failed ? <YText accessibilityRole="alert" style={styles.error}>{copy.link.error}</YText> : null}
    {url && !asking ? <TextButton label={copy.link.turnOff} onPress={() => setAsking(true)} /> : null}
    {url && asking ? <><YText style={styles.question}>{copy.link.turnOffQuestion}</YText><View style={styles.choices}><TextButton label={copy.link.turnOffConfirm} onPress={() => void turnOff()} disabled={busy} danger /><TextButton label={copy.link.keep} onPress={() => setAsking(false)} disabled={busy} /></View></> : null}
  </View>;
}

/** People who answered through the link. The creator can remove them; the first tap asks, the second removes. */
export function GuestRows({ roomId, guests, canRemove }: { roomId: string; guests: Guest[]; canRemove: boolean }) {
  const [asking, setAsking] = useState('');
  const [failed, setFailed] = useState(false);
  const remove = async (id: string) => {
    if (asking !== id) { setAsking(id); return; }
    setFailed(false);
    try {
      await removeRoomGuest(id);
      await queryClient.invalidateQueries({ queryKey: ['room', roomId] });
      void queryClient.invalidateQueries({ queryKey: ['home'] });
    } catch { setFailed(true); } finally { setAsking(''); }
  };
  const order = ['in', 'later', 'no'];
  return <>
    {[...guests].sort((a, b) => order.indexOf(a.answer) - order.indexOf(b.answer)).map((guest) => <PersonRow
      key={guest.id}
      person={{ id: guest.id, name: guest.name, initials: [...guest.name][0].toUpperCase(), color: colors.muted }}
      detail={copy.link.answers[guest.answer]}
      action={canRemove ? <TextButton label={asking === guest.id ? copy.link.removeConfirm : copy.link.remove} accessibilityLabel={`${asking === guest.id ? copy.link.removeConfirm : copy.link.remove} ${guest.name}`} onPress={() => void remove(guest.id)} danger={asking === guest.id} /> : undefined}
    />)}
    {failed ? <YText accessibilityRole="alert" style={styles.error}>{copy.link.error}</YText> : null}
  </>;
}

function TextButton({ label, accessibilityLabel, onPress, disabled, danger }: { label: string; accessibilityLabel?: string; onPress: () => void; disabled?: boolean; danger?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} disabled={disabled} onPress={onPress} style={styles.textButton}><YText style={[styles.textButtonLabel, danger && { color: colors.coral }]}>{label}</YText></Pressable>;
}

const styles = StyleSheet.create({
  card: { marginTop: spacing.lg, padding: spacing.lg, borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.glassBorder },
  title: { fontSize: 17, fontWeight: '800' },
  hint: { color: colors.muted, fontSize: 14, lineHeight: 20, fontWeight: '600', marginTop: spacing.xs },
  send: { marginTop: spacing.md, marginBottom: spacing.xs },
  notice: { color: colors.brand, fontSize: 14, lineHeight: 20, fontWeight: '700', marginTop: spacing.sm },
  error: { color: colors.coral, fontSize: 14, lineHeight: 20, fontWeight: '700', marginTop: spacing.sm },
  question: { fontSize: 14, lineHeight: 20, fontWeight: '700', marginTop: spacing.md },
  choices: { flexDirection: 'row', gap: spacing.xl },
  textButton: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  textButtonLabel: { color: colors.ink, fontSize: 14, fontWeight: '800', textDecorationLine: 'underline' },
});
