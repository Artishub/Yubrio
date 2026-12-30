import React, { useState } from 'react';
import { backgrounds, randomLook, toCode, toLook } from '@/components/figure';
import { FigureBuilder } from '@/components/figure-builder';
import { useClosePage } from '@/components/motion';
import { Button, Colored, ErrorText, LoadingPage, Question } from '@/components/ui';
import { copy } from '@/design/copy';
import { openPage } from '@/design/tokens';
import { useDemo } from '@/stores/demo-store';

export default function FigureScreen() {
  const { remoteLoading } = useDemo();
  return remoteLoading ? <LoadingPage /> : <OwnFigure />;
}

function OwnFigure() {
  const { me, updateProfile } = useDemo();
  const [look, setLook] = useState(() => toLook(me.figure) ?? randomLook());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const color = backgrounds[look.background];
  const close = useClosePage(color, '/you');
  const save = async (figure?: string) => {
    setBusy(true); setFailed(false);
    try { await updateProfile(me.name, figure); close(); } catch { setFailed(true); setBusy(false); }
  };
  return <Colored page colors={openPage(color)}><Question title={copy.figure.title} onClose={close} footer={<><ErrorText>{failed ? copy.failed : ''}</ErrorText><Button label={busy ? copy.busy : copy.figure.save} disabled={busy} onPress={() => void save(toCode(look))} />{me.figure ? <Button kind="plain" label={copy.figure.skip} disabled={busy} onPress={() => void save()} /> : null}</>}><FigureBuilder look={look} onChange={setLook} /></Question></Colored>;
}
