import React from 'react';
import { Tabs, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/icons';
import { tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { fixed, maxWidth, radius, spacing, useColors, useDark } from '@/design/tokens';

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

export default function TabLayout() {
  return <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}><Tabs.Screen name="index" /><Tabs.Screen name="friends" /></Tabs>;
}

/** Floats above the page: the two main pages on the left, a new meetup on the right. */
function TabBar({ state, navigation }: TabBarProps) {
  const colors = useColors();
  const dark = useDark();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const active = state.routes[state.index].name;
  const tab = (name: string, label: string) => <Pressable accessibilityRole="tab" accessibilityLabel={label} aria-selected={active === name} onPress={() => { tap(); navigation.navigate(name); }} style={[styles.tab, active === name && { backgroundColor: colors.quiet }]}><YText kind="label" maxFontSizeMultiplier={1.4} color={active === name ? colors.text : colors.soft}>{label}</YText></Pressable>;
  return <View pointerEvents="box-none" style={[styles.bar, { bottom: Math.max(insets.bottom, spacing.lg) + spacing.xs }]}>
    <View accessibilityRole="tablist" style={[styles.tabs, { backgroundColor: dark ? colors.field : colors.page, borderColor: colors.line }]}>{tab('index', copy.tabs.home)}{tab('friends', copy.tabs.friends)}</View>
    <Pressable accessibilityRole="button" accessibilityLabel={copy.tabs.create} onPress={() => { tap(); router.push('/new'); }} style={({ pressed }) => [styles.plus, { backgroundColor: colors.main }, pressed && styles.pressed]}><Icon name="plus" size={30} color={colors.onMain} /></Pressable>
  </View>;
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, width: '100%', maxWidth, marginHorizontal: 'auto', paddingHorizontal: spacing.xl, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tabs: { flexDirection: 'row', borderRadius: radius.round, borderWidth: 1, padding: 5, boxShadow: fixed.shadow },
  tab: { minHeight: 52, minWidth: 92, paddingHorizontal: spacing.lg, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center' },
  plus: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', boxShadow: fixed.shadow }, pressed: { transform: [{ scale: 0.92 }] },
});
