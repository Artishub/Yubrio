import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { RoomMomentCard, SectionTitle, YText } from '@/components/ui';
import { HomePulse } from '@/components/home-pulse';
import { AvailabilitySheet } from '@/components/sheets';
import { colors, spacing, type } from '@/design/tokens';
import { useDemo } from '@/stores/demo-store';
import { copy } from '@/design/copy';
import { subscribeToHome } from '@/lib/supabase/realtime';
import { queryClient } from '@/lib/query/client';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatRemainingDuration } from '@/lib/validation/rules';

export default function HomeScreen() {
  const router = useRouter();
  const { me, people, circles, rooms, availability, remoteActive, remoteLoading, remoteError, retryHome, joinedRoom, publishAvailability } = useDemo();
  const currentUser = me;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [freeOpen, setFreeOpen] = useState(false);
  const [actionError, setActionError] = useState('');
  const [roomIndex, setRoomIndex] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(timer); }, []);
  const liveAvailability = useMemo(() => availability.filter((item) => !item.expiresAt || item.expiresAt > now).map((item) => ({ ...item, expiresIn: item.expiresAt ? formatRemainingDuration(item.expiresAt, now) : item.expiresIn })), [availability, now]);
  const visibleAvailability = useMemo(() => liveAvailability.filter((item) => item.personId !== me.id), [liveAvailability, me.id]);
  const roomCardWidth = Math.min(Math.max(width - spacing.xl * 2, 280), 380);
  const openRoom = (roomId: string) => router.push({ pathname: '/room/[id]', params: { id: roomId } });
  const joinRoomFromHome = async (roomId: string) => {
    setActionError('');
    try {
      await joinedRoom(roomId);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Couldn’t join that room. Try again.');
    }
  };
  const refreshHome = async () => {
    if (!remoteActive || refreshing) return;
    setRefreshing(true);
    try {
      await queryClient.refetchQueries({ queryKey: ['home', me.id] });
    } finally {
      setRefreshing(false);
    }
  };
  useEffect(() => {
    if (!remoteActive) return;
    return subscribeToHome(me.id, () => { void queryClient.invalidateQueries({ queryKey: ['home'] }); });
  }, [me.id, remoteActive]);

  return <View style={styles.root}><ScrollView showsVerticalScrollIndicator={false} refreshControl={remoteActive ? <RefreshControl refreshing={refreshing} onRefresh={() => void refreshHome()} tintColor={colors.brand} colors={[colors.brand]} progressBackgroundColor={colors.surface} /> : undefined} contentContainerStyle={[styles.content, { paddingTop: Math.max(32, insets.top + 12), paddingBottom: insets.bottom + 110 }]}> 
    <YText style={[type.title, styles.headline]}>{copy.home.headline}</YText>
    <HomePulse isFree={liveAvailability.some((item) => item.personId === me.id)} friends={visibleAvailability.map((item) => { const person = people.find((p) => p.id === item.personId); return person ? { person, expiresIn: item.expiresIn, note: item.note, availabilityId: item.id } : null; }).filter(Boolean) as { person: typeof me; expiresIn: string; note: string; availabilityId: string }[]} onFree={() => setFreeOpen(true)} onSuggest={(friend) => router.navigate({ pathname: '/(tabs)/create', params: { with: friend.person.id } })} />
    {remoteLoading && <View accessibilityRole="progressbar" style={styles.status}><ActivityIndicator size="small" color={colors.brand} /><YText style={styles.statusText}>Loading your people…</YText></View>}{remoteError && <Pressable accessibilityRole="button" accessibilityLabel="Retry loading your people" onPress={retryHome} style={styles.errorStatus}><Ionicons name="cloud-offline-outline" size={18} color={colors.error} /><YText style={styles.errorStatusText}>Couldn’t load your people. Tap to retry.</YText></Pressable>}{actionError ? <Pressable accessibilityRole="button" accessibilityLabel="Dismiss error" onPress={() => setActionError('')} style={styles.errorStatus}><Ionicons name="warning-outline" size={18} color={colors.error} /><YText style={styles.errorStatusText}>{actionError}</YText></Pressable> : null}
    <View style={styles.sectionHeader}><SectionTitle>{copy.home.rooms}</SectionTitle>{rooms.length ? <YText style={styles.swipeHint}>{roomIndex + 1} / {rooms.length}</YText> : null}</View>{remoteLoading ? <View style={styles.roomLoading}><View style={styles.loadingMark}><ActivityIndicator size="small" color={colors.brand} /></View><View style={styles.loadingCopy}><YText style={styles.loadingTitle}>Looking for something to happen…</YText><YText style={styles.loadingText}>Your people will show up here.</YText></View></View> : rooms.length ? <><ScrollView horizontal pagingEnabled snapToInterval={roomCardWidth + spacing.md} decelerationRate="fast" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.roomDeck} onMomentumScrollEnd={(event) => setRoomIndex(Math.round(event.nativeEvent.contentOffset.x / (roomCardWidth + spacing.md)))}>{rooms.map((room) => { const roomPeopleIds = room.joined && !room.people.includes(me.id) ? [me.id, ...room.people] : room.people; return <View key={room.id} style={{ width: roomCardWidth }}><RoomMomentCard room={room} people={roomPeopleIds.map((id) => [...people, ...(room.participantDetails ?? [])].find((person) => person.id === id)).filter(Boolean) as typeof people} onOpen={() => { if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); openRoom(room.id); }} onYeb={!room.joined ? () => { void joinRoomFromHome(room.id); } : undefined} /></View>; })}</ScrollView><View accessibilityLabel={`Room ${roomIndex + 1} of ${rooms.length}`} style={styles.deckDots}>{rooms.map((room, index) => <View key={room.id} style={[styles.deckDot, index === roomIndex && styles.deckDotActive]} />)}</View></> : <View style={styles.empty}><YText style={styles.emptyTitle}>{copy.home.quietTitle}</YText><YText style={styles.emptyCopy}>{copy.home.quietCopy}</YText></View>}
  </ScrollView>{freeOpen && <AvailabilitySheet visible onClose={() => setFreeOpen(false)} excludePersonId={currentUser.id} people={people} circles={circles} onPublish={(duration, note, audience, audienceIds) => publishAvailability({ id: `free-${Date.now()}`, personId: currentUser.id, expiresIn: formatAvailabilityDuration(duration), note, audience, audienceIds })} />}</View>;
}

