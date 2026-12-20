import '@/lib/polyfills';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CaptchaProvider } from '@/components/turnstile';
import { AuthProvider, useAuth } from '@/lib/auth';
import { CACHE_MAX_AGE, persister, queryClient } from '@/lib/query';
import { colors, gradient } from '@/theme';

function Gate() {
  const { session, loading, needsVerification } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const inLogin = segments[0] === 'login';
    const inOnboarding = segments[0] === 'onboarding';
    const inVerify = segments[0] === 'verify';
    const inForgot = segments[0] === 'forgot-password';
    const inReset = segments[0] === 'reset-password';

    if (!session) {
      if (!inLogin && !inOnboarding && !inForgot && !inReset) router.replace('/login');
      return;
    }
    if (needsVerification) {
      // Un enlace de recuperación abre una sesión temporal: no debe desviarse
      // a /verify antes de definir la nueva contraseña.
      if (!inVerify && !inReset) router.replace('/verify');
      return;
    }
    if (inLogin || inOnboarding || inVerify || inForgot) router.replace('/');
  }, [session, loading, needsVerification, segments, router]);

  if (loading) {
    return (
      <View style={styles.loading}>
        <LinearGradient
          colors={gradient.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.loadingMark}>
          <Text style={styles.loadingMarkLetter}>C</Text>
        </LinearGradient>
        <Text style={styles.loadingBrand}>Controlia</Text>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="login" />
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="verify" />
      <Stack.Screen name="password" />
      <Stack.Screen name="forgot-password" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="reset-password" options={{ animation: 'fade' }} />
      <Stack.Screen
        name="supplier/edit"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="product/edit"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="store/index"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="store/edit"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="category/index"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="category/edit"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen name="client/index" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="user/index" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="purchase-ideas/index" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen
        name="purchase-ideas/edit"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen name="purchases/index" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen
        name="purchases/edit"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen name="supply/index" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen
        name="supply/new"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="supply/receive"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen name="reset" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="cash" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen
        name="cash/open"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="cash/close"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen name="sales/index" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="sales/day" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="channels" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="posts/index" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen
        name="posts/edit"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="client/edit"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="order/new"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen name="order/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen
        name="order/deliver"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="order/refund"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="order/reschedule"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{ persister, maxAge: CACHE_MAX_AGE, buster: 'v1' }}>
        <AuthProvider>
          <CaptchaProvider>
            <StatusBar style="light" />
            <Gate />
          </CaptchaProvider>
        </AuthProvider>
      </PersistQueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: colors.background,
  },
  loadingMark: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingMarkLetter: {
    color: colors.white,
    fontSize: 26,
    fontWeight: '800',
  },
  loadingBrand: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.2,
  },
});
