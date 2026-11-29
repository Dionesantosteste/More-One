import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../contexts/AuthContext';
import { StatusBar } from 'expo-status-bar';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { setupNotificationHandler } from '../services/notifications';

function useGlobalErrorHandler() {
  useEffect(() => {
    // React Native expõe erros não tratados via ErrorUtils
    const prev = (global as any).ErrorUtils?.getGlobalHandler?.();
    (global as any).ErrorUtils?.setGlobalHandler?.((error: Error, isFatal: boolean) => {
      console.error(`[GlobalError] ${isFatal ? 'FATAL' : 'não-fatal'}: ${error.message}`);
      console.error('[GlobalError] Stack:', error.stack);
      prev?.(error, isFatal);
    });
    return () => {
      if (prev) (global as any).ErrorUtils?.setGlobalHandler?.(prev);
    };
  }, []);
}

export default function RootLayout() {
  useGlobalErrorHandler();

  useEffect(() => {
    setupNotificationHandler();
  }, []);

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <AuthProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: '#F8F7F3' },
              animation: 'fade',
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="auth" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="meta" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="goal" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="program" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="journey" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="couple" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="share-moment" options={{ animation: 'slide_from_bottom' }} />
          </Stack>
        </AuthProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
