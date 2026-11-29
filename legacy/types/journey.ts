/**
 * Jornadas — programas curados de transformação (catálogo local + runs no Firestore).
 *
 * Distinto de `Program` em `types/domain.ts` (meta compartilhada com convite).
 *
 *   Journey (catálogo) → JourneyRun (inscrição) → Habits/Goals ligados + dia a dia
 */

import type { GoalType } from './domain';

export type JourneyCategory =
  | 'faith'
  | 'mind'
  | 'body'
  | 'money'
  | 'relationships'
  | 'life'
  | 'transformation';

/** 1 = fácil · 2 = intermediário · 3 = transformador */
export type JourneyDifficulty = 1 | 2 | 3;

export type JourneyHabitKind = 'boolean' | 'quantity' | 'duration' | 'reflection';

export type JourneyShareEvent =
  | 'started'
  | 'day_3'
  | 'day_7'
  | 'p25'
  | 'p50'
  | 'p75'
  | 'last_7'
  | 'completed';

export type JourneyRunStatus = 'active' | 'completed' | 'abandoned';

export type JourneyDayStatus = 'completed' | 'missed';

export interface JourneyHabitTemplate {
  title: string;
  kind: JourneyHabitKind;
  dailyTarget?: number;
  unit?: string;
}

export interface JourneyDayTemplate {
  day: number;
  title: string;
  prompt: string;
  verseOrQuote?: string;
}

export interface JourneyShareCopy {
  startedHook: string;
  progressHook: string;
  completedHook: string;
}

export interface JourneyTheme {
  accentKey: string;
  iconKey: string;
}

/** Entrada do catálogo (seed local — não é documento Firestore). */
export interface Journey {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  category: JourneyCategory;
  difficulty: JourneyDifficulty;
  durationDays: number;
  objective: string;
  rules: string[];
  habits: JourneyHabitTemplate[];
  days: JourneyDayTemplate[];
  shareCopy: JourneyShareCopy;
  theme: JourneyTheme;
  active: boolean;
  featuredOrder?: number;
}

/** Inscrição do usuário numa jornada. */
export interface JourneyRun {
  id: string;
  uid: string;
  journeyId: string;
  status: JourneyRunStatus;
  /** ISO */
  startedAt: string;
  /** ISO — exigido pelas rules do Firestore (igual às demais coleções v2). */
  createdAt: string;
  /** Dia do calendário em que a run começou, YYYY-MM-DD */
  startDate: string;
  /** 1..durationDays — avança quando o dia é marcado completo */
  currentDay: number;
  completedDays: number;
  skippedOrMissedDays: number;
  linkedHabitIds: string[];
  linkedGoalIds: string[];
  /** date → completed | missed */
  dayLogs: Record<string, JourneyDayStatus>;
  lastMissedAt?: string;
  completedAt?: string;
  shareUnlocked: JourneyShareEvent[];
}

export interface StartJourneyResult {
  run: JourneyRun;
  journey: Journey;
}

/** Mapeia kind do hábito da jornada → GoalType do domínio v2. */
export function goalTypeForHabitKind(kind: JourneyHabitKind): GoalType {
  if (kind === 'quantity') return 'quantity';
  if (kind === 'duration') return 'duration';
  return 'frequency';
}
