import React, { useEffect, useState } from 'react';
import { AppState, Linking, StyleSheet, Switch, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Sheet } from '@/components/sheet';
import { Button, ButtonPair, ErrorText, Panel, tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { fixed, freeColor, spacing, useColors } from '@/design/tokens';
import { connectDevice, declinePush, getPushStatus, mayOfferPush } from '@/lib/notifications/device';
import { queryClient } from '@/lib/query/client';
import { fetchNotificationSettings, saveNotificationSettings } from '@/lib/backend/repositories';
import { NotificationSettings } from '@/types';

/** Asks again when the app comes back, because the answer may have changed in the phone's settings. */
export function usePushStatus(enabled: boolean) {
  const status = useQuery({ queryKey: ['push-status'], queryFn: getPushStatus, enabled });
  const { refetch } = status;
  useEffect(() => {
    if (!enabled) return;
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') void refetch(); });
    return () => subscription.remove();
  }, [enabled, refetch]);
  return status.data ?? 'unavailable';
}

export function NotificationsSheet({ onClose }: { onClose: () => void }) {
  const status = usePushStatus(true);
  const settings = useQuery({ queryKey: ['notification-settings'], queryFn: fetchNotificationSettings, enabled: status === 'on' });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const turnOn = async () => {
    setBusy(true); setFailed(false);
    try { queryClient.setQueryData(['push-status'], await connectDevice(true)); } catch { setFailed(true); }
    setBusy(false);
  };
  const change = async (next: NotificationSettings) => {
    const before = settings.data;
    setFailed(false);
    queryClient.setQueryData(['notification-settings'], next);
    try { await saveNotificationSettings(next); } catch { queryClient.setQueryData(['notification-settings'], before); setFailed(true); }
  };
  const footer = status === 'ask' ? <Button label={busy ? copy.busy : copy.push.turnOn} disabled={busy} onPress={() => void turnOn()} />
    : status === 'off' ? <Button label={copy.push.openSettings} onPress={() => void Linking.openSettings()} /> : undefined;
  return <Sheet onClose={onClose} footer={footer}>
    <YText kind="title">{copy.push.title}</YText>
    {status === 'on' ? settings.data ? <View>{(['plans', 'free', 'reminders'] as const).map((key, index) => <SettingRow key={key} first={!index} title={copy.push[key][0]} detail={copy.push[key][1]} value={settings.data[key]} onChange={(value) => void change({ ...settings.data, [key]: value })} />)}</View> : settings.isError ? <Button kind="quiet" label={copy.again} onPress={() => void settings.refetch()} /> : null
    : <YText>{status === 'off' ? copy.push.offText : copy.push.askText}</YText>}
    <ErrorText>{failed || settings.isError ? copy.failed : ''}</ErrorText>
  </Sheet>;
}

/** Asks once, at a good moment. Shows nothing when somebody answered before, or where there are no notifications. */
export function PushOffer({ text }: { text: string }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => { void mayOfferPush().then(setAsking).catch(() => undefined); }, []);
  const answer = (yes: boolean) => { setAsking(false); void (yes ? connectDevice(true) : declinePush()).catch(() => undefined); };
  if (!asking) return null;
  return <Panel style={styles.offer}><YText kind="strong" center>{text}</YText><ButtonPair>{[<Button key="yes" label={copy.push.yes} onPress={() => answer(true)} />, <Button key="no" kind="quiet" label={copy.push.no} onPress={() => answer(false)} />]}</ButtonPair></Panel>;
}

function SettingRow({ title, detail, value, first, onChange }: { title: string; detail: string; value: boolean; first: boolean; onChange: (value: boolean) => void }) {
  const colors = useColors();
  return <View style={[styles.row, !first && { borderTopWidth: 1, borderTopColor: colors.line }]}>
    <View style={styles.text}><YText kind="strong">{title}</YText><YText kind="small">{detail}</YText></View>
    <Switch accessibilityLabel={title} value={value} onValueChange={(next) => { tap(); onChange(next); }} trackColor={{ false: colors.line, true: freeColor }} thumbColor={fixed.white} ios_backgroundColor={colors.line} />
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.lg }, text: { flex: 1 }, offer: { padding: spacing.lg, gap: spacing.lg },
});
