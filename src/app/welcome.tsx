import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Chip } from '@/components/ui';
import { authErrorMessage, onboardingDraft, signInWithApple } from '@/lib/auth';
import { firebaseConfigured } from '@/lib/firebase';
import { Onboarding } from '@/screens/onboarding';
import { useApp } from '@/state/app';
import { colors, fonts } from '@/theme';

const AREAS = ['Saúde', 'Fé', 'Disciplina', 'Leitura', 'Relacionamento', 'Finanças', 'Mente'];

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const { user, profile } = useApp();
  const [areas, setAreas] = useState<string[]>(['Saúde', 'Fé', 'Disciplina']);
  const [name, setName] = useState(user?.displayName ?? '');
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<'name' | 'onboarding'>('name');
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'ios') void AppleAuthentication.isAvailableAsync().then(setAppleAvailable);
  }, []);

  // Logado mas sem perfil: nome e, em seguida, o primeiro acesso.
  const needsProfile = !!user && !profile?.onboarded;
  const chosenAreas = areas.length ? areas : onboardingDraft.areas;

  const toggle = (a: string) => setAreas((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));

  const toOnboarding = () => {
    if (name.trim()) setStage('onboarding');
  };

  const apple = async () => {
    setBusy(true);
    try {
      onboardingDraft.areas = areas;
      const res = await signInWithApple();
      if (res?.name) setName(res.name);
    } catch (e) {
      Alert.alert('Não foi possível entrar com a Apple', authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (needsProfile && stage === 'onboarding') {
    return <Onboarding name={name} areas={chosenAreas} onBack={() => setStage('name')} />;
  }

  if (needsProfile) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 56, paddingBottom: insets.bottom + 24 }]}>
        <Text style={styles.h1}>Como podemos te chamar?</Text>
        <Text style={styles.body}>Aparece só para você — e para quem você parear em Juntos.</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Seu primeiro nome"
          placeholderTextColor="#8A8E95"
          autoFocus
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={toOnboarding}
          style={styles.input}
          accessibilityLabel="Seu nome"
        />
        <View style={{ flex: 1 }} />
        <Button label="Continuar" disabled={!name.trim()} onPress={toOnboarding} />
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.ink }} contentContainerStyle={[styles.screen, { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24, flexGrow: 1 }]}>
      <View style={styles.brand}>
        <View style={styles.mark}>
          <Text style={styles.markText}>+1</Text>
        </View>
        <Text style={styles.brandName}>One More</Text>
      </View>

      <View style={{ gap: 14 }}>
        <Text style={styles.h1}>
          Um passo a mais.{'\n'}
          <Text style={{ color: colors.lime }}>Todo dia.</Text>
        </Text>
        <Text style={styles.body}>Hábitos, metas e desafios num lugar só. Você marca o dia em um toque e vê onde está chegando.</Text>
      </View>

      <View style={{ gap: 12 }}>
        <Text style={styles.label}>O que você quer construir?</Text>
        <View style={styles.areas}>
          {AREAS.map((a) => (
            <Chip key={a} label={a} dark selected={areas.includes(a)} onPress={() => toggle(a)} />
          ))}
        </View>
      </View>

      <View style={{ flex: 1, minHeight: 24 }} />

      {!firebaseConfigured ? <Text style={styles.warn}>Configuração do Firebase ausente (.env). Veja o README.</Text> : null}

      <View style={{ gap: 10 }}>
        {appleAvailable ? (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
            cornerRadius={16}
            style={{ height: 54, opacity: busy ? 0.6 : 1 }}
            onPress={() => void apple()}
          />
        ) : null}
        <Button
          label={appleAvailable ? 'Continuar com e-mail' : 'Começar com e-mail'}
          variant={appleAvailable ? 'outlineDark' : 'primary'}
          onPress={() => {
            onboardingDraft.areas = areas;
            router.push({ pathname: '/entrar', params: { mode: 'signup' } });
          }}
        />
        <Pressable onPress={() => router.push({ pathname: '/entrar', params: { mode: 'signin' } })} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={styles.signin}>
            Já tem conta? <Text style={{ color: colors.lime, fontFamily: fonts.semibold }}>Entrar</Text>
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ink, paddingHorizontal: 24, gap: 32 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  markText: { fontFamily: fonts.display, fontSize: 18, color: colors.ink },
  brandName: { fontFamily: fonts.displaySemi, fontSize: 20, color: colors.onDark },
  h1: { fontFamily: fonts.display, fontSize: 42, lineHeight: 44, letterSpacing: -1.2, color: colors.onDark },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.mutedOnDark },
  label: { fontFamily: fonts.semibold, fontSize: 13, letterSpacing: 1, textTransform: 'uppercase', color: colors.mutedOnDark },
  areas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { minHeight: 56, borderRadius: 16, borderWidth: 1, borderColor: colors.inkBorder, backgroundColor: colors.inkSoft, paddingHorizontal: 16, fontFamily: fonts.medium, fontSize: 18, color: colors.onDark },
  signin: { textAlign: 'center', fontFamily: fonts.body, fontSize: 14, color: colors.mutedOnDark },
  warn: { fontFamily: fonts.semibold, fontSize: 13, color: colors.partner },
});
