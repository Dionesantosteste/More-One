/**
 * Lista de desafios de um tema — filtros leves por duração e dificuldade.
 */

import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Button from '../../../components/Button';
import JourneyListCard from '../../../components/JourneyListCard';
import { JOURNEY_DIFFICULTY_LABEL } from '../../../constants/journeys/catalog';
import { borderRadius, colors, fontSize, fontWeight, spacing, typography } from '../../../constants/theme';
import {
  getCategoryMeta,
  isJourneyCategory,
  listJourneysByCategory,
} from '../../../services/journeys';
import type { JourneyDifficulty } from '../../../types/journey';
import { filterJourneys } from '../../../utils/challengeHub';

const DURATION_OPTIONS = [7, 21, 30] as const;

export default function ChallengeCategoryScreen() {
  const { category: raw } = useLocalSearchParams<{ category: string }>();
  const category = typeof raw === 'string' ? raw : '';
  const valid = isJourneyCategory(category);

  const [durationDays, setDurationDays] = useState<number | null>(null);
  const [difficulty, setDifficulty] = useState<JourneyDifficulty | null>(null);

  const meta = valid ? getCategoryMeta(category) : null;
  const baseList = useMemo(
    () => (valid ? listJourneysByCategory(category) : []),
    [valid, category],
  );

  const availableDurations = useMemo(() => {
    const set = new Set(baseList.map((j) => j.durationDays));
    return DURATION_OPTIONS.filter((d) => set.has(d));
  }, [baseList]);

  const availableDifficulties = useMemo(() => {
    const set = new Set(baseList.map((j) => j.difficulty));
    return ([1, 2, 3] as JourneyDifficulty[]).filter((d) => set.has(d));
  }, [baseList]);

  const filtered = useMemo(
    () =>
      filterJourneys(baseList, {
        durationDays: durationDays ?? undefined,
        difficulty: difficulty ?? undefined,
      }),
    [baseList, durationDays, difficulty],
  );

  if (!valid || !meta) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]} edges={['top']}>
        <Text style={styles.missing}>Tema não encontrado.</Text>
        <Button title="Voltar aos desafios" onPress={() => router.replace('/(tabs)/challenges')} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12} accessibilityLabel="Voltar">
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.kicker}>TEMA</Text>
        <Text style={styles.title}>{meta.label}</Text>
        <Text style={styles.blurb}>{meta.blurb}</Text>

        {availableDurations.length > 1 ? (
          <View style={styles.chips}>
            <Chip
              label="Todos"
              selected={durationDays == null}
              onPress={() => setDurationDays(null)}
            />
            {availableDurations.map((d) => (
              <Chip
                key={d}
                label={`${d} dias`}
                selected={durationDays === d}
                onPress={() => setDurationDays(d)}
              />
            ))}
          </View>
        ) : null}

        {availableDifficulties.length > 1 ? (
          <View style={[styles.chips, { marginTop: spacing.sm }]}>
            <Chip
              label="Qualquer nível"
              selected={difficulty == null}
              onPress={() => setDifficulty(null)}
            />
            {availableDifficulties.map((d) => (
              <Chip
                key={d}
                label={JOURNEY_DIFFICULTY_LABEL[d]}
                selected={difficulty === d}
                onPress={() => setDifficulty(d)}
              />
            ))}
          </View>
        ) : null}

        <View style={styles.list}>
          {filtered.length === 0 ? (
            <Text style={styles.empty}>Nenhum desafio com esses filtros. Tente outro.</Text>
          ) : (
            filtered.map((journey) => (
              <JourneyListCard
                key={journey.id}
                journey={journey}
                onPress={() =>
                  router.push({ pathname: '/journey/[id]', params: { id: journey.id } })
                }
              />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.chip, selected && styles.chipSelected]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  missing: { ...typography.body, marginBottom: spacing.lg },
  topBar: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  content: { padding: spacing.xl, paddingBottom: 120 },
  kicker: { ...typography.label, color: colors.primary },
  title: { ...typography.title, marginTop: spacing.xs },
  blurb: { ...typography.body, color: colors.textSecondary, marginTop: spacing.sm },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.round,
    backgroundColor: colors.surfaceMuted,
  },
  chipSelected: {
    backgroundColor: colors.primarySoft,
  },
  chipText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
  },
  chipTextSelected: {
    color: colors.primary,
  },
  list: { marginTop: spacing.xxl, gap: spacing.md },
  empty: { ...typography.body, color: colors.textSecondary },
});
