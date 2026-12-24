import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Otter } from '@/components/otter';
import { PlanCard } from '@/components/plan-card';
import { Button, ErrorText, Loading, Page, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { spacing, useColors } from '@/design/tokens';
import { useDemo } from '@/stores/demo-store';

export default function PlansScreen() {
  const router = useRouter();
  const colors = useColors();
  const { rooms, dismissed, remoteLoading, remoteError, retryHome } = useDemo();
  const maybe = rooms.filter((room) => !room.joined && dismissed.includes(room.id));
  const planned = rooms.filter((room) => !maybe.includes(room));
  return <Page title={copy.plans.title}>
    {remoteLoading ? <Loading /> : remoteError ? <><ErrorText>{copy.home.offline}</ErrorText><Button label={copy.again} onPress={() => void retryHome()} /></> : null}
    {planned.length ? <View style={styles.list}>{planned.map((room) => <PlanCard key={room.id} room={room} open={!room.joined} />)}</View> : remoteLoading || remoteError ? null : <View style={styles.empty}><Otter pose="think" size={170} /><YText center color={colors.soft}>{copy.plans.empty}</YText><View style={styles.button}><Button label={copy.plans.create} onPress={() => router.push('/new')} /></View></View>}
    {maybe.length ? <View style={styles.list}><YText kind="heading">{copy.plans.maybe}</YText>{maybe.map((room) => <PlanCard key={room.id} room={room} open />)}</View> : null}
  </Page>;
}

const styles = StyleSheet.create({ list: { gap: spacing.lg }, empty: { alignItems: 'center', gap: spacing.lg, paddingTop: spacing.xl }, button: { alignSelf: 'stretch' } });
