import { AppState, Platform } from 'react-native';
import { createRealtimeClient, SealedLiveQuery } from '@neon/realtime/client';
import { publicUrl } from '@/config/links';
import { getToken } from '@/lib/backend/client';

type News = { changes: string; messages: string };
/** "changes" is everything but the chat, so that a new message does not load the whole app again. */
export type Kind = keyof News;

const url = process.env.EXPO_PUBLIC_REALTIME_URL;
const kinds: Kind[] = ['changes', 'messages'];

// Phones have to say themselves which website they belong to.
type PhoneSocket = new (url: string, protocols: string | string[] | undefined, options: { headers: Record<string, string> }) => WebSocket;
const webSocketFactory = Platform.OS === 'web' ? undefined : (address: string, protocols?: string | string[]) => new (WebSocket as unknown as PhoneSocket)(address, protocols, { headers: { origin: publicUrl('') } });
const client = url ? createRealtimeClient({ url, webSocketFactory, logLevel: 'silent' }) : null;

/** The server lets this person watch their own news for a minute, and is asked again before it is over. */
async function seal({ signal }: { signal?: AbortSignal } = {}) {
  const response = await fetch(publicUrl('/api/live'), { method: 'POST', headers: { authorization: `Bearer ${(await getToken()).value}` }, signal });
  if (!response.ok) throw new Error(`Live updates are off (${response.status}).`);
  return await response.json() as SealedLiveQuery<News>;
}

/** Says when something changed for this person while the app is open. Without a live connection it asks every 30 seconds. */
export function followNews(onNews: (kind: Kind) => void): () => void {
  let known: News | undefined;
  let live = false;
  let stop: (() => void) | undefined;
  const start = () => {
    if (stop) return;
    const timer = setInterval(() => { if (!live) kinds.forEach(onNews); }, 30_000);
    const subscription = client?.subscribe({ sealer: { seal } });
    subscription?.autoRenew();
    subscription?.onChange(({ status, data }) => {
      live = status === 'live';
      const news = data?.[0];
      if (!live || !news) return;
      // Nobody knows what happened between loading the app and this first look, so it loads once more.
      for (const kind of kinds) if (known?.[kind] !== news[kind]) onNews(kind);
      known = news;
    });
    stop = () => { clearInterval(timer); subscription?.unsubscribe(); live = false; stop = undefined; };
  };
  if (AppState.currentState !== 'background') start();
  // What happened in the meantime shows in the numbers as soon as the app is back.
  const visibility = AppState.addEventListener('change', (state) => { if (state === 'active') start(); else if (state === 'background') stop?.(); });
  return () => { visibility.remove(); stop?.(); };
}
