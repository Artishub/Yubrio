import React, { useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LegalLinks } from '@/components/legal-links';
import { Ring } from '@/components/ring';
import { Button, Colored, ErrorText, Field, Question, YText } from '@/components/ui';
import { copy } from '@/design/copy';
import { brand, openPage, spacing } from '@/design/tokens';
import { CodeProblem, useAuth } from '@/stores/auth-store';

const codeLength = 6;
/** Made-up faces around the first ring. */
const seats = ['0813', '0114', '1401', '0202', '0334', '1343'].map((figure, index) => ({ person: { id: figure, name: '', figure }, filled: index < 5, faded: index === 5 }));

export function AuthScreen() {
  const { sendCode, signIn } = useAuth();
  const { height } = useWindowDimensions();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** Stays busy when it worked: then this screen is about to go. */
  const attempt = async (action: () => Promise<CodeProblem | null>) => {
    setBusy(true); setError('');
    const problem = await action().catch(() => 'failed' as const);
    if (problem) setError({ wrong: copy.auth.wrongCode, later: copy.auth.later, failed: copy.failed }[problem]);
    return !problem;
  };
  const send = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError(copy.auth.wrong); return; }
    if (await attempt(() => sendCode(email.trim()))) { setCode(''); setSent(true); }
    setBusy(false);
  };
  const enter = async (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, codeLength);
    setCode(digits); setError('');
    if (digits.length === codeLength && !busy && !await attempt(() => signIn(email.trim(), digits))) { setCode(''); setBusy(false); }
  };

  const colors = openPage(brand);
  if (sent) return <Colored page colors={colors}><Question title={copy.auth.sentTitle} hint={copy.auth.sentText(email.trim())} footer={<><ErrorText>{error}</ErrorText><Button kind="quiet" label={busy ? copy.busy : copy.auth.other} disabled={busy} onPress={() => { setSent(false); setError(''); }} /></>}>
    <Field key="code" accessibilityLabel={copy.auth.code} value={code} onChangeText={(text) => void enter(text)} autoFocus editable={!busy} inputMode="numeric" autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'} textContentType="oneTimeCode" placeholder={copy.auth.codePlaceholder} style={[styles.code, code ? styles.digits : null]} />
  </Question></Colored>;
  return <Colored page colors={colors}><Question title={copy.auth.title} hint={copy.auth.text} footer={<><ErrorText>{error}</ErrorText><Button label={busy ? copy.busy : copy.auth.send} disabled={busy || !email.trim()} onPress={() => void send()} /></>}>
    <View style={styles.ring}><Ring seats={seats} size={Math.round(Math.max(190, Math.min(300, height * 0.33)))} entering /></View>
    <View style={styles.email}><Field accessibilityLabel={copy.auth.email} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" autoCorrect={false} keyboardType="email-address" returnKeyType="go" onSubmitEditing={() => void send()} placeholder={copy.auth.placeholder} /><YText kind="small" center>{copy.auth.hint}</YText><LegalLinks /></View>
  </Question></Colored>;
}

const styles = StyleSheet.create({ ring: { alignItems: 'center' }, email: { gap: spacing.md }, code: { textAlign: 'center' }, digits: { letterSpacing: spacing.sm } });
