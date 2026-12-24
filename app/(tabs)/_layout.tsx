import React from 'react';
import { Tabs, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Face } from '@/components/figure';
import { Icon } from '@/components/icons';
import { tap, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { fixed, useColors } from '@/design/tokens';
import { useDemo } from '@/stores/demo-store';

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

export default function TabLayout() {
  return <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
    <Tabs.Screen name="index" /><Tabs.Screen name="friends" /><Tabs.Screen name="plans" /><Tabs.Screen name="you" />
  </Tabs>;
}

function TabBar({ state, navigation }: TabBarProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { me } = useDemo();
  const active = state.routes[state.index].name;
  const tab = (name: string, label: string, icon: React.ReactNode) => <Pressable accessibilityRole="tab" accessibilityLabel={label} aria-selected={active === name} onPress={() => { tap(); navigation.navigate(name); }} style={styles.tab}>
    {icon}<YText kind="tab" maxFontSizeMultiplier={1.4} numberOfLines={1} color={active === name ? colors.blueText : colors.soft}>{label}</YText>
  </Pressable>;
  const tint = (name: string, color: string, second = color) => active === name ? { color, second } : { color: colors.icon, second: colors.iconSecond };
  return <View accessibilityRole="tablist" style={[styles.bar, { backgroundColor: colors.page, borderTopColor: colors.line, paddingBottom: Math.max(16, insets.bottom) }]}>
    {tab('index', copy.tabs.home, <Icon name="home" size={30} {...tint('index', fixed.sun)} />)}
    {tab('friends', copy.tabs.friends, <Icon name="friends" size={30} {...tint('friends', colors.blue, fixed.coral)} />)}
    <Pressable accessibilityRole="button" accessibilityLabel={copy.tabs.create} onPress={() => { tap(); router.push('/new'); }} style={({ pressed }) => [styles.plus, { backgroundColor: colors.blue }, pressed ? styles.plusPressed : { boxShadow: `0px 4px 0px ${colors.blueEdge}` }]}><Icon name="plus" size={30} color={fixed.white} /></Pressable>
    {tab('plans', copy.tabs.plans, <Icon name="plans" size={30} {...tint('plans', fixed.treeGreen, fixed.treeGreenDark)} />)}
    {tab('you', copy.tabs.you, <Face person={me} size={27} />)}
  </View>;
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', borderTopWidth: 1, paddingTop: 8, paddingHorizontal: 6 },
  tab: { flex: 1, maxWidth: 96, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 3 },
  plus: { width: 60, height: 52, borderRadius: 19, marginBottom: 4, alignItems: 'center', justifyContent: 'center' }, plusPressed: { transform: [{ translateY: 4 }] },
});
