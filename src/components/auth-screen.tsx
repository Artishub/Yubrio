import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Otter } from '@/components/otter';
import { Button, ErrorText, Field, Question, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { spacing } from '@/design/tokens';
import { useAuth } from '@/stores/auth-store';

export function AuthScreen() {
  const { signInWithEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const send = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError(copy.auth.wrong); return; }
    setBusy(true); setError('');
    try { await signInWithEmail(email.trim()); setSent(true); } catch { setError(copy.failed); } finally { setBusy(false); }
  };
  if (sent) return <Question title={copy.auth.sentTitle} hint={copy.auth.sentText(email.trim())} footer={<Button kind="outline" label={copy.auth.other} onPress={() => setSent(false)} />}><View style={styles.otter}><Otter pose="cheer" size={200} /></View></Question>;
  return <Question title={copy.auth.title} hint={copy.auth.text} footer={<><ErrorText>{error}</ErrorText><Button label={busy ? copy.busy : copy.auth.send} disabled={busy || !email.trim()} onPress={() => void send()} /></>}>
    <View style={styles.otter}><Otter pose="wave" size={190} /></View>
    <View style={styles.email}><Field accessibilityLabel={copy.auth.email} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" autoCorrect={false} keyboardType="email-address" returnKeyType="go" onSubmitEditing={() => void send()} placeholder={copy.auth.placeholder} /><YText kind="small" center>{copy.auth.hint}</YText></View>
  </Question>;
}

const styles = StyleSheet.create({ otter: { alignItems: 'center' }, email: { gap: spacing.md } });
