import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authClient, forgetToken, isBackendConfigured } from '@/lib/backend/client';
import { disconnectDevice } from '@/lib/notifications/device';
import { locale } from '@/design/copy';

type Session = { user: { id: string } };
/** Why a code was refused: wrong or too old, or asked for too often. */
export type CodeProblem = 'wrong' | 'later' | 'failed';
type AuthContextValue = {
  session: Session | null; loading: boolean; demoMode: boolean;
  sendCode: (email: string) => Promise<CodeProblem | null>; signIn: (email: string, code: string) => Promise<CodeProblem | null>;
  signOut: () => Promise<void>;
  /** After the account was deleted: the server no longer knows it, only this device does. */
  forgetAccount: () => void;
};
const AuthContext = createContext<AuthContextValue | null>(null);
const accountKey = '@yubrio/account';

const problem = (error: { status: number }): CodeProblem => error.status === 429 ? 'later' : error.status === 400 || error.status === 403 ? 'wrong' : 'failed';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(isBackendConfigured);
  const remember = useCallback((userId: string | null) => {
    forgetToken();
    setSession(userId ? { user: { id: userId } } : null);
    void (userId ? AsyncStorage.setItem(accountKey, userId) : AsyncStorage.removeItem(accountKey)).catch(() => undefined);
  }, []);
  useEffect(() => {
    if (!isBackendConfigured) return;
    let active = true;
    const start = async () => {
      // Whoever was here last sees the app at once, also without a connection. The server has the last word.
      const known = await AsyncStorage.getItem(accountKey).catch(() => null);
      if (!active) return;
      if (known) { setSession({ user: { id: known } }); setLoading(false); }
      const { data, error } = await authClient.getSession().catch(() => ({ data: null, error: true }));
      if (!active) return;
      if (!error && (data?.user.id ?? null) !== known) remember(data?.user.id ?? null);
      setLoading(false);
    };
    void start();
    return () => { active = false; };
  }, [remember]);

  const value = useMemo<AuthContextValue>(() => ({
    session, loading, demoMode: !isBackendConfigured,
    sendCode: async (email) => {
      const { error } = await authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in', fetchOptions: { headers: { 'accept-language': locale } } });
      return error && (problem(error) === 'later' ? 'later' : 'failed');
    },
    signIn: async (email, code) => {
      const { data, error } = await authClient.signIn.emailOtp({ email, otp: code });
      if (error) return problem(error);
      remember(data.user.id);
      return null;
    },
    signOut: async () => {
      await disconnectDevice();
      const { error } = await authClient.signOut();
      if (error) throw new Error(error.message);
      remember(null);
    },
    forgetAccount: () => { void authClient.signOut().catch(() => undefined); remember(null); },
  }), [session, loading, remember]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() { const context = useContext(AuthContext); if (!context) throw new Error('useAuth must be used inside AuthProvider'); return context; }
