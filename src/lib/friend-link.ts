import AsyncStorage from '@react-native-async-storage/async-storage';

const key = '@yubrio/friend-link';

/** Someone opened a friend link before signing in. It opens again once they have an account. */
export async function rememberFriendLink(handle: string) {
  await AsyncStorage.setItem(key, handle);
}

export async function takeFriendLink() {
  const handle = await AsyncStorage.getItem(key);
  if (handle) await AsyncStorage.removeItem(key);
  return handle;
}
