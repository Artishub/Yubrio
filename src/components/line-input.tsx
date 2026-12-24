import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/icons';
import { ErrorText, Field, tap } from '@/components/ui';
import { copy } from '@/design/copy';
import { fixed, radius, spacing, useColors } from '@/design/tokens';

/** One line of text with a button to send it. When sending fails, the text comes back. */
export function LineInput({ label, action, icon, maxLength, onSend }: { label: string; action: string; icon: 'send' | 'plus'; maxLength: number; onSend: (text: string) => Promise<void> }) {
  const colors = useColors();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const send = async () => {
    const line = text.trim();
    if (!line || busy) return;
    setBusy(true); setFailed(false); setText('');
    try { await onSend(line); } catch { setText(line); setFailed(true); } finally { setBusy(false); }
  };
  return <View style={styles.compose}>
    <ErrorText>{failed ? copy.failed : ''}</ErrorText>
    <View style={styles.input}><Field accessibilityLabel={label} value={text} onChangeText={setText} maxLength={maxLength} returnKeyType="send" submitBehavior="submit" onSubmitEditing={() => void send()} placeholder={label} style={styles.field} />
      <Pressable accessibilityRole="button" accessibilityLabel={action} disabled={busy || !text.trim()} onPress={() => { tap(); void send(); }} style={[styles.send, { backgroundColor: text.trim() ? colors.blue : colors.line }]}><Icon name={icon} size={24} color={text.trim() ? fixed.white : colors.soft} /></Pressable></View>
  </View>;
}

const styles = StyleSheet.create({
  compose: { gap: spacing.sm }, input: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }, field: { flex: 1, minWidth: 0 },
  send: { width: 56, height: 56, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center' },
});
