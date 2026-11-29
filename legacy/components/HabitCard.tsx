import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Habit, MetaHabitoDiario, MetaQuantitativa } from '../types';
import { formatDateMeta, getQuantitativeProgressForDate } from '../utils/metaUtils';
import { formatDate, calculateStreak, calculateCompletionRate } from '../utils/habitUtils';

interface HabitCardProps {
  habit: Habit;
  refDate?: Date;
  linkedMeta?: MetaHabitoDiario | MetaQuantitativa;
  onToggle: (habit: Habit) => void;
  onLongPress: (habit: Habit) => void;
  onShare?: (habit: Habit, streak: number, rate: number) => void;
}

export default function HabitCard({ habit, refDate, linkedMeta, onToggle, onLongPress, onShare }: HabitCardProps) {
  const date = refDate ?? new Date();
  const isCompleted = habit.completedDates.includes(formatDate(date));
  const isToday = formatDate(date) === formatDate(new Date());
  const streak = calculateStreak(habit);
  const completionRate = calculateCompletionRate(habit);

  const quantDailyTarget =
    linkedMeta?.tipo === 'quantitativa' &&
    linkedMeta.alvoDiario != null &&
    linkedMeta.alvoDiario > 0
      ? linkedMeta.alvoDiario
      : null;
  const metaProgress =
    linkedMeta?.tipo === 'habito-diario'
      ? linkedMeta.diasCompletos
      : linkedMeta?.tipo === 'quantitativa' && quantDailyTarget != null
        ? getQuantitativeProgressForDate(linkedMeta, formatDateMeta(date))
        : linkedMeta?.tipo === 'quantitativa'
          ? linkedMeta.progresso
          : null;
  const metaTotal =
    linkedMeta?.tipo === 'habito-diario'
      ? linkedMeta.duracao
      : linkedMeta?.tipo === 'quantitativa' && quantDailyTarget != null
        ? quantDailyTarget
        : linkedMeta?.tipo === 'quantitativa'
          ? linkedMeta.alvo
          : null;
  const metaPercent =
    metaProgress !== null && metaTotal ? Math.min(100, Math.round((metaProgress / metaTotal) * 100)) : null;
  const quantProgressToday =
    linkedMeta?.tipo === 'quantitativa'
      ? getQuantitativeProgressForDate(linkedMeta, formatDateMeta(date))
      : null;
  const quantStep = linkedMeta?.tipo === 'quantitativa' ? linkedMeta.incrementoPorClique ?? 1 : null;

  const handleToggle = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onToggle(habit);
  };

  const handleLongPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    onLongPress(habit);
  };

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={handleToggle}
      onLongPress={handleLongPress}
      activeOpacity={0.7}
    >
      <TouchableOpacity
        style={[styles.checkbox, isCompleted && styles.checkboxCompleted]}
        onPress={handleToggle}
      >
        {isCompleted && <View style={styles.checkmark} />}
      </TouchableOpacity>

      <View style={styles.info}>
        <Text style={styles.name}>{habit.name}</Text>

        {/* Barra de progresso da meta vinculada */}
        {metaPercent !== null && metaProgress !== null && metaTotal !== null && (
          <View style={{ marginTop: 8, marginBottom: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ color: '#03DAC6', fontSize: 11, fontWeight: '700' }}>
                🎯 {metaProgress}/{metaTotal} {linkedMeta?.tipo === 'quantitativa' ? linkedMeta.unidade : 'dias'}
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11 }}>{metaPercent}%</Text>
            </View>
            <View style={{ height: 4, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 2 }}>
              <View style={{ height: 4, width: `${metaPercent ?? 0}%` as `${number}%`, backgroundColor: '#03DAC6', borderRadius: 2 }} />
            </View>
            {linkedMeta?.tipo === 'quantitativa' && quantProgressToday !== null && (
              <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 11, marginTop: 4 }}>
                Hoje: {quantProgressToday}
                {linkedMeta.unidade} {quantStep ? `(+${quantStep}${linkedMeta.unidade}/toque)` : ''}
              </Text>
            )}
          </View>
        )}

        <View style={styles.stats}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{streak}</Text>
            <Text style={styles.statLabel}>dias</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{completionRate}%</Text>
            <Text style={styles.statLabel}>conclusão</Text>
          </View>
        </View>
      </View>

      {isCompleted && isToday && onShare && (
        <TouchableOpacity
          style={styles.shareButton}
          onPress={(e) => {
            e.stopPropagation();
            onShare(habit, streak, completionRate);
          }}
        >
          <Ionicons name="camera" size={24} color="#03DAC6" />
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1E1E1E',
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  checkbox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: '#BB86FC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxCompleted: {
    backgroundColor: '#03DAC6',
    borderColor: '#03DAC6',
  },
  checkmark: {
    width: 8,
    height: 14,
    borderRightWidth: 3,
    borderBottomWidth: 3,
    borderColor: '#121212',
    transform: [{ rotate: '45deg' }],
    marginBottom: 4,
  },
  info: {
    flex: 1,
  },
  name: {
    fontSize: 17,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  identity: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    fontStyle: 'italic',
    marginBottom: 8,
  },
  stats: {
    flexDirection: 'row',
    gap: 16,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#03DAC6',
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  shareButton: {
    padding: 8,
    backgroundColor: 'rgba(3, 218, 198, 0.1)',
    borderRadius: 12,
  },
});
