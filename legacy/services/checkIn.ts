/**
 * Check-in — o único ponto onde um hábito vira progresso de meta.
 *
 * Fluxo: grava o HabitLog → soma o valor em `goal.current` → conclui a meta
 * automaticamente quando o alvo é atingido.
 *
 * Desfazer: apaga o log e devolve o valor em `goal.current` (reabre a meta
 * se ela tinha fechado só por causa desse check-in).
 */

import type { Goal, Habit, HabitLog, System } from '../types/domain';
import { applyCheckInToProgress, convertToGoalUnit, formatDay } from '../utils/goalEngine';
import { reopenGoal, updateGoal } from './goals';
import { createLog, deleteLog, getLogForHabitOnDate } from './habitLogs';
import { syncMemberProgressQuietly } from './programMembers';

export interface CheckInInput {
  uid: string;
  habit: Habit;
  goal: Goal;
  /** Sistema da meta — define o valor padrão do check-in (dailyTarget). */
  system?: System | null;
  /**
   * Quanto foi feito, na unidade do sistema (`system.dailyTargetUnit`).
   * Sem isso, o motor usa o `dailyTarget` do sistema.
   */
  value?: number;
  /** Dia do check-in, 'YYYY-MM-DD'. Padrão: hoje. */
  date?: string;
  photoUrl?: string;
  /** Permite mais de um check-in do mesmo hábito no mesmo dia. Padrão: false. */
  allowDuplicate?: boolean;
}

export interface CheckInResult {
  log: HabitLog;
  /** Meta já com o progresso atualizado (não precisa reler do Firestore). */
  goal: Goal;
  /** true quando já existia check-in no dia e nada foi gravado. */
  duplicate: boolean;
}

/** Valor de um check-in quando o usuário não informa nada. */
function defaultCheckInValue(goal: Goal, system?: System | null): number {
  if (goal.type === 'frequency') return 1;
  return system?.dailyTarget ?? 1;
}

export async function checkInHabit(input: CheckInInput): Promise<CheckInResult> {
  const { uid, habit, goal, system } = input;

  const date = input.date ?? formatDay();

  // Idempotência por dia: protege contra duplo toque e telas com estado velho.
  if (!input.allowDuplicate) {
    const existing = await getLogForHabitOnDate(uid, habit.id, date);
    if (existing) return { log: existing, goal, duplicate: true };
  }

  const rawValue = input.value ?? defaultCheckInValue(goal, system);
  const dailyTarget = system?.dailyTarget;
  const completed = dailyTarget === undefined ? true : rawValue >= dailyTarget;

  // O log guarda o valor já na unidade da meta, que é como as telas exibem.
  const value = convertToGoalUnit(rawValue, system?.dailyTargetUnit, goal.unit);

  const log = await createLog(uid, {
    habitId: habit.id,
    goalId: goal.id,
    date,
    value,
    completed,
    photoUrl: input.photoUrl,
  });

  const current = applyCheckInToProgress(goal.current, value, goal.target);
  const reachedTarget = current >= goal.target;

  const updates: Partial<Goal> = { current };
  if (reachedTarget && goal.status === 'active') {
    updates.status = 'completed';
    updates.completedAt = new Date().toISOString();
  }

  await updateGoal(goal.id, updates);

  const nextGoal: Goal = { ...goal, ...updates };
  await syncMemberProgressQuietly(nextGoal);

  return { log, goal: nextGoal, duplicate: false };
}

export interface UndoCheckInInput {
  uid: string;
  habit: Habit;
  goal: Goal;
  /** Log do dia a desfazer. Sem isso, busca o check-in de hoje. */
  log?: HabitLog | null;
  /** Dia a desfazer, 'YYYY-MM-DD'. Padrão: hoje. */
  date?: string;
}

export interface UndoCheckInResult {
  goal: Goal;
  /** false quando não havia check-in para desfazer. */
  undone: boolean;
}

/** Remove o check-in do dia e devolve o progresso na meta. */
export async function undoCheckInHabit(input: UndoCheckInInput): Promise<UndoCheckInResult> {
  const { uid, habit, goal } = input;
  const date = input.date ?? formatDay();
  const log = input.log ?? (await getLogForHabitOnDate(uid, habit.id, date));

  if (!log || log.habitId !== habit.id) {
    return { goal, undone: false };
  }

  await deleteLog(log.id);

  const current = applyCheckInToProgress(goal.current, -log.value, goal.target);
  const updates: Partial<Goal> = { current };
  const stillComplete = current >= goal.target;

  if (!stillComplete && goal.status === 'completed') {
    await updateGoal(goal.id, updates);
    await reopenGoal(goal.id);
    const reopened: Goal = { ...goal, current, status: 'active', completedAt: undefined };
    await syncMemberProgressQuietly(reopened);
    return { goal: reopened, undone: true };
  }

  await updateGoal(goal.id, updates);
  const nextGoal: Goal = { ...goal, ...updates };
  await syncMemberProgressQuietly(nextGoal);
  return { goal: nextGoal, undone: true };
}

export interface UndoCheckInInput {
  uid: string;
  habit: Habit;
  goal: Goal;
  /** Log do dia a desfazer. Sem isso, busca o check-in de hoje. */
  log?: HabitLog | null;
  /** Dia a desfazer, 'YYYY-MM-DD'. Padrão: hoje. */
  date?: string;
}

export interface UndoCheckInResult {
  goal: Goal;
  /** false quando não havia check-in para desfazer. */
  undone: boolean;
}

/** Remove o check-in do dia e devolve o progresso na meta. */
export async function undoCheckInHabit(input: UndoCheckInInput): Promise<UndoCheckInResult> {
  const { uid, habit, goal } = input;
  const date = input.date ?? formatDay();
  const log = input.log ?? (await getLogForHabitOnDate(uid, habit.id, date));

  if (!log || log.habitId !== habit.id) {
    return { goal, undone: false };
  }

  await deleteLog(log.id);

  const current = applyCheckInToProgress(goal.current, -log.value, goal.target);
  const updates: Partial<Goal> = { current };
  const stillComplete = current >= goal.target;

  if (!stillComplete && goal.status === 'completed') {
    await updateGoal(goal.id, updates);
    await reopenGoal(goal.id);
    const reopened: Goal = { ...goal, current, status: 'active', completedAt: undefined };
    await syncMemberProgressQuietly(reopened);
    return { goal: reopened, undone: true };
  }

  await updateGoal(goal.id, updates);
  const nextGoal: Goal = { ...goal, ...updates };
  await syncMemberProgressQuietly(nextGoal);
  return { goal: nextGoal, undone: true };
}
