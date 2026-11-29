/**
 * Entrar no casal com código (digitado ou via deep link / QR).
 */

import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Button from '../../components/Button';
import { borderRadius, colors, fontSize, fontWeight, spacing, typography } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import {
  CoupleError,
  getCoupleByInviteCode,
  joinCouple,
  normalizeCoupleInviteCode,
} from '../../services/couples';
import type { Couple } from '../../types/couple';

const JOIN_ERROR_MESSAGE: Record<string, string> = {
  invalid_code: 'Digite o código completo que você recebeu.',
  not_found: 'Não encontramos nenhum convite com esse código.',
  not_pending: 'Este convite não está mais disponível.',
  full: 'Este casal já está completo.',
  already_member: 'Você já faz parte deste vínculo.',
  already_coupled: 'Você já tem um vínculo de casal. Desconecte antes de entrar em outro.',
  self_join: 'Esse é o seu próprio código.',
};

export default function JoinCoupleScreen() {
  const { user, account } = useAuth();
  const params = useLocalSearchParams<{ code?: string }>();

  const [code, setCode] = useState('');
  const [preview, setPreview] = useState<Couple | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [joining, setJoining] = useState(false);

  const normalized = normalizeCoupleInviteCode(code);

  useEffect(() => {
    const fromLink = typeof params.code === 'string' ? params.code : '';
    if (fromLink) {
      setCode(normalizeCoupleInviteCode(fromLink));
    }
  }, [params.code]);

  useEffect(() => {
    if (normalized.length === 6) {
      void handleSearch(normalized);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- busca automática só quando o código completa 6 chars
  }, [normalized]);

  const handleSearch = async (value?: string) => {
    const target = normalizeCoupleInviteCode(value ?? code);
    if (target.length < 4) {
      setError(JOIN_ERROR_MESSAGE.invalid_code);
      return;
    }

    setSearching(true);
    setError(null);
    setPreview(null);

    try {
      const found = await getCoupleByInviteCode(target);
      if (!found) setError(JOIN_ERROR_MESSAGE.not_found);
      else if (found.status !== 'pending') setError(JOIN_ERROR_MESSAGE.not_pending);
      else setPreview(found);
    } catch (searchError) {
      console.error('Erro ao buscar casal:', searchError);
      setError('Não foi possível buscar o código agora. Tente de novo.');
    } finally {
      setSearching(false);
    }
  };

  const handleJoin = async () => {
    if (!user || !preview) {
      Alert.alert('Entre na sua conta', 'Faça login para conectar com o parceiro.');
      return;
    }

    setJoining(true);
    setError(null);

    try {
      await joinCouple(user.uid, preview.inviteCode, account?.displayName);
      Alert.alert('Conectados', `Você e ${preview.createdByName} estão no mesmo casal.`, [
        { text: 'Ok', onPress: () => router.replace('/couple') },
      ]);
    } catch (joinError) {
      const reason = joinError instanceof CoupleError ? joinError.reason : null;
      console.error('Erro ao entrar no casal:', joinError);
      setError(
        reason ? JOIN_ERROR_MESSAGE[reason] ?? 'Não foi possível conectar. Tente de novo.' : 'Não foi possível conectar. Tente de novo.',
      );
      setJoining(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12} accessibilityLabel="Fechar">
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.kicker}>ENTRAR NO CASAL</Text>
          <Text style={styles.title}>Qual é o código?</Text>
          <Text style={styles.subtitle}>São 6 caracteres, ou escaneie o QR do parceiro.</Text>

          <TextInput
            style={styles.codeInput}
            value={code}
            onChangeText={(value) => {
              setCode(value.toUpperCase());
              setPreview(null);
              setError(null);
            }}
            placeholder="A1B2C3"
            placeholderTextColor={colors.textTertiary}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={10}
            returnKeyType="search"
            onSubmitEditing={() => void handleSearch()}
            autoFocus={!params.code}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {preview ? (
            <View style={styles.card}>
              <Text style={styles.cardKicker}>VOCÊ VAI CONECTAR COM</Text>
              <Text style={styles.cardTitle}>{preview.createdByName}</Text>
              <Text style={styles.cardBody}>
                Depois de entrar, vocês podem enviar tarefas um para o outro na tela Hoje.
              </Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          {preview ? (
            <Button title="Conectar" onPress={() => void handleJoin()} loading={joining} disabled={joining} />
          ) : (
            <Button
              title="Buscar código"
              onPress={() => void handleSearch()}
              loading={searching}
              disabled={searching || normalized.length < 4}
            />
          )}
          <Button title="Escanear QR" variant="ghost" onPress={() => router.push('/couple/scan')} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  header: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  kicker: {
    ...typography.label,
    color: colors.primary,
  },
  title: {
    ...typography.title,
    marginTop: spacing.xs,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    lineHeight: 22,
    marginTop: spacing.sm,
  },
  codeInput: {
    marginTop: spacing.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.lg,
    fontSize: fontSize.huge,
    fontWeight: fontWeight.bold,
    letterSpacing: 8,
    textAlign: 'center',
    color: colors.text,
  },
  error: {
    ...typography.caption,
    color: colors.error,
    marginTop: spacing.md,
    lineHeight: 19,
  },
  card: {
    marginTop: spacing.xl,
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: spacing.xs,
  },
  cardKicker: {
    ...typography.label,
    color: colors.accent,
  },
  cardTitle: {
    ...typography.titleSm,
  },
  cardBody: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 19,
    marginTop: spacing.sm,
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    backgroundColor: colors.background,
    gap: spacing.sm,
  },
});
