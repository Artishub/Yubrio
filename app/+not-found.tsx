import { useRouter } from 'expo-router';
import { Button, Question } from '@/components/ui';
import { copy } from '@/design/copy';

/** An address that does not exist, usually a link that was cut off. */
export default function NotFoundScreen() {
  const router = useRouter();
  const toHome = () => router.replace('/');
  return <Question title={copy.notFound.title} hint={copy.notFound.text} onClose={toHome} footer={<Button label={copy.room.toHome} onPress={toHome} />} />;
}
