/**
 * Carrossel horizontal "Em alta" no hub de Desafios.
 */

import React from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';

import { JOURNEY_COVER_IMAGES } from '../constants/journeys/covers';
import { borderRadius, colors, fontSize, fontWeight, shadows, spacing, typography } from '../constants/theme';
import type { Journey } from '../types/journey';

interface ChallengeFeaturedRailProps {
  journeys: Journey[];
  onPressJourney: (journey: Journey) => void;
}

export default function ChallengeFeaturedRail({
  journeys,
  onPressJourney,
}: ChallengeFeaturedRailProps) {
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(280, width * 0.72);

  if (journeys.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <Text style={styles.sectionTitle}>Em alta</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.rail}
        decelerationRate="fast"
        snapToInterval={cardWidth + spacing.md}
      >
        {journeys.map((journey) => {
          const cover = JOURNEY_COVER_IMAGES[journey.id];
          return (
            <TouchableOpacity
              key={journey.id}
              style={[styles.card, { width: cardWidth }]}
              onPress={() => onPressJourney(journey)}
              activeOpacity={0.9}
              accessibilityRole="button"
              accessibilityLabel={`${journey.title}. ${journey.tagline}`}
            >
              {cover ? (
                <Image source={cover} style={styles.cover} resizeMode="cover" />
              ) : (
                <View style={[styles.cover, styles.coverFallback]} />
              )}
              <View style={styles.copy}>
                <Text style={styles.meta}>
                  {journey.durationDays} dias
                </Text>
                <Text style={styles.title} numberOfLines={2}>
                  {journey.title}
                </Text>
                <Text style={styles.tagline} numberOfLines={2}>
                  {journey.tagline}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.xxl },
  sectionTitle: { ...typography.titleSm, marginBottom: spacing.md },
  rail: { gap: spacing.md, paddingRight: spacing.xl },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.borderLight,
    overflow: 'hidden',
    ...shadows.card,
  },
  cover: {
    width: '100%',
    height: 140,
    backgroundColor: colors.primarySoft,
  },
  coverFallback: {},
  copy: {
    padding: spacing.lg,
    gap: 4,
  },
  meta: {
    ...typography.label,
    color: colors.primary,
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
