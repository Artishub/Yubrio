import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Linking from 'expo-linking';
import { useQuery } from '@tanstack/react-query';
import QRCode from 'react-native-qrcode-svg';
import { OtterPair } from '@/components/otter';
import { Sheet } from '@/components/sheet';
import { Button, ErrorText, Loading, YText } from '@/components/ui';
import { friendInviteUrl } from '@/config/links';
import { copy } from '@/design/copy';
import { fixed, spacing, useColors } from '@/design/tokens';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { getOrCreateFriendLink } from '@/lib/supabase/repositories';
import { useDemo } from '@/stores/demo-store';
import { shareText } from '@/utils/share';

/** Add friends: send your link, show it as a code, or scan someone else's. */
export function InviteSheet({ onClose }: { onClose: () => void }) {
  const colors = useColors();
  const { me } = useDemo();
  const [view, setView] = useState<'start' | 'code' | 'scan'>('start');
  const [notice, setNotice] = useState('');
  const link = useQuery({ queryKey: ['friend-link', me.id], queryFn: getOrCreateFriendLink, enabled: isSupabaseConfigured, staleTime: 60 * 60 * 1000 });
  const handle = isSupabaseConfigured ? link.data : me.id;
  const url = handle ? friendInviteUrl(handle) : '';
  const send = async () => {
    const result = await shareText(`${copy.friends.linkMessage} ${url}`);
    setNotice(result === 'copied' ? copy.friends.copied : result === 'failed' ? `${copy.friends.copyFailed} ${url}` : '');
  };

  if (view === 'scan') return <Sheet onClose={onClose} footer={<Button kind="plain" label={copy.back} onPress={() => setView('start')} />}><Scanner onClose={onClose} /></Sheet>;
  if (view === 'code') return <Sheet onClose={onClose} footer={<Button kind="plain" label={copy.back} onPress={() => setView('start')} />}>
    <View style={styles.text}><YText kind="title" center>{copy.friends.codeTitle}</YText><YText center color={colors.soft}>{copy.friends.codeText}</YText></View>
    <View accessible accessibilityRole="image" accessibilityLabel={copy.friends.codeLabel} style={styles.code}><QRCode value={url} size={212} color="#000000" backgroundColor={fixed.white} quietZone={16} ecl="M" /></View>
  </Sheet>;
  return <Sheet onClose={onClose} footer={link.isError ? <Button label={copy.again} onPress={() => void link.refetch()} /> : !url ? <Loading /> : <View style={styles.buttons}>
    <Button label={copy.friends.sendLink} onPress={() => void send()} />
    <Button kind="outline" label={copy.friends.showCode} onPress={() => setView('code')} />
    <Button kind="plain" label={copy.friends.scanCode} onPress={() => setView('scan')} />
  </View>}>
    <OtterPair size={104} />
    <View style={styles.text}><YText kind="title" center>{copy.friends.inviteTitle}</YText><YText center color={colors.soft}>{copy.friends.inviteText}</YText></View>
    <ErrorText>{link.isError ? copy.friends.linkFailed : ''}</ErrorText>
    {notice ? <YText selectable center accessibilityLiveRegion="polite" kind="heading" color={colors.blueText}>{notice}</YText> : null}
  </Sheet>;
}

function Scanner({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const colors = useColors();
  const [permission, requestPermission] = useCameraPermissions();
  const [wrong, setWrong] = useState(false);
  const scanned = (data: string) => {
    const match = /(?:^|\/)add\/([^/?#]+)/.exec(Linking.parse(data).path ?? data);
    if (!match) { setWrong(true); return; }
    onClose();
    router.push({ pathname: '/add/[handle]', params: { handle: decodeURIComponent(match[1]) } });
  };
  const onWeb = Platform.OS === 'web';
  return <>
    <View style={styles.text}><YText kind="title" center>{copy.friends.scanTitle}</YText><YText center color={colors.soft}>{onWeb ? copy.friends.scanOnWeb : permission?.granted === false ? copy.friends.cameraNeeded : copy.friends.scanText}</YText></View>
    {onWeb ? null : !permission ? <Loading /> : permission.granted ? <CameraView style={styles.camera} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={({ data }) => scanned(data)} /> : <Button label={copy.friends.allowCamera} onPress={() => void requestPermission()} />}
    <ErrorText>{wrong ? copy.friends.wrongCode : ''}</ErrorText>
  </>;
}

const styles = StyleSheet.create({
  text: { gap: spacing.sm }, buttons: { gap: spacing.md },
  code: { alignSelf: 'center', borderRadius: 24, overflow: 'hidden' },
  camera: { width: '100%', aspectRatio: 1, borderRadius: 24, overflow: 'hidden' },
});
