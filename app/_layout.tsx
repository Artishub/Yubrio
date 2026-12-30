import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { Stack, usePathname, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito/800ExtraBold';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DemoProvider, useDemo } from '@/stores/demo-store';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/query/client';
import { AuthProvider, useAuth } from '@/stores/auth-store';
import { AuthScreen } from '@/components/auth-screen';
import { ColorPages } from '@/components/motion';
import { takeFriendLink } from '@/lib/friend-link';
import { NameScreen } from '@/components/name-screen';
import { connectDevice } from '@/lib/notifications/device';
import { useNotificationTaps } from '@/lib/notifications/taps';
import { useWidgetUpdates } from '@/lib/widget/updates';
import { locale } from '@/design/copy';
import { useColors } from '@/design/tokens';

// Tells browsers and screen readers which language they are reading.
if (Platform.OS === 'web') document.documentElement.lang = locale;

// The start image stays until the first screen can be drawn.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold, Gabarito_700Bold, Gabarito_800ExtraBold });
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
  // The color of browser bars. A colored page sets its own (Colored in src/components/ui.tsx).
  useEffect(() => { if (Platform.OS === 'web') document.documentElement.style.backgroundColor = `var(--page, ${colors.page})`; }, [colors.page]);
  useNotificationTaps();
  useWidgetUpdates();
  useEffect(() => { if (remoteActive) void connectDevice().catch(() => undefined); }, [remoteActive]);
  const publicRoute = pathname.startsWith('/add/');
  if (starting) return <View style={{ flex: 1, backgroundColor: colors.page }} />;
  if (!demoMode && !session && !publicRoute) return <AuthScreen />;
  if (needsName) return <NameScreen />;
  // Not a native modal: these open from sheets, and iOS cannot close one modal while it opens the next.
  // Their color grows out of the finger instead (src/components/motion.tsx).
  const inColor = { animation: 'none' } as const;
  const toFillIn = { ...inColor, gestureEnabled: false } as const;
  return <ColorPages><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.page } }}>
    {/* First, because a new account starts on the first one listed here. */}
    <Stack.Screen name="(tabs)" />
    <Stack.Screen name="room/[id]" options={inColor} /><Stack.Screen name="round/[id]" options={inColor} />
    <Stack.Screen name="new" options={toFillIn} /><Stack.Screen name="free" options={toFillIn} /><Stack.Screen name="figure" options={toFillIn} />
  </Stack></ColorPages>;
}
