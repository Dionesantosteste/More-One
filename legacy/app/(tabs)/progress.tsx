/**
 * Progresso — ritmo das metas ativas.
 */

import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import EmptyState from '../../components/EmptyState';
import ProgressLine from '../../components/ProgressLine';
import {
  borderRadius,
  colors,
  fontSize,
  fontWeight,
  shadows,
  spacing,
  typography,
} from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { listGoals } from '../../services/goals';
import { listLogsForDate } from '../../services/habitLogs';
import type { Goal } from '../../types/domain';
import { computePace, formatDay } from '../../utils/goalEngine';
import { PACE_LABEL, formatAmount } from '../../utils/todayUtils';

export default function ProgressScreen() {
  const { user } = useAuth();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [actionsToday, setActionsToday] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      const today = formatDay();
      const [activeGoals, logs] = await Promise.all([
        listGoals(user.uid, 'active'),
        listLogsForDate(user.uid, today),
      ]);
      setGoals(activeGoals);
      setActionsToday(logs.filter((l) => l.completed || l.value > 0).length);
    } catch (error) {
      console.error('Erro ao carregar progresso:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]} edges={['top']}>
        <ActivityIndicator color={colors.primary} />
      </SafeAreaView>
    );
  }

  const best = [...goals].sort(
    (a, b) => b.current / Math.max(1, b.target) - a.current / Math.max(1, a.target),
  )[0];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />
        }
      >
        <Text style={styles.kicker}>PROGRESSO</Text>
        <Text style={styles.title}>Você está avançando.</Text>

        <View style={styles.statRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{actionsToday}</Text>
            <Text style={styles.statLabel}>ações hoje</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{goals.length}</Text>
            <Text style={styles.statLabel}>metas ativas</Text>
          </View>
        </View>

        {goals.length === 0 ? (
          <EmptyState
            title="Ainda sem histórico"
            subtitle="Crie uma meta e marque o primeiro dia. O ritmo aparece aqui."
            actionLabel="Criar minha primeira meta"
            onAction={() => router.push('/goal/create')}
          />
        ) : goals.length > 0 ? (
          <>
            <Text style={[styles.sectionTitle, { marginTop: spacing.xxl }]}>Suas metas</Text>
            <View style={styles.list}>
              {goals.map((goal) => {
                const pace = computePace(goal);
                const ratio = goal.target > 0 ? goal.current / goal.target : 0;
                return (
                  <TouchableOpacity
                    key={goal.id}
                    style={styles.card}
                    onPress={() => router.push({ pathname: '/goal/[id]', params: { id: goal.id } })}
                    activeOpacity={0.9}
                  >
                    <View style={styles.cardHeader}>
                      <Text style={styles.cardTitle}>{goal.title}</Text>
                      <Text
                        style={[
                          styles.pace,
                          pace.status === 'ahead' && { color: colors.paceAhead },
                          pace.status === 'behind' && { color: colors.paceBehind },
                          pace.status === 'on_track' && { color: colors.paceOnTrack },
                        ]}
                      >
                        {PACE_LABEL[pace.status]}
                      </Text>
                    </View>
                    <Text style={styles.cardMeta}>
                      {formatAmount(goal.current)} / {formatAmount(goal.target)} {goal.unit}
                    </Text>
                    <ProgressLine progress={ratio} style={styles.bar} />
                  </TouchableOpacity>
                );
              })}
            </View>

            {best ? (
              <View style={styles.bestCard}>
                <Text style={styles.bestLabel}>Seu melhor sistema agora</Text>
                <Text style={styles.bestTitle}>{best.title}</Text>
                <Text style={styles.bestMeta}>
                  {Math.round((best.current / Math.max(1, best.target)) * 100)}% do caminho
                </Text>
              </View>
            ) : null}
          </>
        ) : null}

        <Text style={styles.footer}>Pequenas ações estão construindo grandes resultados.</Text>
      </ScrollView>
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
  content: {
    padding: spacing.xl,
    paddingBottom: 140,
  },
  kicker: {
    ...typography.label,
    color: colors.primary,
  },
  title: {
    ...typography.title,
    marginBottom: spacing.xl,
  },
  statRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xxl,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.card,
  },
  statValue: {
    fontSize: fontSize.xxxl,
    fontWeight: fontWeight.bold,
    color: colors.text,
  },
  statLabel: {
    ...typography.caption,
    marginTop: spacing.xs,
  },
  sectionTitle: {
    ...typography.titleSm,
    marginBottom: spacing.md,
  },
  list: {
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.card,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  cardTitle: {
    flex: 1,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },
  pace: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
  },
  cardMeta: {
    ...typography.caption,
    marginBottom: spacing.xs,
  },
  bar: {
    marginTop: spacing.xs,
  },
  bestCard: {
    marginTop: spacing.xxl,
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primarySoft,
  },
  bestLabel: {
    ...typography.label,
    color: colors.primary,
    marginBottom: spacing.sm,
  },
  bestTitle: {
    ...typography.titleSm,
  },
  bestMeta: {
    ...typography.caption,
    marginTop: spacing.xs,
  },
  footer: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xxl,
    fontStyle: 'italic',
  },
});
