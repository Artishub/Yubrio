import { Platform } from 'react-native';

export const links = {
  scheme: 'yubrio',
  domains: ['yubrio.com', 'yubr.io'],
  authCallback: process.env.EXPO_PUBLIC_AUTH_REDIRECT_URL ?? 'yubrio://auth/callback',
  publicBaseUrl: process.env.EXPO_PUBLIC_PUBLIC_URL ?? 'https://yubrio.com',
};

export function authCallbackUrl() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}/auth/callback`;
  }
  return links.authCallback;
}

/** The website itself always uses its own address. */
function publicUrl(path: string) {
  return `${Platform.OS === 'web' ? window.location.origin : links.publicBaseUrl}${path}`;
}

export function friendInviteUrl(handle: string) {
  return publicUrl(`/add/${encodeURIComponent(handle)}`);
}

/** The page where friends without the app answer. */
export function roomLinkUrl(token: string) {
  return publicUrl(`/r/${token}`);
}
