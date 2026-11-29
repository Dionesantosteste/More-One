import { format, parseISO, isToday, isYesterday, startOfWeek, endOfWeek, eachDayOfInterval, getDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Habit, FrequencyType } from '../types';

export const formatDate = (date: Date | string): string => {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'yyyy-MM-dd');
};

export const formatDisplayDate = (date: Date | string): string => {
  const d = typeof date === 'string' ? parseISO(date) : date;
  
  if (isToday(d)) return 'Hoje';
  if (isYesterday(d)) return 'Ontem';
  
  return format(d, "d 'de' MMMM", { locale: ptBR });
};

export const isHabitCompletedToday = (habit: Habit): boolean => {
  const today = formatDate(new Date());
  return habit.completedDates.includes(today);
};

export const isHabitSkippedToday = (habit: Habit): boolean => {
  const today = formatDate(new Date());
  return habit.skippedDates.includes(today);
};

export const shouldShowHabitToday = (habit: Habit, date: Date = new Date()): boolean => {
  const dayOfWeek = getDay(date); // 0 = domingo, 6 = sábado
  
  switch (habit.frequency) {
    case 'diario':
      return true;
    case 'seg-sex':
      return dayOfWeek >= 1 && dayOfWeek <= 5;
    case 'fins-semana':
      return dayOfWeek === 0 || dayOfWeek === 6;
    case 'dias-totais':
      return true;
    case 'livros':
      return true;
    default:
      return true;
  }
};

export const calculateStreak = (habit: Habit): number => {
  if (habit.completedDates.length === 0) return 0;

  const completedSet = new Set(habit.completedDates);

  const todayStr = formatDate(new Date());
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayStr = formatDate(yesterdayDate);

  // A sequência só é válida se o hábito foi feito hoje ou ontem
  const hasToday = completedSet.has(todayStr);
  const hasYesterday = completedSet.has(yesterdayStr);
  if (!hasToday && !hasYesterday) return 0;

  // Começa a contar a partir do dia mais recente completo
  let streak = 0;
  const startDate = new Date();
  if (!hasToday) {
    startDate.setDate(startDate.getDate() - 1); // começa ontem
  }

  let checking = new Date(startDate);
  while (true) {
    const checkStr = formatDate(checking);
    if (completedSet.has(checkStr)) {
      streak++;
      checking.setDate(checking.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
};

export const calculateCompletionRate = (habit: Habit): number => {
  const today = new Date();
  const createdDate = parseISO(habit.createdAt);
  const daysSinceCreation = Math.floor((today.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  
  let expectedDays = 0;
  
  switch (habit.frequency) {
    case 'diario':
      expectedDays = daysSinceCreation;
      break;
    case 'seg-sex':
      expectedDays = Math.floor(daysSinceCreation * 5 / 7);
      break;
    case 'fins-semana':
      expectedDays = Math.floor(daysSinceCreation * 2 / 7);
      break;
    case 'dias-totais':
      expectedDays = habit.goal || daysSinceCreation;
      break;
    case 'livros':
      expectedDays = habit.goal || daysSinceCreation;
      break;
  }

  if (expectedDays === 0) return 0;
  
  return Math.min(100, Math.round((habit.completedDates.length / expectedDays) * 100));
};

export const getWeekProgress = (habit: Habit): { completed: number; total: number } => {
  const today = new Date();
  const weekStart = startOfWeek(today, { locale: ptBR });
  const weekEnd = endOfWeek(today, { locale: ptBR });
  
  const daysInWeek = eachDayOfInterval({ start: weekStart, end: weekEnd });
  
  let totalDays = 0;
  let completedDays = 0;
  
  daysInWeek.forEach(day => {
    const dayOfWeek = getDay(day);
    const dateStr = formatDate(day);
    
    let shouldCount = false;
    
    switch (habit.frequency) {
      case 'diario':
        shouldCount = true;
        break;
      case 'seg-sex':
        shouldCount = dayOfWeek >= 1 && dayOfWeek <= 5;
        break;
      case 'fins-semana':
        shouldCount = dayOfWeek === 0 || dayOfWeek === 6;
        break;
      case 'dias-totais':
        shouldCount = true;
        break;
      case 'livros':
        shouldCount = true;
        break;
    }

    if (shouldCount && day <= today) {
      totalDays++;
      if (habit.completedDates.includes(dateStr)) {
        completedDays++;
      }
    }
  });
  
  return { completed: completedDays, total: totalDays };
};

/** Remove o vínculo com uma meta (ex.: meta excluída). */
export function clearLinkedMetaFromHabits(habits: Habit[], metaId: string): Habit[] {
  return habits.map((h) =>
    h.linkedMetaId === metaId ? { ...h, linkedMetaId: undefined } : h,
  );
}

export const generateHabitId = (): string => {
  return `habit_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
};

export const generateGoalId = (): string => {
  return `goal_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
};
