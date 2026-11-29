import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { parseISO, differenceInDays } from 'date-fns';
import * as Haptics from 'expo-haptics';
import { Meta, MetaQuantitativa, MetaType } from '../types';
import {
  canAddQuantitativeProgress,
  formatDateMeta,
  getMetaStats,
  getQuantitativeProgressForDate,
  META_TYPE_LABELS,
  META_TYPE_UI_COLORS,
} from '../utils/metaUtils';

const META_TYPE_ICONS: Record<MetaType, keyof typeof Ionicons.glyphMap> = {
  projeto: 'folder-open',
  'habito-diario': 'calendar',
  persistente: 'repeat',
  'dias-especificos': 'today',
  quantitativa: 'stats-chart',
};

interface MetaCardProps {
  meta: Meta;
  onPress?: (meta: Meta) => void;
  onToggle?: (meta: Meta) => void;
  onLongPress?: (meta: Meta) => void;
  onMenuPress?: (meta: Meta) => void;
  onShare?: (meta: Meta) => void;
  showProgress?: boolean;
  refDate?: Date;
}

export default function MetaCard({
  meta,
  onPress,
  onToggle,
  onLongPress,
  onMenuPress,
  onShare,
  showProgress = true,
  refDate: refDateProp,
}: MetaCardProps) {
  const refDate = refDateProp ?? new Date();
  const stats = getMetaStats(meta, refDate);
  const tipoLabel = META_TYPE_LABELS[meta.tipo];
  const iconName = META_TYPE_ICONS[meta.tipo];
  const color = META_TYPE_UI_COLORS[meta.tipo];
  const prazo = parseISO(meta.prazo);
  const daysRemaining = differenceInDays(prazo, refDate);
  const isOverdue = daysRemaining < 0 && !meta.concluida;
  const todayStr = formatDateMeta(refDate);
  const isQuantitative = meta.tipo === 'quantitativa';
  const quantMeta = isQuantitative ? (meta as MetaQuantitativa) : null;
  const dailyProgress = quantMeta ? getQuantitativeProgressForDate(quantMeta, todayStr) : 0;
  const dailyTarget = quantMeta?.alvoDiario;
  const canIncrement = quantMeta ? canAddQuantitativeProgress(quantMeta, todayStr) : false;

  // Com alvo diário, getMetaStats só reflete o dia — no cartão mostramos sempre total + linha do dia.
  const quantBarPercent =
    quantMeta && quantMeta.alvo > 0
      ? Math.min(100, Math.round((quantMeta.progresso / quantMeta.alvo) * 100))
      : stats.percent;
  const quantLabel =
    quantMeta != null
      ? `${quantMeta.progresso}/${quantMeta.alvo} ${quantMeta.unidade}${
          dailyTarget != null
            ? ` · Hoje ${dailyProgress}/${dailyTarget} ${quantMeta.unidade}`
            : ''
        }`
      : null;

  const deadlineText = meta.concluida
    ? 'Concluída'
    : isOverdue
      ? `Atrasada ${Math.abs(daysRemaining)}d`
      : daysRemaining === 0
        ? 'Vence hoje'
        : `${daysRemaining}d restantes`;

  const metaSubtitle = `${tipoLabel} · ${deadlineText}`;

  const handlePress = () => {
    onPress?.(meta);
  };

  const handleLongPress = () => {
    if (onLongPress) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      onLongPress(meta);
    }
  };

  const handleToggle = () => {
    if (!onToggle) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onToggle(meta);
  };

  const showIncrement = Boolean(isQuantitative && onToggle && !meta.concluida);
  const showChevron = Boolean(onPress && !meta.concluida && !showIncrement);

  return (
    <TouchableOpacity
      style={[styles.container, meta.concluida && styles.completed]}
      onPress={handlePress}
      onLongPress={handleLongPress}
      activeOpacity={0.7}
    >
      <View style={[styles.accent, { backgroundColor: color }]} />

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={[styles.name, meta.concluida && styles.nameCompleted]} numberOfLines={2}>
            {meta.nome}
          </Text>
          {onMenuPress ? (
            <TouchableOpacity
              style={styles.menuBtn}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              onPress={(e) => {
                e.stopPropagation();
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onMenuPress(meta);
              }}
            >
              <Ionicons name="ellipsis-horizontal" size={20} color="rgba(255,255,255,0.45)" />
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.subtitleRow}>
          <Ionicons name={iconName} size={13} color={color} />
          <Text style={[styles.subtitle, isOverdue && !meta.concluida && styles.subtitleOverdue]} numberOfLines={1}>
            {metaSubtitle}
          </Text>
        </View>

        {showProgress && !meta.concluida && (
          <View style={styles.progressBlock}>
            <View style={styles.progressBarBg}>
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: `${Math.min(100, isQuantitative ? quantBarPercent : stats.percent)}%`,
                    backgroundColor: color,
                  },
                ]}
              />
            </View>
            <Text style={styles.progressLabel} numberOfLines={2}>
              {quantLabel ?? stats.label}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.trailing}>
        {meta.concluida && onShare && (
          <TouchableOpacity
            style={styles.shareButton}
            onPress={(e) => {
              e.stopPropagation();
              onShare(meta);
            }}
          >
            <Ionicons name="camera" size={22} color="#03DAC6" />
          </TouchableOpacity>
        )}

        {showIncrement && (
          <TouchableOpacity
            style={[
              styles.incrementButton,
              { borderColor: color + '55', backgroundColor: color + '22' },
              !canIncrement && styles.incrementButtonDisabled,
            ]}
            disabled={!canIncrement}
            onPress={(e) => {
              e.stopPropagation();
              handleToggle();
            }}
          >
            <Text style={[styles.incrementButtonText, { color }]}>
              +{quantMeta?.incrementoPorClique ?? 1}
              {quantMeta?.unidade ? ` ${quantMeta.unidade}` : ''}
            </Text>
          </TouchableOpacity>
        )}

        {showChevron && (
          <Ionicons name="chevron-forward" size={20} color="rgba(255, 255, 255, 0.35)" />
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1E1E1E',
    borderRadius: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'stretch',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    overflow: 'hidden',
  },
  completed: {
    opacity: 0.72,
  },
  accent: {
    width: 4,
  },
  body: {
    flex: 1,
    paddingVertical: 14,
    paddingLeft: 12,
    paddingRight: 8,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  name: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: '#FFFFFF',
    lineHeight: 22,
  },
  nameCompleted: {
    textDecorationLine: 'line-through',
    color: 'rgba(255, 255, 255, 0.5)',
  },
  menuBtn: {
    paddingTop: 2,
    marginLeft: 4,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  subtitle: {
    flex: 1,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.55)',
  },
  subtitleOverdue: {
    color: '#CF6679',
  },
  progressBlock: {
    marginTop: 10,
    gap: 6,
  },
  progressBarBg: {
    height: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressLabel: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  trailing: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingRight: 12,
    paddingLeft: 4,
    gap: 8,
  },
  shareButton: {
    padding: 8,
    backgroundColor: 'rgba(3, 218, 198, 0.1)',
    borderRadius: 12,
  },
  incrementButton: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    maxWidth: 100,
  },
  incrementButtonDisabled: {
    opacity: 0.45,
  },
  incrementButtonText: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
});
