import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Button, IconButton } from '@/components/ui';
import { authErrorMessage, resetPassword, signInWithEmail, signUpWithEmail } from '@/lib/auth';
import { colors, fonts, type } from '@/theme';

export default function Entrar() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'signin' | 'signup'>(params.mode === 'signup' ? 'signup' : 'signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      if (mode === 'signup') await signUpWithEmail(name, email, password);
      else await signInWithEmail(email, password);
      if (router.canGoBack()) router.back();
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    if (!email.trim()) {
      setError('Digite seu e-mail para receber o link de nova senha.');
      return;
    }
    try {
      await resetPassword(email);
      Alert.alert('Link enviado', 'Confira seu e-mail para criar uma nova senha.');
    } catch (e) {
      setError(authErrorMessage(e));
    }
  };

  const valid = /\S+@\S+\.\S+/.test(email) && password.length >= 6 && (mode === 'signin' || name.trim().length > 0);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.screen, { paddingTop: 16, paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.top}>
          <Text style={type.h2}>{mode === 'signup' ? 'Criar conta' : 'Entrar'}</Text>
          <IconButton label="Fechar" onPress={() => router.back()}>
            <Icon name="close" size={20} />
          </IconButton>
        </View>

        {mode === 'signup' ? (
          <View style={styles.field}>
            <Text style={styles.label}>Nome</Text>
            <TextInput value={name} onChangeText={setName} autoCapitalize="words" textContentType="givenName" style={styles.input} accessibilityLabel="Nome" />
          </View>
        ) : null}
        <View style={styles.field}>
          <Text style={styles.label}>E-mail</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            style={styles.input}
            accessibilityLabel="E-mail"
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Senha</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType={mode === 'signup' ? 'newPassword' : 'password'}
            onSubmitEditing={() => valid && void submit()}
            style={styles.input}
            accessibilityLabel="Senha"
          />
          {mode === 'signup' ? <Text style={type.small}>Pelo menos 6 caracteres.</Text> : null}
        </View>

        {error ? (
          <Text style={styles.error} accessibilityRole="alert">
            {error}
          </Text>
        ) : null}

        <Button label={mode === 'signup' ? 'Criar conta' : 'Entrar'} variant="dark" loading={busy} disabled={!valid} onPress={() => void submit()} />

        <View style={styles.links}>
          <Pressable onPress={() => setMode(mode === 'signup' ? 'signin' : 'signup')} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.link}>{mode === 'signup' ? 'Já tenho conta' : 'Criar uma conta'}</Text>
          </Pressable>
          {mode === 'signin' ? (
            <Pressable onPress={() => void forgot()} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.link}>Esqueci a senha</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, gap: 18 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  field: { gap: 6 },
  label: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  input: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 16, color: colors.ink },
  error: { fontFamily: fonts.semibold, fontSize: 14, color: colors.danger },
  links: { flexDirection: 'row', justifyContent: 'space-between' },
  link: { fontFamily: fonts.semibold, fontSize: 14, color: colors.indigo },
});
