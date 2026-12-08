import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button } from '@/components/ui';
import { signOut } from '@/lib/auth';
import { AppProvider, useApp } from '@/state/app';
import { colors, fonts } from '@/theme';

void SplashScreen.preventAutoHideAsync();

function Brand() {
  return (
    <View style={styles.brand}>
      <View style={styles.mark}>
        <Text style={styles.markText}>+1</Text>
      </View>
      <Text style={styles.brandName}>One More</Text>
    </View>
  );
}

/** Enquanto o perfil carrega depois do login (em vez de tela branca). */
function Loading() {
  return (
    <View style={styles.center} accessibilityLabel="Carregando seus dados">
      <Brand />
      <ActivityIndicator color={colors.lime} size="large" />
      <Text style={styles.muted}>Preparando o seu dia…</Text>
    </View>
  );
}

function DataError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.center}>
      <Brand />
      <Text style={styles.title} accessibilityRole="alert">
        Não conseguimos abrir sua conta
      </Text>
      <Text style={styles.muted}>{message} Verifique a internet e tente de novo.</Text>
      <View style={{ alignSelf: 'stretch', gap: 10 }}>
        <Button label="Tentar de novo" onPress={onRetry} />
        <Button label="Sair da conta" variant="outlineDark" onPress={() => void signOut()} />
      </View>
    </View>
  );
}

function RootStack() {
  const { authReady, ready, user, profile, dataError, retryData } = useApp();
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });
  // A splash nativa fica até a primeira tela ter o que mostrar.
  const firstPaint = fontsLoaded && authReady && (ready || !!dataError);

  useEffect(() => {
    if (firstPaint) void SplashScreen.hideAsync();
  }, [firstPaint]);

  if (!fontsLoaded || !authReady) return null;
  if (user && dataError) return <DataError message={dataError.message} onRetry={retryData} />;
  if (user && !ready) return <Loading />;
  const inside = !!user && !!profile?.onboarded;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Protected guard={inside}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="assistente" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="compartilhar" options={{ presentation: 'fullScreenModal', contentStyle: { backgroundColor: colors.ink } }} />
        <Stack.Screen name="pro" options={{ presentation: 'modal' }} />
        <Stack.Screen name="desafio/[id]" />
        <Stack.Screen name="meta/[id]" />
        <Stack.Screen name="perfil" />
        <Stack.Screen name="parear" options={{ presentation: 'modal' }} />
      </Stack.Protected>
      <Stack.Protected guard={!inside}>
        <Stack.Screen name="welcome" options={{ contentStyle: { backgroundColor: colors.ink } }} />
        <Stack.Screen name="entrar" options={{ contentStyle: { backgroundColor: colors.ink } }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppProvider>
          <StatusBar style="dark" />
          <RootStack />
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', gap: 20, paddingHorizontal: 32 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 44, height: 44, borderRadius: 13, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  markText: { fontFamily: fonts.display, fontSize: 19, color: colors.ink },
  brandName: { fontFamily: fonts.displaySemi, fontSize: 22, color: colors.onDark },
  title: { fontFamily: fonts.display, fontSize: 24, color: colors.onDark, textAlign: 'center' },
  muted: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.mutedOnDark, textAlign: 'center' },
});
