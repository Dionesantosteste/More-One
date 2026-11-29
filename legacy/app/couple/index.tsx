/**
 * Casal — criar convite (código + QR), ver status ou desconectar.
 */

import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import Button from '../../components/Button';
import { borderRadius, colors, fontSize, fontWeight, shadows, spacing, typography } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import {
  coupleInviteDeepLink,
  createCoupleInvite,
  CoupleError,
  endCouple,
  getOpenCoupleForUser,
  partnerDisplayName,
} from '../../services/couples';
import { cancelPendingInvitesForCouple } from '../../services/taskInvites';
import type { Couple } from '../../types/couple';

export default function CoupleScreen() {
  const { user, account } = useAuth();
  const [couple, setCouple] = useState<Couple | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      setCouple(await getOpenCoupleForUser(user.uid));
    } catch (error) {
      console.error('Erro ao carregar casal:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void load();
    }, [load]),
  );

  const handleCreate = async () => {
    if (!user || busy) return;
    setBusy(true);
    try {
      const created = await createCoupleInvite(user.uid, account?.displayName);
      setCouple(created);
    } catch (error) {
      const reason = error instanceof CoupleError ? error.reason : null;
      Alert.alert(
        'Não deu certo',
        reason === 'already_coupled'
          ? 'Você já tem um vínculo de casal em andamento.'
          : 'Não foi possível criar o convite. Tente de novo.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    if (!couple) return;
    try {
      await Share.share({
        message: `Entre no meu casal no One More com o código ${couple.inviteCode} ou abra: ${coupleInviteDeepLink(couple.inviteCode)}`,
      });
    } catch {
      // usuário cancelou
    }
  };

  const handleDisconnect = () => {
    if (!user || !couple) return;
    Alert.alert(
      'Desconectar',
      'O vínculo será encerrado e os convites de tarefa pendentes serão cancelados.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Desconectar',
          style: 'destructive',
          onPress: () => void doDisconnect(),
        },
      ],
    );
  };

  const doDisconnect = async () => {
    if (!user || !couple || busy) return;
    setBusy(true);
    try {
      // Cancela convites antes de encerrar (queries exigem ser from/to do invite).
      await cancelPendingInvitesForCouple(couple.id, user.uid);
      await endCouple(user.uid, couple.id);
      setCouple(null);
    } catch (error) {
      console.error('Erro ao desconectar casal:', error);
      Alert.alert('Não deu certo', 'Não foi possível desconectar agora.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]} edges={['top', 'bottom']}>
        <ActivityIndicator color={colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12} accessibilityLabel="Voltar">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <Text style={styles.kicker}>CASAL</Text>
        <Text style={styles.title}>Tarefas a dois</Text>
        <Text style={styles.subtitle}>
          Conecte com seu parceiro por QR ou código. Depois, um envia tarefas e o outro aceita.
        </Text>

        {!couple ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Ainda sem vínculo</Text>
            <Text style={styles.cardBody}>
              Crie um convite e mostre o QR, ou entre com o código de quem já criou.
            </Text>
            <Button title="Criar convite" onPress={() => void handleCreate()} loading={busy} disabled={busy} />
            <Button title="Entrar com código" variant="secondary" onPress={() => router.push('/couple/join')} />
            <Button title="Escanear QR" variant="ghost" onPress={() => router.push('/couple/scan')} />
          </View>
        ) : couple.status === 'pending' ? (
          <View style={styles.card}>
            <Text style={styles.cardKicker}>AGUARDANDO PARCEIRO</Text>
            <Text style={styles.cardTitle}>Mostre este QR</Text>
            <View style={styles.qrWrap}>
              <QRCode
                value={coupleInviteDeepLink(couple.inviteCode)}
                size={180}
                backgroundColor={colors.surface}
                color={colors.text}
              />
            </View>
            <Text style={styles.code}>{couple.inviteCode}</Text>
            <Text style={styles.cardBody}>Ou compartilhe o código por mensagem.</Text>
            <Button title="Compartilhar código" onPress={() => void handleShare()} />
            <Button title="Cancelar convite" variant="ghost" onPress={handleDisconnect} disabled={busy} />
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardKicker}>CONECTADO</Text>
            <Text style={styles.cardTitle}>
              Com {user ? partnerDisplayName(couple, user.uid) : 'parceiro'}
            </Text>
            <Text style={styles.cardBody}>
              Na tela Hoje, use o ícone de enviar ao lado da tarefa para mandar um convite.
            </Text>
            <Button title="Desconectar" variant="secondary" onPress={handleDisconnect} disabled={busy} />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  content: {
    paddingHorizontal: spacing.xl,
    flex: 1,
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
    marginBottom: spacing.xl,
  },
  card: {
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: spacing.md,
    ...shadows.card,
  },
  cardKicker: {
    ...typography.label,
    color: colors.accent,
  },
  cardTitle: {
    ...typography.titleSm,
  },
  cardBody: {
    ...typography.body,
    color: colors.textSecondary,
    lineHeight: 22,
  },
  qrWrap: {
    alignSelf: 'center',
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  code: {
    fontSize: fontSize.huge,
    fontWeight: fontWeight.bold,
    letterSpacing: 6,
    textAlign: 'center',
    color: colors.text,
  },
});
