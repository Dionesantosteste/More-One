import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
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
import { ENABLE_COUPLE_TASKS } from '../../constants/featureFlags';
import { effectivePlan, PLAN_LABEL } from '../../constants/plans';
import { borderRadius, colors, fontSize, fontWeight, spacing, typography } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { ensureNotificationPermissions, getNotificationPermissionStatus, openAppNotificationSettings } from '../../services/notifications';
import { formatFullDate } from '../../utils/todayUtils';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, account, signOut, updateUserProfile } = useAuth();
  const [nameInput, setNameInput] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState<'granted' | 'denied' | 'undetermined'>(
    'undetermined',
  );

  useEffect(() => {
    setNameInput(account?.displayName ?? '');
  }, [account?.displayName]);

  useEffect(() => {
    loadNotificationStatus();
  }, []);

  const loadNotificationStatus = async () => {
    const status = await getNotificationPermissionStatus();
    setNotificationStatus(status);
  };

  const handleSaveDisplayName = async () => {
    const trimmed = nameInput.trim();
    if (trimmed === (account?.displayName ?? '').trim()) return;

    setSavingName(true);
    try {
      await updateUserProfile({ displayName: trimmed });
    } catch {
      Alert.alert('Erro', 'Não foi possível salvar o nome. Tente de novo.');
    } finally {
      setSavingName(false);
    }
  };

  const handleRequestNotifications = async () => {
    const granted = await ensureNotificationPermissions();
    if (granted) {
      setNotificationStatus('granted');
      Alert.alert('Ativado', 'Você receberá lembretes dos seus hábitos.');
      return;
    }

    setNotificationStatus('denied');
    Alert.alert(
      'Permissão negada',
      'Toque em “Ativar notificações” para abrir os ajustes do One More e ligar as notificações.',
      [
        { text: 'Agora não', style: 'cancel' },
        {
          text: 'Ativar notificações',
          onPress: () => {
            void openAppNotificationSettings();
          },
        },
      ],
    );
  };

  const handleSignOut = () => {
    Alert.alert('Sair', 'Tem certeza que deseja sair?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sair',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/auth');
        },
      },
    ]);
  };

  const displayName = account?.displayName?.trim();
  const plan = effectivePlan(account);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.kicker}>PERFIL</Text>
        <Text style={styles.title}>{displayName || 'Sua conta'}</Text>

        <View style={styles.card}>
          <View style={styles.identity}>
            <View style={styles.avatar}>
              <Ionicons name="person-outline" size={28} color={colors.primary} />
            </View>
            <View style={styles.identityCopy}>
              <Text style={styles.email}>{user?.email ?? 'Conta'}</Text>
              {account?.createdAt ? (
                <Text style={styles.since}>Membro desde {formatFullDate(account.createdAt)}</Text>
              ) : null}
            </View>
          </View>

          <View style={styles.divider} />

          <Text style={styles.label}>NOME PARA SAUDAÇÃO</Text>
          <Text style={styles.hint}>Aparece na tela Hoje (ex.: Bom dia, Maria).</Text>
          <TextInput
            style={styles.input}
            value={nameInput}
            onChangeText={setNameInput}
            placeholder="Seu nome"
            placeholderTextColor={colors.textTertiary}
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={80}
            returnKeyType="done"
            onSubmitEditing={handleSaveDisplayName}
          />
          <Button
            title="Salvar nome"
            onPress={handleSaveDisplayName}
            loading={savingName}
            disabled={savingName || nameInput.trim() === (account?.displayName ?? '').trim()}
          />
        </View>

        <Text style={styles.sectionTitle}>Em grupo</Text>
        <View style={styles.card}>
          <SettingRow
            icon="people-outline"
            label="Programas"
            onPress={() => router.push('/program')}
          />
          <Text style={styles.hint}>
            Crie uma meta em grupo ou entre com um código de convite.
          </Text>

          {ENABLE_COUPLE_TASKS ? (
            <>
              <View style={styles.divider} />
              <SettingRow
                icon="heart-outline"
                label="Casal"
                onPress={() => router.push('/couple')}
              />
              <Text style={styles.hint}>
                Conecte por QR ou código e envie tarefas para o parceiro aceitar.
              </Text>
            </>
          ) : null}

          <View style={styles.divider} />

          <SettingRow
            icon="sparkles-outline"
            label="Plano"
            badge={PLAN_LABEL[plan]}
            badgeColor={plan === 'pro' ? colors.primary : colors.textTertiary}
            onPress={() => router.push('/program/pro')}
          />
        </View>

        <Text style={styles.sectionTitle}>Ajustes</Text>
        <View style={styles.card}>
          <NotificationSettingRow
            status={notificationStatus}
            onPress={handleRequestNotifications}
          />
          <View style={styles.divider} />
          <SettingRow icon="help-circle-outline" label="Ajuda e suporte" />
          <View style={styles.divider} />
          <SettingRow icon="information-circle-outline" label="Sobre o One More" />
        </View>

        <Button title="Sair da conta" onPress={handleSignOut} variant="secondary" style={styles.signOut} />
        <Text style={styles.version}>Versão 1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function SettingRow({
  icon,
  label,
  badge,
  badgeColor,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  badge?: string;
  badgeColor?: string;
  onPress?: () => void;
}) {
  return (
    <TouchableOpacity style={styles.settingRow} activeOpacity={0.7} onPress={onPress}>
      <Ionicons name={icon} size={22} color={colors.textSecondary} />
      <Text style={styles.settingLabel}>{label}</Text>
      {badge ? (
        <Text style={[styles.statusBadge, { color: badgeColor ?? colors.textTertiary }]}>{badge}</Text>
      ) : null}
      <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
    </TouchableOpacity>
  );
}

function NotificationSettingRow({
  status,
  onPress,
}: {
  status: 'granted' | 'denied' | 'undetermined';
  onPress: () => void;
}) {
  const statusLabel = status === 'granted' ? 'Ativo' : status === 'denied' ? 'Negado' : 'Inativo';
  const statusColor =
    status === 'granted' ? colors.success : status === 'denied' ? colors.accent : colors.textTertiary;

  return (
    <TouchableOpacity style={styles.settingRow} activeOpacity={0.7} onPress={onPress}>
      <Ionicons name="notifications-outline" size={22} color={colors.textSecondary} />
      <Text style={styles.settingLabel}>Lembretes</Text>
      <Text style={[styles.statusBadge, { color: statusColor }]}>{statusLabel}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: 140,
  },
  kicker: {
    ...typography.label,
    color: colors.primary,
  },
  title: {
    ...typography.title,
    marginTop: spacing.xs,
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    ...typography.titleSm,
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  card: {
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: spacing.md,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityCopy: {
    flex: 1,
    gap: 2,
  },
  email: {
    ...typography.bodyStrong,
  },
  since: {
    ...typography.caption,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginHorizontal: -spacing.xl,
  },
  label: {
    ...typography.label,
  },
  hint: {
    ...typography.caption,
    marginTop: -spacing.sm,
  },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: Platform.OS === 'ios' ? spacing.md : spacing.sm,
    fontSize: fontSize.md,
    color: colors.text,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  settingLabel: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
    color: colors.text,
    flex: 1,
  },
  statusBadge: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    marginRight: spacing.xs,
  },
  signOut: {
    marginTop: spacing.xxl,
  },
  version: {
    ...typography.caption,
    color: colors.textTertiary,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
});
