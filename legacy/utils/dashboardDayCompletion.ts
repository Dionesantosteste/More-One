import { isSameDay } from 'date-fns';
import type { Habit, Meta, TodoTask } from '../types';
import { formatDate, shouldShowHabitToday } from './habitUtils';
import { getMetasForToday, isMetaCompletedForToday } from './metaUtils';

export function getLinkedMetaIds(habits: Habit[]): Set<string> {
  return new Set(habits.map((h) => h.linkedMetaId).filter((id): id is string => Boolean(id)));
}

export function getDashboardHabitsForDate(habits: Habit[], date: Date): Habit[] {
  return habits.filter((h) => shouldShowHabitToday(h, date));
}

export function getDashboardMetasForDate(metas: Meta[], habits: Habit[], date: Date): Meta[] {
  const linked = getLinkedMetaIds(habits);
  return getMetasForToday(metas, date).filter((m) => !linked.has(m.id));
}

/** Mesma regra de `visibleTodos` no dashboard (tarefas ativas “de hoje”). */
export function getVisibleTodosForToday(todos: TodoTask[] | undefined, todayDate: Date): TodoTask[] {
  const todayStr = formatDate(todayDate);
  return (todos ?? []).filter((t) => !t.completed || t.completedAt === todayStr);
}

export function getPendingTodosForToday(todos: TodoTask[] | undefined, todayDate: Date): TodoTask[] {
  return getVisibleTodosForToday(todos, todayDate).filter((t) => !t.completed);
}

export interface DashboardDaySlice {
  habits: Habit[];
  metas: Meta[];
}

export function getDashboardDaySlice(
  habits: Habit[],
  metas: Meta[],
  date: Date,
): DashboardDaySlice {
  return {
    habits: getDashboardHabitsForDate(habits, date),
    metas: getDashboardMetasForDate(metas, habits, date),
  };
}

/**
 * Hábitos e metas do dia concluídos; tarefas contam só quando `date` é o dia civil atual
 * (o modelo de tarefas do app é centrado em “hoje”).
 */
export function isDashboardDayFullyComplete(
  habits: Habit[],
  metas: Meta[],
  todos: TodoTask[] | undefined,
  date: Date,
  now: Date = new Date(),
): boolean {
  const { habits: habs, metas: mets } = getDashboardDaySlice(habits, metas, date);
  const dateStr = formatDate(date);

  const habitsOk = habs.every((h) => h.completedDates.includes(dateStr));
  const metasOk = mets.every((m) => isMetaCompletedForToday(m, date));

  const todosOk =
    isSameDay(date, now) ? getPendingTodosForToday(todos, now).length === 0 : true;

  return habitsOk && metasOk && todosOk;
}

/** Story “dia completo”: exige pelo menos um hábito ou meta na lista do dia. */
export function canOfferFullDayStory(
  habits: Habit[],
  metas: Meta[],
  todos: TodoTask[] | undefined,
  date: Date,
  now: Date = new Date(),
): boolean {
  const { habits: habs, metas: mets } = getDashboardDaySlice(habits, metas, date);
  if (habs.length + mets.length === 0) return false;
  return isDashboardDayFullyComplete(habits, metas, todos, date, now);
}

export type FullDayStoryLineKind = 'meta' | 'habit' | 'todo';

export interface FullDayStoryLine {
  kind: FullDayStoryLineKind;
  label: string;
}

/** Ordem alinhada à aba Hoje: metas → tarefas concluídas hoje → hábitos. */
export function getFullDayStoryLines(
  habits: Habit[],
  metas: Meta[],
  todos: TodoTask[] | undefined,
  date: Date,
  now: Date = new Date(),
): FullDayStoryLine[] {
  const { habits: habs, metas: mets } = getDashboardDaySlice(habits, metas, date);
  const lines: FullDayStoryLine[] = [];

  mets.forEach((m) => lines.push({ kind: 'meta', label: m.nome }));
  if (isSameDay(date, now)) {
    const visible = getVisibleTodosForToday(todos, now);
    visible
      .filter((t) => t.completed)
      .forEach((t) => lines.push({ kind: 'todo', label: t.text }));
  }
  habs.forEach((h) => lines.push({ kind: 'habit', label: h.name }));

  return lines;
}

export type DashboardDayCompletionStatus = 'none' | 'partial' | 'all';

/** Para o mini-calendário: inclui tarefas visíveis em “hoje” e ignora metas só cobertas por hábito vinculado. */
export function getDashboardDayCompletionStatus(
  habits: Habit[],
  metas: Meta[],
  todos: TodoTask[] | undefined,
  date: Date,
  now: Date = new Date(),
): DashboardDayCompletionStatus {
  const { habits: habs, metas: mets } = getDashboardDaySlice(habits, metas, date);
  const dateStr = formatDate(date);

  let total = habs.length + mets.length;
  let completed = 0;
  habs.forEach((h) => {
    if (h.completedDates.includes(dateStr)) completed++;
  });
  mets.forEach((m) => {
    if (isMetaCompletedForToday(m, date)) completed++;
  });

  if (isSameDay(date, now)) {
    const visible = getVisibleTodosForToday(todos, now);
    total += visible.length;
    completed += visible.filter((t) => t.completed).length;
  }

  if (total === 0) return 'none';
  if (completed === 0) return 'none';
  if (completed === total) return 'all';
  return 'partial';
}
