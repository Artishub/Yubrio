import React from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextProps, View, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '@/components/icons';
import { copy } from '@/design/copy';
import { fixed, maxWidth, radius, spacing, type, useColors } from '@/design/tokens';

export function tap() {
  if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

type YTextProps = TextProps & { kind?: keyof typeof type; color?: string; center?: boolean };
export function YText({ kind = 'body', color, center, style, ...props }: YTextProps) {
  const colors = useColors();
  const standard = kind === 'small' || kind === 'heading' ? colors.soft : colors.text;
  return <Text {...(kind === 'title' || kind === 'celebrate' ? { accessibilityRole: 'header' as const } : {})} {...props} style={[type[kind], { color: color ?? standard }, center && styles.center, style]} />;
}

type ButtonProps = { label: string; onPress: () => void; kind?: 'blue' | 'green' | 'outline' | 'plain' | 'white' | 'glass'; small?: boolean; disabled?: boolean; accessibilityLabel?: string; style?: StyleProp<ViewStyle> };
export function Button({ label, onPress, kind = 'blue', small, disabled, accessibilityLabel, style }: ButtonProps) {
  const colors = useColors();
  const look = {
    blue: { background: colors.blue, edge: colors.blueEdge, text: fixed.white },
    green: { background: colors.green, edge: colors.greenEdge, text: fixed.white },
    outline: { background: 'transparent', edge: undefined, text: colors.text },
    plain: { background: 'transparent', edge: undefined, text: colors.blueText },
    white: { background: fixed.white, edge: fixed.whiteEdge, text: fixed.night },
    glass: { background: fixed.glass, edge: undefined, text: fixed.white },
  }[kind];
  const filled = kind !== 'outline' && kind !== 'plain';
  const edge = small || disabled ? undefined : look.edge;
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled }} disabled={disabled} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [
    styles.button, small && styles.smallButton,
    { backgroundColor: disabled && filled ? colors.line : look.background },
    kind === 'outline' && { borderWidth: 2, borderColor: colors.line },
    edge ? pressed ? styles.pressedDown : { boxShadow: `0px 4px 0px ${edge}` } : pressed && styles.pressed,
    style,
  ]}><YText kind={small ? 'heading' : 'button'} center color={disabled ? colors.soft : look.text}>{label}</YText></Pressable>;
}

/** Two answers next to each other, the likely one wider. */
export function ButtonPair({ children }: { children: [React.ReactNode, React.ReactNode] }) {
  return <View style={styles.pair}><View style={styles.wide}>{children[0]}</View><View style={styles.narrow}>{children[1]}</View></View>;
}

export function IconButton({ icon, label, onPress, filled, color }: { icon: IconName; label: string; onPress: () => void; filled?: boolean; color?: string }) {
  const colors = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [styles.iconButton, filled && { backgroundColor: colors.field }, pressed && styles.pressed]}><Icon name={icon} size={24} color={color ?? colors.soft} /></Pressable>;
}

/** A line that opens something: title, a quiet second line, arrow. */
export function Row({ title, detail, onPress, before, color, first }: { title: string; detail?: string; onPress: () => void; before?: React.ReactNode; color?: string; first?: boolean }) {
  const colors = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={detail ? `${title}, ${detail}` : title} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [styles.row, !first && { borderTopWidth: 1, borderTopColor: colors.line }, pressed && styles.pressed]}>
    {before}
    <View style={styles.rowText}><YText kind="strong" color={color}>{title}</YText>{detail ? <YText kind="small" numberOfLines={1}>{detail}</YText> : null}</View>
    <Icon name="forward" size={18} color={colors.soft} />
  </Pressable>;
}

export function Segments<Key extends string>({ value, options, onChange }: { value: Key; options: { key: Key; label: string }[]; onChange: (key: Key) => void }) {
  const colors = useColors();
  return <View accessibilityRole="tablist" style={[styles.segments, { backgroundColor: colors.field }]}>{options.map((option) => <Pressable key={option.key} accessibilityRole="tab" aria-selected={option.key === value} onPress={() => { tap(); onChange(option.key); }} style={[styles.segment, option.key === value && { backgroundColor: colors.page, boxShadow: '0px 1px 5px rgba(27, 30, 48, 0.12)' }]}><YText kind="heading" center color={option.key === value ? colors.text : colors.soft}>{option.label}</YText></Pressable>)}</View>;
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const colors = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} aria-pressed={selected} onPress={() => { tap(); onPress(); }} style={[styles.chip, { backgroundColor: selected ? colors.blue : colors.field }]}><YText kind="heading" color={selected ? fixed.white : colors.text}>{label}</YText></Pressable>;
}

export function Chips({ children }: { children: React.ReactNode }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips}>{children}</ScrollView>;
}

export function Field({ style, ...props }: TextInputProps) {
  const colors = useColors();
  return <TextInput placeholderTextColor={colors.soft} selectionColor={colors.blue} {...props} style={[styles.field, type.body, styles.fieldText, { borderColor: colors.line, backgroundColor: colors.field, color: colors.text }, style]} />;
}

