import React, { useRef } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { copy } from '@/design/copy';
import { fixed, maxWidth, PageColors, radius, spacing, useColors } from '@/design/tokens';

/** Slides up from the bottom, always in the standard colors. `footer` stays visible while the content scrolls, `startAtEnd` keeps the newest message in view. */
type SheetProps = { onClose: () => void; footer?: React.ReactNode; startAtEnd?: boolean; children: React.ReactNode };

export function Sheet(props: SheetProps) {
  return <PageColors value={null}><SheetContent {...props} /></PageColors>;
}

function SheetContent({ onClose, footer, startAtEnd, children }: SheetProps) {
  const scroll = useRef<ScrollView>(null);
  const colors = useColors();
  const still = useReducedMotion();
  const insets = useSafeAreaInsets();
  return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
      <Pressable accessibilityRole="button" accessibilityLabel={copy.close} onPress={onClose} style={StyleSheet.absoluteFill} />
      <Animated.View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: colors.page, borderColor: colors.line, paddingBottom: insets.bottom + spacing.xl }, still ? undefined : { animationName: { from: { transform: [{ translateY: 360 }] }, to: { transform: [{ translateY: 0 }] } }, animationDuration: '280ms', animationTimingFunction: 'ease-out' }]}>
        <ScrollView ref={scroll} onContentSizeChange={startAtEnd ? () => scroll.current?.scrollToEnd({ animated: false }) : undefined} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.content}>{children}</ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </Animated.View>
    </KeyboardAvoidingView>
  </Modal>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: fixed.backdrop },
  sheet: { width: '100%', maxWidth, maxHeight: '90%', alignSelf: 'center', borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, borderTopWidth: 1 },
  scroll: { flexGrow: 0, flexShrink: 1 }, content: { padding: spacing.xl, paddingTop: spacing.xxl, paddingBottom: spacing.sm, gap: spacing.xl },
  footer: { paddingHorizontal: spacing.xl, paddingTop: spacing.md },
});
