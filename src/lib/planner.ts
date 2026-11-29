/**
 * Cálculos determinísticos de planos — a IA nunca faz conta, ela chama estas funções.
 * O mesmo arquivo é copiado para `functions/src/shared/` no build das Cloud Functions.
 */
import { BIBLE_BOOKS } from '@/data/bible365';
import { addDays, diffDays, weekdayOf } from '@/lib/dates';
import { holidaysBetween } from '@/lib/holidays';
import { scheduledDates } from '@/lib/schedule';
import type { DateKey, Goal, ReadingPlan, Schedule } from '@/types';

export const BIBLE_TOTAL_CHAPTERS = 1189;
/** Média aproximada de leitura de um capítulo, em minutos. */
export const MINUTES_PER_CHAPTER = 4;

/** Divide `total` em `n` partes inteiras o mais iguais possível, espalhando as sobras. */
export function distribute(total: number, n: number): number[] {
  if (n <= 0) return [];
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    out.push(Math.floor(((i + 1) * total) / n) - Math.floor((i * total) / n));
  }
  return out;
}

export interface ReadingPlanResult {
  dates: DateKey[];
  perDay: Record<DateKey, number>;
  /** Ex.: { 3: 231, 4: 124 } → 231 dias com 3 capítulos e 124 com 4. */
  breakdown: Record<number, number>;
  minutesPerDay: number;
  holidaysSkipped: number;
}

export function buildReadingPlan(params: {
  totalChapters: number;
  start: DateKey;
  end: DateKey;
  schedule: Schedule;
}): ReadingPlanResult {
  const { totalChapters, start, end, schedule } = params;
  const dates = scheduledDates(schedule, start, end);
  const parts = distribute(totalChapters, dates.length);
  const perDay: Record<DateKey, number> = {};
  const breakdown: Record<number, number> = {};
  dates.forEach((d, i) => {
    perDay[d] = parts[i];
    breakdown[parts[i]] = (breakdown[parts[i]] ?? 0) + 1;
  });
  const holidaysSkipped =
    schedule.type !== 'weekly' && schedule.skipHolidays
      ? holidaysBetween(start, end).filter((h) => schedule.type === 'daily' || schedule.days.includes(weekdayOf(h.date))).length
      : 0;
  return {
    dates,
    perDay,
    breakdown,
    minutesPerDay: dates.length ? Math.round((totalChapters / dates.length) * MINUTES_PER_CHAPTER) : 0,
    holidaysSkipped,
  };
}

/** "Gênesis 1–3" ou "Gênesis 50 – Êxodo 2" para `count` capítulos a partir do índice `offset` (0-based). */
export function chapterRangeLabel(offset: number, count: number): string {
  if (count <= 0) return '';
  const locate = (index: number) => {
    let acc = 0;
    for (const book of BIBLE_BOOKS) {
      if (index < acc + book.chapters) return { book: book.name, chapter: index - acc + 1 };
      acc += book.chapters;
    }
    const last = BIBLE_BOOKS[BIBLE_BOOKS.length - 1];
    return { book: last.name, chapter: last.chapters };
  };
  const a = locate(offset);
  const b = locate(Math.min(offset + count - 1, BIBLE_TOTAL_CHAPTERS - 1));
  if (a.book === b.book) return a.chapter === b.chapter ? `${a.book} ${a.chapter}` : `${a.book} ${a.chapter}–${b.chapter}`;
  return `${a.book} ${a.chapter} – ${b.book} ${b.chapter}`;
}

/** Índice do primeiro capítulo previsto para `date` (soma do que veio antes no plano). */
export function readingOffsetFor(plan: ReadingPlan, date: DateKey): number {
  let acc = 0;
  for (const d of Object.keys(plan.perDay).sort()) {
    if (d >= date) break;
    acc += plan.perDay[d];
  }
  return acc;
}

