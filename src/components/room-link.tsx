import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Button, ButtonPair, ErrorText, YText } from '@/components/ui';
import { roomLinkUrl } from '@/config/links';
import { copy } from '@/design/copy';
import { spacing, useColors } from '@/design/tokens';
import { queryClient } from '@/lib/query/client';
import { createRoomLink, deleteRoomLink, fetchRoomLink } from '@/lib/supabase/repositories';
import { shareText } from '@/utils/share';

/** Creates the link if there is none yet and opens the share menu. Returns what to tell the person, if anything. */
export async function shareRoomLink(roomId: string) {
  const token = await fetchRoomLink(roomId) ?? await createRoomLink(roomId);
  queryClient.setQueryData(['room-link', roomId], token);
  const result = await shareText(`${copy.room.linkMessage} ${roomLinkUrl(token)}`);
  return result === 'copied' ? copy.friends.copied : result === 'failed' ? `${copy.friends.copyFailed} ${roomLinkUrl(token)}` : '';
}

/** Only for the creator: send the link to friends without the app, or turn it off. */
export function RoomLink({ roomId }: { roomId: string }) {
  const colors = useColors();
  const link = useQuery({ queryKey: ['room-link', roomId], queryFn: () => fetchRoomLink(roomId) });
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [notice, setNotice] = useState('');
  const [failed, setFailed] = useState(false);
  const run = async (action: () => Promise<string>) => {
    setBusy(true); setFailed(false); setNotice('');
    try { setNotice(await action()); } catch { setFailed(true); } finally { setBusy(false); }
  };
  const turnOff = () => run(async () => { await deleteRoomLink(roomId); queryClient.setQueryData(['room-link', roomId], null); setAsking(false); return copy.room.linkIsOff; });

  return <>
    <View style={styles.text}><YText kind="title" center>{copy.room.link}</YText><YText center color={colors.soft}>{asking ? copy.room.linkOffQuestion : copy.room.linkText}</YText></View>
    {asking ? <ButtonPair>{[<Button key="yes" label={busy ? copy.busy : copy.room.linkOffConfirm} disabled={busy} onPress={() => void turnOff()} />, <Button key="no" kind="outline" label={copy.group.keep} disabled={busy} onPress={() => setAsking(false)} />]}</ButtonPair>
    : <View style={styles.text}><Button label={busy ? copy.busy : copy.room.link} disabled={busy} onPress={() => void run(() => shareRoomLink(roomId))} />{link.data ? <Button kind="plain" label={copy.room.linkOff} disabled={busy} onPress={() => setAsking(true)} /> : null}</View>}
    {notice ? <YText selectable center accessibilityLiveRegion="polite" kind="heading" color={colors.blueText}>{notice}</YText> : null}
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
  </>;
}

const styles = StyleSheet.create({ text: { gap: spacing.sm } });
