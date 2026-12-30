import React, { useState } from 'react';
import { Tabs } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/icons';
import { spring, useGoTo } from '@/components/motion';
import { tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { fixed, maxWidth, newColor, radius, spacing, useColors, useDark } from '@/design/tokens';

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

export default function TabLayout() {
  return <Tabs screenOptions={{ headerShown: false, animation: useReducedMotion() ? 'none' : 'shift' }} tabBar={(props) => <TabBar {...props} />}><Tabs.Screen name="index" /><Tabs.Screen name="friends" /></Tabs>;
}

/** Floats above the page: the two main pages on the left, a new meetup on the right. */
function TabBar({ state, navigation }: TabBarProps) {
  const colors = useColors();
  const dark = useDark();
  const insets = useSafeAreaInsets();
  const goTo = useGoTo();
  const still = useReducedMotion();
  /** Where each name stands, for the pill that glides between them. */
  const [places, setPlaces] = useState<Record<string, { x: number; width: number }>>({});
  const active = state.routes[state.index].name;
  const place = places[active];
  const tab = (name: string, label: string) => <Pressable accessibilityRole="tab" accessibilityLabel={label} aria-selected={active === name} onLayout={(event) => { const { x, width } = event.nativeEvent.layout; setPlaces((all) => ({ ...all, [name]: { x, width } })); }} onPress={() => { tap(); navigation.navigate(name); }} style={styles.tab}><YText kind="label" maxFontSizeMultiplier={1.4} color={active === name ? colors.text : colors.soft}>{label}</YText></Pressable>;
  return <View pointerEvents="box-none" style={[styles.bar, { bottom: Math.max(insets.bottom, spacing.lg) + spacing.xs }]}>
    <View accessibilityRole="tablist" style={[styles.tabs, { backgroundColor: dark ? colors.field : colors.page, borderColor: colors.line }]}>{place ? <Animated.View style={[styles.pill, { backgroundColor: colors.quiet, width: place.width, transform: [{ translateX: place.x }], transitionProperty: ['transform', 'width'], transitionDuration: still ? '0ms' : '420ms', transitionTimingFunction: spring }]} /> : null}{tab('index', copy.tabs.home)}{tab('friends', copy.tabs.friends)}</View>
    <Pressable accessibilityRole="button" accessibilityLabel={copy.tabs.create} onPress={() => { tap(); goTo(newColor, '/new'); }} style={({ pressed }) => [styles.plus, { backgroundColor: colors.main }, pressed && styles.pressed]}><Icon name="plus" size={30} color={colors.onMain} /></Pressable>
  </View>;
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, width: '100%', maxWidth, marginHorizontal: 'auto', paddingHorizontal: spacing.xl, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tabs: { flexDirection: 'row', borderRadius: radius.round, borderWidth: 1, padding: 5, boxShadow: fixed.shadow },
  tab: { minHeight: 52, minWidth: 92, paddingHorizontal: spacing.lg, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center' },
  pill: { position: 'absolute', left: 0, top: 5, bottom: 5, borderRadius: radius.round },
  plus: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', boxShadow: fixed.shadow }, pressed: { transform: [{ scale: 0.92 }] },
});
