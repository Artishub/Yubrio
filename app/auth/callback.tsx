import React, { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, LoadingPage, Question } from '@/components/ui';
import { copy } from '@/design/copy';
import { supabase } from '@/lib/supabase/client';

export default function AuthCallback() {
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string; access_token?: string; refresh_token?: string; error?: string }>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    const finish = async () => {
      try {
        if (params.error) throw new Error(params.error);
        const result = params.code ? await supabase.auth.exchangeCodeForSession(params.code) : await supabase.auth.setSession({ access_token: params.access_token ?? '', refresh_token: params.refresh_token ?? '' });
        if (result.error) throw result.error;
        if (active) router.replace('/');
      } catch { if (active) setFailed(true); }
    };
    void finish();
    return () => { active = false; };
  }, [params.code, params.access_token, params.refresh_token, params.error, router]);
  if (!failed) return <LoadingPage />;
  return <Question title={copy.auth.callbackTitle} hint={copy.auth.callbackText} footer={<Button label={copy.back} onPress={() => router.replace('/')} />}>{null}</Question>;
}
