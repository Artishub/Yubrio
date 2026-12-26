import { Platform } from 'react-native';

export const links = {
  scheme: 'yubrio',
  domains: ['yubrio.com', 'yubr.io'],
  publicBaseUrl: process.env.EXPO_PUBLIC_PUBLIC_URL ?? 'https://yubrio.vercel.app',
};

/** The website itself always uses its own address. */
export function publicUrl(path: string) {
  return `${Platform.OS === 'web' ? window.location.origin : links.publicBaseUrl}${path}`;
}

export function friendInviteUrl(handle: string) {
  return publicUrl(`/add/${encodeURIComponent(handle)}`);
}

/** The page where friends without the app answer. */
export function roomLinkUrl(token: string) {
  return publicUrl(`/r/${token}`);
}
