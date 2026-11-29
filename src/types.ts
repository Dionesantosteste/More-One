/**
 * Tipos de domínio do One More 2.0.
 *
 * Firestore (namespace novo, dados da 1.x não são lidos):
 *   om2_users/{uid}                      → UserProfile
 *   om2_users/{uid}/habits/{id}          → Habit
 *   om2_users/{uid}/goals/{id}           → Goal
 *   om2_users/{uid}/logs/{habitId_date}  → HabitLog
 *   om2_users/{uid}/tasks/{id}           → Task
 *   om2_users/{uid}/runs/{id}            → ChallengeRun
 *   om2_couples/{id}                     → Couple
 *   om2_couples/{id}/tasks/{id}          → Task (compartilhada)
 *   om2_invites/{code}                   → CoupleInvite
 */

/** Data local no formato YYYY-MM-DD. */
export type DateKey = string;

/** 0 = domingo … 6 = sábado (igual a Date.getDay). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type Schedule =
  /** Todos os dias. */
  | { type: 'daily'; skipHolidays?: boolean }
  /** Só em dias específicos da semana. */
  | { type: 'weekdays'; days: Weekday[]; skipHolidays?: boolean }
  /** N vezes por semana, em qualquer dia. */
  | { type: 'weekly'; timesPerWeek: number };

export interface UserProfile {
  name: string;
  areas: string[];
  onboarded: boolean;
  coupleId?: string | null;
  createdAt: string;
}

export interface Habit {
  id: string;
  title: string;
  schedule: Schedule;
  /** Horário do lembrete HH:mm. */
  reminderTime?: string | null;
  goalId?: string | null;
  /** Preenchido quando a meta ligada é do casal. */
  goalCoupleId?: string | null;
  runId?: string | null;
  /** Quanto cada check-in soma na meta ligada (ex.: 1 treino). Ignorado em metas de leitura. */
  goalIncrement?: number;
  archived?: boolean;
  createdAt: string;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: DateKey;
  /** Quanto este check-in somou na meta (para desfazer com exatidão). */
  amount: number;
  createdAt: string;
}

export type GoalKind = 'count' | 'reading' | 'amount';

export interface ReadingPlan {
  /** Total de capítulos (1.189 para a Bíblia inteira). */
  totalChapters: number;
  /** Índice (0-based, ordem canônica) do primeiro capítulo: 929 = Mateus 1. */
  startChapter?: number;
  /** Capítulos previstos por data de leitura. */
  perDay: Record<DateKey, number>;
  order: 'canonical';
}

export interface Goal {
  id: string;
  title: string;
  kind: GoalKind;
  target: number;
  unit: string;
  current: number;
  startDate: DateKey;
  endDate: DateKey;
  habitIds: string[];
  reading?: ReadingPlan | null;
  /** Meta compartilhada com o casal (fica em om2_couples/{id}/goals). */
  coupleId?: string | null;
  /** Em metas do casal: quanto cada um somou. */
  contributions?: Record<string, number>;
  status: 'active' | 'done' | 'archived';
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  date: DateKey;
  time?: string | null;
  done: boolean;
  /** Em tarefas do casal: quem criou. */
  ownerUid?: string;
  /** Em tarefas do casal: "me" | "partner" | "both". */
  assignee?: 'me' | 'partner' | 'both';
  createdAt: string;
}

export interface ChallengeRun {
  id: string;
  challengeId: string;
  startDate: DateKey;
  /** Dias do desafio (1..N) concluídos. */
  completedDays: number[];
  /** Passos concluídos por dia: { "4": [0, 2] }. */
  steps: Record<string, number[]>;
  habitId?: string | null;
  coupleId?: string | null;
  status: 'active' | 'completed' | 'abandoned';
  createdAt: string;
}

export interface Couple {
  id: string;
  members: string[];
  names: Record<string, string>;
  /** Último incentivo enviado: aparece para o outro ao abrir o app. */
  nudge?: { from: string; at: string } | null;
  createdAt: string;
}

export interface CoupleInvite {
  coupleId: string;
  ownerUid: string;
  ownerName: string;
  createdAt: string;
}

/* ── Catálogo de desafios (conteúdo local, não Firestore) ── */

export type JourneyCategory = 'faith' | 'mind' | 'body' | 'money' | 'relationships' | 'life' | 'transformation';
export type JourneyDifficulty = 1 | 2 | 3;
export type JourneyHabitKind = 'boolean' | 'quantity' | 'duration' | 'reflection';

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

/* ── Rascunho criado pelo assistente ── */

export type Draft =
  | {
      type: 'goal';
      goal: Pick<Goal, 'title' | 'kind' | 'target' | 'unit' | 'startDate' | 'endDate'> & {
        reading?: ReadingPlan | null;
        shared?: boolean;
      };
      habits: Pick<Habit, 'title' | 'schedule' | 'reminderTime' | 'goalIncrement'>[];
      summary: { label: string; value: string }[];
      note?: string;
    }
  | {
      type: 'habit';
      habit: Pick<Habit, 'title' | 'schedule' | 'reminderTime'>;
      summary: { label: string; value: string }[];
      note?: string;
    }
  | {
      type: 'challenge';
      challengeId?: string | null;
      /** Desafio personalizado (fora do catálogo). */
      custom?: { title: string; days: number; dailyRule: string; rules: string[] } | null;
      startDate: DateKey;
      withPartner: boolean;
      summary: { label: string; value: string }[];
      note?: string;
    }
  | {
      type: 'task';
      task: Pick<Task, 'title' | 'date' | 'time'>;
      summary: { label: string; value: string }[];
      note?: string;
    };
