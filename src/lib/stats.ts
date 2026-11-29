import { addDays, startOfWeek } from '@/lib/dates';
import { isScheduledOn } from '@/lib/schedule';
import type { DateKey, Habit, HabitLog } from '@/types';

/** Índice rápido: "habitId|date" → log. */
export type LogIndex = Map<string, HabitLog>;

export function indexLogs(logs: HabitLog[]): LogIndex {
  const map: LogIndex = new Map();
  for (const l of logs) map.set(`${l.habitId}|${l.date}`, l);
  return map;
}

export const isDone = (idx: LogIndex, habitId: string, date: DateKey) => idx.has(`${habitId}|${date}`);

/** Check-ins do hábito na semana (seg–dom) da data. */
export function weekCount(idx: LogIndex, habitId: string, date: DateKey): number {
  const monday = startOfWeek(date);
  let n = 0;
  for (let i = 0; i < 7; i++) if (isDone(idx, habitId, addDays(monday, i))) n++;
  return n;
}

/**
 * O hábito conta para o dia?
 * Semanal (N vezes/semana): conta enquanto a cota não foi batida, ou se foi feito neste dia.
 */
export function habitDueOn(habit: Habit, idx: LogIndex, date: DateKey): boolean {
  if (habit.archived) return false;
  if (habit.createdAt.slice(0, 10) > date) return false;
  if (habit.schedule.type === 'weekly') {
    return isDone(idx, habit.id, date) || weekCount(idx, habit.id, date) < habit.schedule.timesPerWeek;
  }
  return isScheduledOn(habit.schedule, date);
}

export interface DayStatus {
  due: number;
  done: number;
  complete: boolean;
}

export function dayStatus(habits: Habit[], idx: LogIndex, date: DateKey): DayStatus {
  let due = 0;
  let done = 0;
  for (const h of habits) {
    if (!habitDueOn(h, idx, date)) continue;
    due++;
    if (isDone(idx, h.id, date)) done++;
  }
  return { due, done, complete: due > 0 && done === due };
}

/**
 * Sequência de dias completos. Hoje só entra se já estiver completo;
 * dias sem nada agendado não quebram a sequência.
 */
export function streak(habits: Habit[], idx: LogIndex, today: DateKey): number {
  if (!habits.length) return 0;
  const earliest = habits.reduce((m, h) => (h.createdAt.slice(0, 10) < m ? h.createdAt.slice(0, 10) : m), today);
  let count = 0;
  const t = dayStatus(habits, idx, today);
  if (t.complete) count++;
  for (let d = addDays(today, -1), guard = 0; d >= earliest && guard < 800; d = addDays(d, -1), guard++) {
    const s = dayStatus(habits, idx, d);
    if (s.due === 0) continue;
    if (!s.complete) break;
    count++;
  }
  return count;
}

/** Melhor sequência histórica. */
export function bestStreak(habits: Habit[], idx: LogIndex, today: DateKey, days = 400): number {
  let best = 0;
  let run = 0;
  for (let i = days; i >= 0; i--) {
    const s = dayStatus(habits, idx, addDays(today, -i));
    if (s.due === 0) continue;
    run = s.complete ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/** 0 (nada) … 3 (dia completo), para o calendário de calor. */
export function heatLevel(s: DayStatus): 0 | 1 | 2 | 3 {
  if (s.due === 0 || s.done === 0) return 0;
  if (s.complete) return 3;
  return s.done / s.due >= 0.5 ? 2 : 1;
}

export function completionRate(habits: Habit[], idx: LogIndex, from: DateKey, to: DateKey): { rate: number; checks: number } {
  let due = 0;
  let done = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const s = dayStatus(habits, idx, d);
    due += s.due;
    done += s.done;
  }
  return { rate: due ? done / due : 0, checks: done };
}

export function habitRate(habit: Habit, idx: LogIndex, from: DateKey, to: DateKey): number {
  let due = 0;
  let done = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (!habitDueOn(habit, idx, d)) continue;
    due++;
    if (isDone(idx, habit.id, d)) done++;
  }
  return due ? done / due : 0;
}
