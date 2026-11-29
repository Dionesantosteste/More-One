import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { format, parseISO, differenceInDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import * as Haptics from 'expo-haptics';
import { Goal } from '../types';

interface GoalCardProps {
  goal: Goal;
  onToggle: (goal: Goal) => void;
  onLongPress: (goal: Goal) => void;
}

export default function GoalCard({ goal, onToggle, onLongPress }: GoalCardProps) {
  const deadline = parseISO(goal.deadline);
  const daysRemaining = differenceInDays(deadline, new Date());
  const isOverdue = daysRemaining < 0 && !goal.completed;

  const handleToggle = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onToggle(goal);
  };

  const handleLongPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    onLongPress(goal);
  };

  return (
    <TouchableOpacity
      style={[styles.container, goal.completed && styles.completed]}
      onPress={handleToggle}
      onLongPress={handleLongPress}
      activeOpacity={0.7}
    >
      <TouchableOpacity
        style={[styles.checkbox, goal.completed && styles.checkboxCompleted]}
        onPress={handleToggle}
      >
        {goal.completed && <View style={styles.checkmark} />}
      </TouchableOpacity>

      <View style={styles.info}>
        <Text style={[styles.name, goal.completed && styles.nameCompleted]}>
          {goal.name}
        </Text>
        
        <View style={styles.deadline}>
          <Text style={[styles.deadlineText, isOverdue && styles.overdue]}>
            {goal.completed
              ? `Concluída em ${format(parseISO(goal.completedAt!), "d 'de' MMM", { locale: ptBR })}`
              : isOverdue
              ? `Atrasada ${Math.abs(daysRemaining)} dias`
              : daysRemaining === 0
              ? 'Vence hoje'
              : `${daysRemaining} dias restantes`
            }
          </Text>
        </View>
      </View>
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
  completed: {
    opacity: 0.6,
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
    marginBottom: 8,
  },
  nameCompleted: {
    textDecorationLine: 'line-through',
    color: 'rgba(255, 255, 255, 0.5)',
  },
  deadline: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deadlineText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  overdue: {
    color: '#CF6679',
  },
});