export function ErrorText({ children }: { children: string }) {
  const colors = useColors();
  return children ? <YText accessibilityRole="alert" kind="heading" center color={colors.redText}>{children}</YText> : null;
}

export function Loading() {
  const colors = useColors();
  return <ActivityIndicator accessibilityLabel={copy.busy} color={colors.blueText} style={styles.loading} />;
}

export function LoadingPage({ text }: { text?: string }) {
  const colors = useColors();
  return <View style={[styles.loadingPage, { backgroundColor: colors.page }]}><Loading />{text ? <YText center color={colors.soft}>{text}</YText> : null}</View>;
}

/** The four main pages: big title, content underneath. */
export function Page({ title, action, children }: { title?: string; action?: React.ReactNode; children: React.ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return <ScrollView showsVerticalScrollIndicator={false} style={{ backgroundColor: colors.page }} contentContainerStyle={[styles.page, { paddingTop: insets.top + spacing.xl }]}>
    {title ? <View style={styles.head}><YText kind="title" style={styles.flex}>{title}</YText>{action}</View> : null}
    {children}
  </ScrollView>;
}

/** One question per screen: back or close, progress, question, answer, button. */
export function Question({ title, hint, step, steps = 1, onBack, footer, children }: { title: string; hint?: React.ReactNode; step?: number; steps?: number; onBack?: () => void; footer: React.ReactNode; children: React.ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.flex, { backgroundColor: colors.page, paddingTop: insets.top }]}>
    <View style={styles.questionTop}>
      {onBack ? <IconButton icon={step ? 'back' : 'close'} label={step ? copy.back : copy.close} onPress={onBack} /> : null}
      {steps > 1 ? <View accessible accessibilityRole="progressbar" aria-valuemin={0} aria-valuemax={steps} aria-valuenow={(step ?? 0) + 1} style={[styles.progress, { backgroundColor: colors.line }]}><View style={[styles.progressBar, { backgroundColor: fixed.sun, width: `${((step ?? 0) + 1) / steps * 100}%` }]} /></View> : null}
    </View>
    <ScrollView key={title} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.flex} contentContainerStyle={styles.questionContent}>
      <View style={styles.questionTitle}><YText kind="title">{title}</YText>{hint ? <YText color={colors.soft}>{hint}</YText> : null}</View>
      {children}
    </ScrollView>
    <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.xl }]}>{footer}</View>
  </KeyboardAvoidingView>;
}

export function refreshing(active: boolean, onRefresh: () => void, color: string) {
  return <RefreshControl refreshing={active} onRefresh={onRefresh} tintColor={color} colors={[color]} />;
}

const column = { width: '100%' as const, maxWidth, alignSelf: 'center' as const };
const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  button: { minHeight: 58, borderRadius: radius.button, paddingHorizontal: spacing.md, paddingVertical: spacing.md, marginBottom: spacing.xs, alignItems: 'center', justifyContent: 'center' },
  smallButton: { minHeight: 44, borderRadius: 15, paddingVertical: spacing.sm, marginBottom: 0 },
  pressed: { opacity: 0.65 }, pressedDown: { transform: [{ translateY: 4 }] },
  pair: { flexDirection: 'row', gap: spacing.md }, wide: { flex: 1 }, narrow: { minWidth: '38%', maxWidth: '50%' },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, minHeight: 72, paddingVertical: spacing.md }, rowText: { flex: 1, gap: 2 },
  segments: { flexDirection: 'row', borderRadius: 16, padding: spacing.xs }, segment: { flex: 1, minHeight: 44, borderRadius: 13, justifyContent: 'center' },
  bleed: { marginHorizontal: -spacing.xl, flexGrow: 0 }, chips: { gap: spacing.sm, paddingHorizontal: spacing.xl }, chip: { minHeight: 44, borderRadius: 15, paddingHorizontal: spacing.lg, justifyContent: 'center' },
  field: { minHeight: 56, borderWidth: 2, borderRadius: radius.field, paddingHorizontal: spacing.lg, paddingVertical: spacing.md }, fieldText: { lineHeight: undefined },
  loading: { padding: spacing.xl }, loadingPage: { flex: 1, justifyContent: 'center' },
  page: { ...column, paddingHorizontal: spacing.xl, paddingBottom: spacing.huge, gap: spacing.xxl, flexGrow: 1 }, head: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  questionTop: { ...column, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 64, paddingHorizontal: spacing.lg }, progress: { flex: 1, height: 12, borderRadius: 6, overflow: 'hidden', marginRight: spacing.md }, progressBar: { height: '100%', borderRadius: 6 },
  questionContent: { ...column, paddingHorizontal: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.xxl, gap: spacing.xl + spacing.xs }, questionTitle: { gap: spacing.sm },
  footer: { ...column, paddingHorizontal: spacing.xl, paddingTop: spacing.md, gap: spacing.md },
});
