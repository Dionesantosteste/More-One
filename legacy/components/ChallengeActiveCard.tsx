/**
 * Card "Continuar" do desafio ativo no hub.
 */

import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';

import ProgressLine from './ProgressLine';
import { borderRadius, colors, spacing, typography } from '../constants/theme';
import type { Journey, JourneyRun } from '../types/journey';
import { journeyProgressPercent } from '../utils/journeyEngine';

interface ChallengeActiveCardProps {
  journey: Journey;
  run: JourneyRun;
  onPress: () => void;
}

export default function ChallengeActiveCard({ journey, run, onPress }: ChallengeActiveCardProps) {
  const day = Math.min(run.currentDay, journey.durationDays);

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.9}
      accessibilityRole="button"
      accessibilityLabel={`Continuar ${journey.title}, dia ${day} de ${journey.durationDays}`}
    >
      <Text style={styles.label}>CONTINUAR</Text>
      <Text style={styles.title}>{journey.title}</Text>
      <Text style={styles.meta}>
        Dia {day} / {journey.durationDays}
        {' · '}
        {journeyProgressPercent(run, journey.durationDays)}%
      </Text>
      <ProgressLine progress={run.completedDays / journey.durationDays} style={styles.bar} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.xxl,
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primarySoft,
  },
  label: { ...typography.label, color: colors.primary, marginBottom: spacing.sm },
  title: { ...typography.titleSm },
  meta: { ...typography.caption, marginTop: spacing.xs, marginBottom: spacing.md },
  bar: { marginTop: spacing.xs },
});
