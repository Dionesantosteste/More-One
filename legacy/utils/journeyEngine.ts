/**
 * Motor de jornadas — funções puras (sem Firebase).
 */

import { addDays, differenceInCalendarDays, parseISO } from 'date-fns';

import type {
  Journey,
  JourneyDayTemplate,
  JourneyRun,
  JourneyShareEvent,
} from '../types/journey';
import { formatDay } from './goalEngine';

export function getDayTemplate(journey: Journey, dayNumber: number): JourneyDayTemplate | null {
  return journey.days.find((d) => d.day === dayNumber) ?? null;
}

/** Progresso 0..1 com base em dias completados. */
export function journeyProgress(run: JourneyRun, durationDays: number): number {
  if (durationDays <= 0) return 0;
  return Math.min(1, run.completedDays / durationDays);
}

export function journeyProgressPercent(run: JourneyRun, durationDays: number): number {
  return Math.round(journeyProgress(run, durationDays) * 100);
}

/**
 * Qual dia do programa corresponde a uma data de calendário,
 * contando a partir de startDate (dia 1).
 */
export function calendarDayNumber(run: JourneyRun, date: string = formatDay()): number {
  const diff = differenceInCalendarDays(parseISO(date), parseISO(run.startDate));
  return diff + 1;
}

export function expectedEndDate(startDate: string, durationDays: number): string {
  return formatDay(addDays(parseISO(startDate), durationDays - 1));
}

/** Eventos de share que deveriam estar liberados dado o estado atual. */
export function computeShareUnlocks(
  run: JourneyRun,
  durationDays: number,
): JourneyShareEvent[] {
  const unlocked = new Set<JourneyShareEvent>(run.shareUnlocked);
  unlocked.add('started');

  if (run.completedDays >= 3) unlocked.add('day_3');
  if (run.completedDays >= 7) unlocked.add('day_7');

  const pct = journeyProgress(run, durationDays);
  if (pct >= 0.25) unlocked.add('p25');
  if (pct >= 0.5) unlocked.add('p50');
  if (pct >= 0.75) unlocked.add('p75');

  const remaining = durationDays - run.completedDays;
  if (remaining <= 7 && run.completedDays > 0) unlocked.add('last_7');

  if (run.status === 'completed' || run.completedDays >= durationDays) {
    unlocked.add('completed');
  }

  return Array.from(unlocked);
}

export function isJourneyDayComplete(run: JourneyRun, date: string = formatDay()): boolean {
  return run.dayLogs[date] === 'completed';
}
