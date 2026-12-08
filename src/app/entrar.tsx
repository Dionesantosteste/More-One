import * as AppleAuthentication from 'expo-apple-authentication';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Button, tap } from '@/components/ui';
import { authErrorMessage, resetPassword, signInWithApple, signInWithEmail, signUpWithEmail } from '@/lib/auth';
import { colors, fonts } from '@/theme';

type Mode = 'signin' | 'signup';

const COPY: Record<Mode, { title: string; accent: string; sub: string; cta: string }> = {
  signin: {
    title: 'Que bom te ver',
    accent: 'de novo.',
    sub: 'Entre para continuar sua sequência de onde parou.',
    cta: 'Entrar',
  },
  signup: {
    title: 'Seu primeiro',
    accent: '+1 começa aqui.',
    sub: 'Crie sua conta para guardar hábitos, metas e desafios em qualquer aparelho.',
    cta: 'Criar conta',
  },
};

/** Campo escuro com ícone à esquerda e ação opcional à direita (olho da senha). */
function Field({
  icon,
  label,
  right,
  ...input
}: { icon: IconName; label: string; right?: React.ReactNode } & ComponentProps<typeof TextInput>) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputBox, focused && styles.inputFocused]}>
        <Icon name={icon} size={20} color={focused ? colors.lime : colors.mutedOnDark} />
        <TextInput
          {...input}
          onFocus={(e) => {
            setFocused(true);
            input.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            input.onBlur?.(e);
          }}
          placeholderTextColor="#7C8087"
          selectionColor={colors.lime}
          keyboardAppearance="dark"
          style={styles.input}
          accessibilityLabel={label}
        />
        {right}
      </View>
    </View>
  );
}

