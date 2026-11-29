/**
 * Card de jornada no catálogo — ilustração própria à esquerda (a "capa" que
 * identifica a jornada) e título + tagline à direita. Layout inspirado em
 * telas de seleção com card + ilustração, adaptado à identidade do app.
 */

import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { JOURNEY_COVER_IMAGES } from '../constants/journeys/covers';
import { borderRadius, colors, fontSize, fontWeight, shadows, spacing, typography } from '../constants/theme';
import type { Journey } from '../types/journey';

interface JourneyListCardProps {
  journey: Journey;
  onPress: () => void;
}

export default function JourneyListCard({ journey, onPress }: JourneyListCardProps) {
  const cover = JOURNEY_COVER_IMAGES[journey.id];

  return (
    <TouchableOpacity style={styles.container} onPress={onPress} activeOpacity={0.9}>
      {cover ? (
        <Image source={cover} style={styles.cover} resizeMode="cover" />
      ) : (
        <View style={styles.coverFallback} />
      )}
      <View style={styles.copy}>
        <Text style={styles.title} numberOfLines={2}>
          {journey.title}
        </Text>
        <Text style={styles.tagline} numberOfLines={2}>
          {journey.tagline}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    gap: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.card,
  },
  cover: {
    width: 84,
    height: 84,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primarySoft,
  },
  coverFallback: {
    width: 84,
    height: 84,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primarySoft,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: 'Georgia',
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },
  tagline: {
    ...typography.caption,
  },
});
