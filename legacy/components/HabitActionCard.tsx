import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius, fontSize, fontWeight, shadows, typography } from '../constants/theme';
import ProgressLine from './ProgressLine';

interface HabitActionCardProps {
  title: string;
  progressLabel: string;
  /** 0–1 */
  progress: number;
  doneToday: boolean;
  /** Fora do schedule de hoje — card mais suave, ainda clicável. */
  muted?: boolean;
  caption?: string;
  /** Rótulo de acessibilidade ao marcar (ex.: "Fiz", "Registrar"). */
  actionLabel?: string;
  onAction: () => void;
  /** Aparece só com o hábito feito — abre a câmera/share do momento. */
  onShare?: () => void;
  onPressDetail?: () => void;
  loading?: boolean;
}

export default function HabitActionCard({
  title,
  progressLabel,
  progress,
  doneToday,
  muted = false,
  caption,
  actionLabel = 'Fiz',
  onAction,
  onShare,
  onPressDetail,
  loading,
}: HabitActionCardProps) {
  return (
    <TouchableOpacity
      style={[styles.card, doneToday && styles.cardDone, muted && !doneToday && styles.cardMuted]}
      onPress={onPressDetail}
      activeOpacity={onPressDetail ? 0.9 : 1}
      disabled={!onPressDetail}
    >
      <View style={styles.header}>
        <View style={styles.copy}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.progressLabel}>{progressLabel}</Text>
          {caption ? <Text style={styles.caption}>{caption}</Text> : null}
        </View>
        {doneToday && onShare ? (
          <TouchableOpacity
            style={styles.shareButton}
            onPress={onShare}
            activeOpacity={0.7}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            accessibilityLabel="Tirar foto do momento"
          >
            <Ionicons name="camera" size={18} color={colors.primary} />
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          style={styles.checkHit}
          onPress={onAction}
          disabled={loading}
          activeOpacity={0.7}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: doneToday }}
          accessibilityLabel={doneToday ? 'Desfazer conclusão' : actionLabel}
        >
          {loading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Ionicons
              name={doneToday ? 'checkmark-circle' : 'ellipse-outline'}
              size={26}
              color={doneToday ? colors.success : colors.textTertiary}
            />
          )}
        </TouchableOpacity>
      </View>
      <ProgressLine
        progress={progress}
        height={4}
        color={doneToday ? colors.success : muted ? colors.textTertiary : colors.primary}
        style={styles.bar}
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.card,
  },
  cardDone: {
    backgroundColor: colors.primarySoft,
    borderColor: 'transparent',
  },
  cardMuted: {
    backgroundColor: colors.surfaceMuted,
    borderColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  copy: {
    flex: 1,
  },
  title: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.text,
    marginBottom: 2,
  },
  progressLabel: {
    ...typography.caption,
  },
  caption: {
    ...typography.caption,
    color: colors.accent,
    marginTop: 2,
  },
  shareButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: borderRadius.sm,
  },
  checkHit: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: {
    marginTop: 0,
  },
});
