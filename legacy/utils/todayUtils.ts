/**
 * Helpers da tela "Hoje" — junta Goal + System + Habit + HabitLog em itens
 * prontos para o `HabitActionCard`. Funções puras, sem Firebase.
 */

import { format, getDay, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

import type { Goal, Habit, HabitLog, System } from '../types/domain';

/** Item já resolvido para render na Home. */
export interface TodayHabitItem {
  habit: Habit;
  goal: Goal;
  system: System | null;
  log: HabitLog | null;
  doneToday: boolean;
  /** false quando o sistema existe mas hoje não está no schedule. */
  scheduledToday: boolean;
  /** 0–1, derivado de goal.current / goal.target. */
  progress: number;
  progressLabel: string;
  /** Legenda extra (ex.: "Fora do plano · Seg · Qua · Sex"). */
  caption?: string;
  /** "Fiz" para metas de frequência, "Registrar" para as demais. */
  actionLabel: string;
}

export function greetingForDate(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 6) return 'Boa madrugada';
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

/** Ex.: "sábado, 8 de agosto". */
export function formatLongDate(date: Date | string = new Date()): string {
  const value = typeof date === 'string' ? parseISO(date) : date;
  return format(value, "EEEE, d 'de' MMMM", { locale: ptBR });
}

/** Ex.: "8 ago" — para listas apertadas. */
export function formatShortDate(date: Date | string = new Date()): string {
  const value = typeof date === 'string' ? parseISO(date) : date;
  return format(value, 'd MMM', { locale: ptBR });
}

/** Ex.: "8 de agosto de 2026". */
export function formatFullDate(date: Date | string): string {
  const value = typeof date === 'string' ? parseISO(date) : date;
  return format(value, "d 'de' MMMM 'de' yyyy", { locale: ptBR });
}

const DAY_NAMES = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function describeSchedule(system: System | null): string {
  if (!system || system.frequency === 'daily') return 'Todos os dias';
  const schedule = system.schedule;
  if (!schedule || schedule.length === 0 || schedule.length === 7) return 'Todos os dias';
  return schedule.map((d) => DAY_NAMES[d]).join(' · ');
}

/**
 * O hábito cai hoje? Sistema ausente ou diário vale todo dia; caso contrário
 * respeita `schedule` (0=Dom .. 6=Sáb).
 */
export function isScheduledOn(system: System | null, date: Date = new Date()): boolean {
  if (!system || system.frequency === 'daily') return true;
  if (!system.schedule || system.schedule.length === 0) return true;
  return system.schedule.includes(getDay(date));
}

/** Remove casas decimais desnecessárias (5 em vez de 5.00). */
export function formatAmount(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace('.', ',');
}

export function progressRatio(goal: Goal): number {
  if (goal.target <= 0) return 0;
  return Math.max(0, Math.min(1, goal.current / goal.target));
}

export function progressLabel(goal: Goal): string {
  return `${formatAmount(goal.current)} / ${formatAmount(goal.target)} ${goal.unit}`;
}

export interface BuildTodayItemsInput {
  goals: Goal[];
  systems: System[];
  habits: Habit[];
  logs: HabitLog[];
  date?: Date;
}

/**
 * Monta a lista de hábitos da Home. Mostra todos os hábitos ativos —
 * inclusive os fora do schedule de hoje — para nada "sumir" após criar.
 * Os fora do plano ganham `scheduledToday: false` e uma caption.
 */
export function buildTodayItems({
  goals,
  systems,
  habits,
  logs,
  date = new Date(),
}: BuildTodayItemsInput): TodayHabitItem[] {
  const goalById = new Map(goals.map((g) => [g.id, g]));
  const systemById = new Map(systems.map((s) => [s.id, s]));
  const logByHabitId = new Map(logs.map((l) => [l.habitId, l]));

  const items: TodayHabitItem[] = [];

  for (const habit of habits) {
    if (habit.archived) continue;

    const goal = goalById.get(habit.goalId);
    if (!goal || goal.status !== 'active') continue;

    const system = systemById.get(habit.systemId) ?? null;
    const scheduledToday = isScheduledOn(system, date);
    const log = logByHabitId.get(habit.id) ?? null;

    items.push({
      habit,
      goal,
      system,
      log,
      doneToday: log !== null,
      scheduledToday,
      progress: progressRatio(goal),
      progressLabel: progressLabel(goal),
      caption: scheduledToday
        ? undefined
        : `Fora do plano hoje · ${describeSchedule(system)}`,
      actionLabel: goal.type === 'frequency' ? 'Fiz' : 'Registrar',
    });
  }

  // Agendados pendentes → fora do plano pendentes → feitos.
  return items.sort((a, b) => {
    if (a.doneToday !== b.doneToday) return a.doneToday ? 1 : -1;
    if (a.scheduledToday !== b.scheduledToday) return a.scheduledToday ? -1 : 1;
    return a.habit.createdAt.localeCompare(b.habit.createdAt);
  });
}

/**
 * Reflete um check-in nos itens já em tela, sem reler o Firestore. Todos os
 * itens da mesma meta recebem o progresso novo; só o hábito marcado vira feito.
 */
export function applyCheckInToItems(
  items: TodayHabitItem[],
  { habitId, goal, log }: { habitId: string; goal: Goal; log: HabitLog },
): TodayHabitItem[] {
  return items.map((item) => {
    if (item.goal.id !== goal.id) return item;

    const isChecked = item.habit.id === habitId;
    return {
      ...item,
      goal,
      log: isChecked ? log : item.log,
      doneToday: isChecked ? true : item.doneToday,
      progress: progressRatio(goal),
      progressLabel: progressLabel(goal),
    };
  });
}

/**
 * Reflete o desfazer de um check-in nos itens já em tela, sem reler o Firestore.
 */
export function applyUndoCheckInToItems(
  items: TodayHabitItem[],
  { habitId, goal }: { habitId: string; goal: Goal },
): TodayHabitItem[] {
  return items.map((item) => {
    if (item.goal.id !== goal.id) return item;

    const isUnchecked = item.habit.id === habitId;
    return {
      ...item,
      goal,
      log: isUnchecked ? null : item.log,
      doneToday: isUnchecked ? false : item.doneToday,
      progress: progressRatio(goal),
      progressLabel: progressLabel(goal),
    };
  });
}

export const PACE_LABEL: Record<'ahead' | 'on_track' | 'behind', string> = {
  ahead: 'Adiantado',
  on_track: 'No ritmo',
  behind: 'Atrasado',
};
