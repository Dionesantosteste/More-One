/**
 * Card de tema no grid do hub de Desafios.
 */

import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { borderRadius, colors, fontSize, fontWeight, shadows, spacing, typography } from '../constants/theme';
import type { ChallengeCategorySummary } from '../utils/challengeHub';

interface ChallengeCategoryCardProps {
  summary: ChallengeCategorySummary;
  onPress: () => void;
}

export default function ChallengeCategoryCard({ summary, onPress }: ChallengeCategoryCardProps) {
  const countLabel = summary.count === 1 ? '1 desafio' : `${summary.count} desafios`;

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.9}
      accessibilityRole="button"
      accessibilityLabel={`${summary.label}, ${countLabel}`}
    >
      {summary.previewCover ? (
        <Image source={summary.previewCover} style={styles.cover} resizeMode="cover" />
      ) : (
        <View style={[styles.cover, styles.coverFallback]}>
          <Ionicons name={summary.iconKey} size={28} color={colors.primary} />
        </View>
      )}
      <View style={styles.copy}>
        <View style={styles.titleRow}>
          <Ionicons name={summary.iconKey} size={16} color={colors.primary} />
          <Text style={styles.title} numberOfLines={1}>
            {summary.label}
          </Text>
        </View>
        <Text style={styles.count}>{countLabel}</Text>
        <Text style={styles.blurb} numberOfLines={2}>
          {summary.blurb}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.borderLight,
    overflow: 'hidden',
    ...shadows.card,
  },
  cover: {
    width: '100%',
    height: 96,
    backgroundColor: colors.primarySoft,
  },
  coverFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    padding: spacing.md,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  title: {
    flex: 1,
    fontFamily: 'Georgia',
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },
  count: {
    ...typography.label,
    color: colors.primary,
    marginTop: spacing.xs,
  },
  blurb: {
    ...typography.caption,
    marginTop: 2,
  },
});
