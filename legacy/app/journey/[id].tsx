/**
 * Detalhe de um desafio do catálogo — objetivo, regras, hábitos e CTA começar.
 */

import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Button from '../../components/Button';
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
import { JourneyRunError, startJourney } from '../../services/journeyRuns';
import {
  getJourney,
  JOURNEY_CATEGORY_LABEL,
  JOURNEY_DIFFICULTY_LABEL,
} from '../../services/journeys';
import { getDayTemplate } from '../../utils/journeyEngine';

export default function JourneyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [starting, setStarting] = useState(false);

  const journey = useMemo(() => (id ? getJourney(id) : null), [id]);

  const handleStart = async () => {
    if (!user || !journey) return;

    setStarting(true);
    try {
      const { run } = await startJourney(user.uid, journey.id);
      router.replace({ pathname: '/journey/run/[id]', params: { id: run.id } });
    } catch (error) {
      const reason = error instanceof JourneyRunError ? error.reason : null;
      if (reason === 'already_active') {
        Alert.alert(
          'Desafio em andamento',
          'Conclua ou abandone o desafio atual antes de começar outro.',
        );
      } else {
        Alert.alert('Não deu certo', 'Não foi possível começar o desafio. Tente de novo.');
      }
    } finally {
      setStarting(false);
    }
  };

  if (!journey) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]} edges={['top']}>
        <Text style={styles.missing}>Desafio não encontrado.</Text>
        <Button title="Voltar" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  const previewDays = journey.days.slice(0, 3);
  const day1 = getDayTemplate(journey, 1);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12} accessibilityLabel="Voltar">
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.kicker}>DESAFIO</Text>
        <Text style={styles.title}>{journey.title}</Text>
        <Text style={styles.tagline}>{journey.tagline}</Text>

        <View style={styles.chips}>
          <View style={styles.chip}>
            <Text style={styles.chipText}>{JOURNEY_CATEGORY_LABEL[journey.category]}</Text>
          </View>
          <View style={styles.chip}>
            <Text style={styles.chipText}>{journey.durationDays} dias</Text>
          </View>
          <View style={styles.chip}>
            <Text style={styles.chipText}>{JOURNEY_DIFFICULTY_LABEL[journey.difficulty]}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>OBJETIVO</Text>
          <Text style={styles.body}>{journey.objective}</Text>
        </View>

        <Text style={styles.sectionTitle}>Regras</Text>
        {journey.rules.map((rule) => (
          <Text key={rule} style={styles.rule}>
            {rule}
          </Text>
        ))}

        <Text style={styles.sectionTitle}>Hábitos do programa</Text>
        {journey.habits.map((habit) => (
          <View key={habit.title} style={styles.habitRow}>
            <Ionicons name="checkmark-circle-outline" size={18} color={colors.primary} />
            <Text style={styles.habitText}>
              {habit.title}
              {habit.dailyTarget
                ? ` · ${habit.dailyTarget}${habit.unit ? ` ${habit.unit}` : ''}/dia`
                : ''}
            </Text>
          </View>
        ))}

        {day1 ? (
          <>
            <Text style={styles.sectionTitle}>Como começa</Text>
            <View style={styles.card}>
              <Text style={styles.dayTitle}>Dia 1 — {day1.title}</Text>
              <Text style={styles.body}>{day1.prompt}</Text>
            </View>
            {previewDays.length > 1 ? (
              <Text style={styles.hint}>
                +{journey.durationDays - 1} dias com tarefas guiadas
              </Text>
            ) : null}
          </>
        ) : null}

        <Text style={styles.softFail}>
          Você começou um desafio. Não deixe uma falha destruir seu progresso.
        </Text>

        <Button
          title={starting ? 'Preparando…' : 'Começar desafio'}
          onPress={handleStart}
          disabled={starting}
          style={styles.cta}
        />
        {starting ? <ActivityIndicator color={colors.primary} style={{ marginTop: 12 }} /> : null}
      </ScrollView>
    </SafeAreaView>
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
  tagline: { ...typography.body, color: colors.textSecondary, marginTop: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.lg },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.round,
    backgroundColor: colors.primarySoft,
  },
  chipText: { fontSize: fontSize.xs, fontWeight: fontWeight.semibold, color: colors.primary },
  card: {
    marginTop: spacing.xl,
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.card,
  },
  sectionLabel: { ...typography.label, color: colors.primary, marginBottom: spacing.sm },
  sectionTitle: { ...typography.titleSm, marginTop: spacing.xxl, marginBottom: spacing.md },
  body: { ...typography.body, color: colors.text },
  rule: {
    ...typography.body,
    color: colors.textSecondary,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  habitRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  habitText: { ...typography.body, flex: 1 },
  dayTitle: { fontSize: fontSize.md, fontWeight: fontWeight.semibold, color: colors.text, marginBottom: spacing.sm },
  hint: { ...typography.caption, marginTop: spacing.sm },
  softFail: {
    ...typography.body,
    color: colors.textSecondary,
    fontStyle: 'italic',
    marginTop: spacing.xxl,
  },
  cta: { marginTop: spacing.xl },
});
