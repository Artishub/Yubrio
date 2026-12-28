import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { copy, locale } from '@/design/copy';
import { brand } from '@/design/tokens';
import { deletePushToken, savePushToken } from '@/lib/backend/repositories';

/** "ask" means nobody has been asked yet, "off" that notifications are turned off in the phone's settings. */
export type PushStatus = 'on' | 'off' | 'ask' | 'unavailable';
/** The buttons on "Max asks: a beer at 6:30 PM?". */
export const joinAction = 'join', declineAction = 'decline';
const deviceKey = '@yubrio/push-device', declinedKey = '@yubrio/push-declined';

const projectId = () => Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
const toStatus = (status: string): PushStatus => status === 'granted' ? 'on' : status === 'denied' ? 'off' : 'ask';

/** The web, simulators and builds without an Expo project cannot receive anything. */
export async function getPushStatus(): Promise<PushStatus> {
  if (Platform.OS === 'web' || !Device.isDevice || !projectId()) return 'unavailable';
  const notifications = await import('expo-notifications');
  return toStatus((await notifications.getPermissionsAsync()).status);
}

/** Tells the database where to reach this phone. The system question appears only with `ask`. */
export async function connectDevice(ask = false): Promise<PushStatus> {
  let status = await getPushStatus();
  if (status === 'unavailable') return status;
  const notifications = await import('expo-notifications');
  if (Platform.OS === 'android') await notifications.setNotificationChannelAsync('default', { name: 'Yubrio', importance: notifications.AndroidImportance.HIGH, vibrationPattern: [0, 180], lightColor: brand });
  if (status === 'ask' && ask) status = toStatus((await notifications.requestPermissionsAsync()).status);
  if (status !== 'on') return status;
  await notifications.setNotificationCategoryAsync('ask', [
    { identifier: joinAction, buttonTitle: copy.home.join, options: { opensAppToForeground: true } },
    { identifier: declineAction, buttonTitle: copy.home.decline, options: { opensAppToForeground: true } },
  ]);
  const { data: token } = await notifications.getExpoPushTokenAsync({ projectId: projectId() });
  await savePushToken(token, Platform.OS, locale.slice(0, 2), Intl.DateTimeFormat().resolvedOptions().timeZone);
  await AsyncStorage.setItem(deviceKey, token);
  return status;
}

/** Before signing out, so that this phone no longer receives what is meant for that account. */
export async function disconnectDevice() {
  const token = await AsyncStorage.getItem(deviceKey);
  if (!token) return;
  await deletePushToken(token);
  await AsyncStorage.removeItem(deviceKey);
}

/** The app offers it once. Whoever says no finds the switch on their own page. */
export async function mayOfferPush() {
  return await getPushStatus() === 'ask' && !await AsyncStorage.getItem(declinedKey);
}
export async function declinePush() {
  await AsyncStorage.setItem(declinedKey, '1');
}
