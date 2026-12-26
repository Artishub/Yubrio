import * as SecureStore from 'expo-secure-store';
import { PostgrestClient } from '@supabase/postgrest-js';
import { createAuthClient } from 'better-auth/client';
import { emailOTPClient, jwtClient } from 'better-auth/client/plugins';
import { expoClient } from '@better-auth/expo/client';
import { links, publicUrl } from '@/config/links';

const dataUrl = process.env.EXPO_PUBLIC_DATA_URL;
/** Without the address of the database the app runs as a demo. */
export const isBackendConfigured = Boolean(dataUrl);

/** Signing in and out. On phones the session lies in the key store, in browsers in a cookie. */
export const authClient = createAuthClient({
  baseURL: publicUrl(''),
  plugins: [expoClient({ scheme: links.scheme, storagePrefix: links.scheme, storage: SecureStore }), emailOTPClient(), jwtClient()],
});

type Token = { value: string; userId: string; until: number };
let token: Token | undefined;
let asking: Promise<Token> | undefined;

/** Tells the database who is asking. Lasts an hour, whatever the clock of this device says. */
export async function getToken(): Promise<Token> {
  if (token && token.until > Date.now()) return token;
  asking ??= askForToken().finally(() => { asking = undefined; });
  return asking;
}

async function askForToken() {
  const { data, error } = await authClient.token();
  if (error) throw new Error(error.message ?? 'You need to sign in.');
  const { sub, iat, exp } = JSON.parse(atob(data.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { sub: string; iat: number; exp: number };
  token = { value: data.token, userId: sub, until: Date.now() + (exp - iat - 60) * 1000 };
  return token;
}

export function forgetToken() { token = undefined; }

export const database = new PostgrestClient(dataUrl ?? 'https://demo.invalid', {
  // The query client already tries again once. Both together would take 15 seconds to say that there is no connection.
  retry: false,
  fetch: async (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set('authorization', `Bearer ${(await getToken()).value}`);
    return fetch(input, { ...init, headers });
  },
});

/** Notifications wait in the database until somebody asks the server to send them. Nobody has to wait for that. */
export function sendNotifications() {
  void fetch(publicUrl('/api/push'), { method: 'POST' }).catch(() => undefined);
}
