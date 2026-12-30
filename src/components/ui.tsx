import React, { useCallback } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextProps, View, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '@/components/icons';
import { PageFill } from '@/components/motion';
import { copy } from '@/design/copy';
import { Colors, fixed, maxWidth, PageColors, radius, spacing, type, useColors } from '@/design/tokens';

export function tap() {
  if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

/** For the one moment that is worth more than a tap: the ring closes. */
export function success() {
  if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

const colorsInFront: { color: string }[] = [];
/** Browsers color their bars like the document behind the page. Without a colored page in front, it has the standard color (app/_layout.tsx). */
function BrowserColor({ color }: { color: string }) {
  useFocusEffect(useCallback(() => {
    const own = { color };
    const paint = () => document.documentElement.style.setProperty('--page', colorsInFront.at(-1)?.color ?? '');
    colorsInFront.push(own); paint();
    return () => { colorsInFront.splice(colorsInFront.indexOf(own), 1); paint(); };
  }, [color]));
  return null;
}

/** Gives a whole page or card its own colors. A page also sets the clock and battery at the top to a color that can be read, and in a browser the bars around it. */
export function Colored({ colors, page, children }: { colors: Colors; page?: boolean; children: React.ReactNode }) {
  return <PageColors value={colors}>{page ? <StatusBar style={colors.text === fixed.ink ? 'dark' : 'light'} /> : null}{page && Platform.OS === 'web' ? <BrowserColor color={colors.page} /> : null}{children}</PageColors>;
}

type YTextProps = TextProps & { kind?: keyof typeof type; color?: string; center?: boolean };
export function YText({ kind = 'body', color, center, style, ...props }: YTextProps) {
  const colors = useColors();
  return <Text {...(kind === 'title' || kind === 'hero' ? { accessibilityRole: 'header' as const } : {})} {...props} style={[type[kind], { color: color ?? (kind === 'small' ? colors.soft : colors.text) }, center && styles.center, style]} />;
}

/** Big text that shrinks for long words, so that none of them breaks in the middle. `letters` is what fits in one line. */
export function BigText({ children, letters, kind = 'hero', style, ...props }: Omit<YTextProps, 'children'> & { children: string; letters: number }) {
  const longest = Math.max(...children.split(/\s+/).map((word) => word.length));
  const scale = Math.max(0.5, Math.min(1, letters / longest));
  const { fontSize, lineHeight, letterSpacing } = type[kind] as typeof type.hero;
  return <YText kind={kind} maxFontSizeMultiplier={1.25} {...props} style={[{ fontSize: fontSize * scale, lineHeight: lineHeight * scale, letterSpacing: letterSpacing * scale }, style]}>{children}</YText>;
}

type ButtonProps = { label: string; onPress: () => void; kind?: 'main' | 'quiet' | 'plain'; small?: boolean; disabled?: boolean; accessibilityLabel?: string; style?: StyleProp<ViewStyle> };
export function Button({ label, onPress, kind = 'main', small, disabled, accessibilityLabel, style }: ButtonProps) {
  const colors = useColors();
  const look = { main: [colors.main, colors.onMain], quiet: [colors.quiet, colors.text], plain: ['transparent', colors.link] }[kind];
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled }} disabled={disabled} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [
    styles.button, small && styles.smallButton, kind === 'plain' && !small && styles.plainButton,
    { backgroundColor: disabled && kind !== 'plain' ? colors.quiet : look[0] }, pressed && styles.pressed, style,
  ]}><YText kind={small ? 'heading' : 'button'} center color={disabled ? colors.soft : look[1]}>{label}</YText></Pressable>;
}

/** Two answers next to each other, the likely one wider. */
export function ButtonPair({ children }: { children: [React.ReactNode, React.ReactNode] }) {
  return <View style={styles.pair}><View style={styles.wide}>{children[0]}</View><View style={styles.narrow}>{children[1]}</View></View>;
}

export function IconButton({ icon, label, onPress, filled }: { icon: IconName; label: string; onPress: () => void; filled?: boolean }) {
  const colors = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [styles.iconButton, filled && { backgroundColor: colors.quiet }, pressed && styles.pressed]}><Icon name={icon} size={25} color={colors.text} /></Pressable>;
}

/** The top of every page that opens on its own: what it is about on the left, close on the right. */
export function TopBar({ label, color, onClose }: { label?: string; color?: string; onClose?: () => void }) {
  return <View style={styles.topBar}><YText kind="label" color={color} numberOfLines={1} style={styles.flex}>{label}</YText>{onClose ? <IconButton icon="close" label={copy.close} onPress={onClose} /> : null}</View>;
}

/** A line that opens something: title, a quiet second line, arrow. */
export function Row({ title, detail, onPress, before, first }: { title: string; detail?: string; onPress: () => void; before?: React.ReactNode; first?: boolean }) {
  const colors = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={detail ? `${title}, ${detail}` : title} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [styles.row, !first && { borderTopWidth: 1, borderTopColor: colors.line }, pressed && styles.pressed]}>
    {before}
    <View style={styles.rowText}><YText kind="strong">{title}</YText>{detail ? <YText kind="small" numberOfLines={1}>{detail}</YText> : null}</View>
    <Icon name="forward" size={17} color={colors.soft} />
  </Pressable>;
}