function formatAvailabilityDuration(duration: string) { return duration === 'Today' ? 'until tonight' : `${duration} left`; }
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingTop: 64, paddingHorizontal: spacing.xl, paddingBottom: 125 },
  headline: { marginBottom: spacing.lg },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing.lg, marginBottom: spacing.md },
  swipeHint: { color: colors.muted, fontSize: 10, fontWeight: '900', letterSpacing: 1.3 },
  roomDeck: { gap: spacing.md, paddingBottom: spacing.sm },
  deckDots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 8, marginBottom: spacing.xxxl },
  deckDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.line },
  deckDotActive: { width: 18, backgroundColor: colors.brand },
  empty: { padding: spacing.xl, backgroundColor: colors.surface, borderRadius: 22 },
  roomLoading: { minHeight: 112, flexDirection: 'row', alignItems: 'center', gap: 12, padding: spacing.lg, backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.glassBorder },
  loadingMark: { width: 38, height: 38, borderRadius: 13, backgroundColor: colors.surfaceStrong, alignItems: 'center', justifyContent: 'center' },
  loadingCopy: { flex: 1 },
  loadingTitle: { fontSize: 14, fontWeight: '800' },
  loadingText: { color: colors.muted, fontSize: 12, fontWeight: '600', marginTop: 3 },
  emptyTitle: { fontSize: 20, fontWeight: '800' },
  emptyCopy: { color: colors.muted, marginTop: 4, fontSize: 15, fontWeight: '600' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: spacing.lg },
  statusText: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  errorStatus: { minHeight: 44, borderRadius: 14, backgroundColor: 'rgba(200, 86, 79, 0.12)', flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, marginBottom: spacing.lg },
  errorStatusText: { flex: 1, color: colors.error, fontSize: 13, lineHeight: 18, fontWeight: '700' },
});
