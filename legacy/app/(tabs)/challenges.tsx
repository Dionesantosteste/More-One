/**
 * Hub de Desafios — aba da navegação principal.
 * v2: Continuar + Em alta + grid por tema (ENABLE_CHALLENGES_HUB_V2).
 * Detalhe e run ativa continuam em /journey/*.
 */

import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import ChallengeActiveCard from '../../components/ChallengeActiveCard';
import ChallengeCategoryCard from '../../components/ChallengeCategoryCard';
import ChallengeFeaturedRail from '../../components/ChallengeFeaturedRail';
import JourneyListCard from '../../components/JourneyListCard';
import { ENABLE_CHALLENGES_HUB_V2 } from '../../constants/featureFlags';
import { colors, spacing, typography } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { listLogsForDate } from '../../services/habitLogs';
import { getActiveJourneyRun, syncJourneyDayFromHabits } from '../../services/journeyRuns';
import {
  getJourney,
  listChallengeCategories,
  listFeaturedJourneys,
  listJourneys,
} from '../../services/journeys';
import type { Journey, JourneyRun } from '../../types/journey';
import { formatDay } from '../../utils/goalEngine';

export default function ChallengesTabScreen() {
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const [activeRun, setActiveRun] = useState<JourneyRun | null>(null);
  const [activeJourney, setActiveJourney] = useState<Journey | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const featured = useMemo(() => listFeaturedJourneys(4), []);
  const catalog = useMemo(() => listJourneys(), []);
  const categories = useMemo(() => listChallengeCategories(), []);
  const categoryCardWidth = (width - spacing.xl * 2 - spacing.md) / 2;

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      const today = formatDay();
      const [run, logs] = await Promise.all([
        getActiveJourneyRun(user.uid),
        listLogsForDate(user.uid, today),
      ]);

      const syncedRun = run ? (await syncJourneyDayFromHabits(user.uid, run, today, logs)).run : null;
      setActiveRun(syncedRun);
      setActiveJourney(syncedRun ? getJourney(syncedRun.journeyId) : null);
    } catch (error) {
      console.error('Erro ao carregar desafios:', error);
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

  const openJourney = (journey: Journey) => {
    router.push({ pathname: '/journey/[id]', params: { id: journey.id } });
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]} edges={['top']}>
        <ActivityIndicator color={colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />
        }
      >
        <Text style={styles.kicker}>DESAFIOS</Text>
        <Text style={styles.title}>Escolha um caminho.</Text>

        {activeRun && activeJourney ? (
          <ChallengeActiveCard
            journey={activeJourney}
            run={activeRun}
            onPress={() =>
              router.push({ pathname: '/journey/run/[id]', params: { id: activeRun.id } })
            }
          />
        ) : null}

        {ENABLE_CHALLENGES_HUB_V2 ? (
          <>
            <ChallengeFeaturedRail journeys={featured} onPressJourney={openJourney} />

            {categories.length > 0 ? (
              <>
                <Text style={styles.sectionTitle}>Por tema</Text>
                <View style={styles.grid}>
                  {categories.map((summary) => (
                    <View key={summary.category} style={{ width: categoryCardWidth }}>
                      <ChallengeCategoryCard
                        summary={summary}
                        onPress={() =>
                          router.push({
                            pathname: '/journey/category/[category]',
                            params: { category: summary.category },
                          })
                        }
                      />
                    </View>
                  ))}
                </View>
              </>
            ) : null}
          </>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Em alta</Text>
            <View style={styles.list}>
              {featured.map((journey) => (
                <JourneyListCard
                  key={journey.id}
                  journey={journey}
                  onPress={() => openJourney(journey)}
                />
              ))}
            </View>

            <Text style={[styles.sectionTitle, { marginTop: spacing.xxl }]}>Todos os desafios</Text>
            <View style={styles.list}>
              {catalog.map((journey) => (
                <JourneyListCard
                  key={`all-${journey.id}`}
                  journey={journey}
                  onPress={() => openJourney(journey)}
                />
              ))}
            </View>
          </>
        )}

        <Text style={styles.footer}>Escolha um desafio. Mude algo nos próximos dias.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.xl, paddingBottom: 140 },
  kicker: { ...typography.label, color: colors.primary },
  title: { ...typography.title, marginTop: spacing.xs, marginBottom: spacing.xl },
  sectionTitle: { ...typography.titleSm, marginBottom: spacing.md },
  list: { gap: spacing.md },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  footer: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xxl,
    fontStyle: 'italic',
  },
});