/** A rounded area that holds rows or one short offer. */
export function Panel({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return <View style={[styles.panel, { backgroundColor: colors.field }, style]}>{children}</View>;
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const colors = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} aria-pressed={selected} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [styles.chip, { backgroundColor: selected ? colors.main : colors.quiet }, pressed && styles.pressed]}><YText kind="heading" color={selected ? colors.onMain : colors.text}>{label}</YText></Pressable>;
}

/** Scrolls sideways up to both edges of the page. */
export function Chips({ children }: { children: React.ReactNode }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.bleed} contentContainerStyle={styles.chips}>{children}</ScrollView>;
}

export function Field({ style, ...props }: TextInputProps) {
  const colors = useColors();
  return <TextInput placeholderTextColor={colors.text === fixed.ink ? fixed.placeholder : colors.soft} selectionColor={colors.main} {...props} style={[styles.field, type.body, styles.fieldText, { backgroundColor: colors.field, color: colors.text }, style]} />;
}

export function ErrorText({ children }: { children: string }) {
  const colors = useColors();
  return children ? <YText accessibilityRole="alert" kind="heading" center color={colors.redText}>{children}</YText> : null;
}

export function Loading() {
  const colors = useColors();
  return <ActivityIndicator accessibilityLabel={copy.busy} color={colors.text} style={styles.loading} />;
}

export function LoadingPage() {
  const colors = useColors();
  return <View style={[styles.loadingPage, { backgroundColor: colors.page }]}><Loading /></View>;
}

/** The two main pages: big title, content underneath, room for the bar at the bottom. */
export function Page({ title, action, refresh, children }: { title: string; action?: React.ReactNode; refresh?: React.ComponentProps<typeof ScrollView>['refreshControl']; children: React.ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return <ScrollView showsVerticalScrollIndicator={false} refreshControl={refresh} style={{ backgroundColor: colors.page }} contentContainerStyle={[styles.page, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + 116 }]}>
    <View style={styles.head}><YText kind="title" style={styles.flex}>{title}</YText>{action}</View>
    {children}
  </ScrollView>;
}

/** One question per page: question, answer, button. */
export function Question({ label, title, hint, onClose, footer, children }: { label?: string; title: string; hint?: string; onClose?: () => void; footer: React.ReactNode; children?: React.ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.flex, { paddingTop: insets.top }]}>
    <PageFill color={colors.page} />
    <TopBar label={label} onClose={onClose} />
    <ScrollView key={title} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.flex} contentContainerStyle={styles.questionContent}>
      <View style={styles.questionTitle}><BigText letters={13}>{title}</BigText>{hint ? <YText>{hint}</YText> : null}</View>
      {children}
    </ScrollView>
    <Footer>{footer}</Footer>
  </KeyboardAvoidingView>;
}

/** The buttons at the bottom of a page. */
export function Footer({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.sm }]}>{children}</View>;
}

export function refreshing(active: boolean, onRefresh: () => void, color: string) {
  return <RefreshControl refreshing={active} onRefresh={onRefresh} tintColor={color} colors={[color]} />;
}

const column = { width: '100%' as const, maxWidth, alignSelf: 'center' as const };
const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  button: { minHeight: 60, borderRadius: radius.round, paddingHorizontal: spacing.md, paddingVertical: spacing.md, alignItems: 'center', justifyContent: 'center' },
  smallButton: { minHeight: 44, paddingVertical: spacing.sm }, plainButton: { minHeight: 50 },
  pressed: { opacity: 0.75, transform: [{ scale: 0.97 }] },
  pair: { flexDirection: 'row', gap: spacing.sm }, wide: { flex: 1.1 }, narrow: { flex: 1 },
  iconButton: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  topBar: { ...column, flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingLeft: spacing.xl, paddingRight: spacing.md, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md + 2, minHeight: 66, paddingVertical: spacing.md }, rowText: { flex: 1, gap: 1 },
  panel: { borderRadius: radius.panel, paddingHorizontal: spacing.lg + 2 },
  bleed: { marginHorizontal: -spacing.xl, flexGrow: 0 }, chips: { gap: spacing.sm, paddingHorizontal: spacing.xl }, chip: { minHeight: 44, borderRadius: radius.round, paddingHorizontal: spacing.lg + 2, justifyContent: 'center' },
  field: { minHeight: 60, borderRadius: radius.round, paddingHorizontal: spacing.xl, paddingVertical: spacing.md }, fieldText: { lineHeight: undefined },
  loading: { padding: spacing.xl }, loadingPage: { flex: 1, justifyContent: 'center' },
  page: { ...column, paddingHorizontal: spacing.xl, gap: spacing.xl, flexGrow: 1 }, head: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  questionContent: { ...column, paddingHorizontal: spacing.xl, paddingTop: spacing.xs, paddingBottom: spacing.xxl, gap: spacing.xl + spacing.xs }, questionTitle: { gap: spacing.md },
  footer: { ...column, paddingHorizontal: spacing.xl, paddingTop: spacing.md, gap: spacing.sm },
});
