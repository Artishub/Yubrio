import React, { useState } from 'react';
import { randomLook, toCode } from '@/components/figure';
import { FigureBuilder } from '@/components/figure-builder';
import { Button, ErrorText, Field, Question } from '@/components/ui';
import { copy } from '@/design/copy';
import { useDemo } from '@/stores/demo-store';
import { displayName } from '@/utils/names';

/** Asked once after the first sign-in: the name, which never comes from the email address, and the figure. */
export function NameScreen() {
  const { updateProfile } = useDemo();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [look, setLook] = useState(randomLook);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const save = async (figure?: string) => {
    setBusy(true); setFailed(false);
    try { await updateProfile(name, figure); } catch { setFailed(true); setBusy(false); }
  };
  const next = () => { if (name.trim()) setStep(1); };
  if (step === 0) return <Question title={copy.name.title} hint={copy.name.hint} step={0} steps={2} footer={<Button label={copy.next} disabled={!name.trim()} onPress={next} />}>
    <Field accessibilityLabel={copy.name.placeholder} value={name} onChangeText={setName} autoFocus autoCapitalize="words" autoComplete="given-name" autoCorrect={false} maxLength={60} returnKeyType="next" onSubmitEditing={next} placeholder={copy.name.placeholder} />
  </Question>;
  return <Question title={copy.figure.titleFirst(displayName(name))} step={1} steps={2} onBack={() => setStep(0)} footer={<><ErrorText>{failed ? copy.failed : ''}</ErrorText><Button label={busy ? copy.busy : copy.next} disabled={busy} onPress={() => void save(toCode(look))} /><Button kind="plain" label={copy.figure.skip} disabled={busy} onPress={() => void save()} /></>}><FigureBuilder look={look} onChange={setLook} /></Question>;
}
