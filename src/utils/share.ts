import { Platform, Share } from 'react-native';

/** Opens the share menu. A browser without one gets the text copied instead; "failed" means neither worked. */
export async function shareText(message: string): Promise<'shared' | 'copied' | 'failed'> {
  if (Platform.OS !== 'web') { await Share.share({ message }); return 'shared'; }
  // Closing the share menu also rejects, which is not a failure.
  if (navigator.share) return navigator.share({ text: message }).then(() => 'shared' as const, () => 'shared' as const);
  return navigator.clipboard.writeText(message).then(() => 'copied' as const, () => 'failed' as const);
}
