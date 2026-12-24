import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { Stack, usePathname, useRouter } from 'expo-router';
import type { NotificationResponse } from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DemoProvider, useDemo } from '@/stores/demo-store';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/query/client';
import { AuthProvider, useAuth } from '@/stores/auth-store';
import { AuthScreen } from '@/components/auth-screen';
import { takeFriendLink } from '@/lib/friend-link';
import { NameScreen } from '@/components/name-screen';
import { registerForPushNotificationsAsync } from '@/lib/notifications/register';
import { persistPushToken } from '@/lib/supabase/repositories';
import { locale } from '@/design/copy';
import { useColors } from '@/design/tokens';

// Tells browsers and screen readers which language they are reading.
if (Platform.OS === 'web') document.documentElement.lang = locale;

// The start image stays until the first screen can be drawn.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold });
  return <SafeAreaProvider><QueryClientProvider client={queryClient}><AuthProvider><DemoProvider><StatusBar style="auto" /><RootNavigator ready={fontsLoaded || Boolean(fontError)} /></DemoProvider></AuthProvider></QueryClientProvider></SafeAreaProvider>;
}

function RootNavigator({ ready }: { ready: boolean }) {
  const colors = useColors();
  const { loading, session, demoMode } = useAuth();
  const { needsName, remoteActive } = useDemo();
  const router = useRouter();
  const pathname = usePathname();
  const starting = loading || !ready;
  useEffect(() => { if (!starting) SplashScreen.hide(); }, [starting]);
  useEffect(() => {
    if (!remoteActive || needsName) return;
    void takeFriendLink().then((handle) => { if (handle) router.push({ pathname: '/add/[handle]', params: { handle } }); });
  }, [needsName, remoteActive, router]);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let cancelled = false;
    let subscription: { remove: () => void } | undefined;
    void import('expo-notifications').then((notifications) => {
      if (cancelled) return;
      const openFromNotification = (response: NotificationResponse) => { const route = response.notification.request.content.data?.route; if (typeof route === 'string') router.push(route as any); };
      subscription = notifications.addNotificationResponseReceivedListener(openFromNotification);
      void notifications.getLastNotificationResponseAsync().then((response) => { if (!cancelled && response) openFromNotification(response); });
    });
    return () => { cancelled = true; subscription?.remove(); };
  }, [router]);
  useEffect(() => {
    if (Platform.OS === 'web' || demoMode || !session) return;
    let cancelled = false;
    void registerForPushNotificationsAsync({ requestPermission: false }).then((token) => { if (!cancelled && token) void persistPushToken(token).catch(() => undefined); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [demoMode, session]);
  const publicRoute = pathname === '/auth/callback' || pathname.startsWith('/add/');
  if (starting) return <View style={{ flex: 1, backgroundColor: colors.page }} />;
  if (!demoMode && !session && !publicRoute) return <AuthScreen />;
  if (needsName) return <NameScreen />;
  // Not a native modal: these open from sheets, and iOS cannot close one modal while it opens the next.
  const fromBelow = { animation: 'slide_from_bottom', gestureEnabled: false } as const;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.page } }}>
    <Stack.Screen name="new" options={fromBelow} /><Stack.Screen name="free" options={fromBelow} /><Stack.Screen name="figure" options={fromBelow} />
  </Stack>;
}
