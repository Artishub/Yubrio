import AsyncStorage from '@react-native-async-storage/async-storage';

const storageKey = '@yubrio/widget-key';

/** The buttons on the widget are links into the app that answer right away. With this key only our own widget can do that, not a link someone sends. */
export async function widgetKey() {
  const known = await AsyncStorage.getItem(storageKey);
  if (known) return known;
  const key = Array.from({ length: 3 }, () => Math.random().toString(36).slice(2)).join('');
  await AsyncStorage.setItem(storageKey, key);
  return key;
}

export async function isWidgetKey(key: string | undefined) {
  return Boolean(key) && key === await AsyncStorage.getItem(storageKey);
}
