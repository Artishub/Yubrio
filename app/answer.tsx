import { useEffect, useRef } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LoadingPage } from '@/components/ui';
import { WidgetAnswer } from '@/lib/widget/content';
import { isWidgetKey } from '@/lib/widget/key';
import { useDemo } from '@/stores/demo-store';

/** The buttons on the widget and the live activity open this page. It answers right away and then shows the meetup. */
export default function AnswerPage() {
  const router = useRouter();
  const { room: id, answer, key } = useLocalSearchParams<{ room: string; answer: WidgetAnswer; key: string }>();
  const { remoteLoading, joinRoom, declineRoom, setProgress } = useDemo();
  const answered = useRef(false);
  useEffect(() => {
    if (remoteLoading || answered.current) return;
    answered.current = true;
    const open = (joined?: '1') => router.replace(id ? { pathname: '/room/[id]', params: { id, joined } } : '/');
    const run = async () => {
      if (!id || !await isWidgetKey(key)) open();
      else if (answer === 'in') { await joinRoom(id); open('1'); }
      else if (answer === 'out') { await declineRoom(id); router.replace('/'); }
      else { await setProgress(id, answer === 'there' ? 'there' : 'on_the_way'); open(); }
    };
    // When the answer does not get through, the room opens with its own button for it.
    run().catch(() => open());
  }, [answer, declineRoom, id, joinRoom, key, remoteLoading, router, setProgress]);
  return <LoadingPage />;
}
