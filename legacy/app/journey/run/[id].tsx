/**
 * Run ativa de um desafio — progresso, tarefa do dia, concluir/falhar/abandonar.
 */

import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useState } from 'react';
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

import Button from '../../../components/Button';
import ProgressLine from '../../../components/ProgressLine';
import {
  borderRadius,
  colors,
  fontSize,
  fontWeight,
  shadows,
  spacing,
  typography,
} from '../../../constants/theme';
import { listLogsForDate } from '../../../services/habitLogs';
import {
  abandonJourneyRun,
  completeJourneyDay,
  getJourneyRun,
  JourneyRunError,
  missJourneyDay,
  syncJourneyDayFromHabits,
} from '../../../services/journeyRuns';
import { getJourney } from '../../../services/journeys';
import type { Journey, JourneyRun } from '../../../types/journey';
import { formatDay } from '../../../utils/goalEngine';
import {
  getDayTemplate,
  isJourneyDayComplete,
  journeyProgress,
  journeyProgressPercent,
} from '../../../utils/journeyEngine';

export default function JourneyRunScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [run, setRun] = useState<JourneyRun | null>(null);
  const [journey, setJourney] = useState<Journey | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) {
      setLoading(false);
      return;
    }
    try {
      const found = await getJourneyRun(id);
      if (!found) {
        setRun(null);
        setJourney(null);
        return;
      }

      // Se os hábitos de hoje já foram todos marcados na Hoje, fecha o dia
      // sozinho em vez de deixar pendente até o toque manual em "Concluir dia".
      const today = formatDay();
      const todayLogs = await listLogsForDate(found.uid, today);
      const { run: synced, autoCompleted } = await syncJourneyDayFromHabits(
        found.uid,
        found,
        today,
        todayLogs,
      );

      setRun(synced);
      setJourney(getJourney(synced.journeyId));

      if (autoCompleted) {
        if (synced.status === 'completed') {
          Alert.alert('Eu consegui!', 'Desafio concluído. Os hábitos continuam na tela Hoje.');
        } else {
          Alert.alert('Dia registrado', 'Você já fez os hábitos de hoje — o dia fechou sozinho.');
        }
      }
    } catch (error) {
      console.error('Erro ao carregar desafio:', error);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const today = formatDay();
  const dayDone = run ? isJourneyDayComplete(run, today) : false;
  const dayTemplate =
    journey && run ? getDayTemplate(journey, Math.min(run.currentDay, journey.durationDays)) : null;

  const handleCompleteDay = async () => {
    if (!run) return;
    setBusy(true);
    try {
      const updated = await completeJourneyDay(run.id, today);
      setRun(updated);
      if (updated.status === 'completed') {
        Alert.alert('Eu consegui!', 'Desafio concluído. Os hábitos continuam na tela Hoje.');
      }
    } catch (error) {
      const reason = error instanceof JourneyRunError ? error.reason : null;
      if (reason === 'day_already_logged') {
        Alert.alert('Já registrado', 'Você já registrou o resultado de hoje.');
      } else {
        Alert.alert('Erro', 'Não foi possível concluir o dia.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleMissDay = () => {
    if (!run) return;
    Alert.alert(
      'Marcar dia incompleto?',
      'Isso não zera seu desafio. Você continua de onde parou amanhã.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Registrar',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              setRun(await missJourneyDay(run.id, today));
            } catch {
              Alert.alert('Erro', 'Não foi possível registrar.');
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
  };

  const handleAbandon = () => {
    if (!run) return;
    Alert.alert('Abandonar desafio?', 'Os hábitos instalados continuam nas suas metas.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Abandonar',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await abandonJourneyRun(run.id);
            router.replace('/(tabs)/challenges');
          } catch {
            Alert.alert('Erro', 'Não foi possível abandonar.');
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]} edges={['top']}>
        <ActivityIndicator color={colors.primary} />
      </SafeAreaView>
    );
  }

  if (!run || !journey) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]} edges={['top']}>
        <Text style={styles.missing}>Desafio não encontrado.</Text>
        <Button title="Voltar" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  const ratio = journeyProgress(run, journey.durationDays);
  const percent = journeyProgressPercent(run, journey.durationDays);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12} accessibilityLabel="Voltar">
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.kicker}>
          {run.status === 'completed' ? 'CONCLUÍDO' : 'DESAFIO ATIVO'}
        </Text>
        <Text style={styles.title}>{journey.title}</Text>

        <View style={styles.card}>
          <Text style={styles.stat}>
            Dia {Math.min(run.currentDay, journey.durationDays)} / {journey.durationDays}
          </Text>
          <Text style={styles.meta}>
            {run.completedDays} completos
            {run.skippedOrMissedDays > 0 ? ` · ${run.skippedOrMissedDays} incompletos` : ''}
            {` · ${percent}%`}
          </Text>
          <ProgressLine progress={ratio} style={styles.bar} />
        </View>

        {dayTemplate ? (
          <View style={styles.promptCard}>
            <Text style={styles.sectionLabel}>TAREFA DO DIA</Text>
            <Text style={styles.dayTitle}>{dayTemplate.title}</Text>
            <Text style={styles.body}>{dayTemplate.prompt}</Text>
            {dayTemplate.verseOrQuote ? (
              <Text style={styles.quote}>{dayTemplate.verseOrQuote}</Text>
            ) : null}
          </View>
        ) : null}

        <Text style={styles.hint}>
          Marque os hábitos deste desafio na tela Hoje — o dia fecha sozinho quando todos
          estiverem feitos. Só use os botões abaixo se quiser fechar antes ou registrar que não deu.
        </Text>

        {run.status === 'active' && !dayDone ? (
          <>
            <Button
              title={busy ? 'Salvando…' : 'Concluir dia'}
              onPress={handleCompleteDay}
              disabled={busy}
              style={styles.cta}
            />
            <Button
              title="Dia incompleto"
              variant="secondary"
              onPress={handleMissDay}
              disabled={busy}
              style={styles.secondary}
            />
          </>
        ) : null}

        {dayDone && run.status === 'active' ? (
          <View style={styles.doneBanner}>
            <Text style={styles.doneText}>Hoje já está registrado. Até amanhã.</Text>
          </View>
        ) : null}

        {run.status === 'completed' ? (
          <View style={styles.doneBanner}>
            <Text style={styles.doneText}>Desafio concluído. Os hábitos seguem na Hoje.</Text>
          </View>
        ) : null}

        {run.status === 'active' ? (
          <TouchableOpacity onPress={handleAbandon} style={styles.abandon} disabled={busy}>
            <Text style={styles.abandonText}>Abandonar desafio</Text>
          </TouchableOpacity>
        ) : null}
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
  title: { ...typography.title, marginTop: spacing.xs, marginBottom: spacing.xl },
  card: {
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.card,
  },
  stat: { fontSize: fontSize.xl, fontWeight: fontWeight.bold, color: colors.text },
  meta: { ...typography.caption, marginTop: spacing.xs },
  bar: { marginTop: spacing.md },
  promptCard: {
    marginTop: spacing.xl,
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primarySoft,
  },
  sectionLabel: { ...typography.label, color: colors.primary, marginBottom: spacing.sm },
  dayTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  body: { ...typography.body },
  quote: { ...typography.caption, marginTop: spacing.md, fontStyle: 'italic' },
  hint: { ...typography.caption, marginTop: spacing.xl },
  cta: { marginTop: spacing.xl },
  secondary: { marginTop: spacing.md },
  doneBanner: {
    marginTop: spacing.xl,
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surfaceMuted,
  },
  doneText: { ...typography.body, textAlign: 'center' },
  abandon: { marginTop: spacing.xxl, alignItems: 'center', padding: spacing.md },
  abandonText: { fontSize: fontSize.sm, color: colors.error, fontWeight: fontWeight.semibold },
});
