import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import type { NotificationResponse } from 'expo-notifications';
import { declineAction, joinAction } from '@/lib/notifications/device';
import { queryClient } from '@/lib/query/client';
import { notificationTarget } from '@/lib/validation/rules';
import { useDemo } from '@/stores/demo-store';

/** Opens what a tapped notification is about, once the account is loaded. The buttons on it answer right away. */
export function useNotificationTaps() {
  const router = useRouter();
  const { joinRoom, declineRoom, needsName, remoteActive } = useDemo();
  const [tapped, setTapped] = useState<NotificationResponse | null>(null);
  const handled = useRef('');
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    let subscription: { remove: () => void } | undefined;
    void import('expo-notifications').then(async (notifications) => {
      if (!active) return;
      subscription = notifications.addNotificationResponseReceivedListener(setTapped);
      const first = await notifications.getLastNotificationResponseAsync();
      if (active && first) setTapped((current) => current ?? first);
    });
    return () => { active = false; subscription?.remove(); };
  }, []);
  useEffect(() => {
    if (!tapped || !remoteActive || needsName) return;
    const { identifier, content } = tapped.notification.request;
    const target = notificationTarget(content.data);
    if (handled.current === identifier || !target) return;
    handled.current = identifier;
    void queryClient.invalidateQueries();
    if (target.page === 'round') { router.push({ pathname: '/round/[id]', params: { id: target.id } }); return; }
    if (target.page !== 'room') { router.navigate(target.page === 'friends' ? '/friends' : '/'); return; }
    const open = (joined?: '1') => router.push({ pathname: '/room/[id]', params: { id: target.id, joined } });
    // When the answer does not get through, the room opens with its own button for it.
    if (tapped.actionIdentifier === joinAction) joinRoom(target.id).then(() => open('1'), () => open());
    else if (tapped.actionIdentifier === declineAction) declineRoom(target.id).then(() => router.navigate('/'), () => open());
    else open();
  }, [declineRoom, joinRoom, needsName, remoteActive, router, tapped]);
}
