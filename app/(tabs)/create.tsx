import { useLocalSearchParams, useRouter, useSegments } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { CreateRoomSheet } from '@/components/sheets';
import { colors } from '@/design/tokens';
import { useDemo } from '@/stores/demo-store';

export default function CreateRoomScreen() {
  const router = useRouter();
  const { with: withPerson } = useLocalSearchParams<{ with?: string }>();
  const segments = useSegments();
  const isFocused = segments[segments.length - 1] === 'create';
  const { me, people, circles, addRoom } = useDemo();

  // The tab keeps its parameters, so the next tap on "Open" must start without a chosen friend.
  const leave = () => router.setParams({ with: undefined });

  return <View style={styles.root}>
    <CreateRoomSheet
      visible={isFocused}
      creatorId={me.id}
      circles={circles}
      people={people}
      withPerson={withPerson}
      onClose={() => { leave(); router.replace('/(tabs)'); }}
      onCreate={async (room) => {
        const id = await addRoom(room);
        leave();
        router.replace({ pathname: '/room/[id]', params: { id } });
      }}
    />
  </View>;
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.canvas } });
