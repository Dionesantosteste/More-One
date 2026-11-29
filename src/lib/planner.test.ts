import { describe, expect, it } from 'vitest';

import { BIBLE_BOOKS } from '@/data/bible365';
import { brazilHolidays, easterSunday, holidaysBetween } from '@/lib/holidays';
import {
  BIBLE_TOTAL_CHAPTERS,
  buildFrequencyPlan,
  buildReadingPlan,
  chapterRangeLabel,
  distribute,
  goalPace,
  rebalanceReading,
} from '@/lib/planner';
import { describeSchedule, MON_FRI, MON_SAT } from '@/lib/schedule';

describe('feriados', () => {
  it('calcula a Páscoa', () => {
    expect(easterSunday(2026)).toBe('2026-04-05');
    expect(easterSunday(2027)).toBe('2027-03-28');
  });

  it('lista 10 feriados nacionais oficiais em 2027', () => {
    const oficiais = brazilHolidays(2027).filter((h) => !h.optional);
    expect(oficiais).toHaveLength(10);
    expect(oficiais.map((h) => h.date)).toContain('2027-03-26');
    expect(holidaysBetween('2027-01-01', '2027-12-31', true)).toHaveLength(13);
  });
});

describe('plano de leitura da Bíblia', () => {
  it('a Bíblia tem 1.189 capítulos', () => {
    expect(BIBLE_BOOKS.reduce((a, b) => a + b.chapters, 0)).toBe(BIBLE_TOTAL_CHAPTERS);
  });

  it('distribui sem perder capítulos', () => {
    const parts = distribute(1189, 355);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(1189);
    expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(1);
  });

  it('2027 todo dia, pausando feriados: 355 dias (231×3 + 124×4)', () => {
    const plan = buildReadingPlan({
      totalChapters: 1189,
      start: '2027-01-01',
      end: '2027-12-31',
      schedule: { type: 'daily', skipHolidays: true },
    });
    expect(plan.dates).toHaveLength(355);
    expect(plan.breakdown).toEqual({ 3: 231, 4: 124 });
    expect(plan.holidaysSkipped).toBe(10);
    expect(plan.perDay['2027-01-01']).toBeUndefined();
  });

  it('2027 seg a sex sem feriados: 254 dias; seg a sáb: 303', () => {
    const weekdays = buildReadingPlan({ totalChapters: 1189, start: '2027-01-01', end: '2027-12-31', schedule: { type: 'weekdays', days: MON_FRI, skipHolidays: true } });
    const monSat = buildReadingPlan({ totalChapters: 1189, start: '2027-01-01', end: '2027-12-31', schedule: { type: 'weekdays', days: MON_SAT, skipHolidays: true } });
    expect(weekdays.dates).toHaveLength(254);
    expect(monSat.dates).toHaveLength(303);
  });

  it('gera rótulos de capítulos atravessando livros', () => {
    expect(chapterRangeLabel(0, 3)).toBe('Gênesis 1–3');
    expect(chapterRangeLabel(49, 3)).toBe('Gênesis 50 – Êxodo 2');
    expect(chapterRangeLabel(1188, 1)).toBe('Apocalipse 22');
  });

  it('redistribui o que faltou sem mudar o prazo', () => {
    const base = buildReadingPlan({ totalChapters: 100, start: '2027-01-01', end: '2027-01-10', schedule: { type: 'daily' } });
    const plan = { totalChapters: 100, perDay: base.perDay, order: 'canonical' as const };
    const next = rebalanceReading(plan, 10, '2027-01-06');
    const future = Object.entries(next.perDay).filter(([d]) => d >= '2027-01-06').reduce((a, [, n]) => a + n, 0);
    expect(future).toBe(90);
  });
});

describe('plano de frequência', () => {
  it('150 treinos em 2027 → 3x por semana com 6 de folga', () => {
    const p = buildFrequencyPlan({ target: 150, start: '2027-01-01', end: '2027-12-31' });
    expect(p.weeks).toBe(52);
    expect(p.perWeek).toBe(3);
    expect(p.slack).toBe(6);
  });

  it('com 4 semanas de folga continua 4x quando não cabe em 3x', () => {
    const p = buildFrequencyPlan({ target: 150, start: '2027-01-01', end: '2027-12-31', offWeeks: 4 });
    expect(p.availableWeeks).toBe(48);
    expect(p.perWeek).toBe(4);
    expect(p.perWeekBase).toBe(3);
    expect(p.extraWeeks).toBe(6);
  });
});

describe('ritmo da meta', () => {
  it('marca atrasado quando abaixo do esperado', () => {
    const pace = goalPace({ target: 100, current: 10, startDate: '2027-01-01', endDate: '2027-04-10', unit: 'treinos', reading: null }, '2027-02-20');
    expect(pace.status).toBe('behind');
  });
  it('marca concluída ao bater o alvo', () => {
    expect(goalPace({ target: 10, current: 10, startDate: '2027-01-01', endDate: '2027-02-01', unit: 'x', reading: null }, '2027-01-15').status).toBe('done');
  });
});

describe('descrição da agenda', () => {
  it('descreve dias da semana', () => {
    expect(describeSchedule({ type: 'weekdays', days: [1, 3, 5] })).toBe('seg, qua e sex');
    expect(describeSchedule({ type: 'weekdays', days: MON_FRI, skipHolidays: true })).toBe('Seg a sex, exceto feriados');
    expect(describeSchedule({ type: 'weekly', timesPerWeek: 3 })).toBe('3x por semana');
  });
});
