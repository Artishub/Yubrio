import React, { createContext, useContext, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { copy } from '@/design/copy';
import { fixed, maxWidth, PageColors, radius, spacing, useColors } from '@/design/tokens';

const Leaving = createContext(false);

/** Every sheet of a page goes in here. `open` says which one is open. It stays in view until it has slid away. */
export function Sheets<T>({ open, children }: { open: T | null | false; children: (open: T) => React.ReactNode }) {
  const still = useReducedMotion();
  const [last, setLast] = useState(open);
  if (open && open !== last) setLast(open);
  const leaving = !open && Boolean(last);
  useEffect(() => { if (!leaving) return; const timer = setTimeout(() => setLast(null), 220); return () => clearTimeout(timer); }, [leaving]);
  const shown = open || (still ? null : last);
  return <Leaving.Provider value={leaving}>{shown ? children(shown) : null}</Leaving.Provider>;
}

/** Slides up from the bottom, always in the standard colors. A pull downwards closes it. `footer` stays visible while the content scrolls, `startAtEnd` keeps the newest message in view. */
type SheetProps = { onClose: () => void; footer?: React.ReactNode; startAtEnd?: boolean; children: React.ReactNode };

export function Sheet(props: SheetProps) {
  return <PageColors value={null}><SheetContent {...props} /></PageColors>;
}

function SheetContent({ onClose, footer, startAtEnd, children }: SheetProps) {
  const scroll = useRef<ScrollView>(null);
  const colors = useColors();
  const still = useReducedMotion();
  const insets = useSafeAreaInsets();
  const leaving = useContext(Leaving);
  const height = useSharedValue(useWindowDimensions().height);
  /** 1 is below the screen, 0 is in place. */
  const away = useSharedValue(still ? 0 : 1);
  const pulled = useSharedValue(0);
  useEffect(() => { if (!still) away.set(withTiming(leaving ? 1 : 0, leaving ? { duration: 210, easing: Easing.in(Easing.quad) } : { duration: 360, easing: Easing.bezier(0.16, 1, 0.3, 1) })); }, [away, leaving, still]);
  const place = useAnimatedStyle(() => ({ transform: [{ translateY: away.get() * height.get() + pulled.get() }] }));
  const behind = useAnimatedStyle(() => ({ opacity: (1 - away.get()) * (1 - Math.min(400, pulled.get()) / 800) }));

  /** Content that scrolls needs the finger for itself. Then only the bar at the top can be pulled. */
  const [room, setRoom] = useState({ content: 0, view: 0 });
  const fits = room.content > 0 && room.content <= room.view + 1;
  const [thrown, setThrown] = useState(false);
  const close = useEffectEvent(onClose);
  useEffect(() => { if (thrown) close(); }, [thrown]);
  const [whole, bar] = useMemo(() => [fits, true].map((can) => PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => can && dy > 8 && dy > Math.abs(dx) * 1.5,
    onPanResponderMove: (_, { dy }) => pulled.set(Math.max(0, dy)),
    onPanResponderRelease: (_, { dy, vy }) => { if (dy > 110 || vy > 0.4) setThrown(true); else pulled.set(withTiming(0)); },
    onPanResponderTerminate: () => pulled.set(withTiming(0)),
  }).panHandlers), [fits, pulled]);
  const untouched = Platform.OS === 'web' && ({ touchAction: 'none' } as object);

  return <Modal visible transparent animationType="none" onRequestClose={onClose}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.page}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, behind]}><Pressable accessibilityRole="button" accessibilityLabel={copy.close} onPress={onClose} style={StyleSheet.absoluteFill} /></Animated.View>
      <Animated.View accessibilityViewIsModal {...whole} onLayout={(event) => height.set(event.nativeEvent.layout.height)} style={[styles.sheet, { backgroundColor: colors.page, borderColor: colors.line, paddingBottom: insets.bottom + spacing.xl }, place]}>
        <View {...bar} style={[styles.bar, untouched]}><View style={[styles.grip, { backgroundColor: colors.line }]} /></View>
        <ScrollView ref={scroll} alwaysBounceVertical={false} onLayout={(event) => { const view = event.nativeEvent.layout.height; setRoom((old) => ({ ...old, view })); }} onContentSizeChange={(_, content) => { setRoom((old) => ({ ...old, content })); if (startAtEnd) scroll.current?.scrollToEnd({ animated: false }); }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={[styles.scroll, fits && untouched]} contentContainerStyle={styles.content}>{children}</ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </Animated.View>
    </KeyboardAvoidingView>
  </Modal>;
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'flex-end' }, backdrop: { backgroundColor: fixed.backdrop },
  sheet: { width: '100%', maxWidth, maxHeight: '90%', alignSelf: 'center', borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, borderTopWidth: 1 },
  bar: { height: 28, alignItems: 'center', paddingTop: spacing.sm + 2 }, grip: { width: 40, height: 5, borderRadius: radius.round },
  scroll: { flexGrow: 0, flexShrink: 1 }, content: { padding: spacing.xl, paddingTop: spacing.xs, paddingBottom: spacing.sm, gap: spacing.xl },
  footer: { paddingHorizontal: spacing.xl, paddingTop: spacing.md },
});