export default function Entrar() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>(params.mode === 'signup' ? 'signup' : 'signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const copy = COPY[mode];

  useEffect(() => {
    if (Platform.OS === 'ios') void AppleAuthentication.isAvailableAsync().then(setAppleAvailable);
  }, []);

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    tap();
    setMode(next);
    setError(null);
  };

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

  const apple = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await signInWithApple();
      if (res && router.canGoBack()) router.back();
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Digite seu e-mail acima para receber o link de nova senha.');
      emailRef.current?.focus();
      return;
    }
    try {
      await resetPassword(email);
      Alert.alert('Link enviado', `Confira ${email.trim()} para criar uma nova senha.`);
    } catch (e) {
      setError(authErrorMessage(e));
    }
  };

  const emailOk = /\S+@\S+\.\S+/.test(email);
  const valid = emailOk && password.length >= 6 && (mode === 'signin' || name.trim().length > 0);

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}
      >
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={styles.back} accessibilityRole="button" accessibilityLabel="Voltar" hitSlop={6}>
            <Icon name="chevron-left" size={22} color={colors.onDark} />
          </Pressable>
          <View style={styles.brand}>
            <View style={styles.mark}>
              <Text style={styles.markText}>+1</Text>
            </View>
            <Text style={styles.brandName}>One More</Text>
          </View>
          <View style={{ width: 44 }} />
        </View>

        <View style={{ gap: 12 }}>
          <Text style={styles.title} accessibilityRole="header">
            {copy.title}
            {'\n'}
            <Text style={{ color: colors.lime }}>{copy.accent}</Text>
          </Text>
          <Text style={styles.sub}>{copy.sub}</Text>
        </View>

        <View style={styles.segment} accessibilityRole="tablist">
          {(['signin', 'signup'] as Mode[]).map((m) => {
            const on = m === mode;
            return (
              <Pressable
                key={m}
                onPress={() => switchMode(m)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[styles.segItem, on && styles.segOn]}
              >
                <Text style={[styles.segText, on && styles.segTextOn]}>{m === 'signin' ? 'Entrar' : 'Criar conta'}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.card}>
          {mode === 'signup' ? (
            <Field
              icon="user"
              label="Como podemos te chamar?"
              value={name}
              onChangeText={setName}
              placeholder="Seu primeiro nome"
              autoCapitalize="words"
              textContentType="givenName"
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
            />
          ) : null}
          <Field
            ref={emailRef}
            icon="mail"
            label="E-mail"
            value={email}
            onChangeText={setEmail}
            placeholder="voce@email.com"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <Field
            ref={passwordRef}
            icon="lock"
            label="Senha"
            value={password}
            onChangeText={setPassword}
            placeholder={mode === 'signup' ? 'Mínimo de 6 caracteres' : 'Sua senha'}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            textContentType={mode === 'signup' ? 'newPassword' : 'password'}
            returnKeyType="go"
            onSubmitEditing={() => valid && void submit()}
            right={
              <Pressable
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={10}
                style={styles.eye}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              >
                <Icon name={showPassword ? 'eye-off' : 'eye'} size={20} color={colors.mutedOnDark} />
              </Pressable>
            }
          />

          {mode === 'signin' ? (
            <Pressable onPress={() => void forgot()} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'flex-end' }}>
              <Text style={styles.forgot}>Esqueci a senha</Text>
            </Pressable>
          ) : (
            <Text style={styles.hint}>{password.length > 0 && password.length < 6 ? `Faltam ${6 - password.length} caracteres.` : 'Use pelo menos 6 caracteres.'}</Text>
          )}
        </View>

        {error ? (
          <View style={styles.error} accessibilityRole="alert">
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <Button label={copy.cta} loading={busy} disabled={!valid} onPress={() => void submit()} />

        {appleAvailable ? (
          <>
            <View style={styles.divider}>
              <View style={styles.line} />
              <Text style={styles.or}>ou</Text>
              <View style={styles.line} />
            </View>
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={mode === 'signup' ? AppleAuthentication.AppleAuthenticationButtonType.SIGN_UP : AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
              cornerRadius={16}
              style={{ height: 54, opacity: busy ? 0.6 : 1 }}
              onPress={() => void apple()}
            />
          </>
        ) : null}

        <Text style={styles.legal}>Ao continuar, você concorda com os Termos de uso e a Política de privacidade do One More.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ink },
  content: { paddingHorizontal: 24, gap: 24, flexGrow: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.inkSoft, alignItems: 'center', justifyContent: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  markText: { fontFamily: fonts.display, fontSize: 15, color: colors.ink },
  brandName: { fontFamily: fonts.displaySemi, fontSize: 17, color: colors.onDark },
  title: { fontFamily: fonts.display, fontSize: 36, lineHeight: 40, letterSpacing: -1, color: colors.onDark },
  sub: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.mutedOnDark },
  segment: { flexDirection: 'row', backgroundColor: colors.inkSoft, borderRadius: 16, padding: 4 },
  segItem: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.lime },
  segText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.mutedOnDark },
  segTextOn: { fontFamily: fonts.bold, color: colors.ink },
  card: { backgroundColor: colors.inkSoft, borderRadius: 24, padding: 18, gap: 18 },
  label: { fontFamily: fonts.semibold, fontSize: 13, color: colors.mutedOnDark },
  inputBox: {
    minHeight: 54,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.inkBorder,
    backgroundColor: colors.ink,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  inputFocused: { borderColor: colors.lime },
  input: { flex: 1, minHeight: 50, fontFamily: fonts.medium, fontSize: 16, color: colors.onDark },
  eye: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  forgot: { fontFamily: fonts.semibold, fontSize: 14, color: colors.lime },
  hint: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedOnDark },
  error: { backgroundColor: 'rgba(232,97,60,0.16)', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 },
  errorText: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: colors.partner },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: colors.inkBorder },
  or: { fontFamily: fonts.medium, fontSize: 13, color: colors.mutedOnDark },
  legal: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: '#8A8E95', textAlign: 'center', marginTop: 'auto' },
});