/** Recalcula o restante do plano a partir de `today`, mantendo o prazo. */
export function rebalanceReading(plan: ReadingPlan, chaptersRead: number, today: DateKey): ReadingPlan {
  const future = Object.keys(plan.perDay).filter((d) => d >= today).sort();
  const remaining = Math.max(0, plan.totalChapters - chaptersRead);
  const parts = distribute(remaining, future.length);
  const perDay: Record<DateKey, number> = {};
  for (const d of Object.keys(plan.perDay)) if (d < today) perDay[d] = plan.perDay[d];
  future.forEach((d, i) => (perDay[d] = parts[i]));
  return { ...plan, perDay };
}

export interface FrequencyPlan {
  /** Semanas no período (365 dias ≈ 52). */
  weeks: number;
  availableWeeks: number;
  /** Sessões por semana arredondadas para cima — o número que a pessoa segue. */
  perWeek: number;
  /** Sessões de folga que sobram seguindo `perWeek` (ex.: 3x/sem em 52 semanas = 156 → 6 de folga). */
  slack: number;
  /** Plano exato mínimo: `perWeekBase` por semana e `extraWeeks` semanas com 1 a mais. */
  perWeekBase: number;
  extraWeeks: number;
  perMonth: number;
}

/** "Quero ir à academia 150 vezes no ano" → quantas vezes por semana. */
export function buildFrequencyPlan(params: { target: number; start: DateKey; end: DateKey; offWeeks?: number }): FrequencyPlan {
  const days = diffDays(params.start, params.end) + 1;
  const weeks = Math.max(1, Math.round(days / 7));
  const availableWeeks = Math.max(1, weeks - (params.offWeeks ?? 0));
  const perWeek = Math.ceil(params.target / availableWeeks);
  const perWeekBase = Math.floor(params.target / availableWeeks);
  return {
    weeks,
    availableWeeks,
    perWeek,
    slack: perWeek * availableWeeks - params.target,
    perWeekBase,
    extraWeeks: params.target - perWeekBase * availableWeeks,
    perMonth: Math.round((params.target / days) * 30.44),
  };
}

/** "3x por semana em 52 semanas (sobram 6 de folga)". */
export function describeFrequency(plan: FrequencyPlan): string {
  const base = `${plan.perWeek}x por semana em ${plan.availableWeeks} semanas`;
  return plan.slack > 0 ? `${base} (sobram ${plan.slack} de folga)` : base;
}

export type PaceStatus = 'ahead' | 'on' | 'behind' | 'done';

export interface Pace {
  status: PaceStatus;
  expected: number;
  /** current - expected (negativo = atrás). */
  delta: number;
  label: string;
}

/** Quanto já era para ter feito até ontem, e se está no ritmo. */
export function goalPace(goal: Pick<Goal, 'target' | 'current' | 'startDate' | 'endDate' | 'reading' | 'unit'>, today: DateKey): Pace {
  if (goal.current >= goal.target) return { status: 'done', expected: goal.target, delta: 0, label: 'Concluída' };
  let expected: number;
  if (goal.reading) {
    expected = Object.entries(goal.reading.perDay).reduce((acc, [d, n]) => (d < today ? acc + n : acc), 0);
  } else {
    const total = diffDays(goal.startDate, goal.endDate) + 1;
    const elapsed = Math.min(total, Math.max(0, diffDays(goal.startDate, today)));
    expected = (goal.target * elapsed) / total;
  }
  const delta = goal.current - expected;
  const tolerance = Math.max(1, goal.target * 0.02);
  if (delta >= tolerance) return { status: 'ahead', expected, delta, label: 'Adiantado' };
  if (delta > -tolerance) return { status: 'on', expected, delta, label: 'No ritmo' };
  const behind = Math.ceil(-delta);
  return { status: 'behind', expected, delta, label: `${behind} ${goal.unit} atrás` };
}

/** Período "ano que vem inteiro" ou "12 meses a partir de amanhã". */
export function periodFor(choice: 'next-year' | 'twelve-months' | 'this-year', today: DateKey): { start: DateKey; end: DateKey } {
  const year = Number(today.slice(0, 4));
  if (choice === 'this-year') return { start: today, end: `${year}-12-31` };
  if (choice === 'next-year') return { start: `${year + 1}-01-01`, end: `${year + 1}-12-31` };
  const start = addDays(today, 1);
  return { start, end: addDays(start, 364) };
}
