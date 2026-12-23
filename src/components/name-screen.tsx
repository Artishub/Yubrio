import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput } from 'react-native';
import { ActionButton, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { colors, radius, spacing, type } from '@/design/tokens';
import { useDemo } from '@/stores/demo-store';

/** Asked once after the first sign-in, so the name never comes from the email address. */
export function NameScreen() {
  const { updateProfile } = useDemo();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const save = async () => {
    if (!name.trim() || busy) return;
    setBusy(true); setFailed(false);
    try { await updateProfile(name); } catch { setFailed(true); setBusy(false); }
  };
  return <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <YText style={type.title}>{copy.name.title}</YText>
    <YText style={styles.hint}>{copy.name.hint}</YText>
    <TextInput accessibilityLabel={copy.name.title} value={name} onChangeText={setName} autoFocus autoCapitalize="words" autoComplete="given-name" autoCorrect={false} maxLength={60} returnKeyType="done" onSubmitEditing={() => void save()} placeholder={copy.name.placeholder} placeholderTextColor={colors.muted} style={styles.input} />
    {failed ? <YText accessibilityRole="alert" style={styles.error}>{copy.name.error}</YText> : null}
    <ActionButton label={busy ? copy.name.saving : copy.name.submit} disabled={busy || !name.trim()} onPress={() => void save()} style={styles.submit} />
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', backgroundColor: colors.canvas, padding: spacing.xl },
  hint: { color: colors.muted, fontSize: 16, lineHeight: 23, fontWeight: '600', marginTop: spacing.sm },
  input: { minHeight: 54, borderRadius: radius.button, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, fontSize: 18, color: colors.ink, marginTop: spacing.xl },
  error: { color: colors.coral, fontSize: 14, lineHeight: 20, fontWeight: '700', marginTop: spacing.md },
  submit: { marginTop: spacing.lg },
});
