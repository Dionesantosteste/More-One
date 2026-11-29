/**
 * Montagem determinística dos rascunhos do assistente.
 * Usado pelo motor local e pela Cloud Function (copiado para functions/src/shared).
 * A IA só escolhe os parâmetros; as contas acontecem aqui.
 */
import { JOURNEY_CATALOG } from '@/data/challenges';
import { addDays, diffDays, formatShort, formatWeekdayShort } from '@/lib/dates';
import { BIBLE_TOTAL_CHAPTERS, buildFrequencyPlan, buildReadingPlan, describeFrequency } from '@/lib/planner';
import { describeSchedule } from '@/lib/schedule';
import type { DateKey, Draft, Schedule, Weekday } from '@/types';

export const SCOPES = {
  all: { total: BIBLE_TOTAL_CHAPTERS, start: 0, label: 'a Bíblia inteira', title: 'Ler a Bíblia inteira', order: 'Gênesis → Apocalipse' },
  nt: { total: 260, start: 929, label: 'o Novo Testamento', title: 'Ler o Novo Testamento', order: 'Mateus → Apocalipse' },
  gospels: { total: 89, start: 929, label: 'os quatro Evangelhos', title: 'Ler os Evangelhos', order: 'Mateus → João' },
} as const;
export type Scope = keyof typeof SCOPES;

export const brl = (n: number) => `R$ ${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`;
const cap = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

export function buildReadingDraft(p: { scope: Scope; start: DateKey; end: DateKey; schedule: Schedule; reminder: string | null; today: DateKey }): Draft {
  const scope = SCOPES[p.scope];
  const plan = buildReadingPlan({ totalChapters: scope.total, start: p.start, end: p.end, schedule: p.schedule });
  const rhythm = Object.entries(plan.breakdown)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([n, d]) => `${d} com ${n} cap.`)
    .join(' e ');
  return {
    type: 'goal',
    goal: {
      title: scope.title,
      kind: 'reading',
      target: scope.total,
      unit: 'capítulos',
      startDate: p.start,
      endDate: p.end,
      reading: { totalChapters: scope.total, startChapter: scope.start, perDay: plan.perDay, order: 'canonical' },
    },
    habits: [{ title: 'Leitura bíblica', schedule: p.schedule, reminderTime: p.reminder }],
    summary: [
      { label: 'Período', value: `${formatShort(p.start, p.today)} a ${formatShort(p.end, p.today)}` },
      { label: 'Dias', value: describeSchedule(p.schedule) },
      { label: 'Ritmo', value: `${plan.dates.length} dias de leitura: ${rhythm}` },
      { label: 'Tempo', value: `cerca de ${plan.minutesPerDay} min por dia` },
      { label: 'Ordem', value: scope.order },
      { label: 'Lembrete', value: p.reminder ?? 'sem lembrete' },
    ],
    note: 'Atrasou? Eu redistribuo os capítulos que faltaram nos próximos dias, sem mudar o prazo.',
  };
}

export function buildFrequencyDraft(p: {
  target: number;
  unit: string;
  activity: string;
  start: DateKey;
  end: DateKey;
  offWeeks: number;
  days: Weekday[] | null;
  reminder: string | null;
  today: DateKey;
}): Draft {
  const plan = buildFrequencyPlan({ target: p.target, start: p.start, end: p.end, offWeeks: p.offWeeks });
  const schedule: Schedule =
    plan.perWeek >= 7
      ? { type: 'daily' }
      : p.days && p.days.length >= plan.perWeek
        ? { type: 'weekdays', days: p.days }
        : { type: 'weekly', timesPerWeek: plan.perWeek };
  return {
    type: 'goal',
    goal: {
      title: `${p.target} ${p.unit} até ${formatShort(p.end, p.today)}`,
      kind: 'count',
      target: p.target,
      unit: p.unit,
      startDate: p.start,
      endDate: p.end,
    },
    habits: [{ title: p.activity, schedule, reminderTime: p.reminder, goalIncrement: 1 }],
    summary: [
      { label: 'Hábito', value: `${p.activity} · ${describeSchedule(schedule)}` },
      { label: 'Ritmo', value: describeFrequency(plan) },
      { label: 'Folga', value: p.offWeeks ? `${p.offWeeks} semanas livres` : 'nenhuma' },
      { label: 'Por mês', value: `cerca de ${plan.perMonth} ${p.unit}` },
      { label: 'Lembrete', value: p.reminder ?? 'sem lembrete' },
    ],
    note: 'Faltou um dia? Eu mostro quanto falta e você recupera na mesma semana.',
  };
}

export function buildAmountDraft(p: {
  target: number;
  title: string;
  start: DateKey;
  end: DateKey;
  daily: boolean;
  shared: boolean;
  partnerName?: string | null;
  reminder: string | null;
  today: DateKey;
}): Draft {
  const days = diffDays(p.start, p.end) + 1;
  const sessions = p.daily ? days : Math.max(1, Math.round(days / 7));
  const per = Math.ceil(p.target / sessions);
  const schedule: Schedule = p.daily ? { type: 'daily' } : { type: 'weekly', timesPerWeek: 1 };
  return {
    type: 'goal',
    goal: { title: p.title || `Juntar ${brl(p.target)}`, kind: 'amount', target: p.target, unit: 'R$', startDate: p.start, endDate: p.end, shared: p.shared },
    habits: [{ title: `Guardar ${brl(per)}`, schedule, reminderTime: p.reminder, goalIncrement: per }],
    summary: [
      { label: 'Meta', value: brl(p.target) },
      { label: 'Prazo', value: formatShort(p.end, p.today) },
      { label: 'Ritmo', value: `${brl(per)} ${p.daily ? 'por dia' : 'por semana'} (${sessions} vezes)` },
      { label: 'Com', value: p.shared ? `Você e ${p.partnerName}` : 'Só você' },
      { label: 'Lembrete', value: p.reminder ?? 'sem lembrete' },
    ],
    note: p.shared ? 'Aparece em Juntos. O que cada um marcar soma para os dois.' : 'Cada check-in soma o valor na meta.',
  };
}

export function buildHabitDraft(p: { title: string; schedule: Schedule; reminder: string | null }): Draft {
  return {
    type: 'habit',
    habit: { title: p.title, schedule: p.schedule, reminderTime: p.reminder },
    summary: [
      { label: 'Hábito', value: p.title },
      { label: 'Quando', value: describeSchedule(p.schedule) },
      { label: 'Lembrete', value: p.reminder ?? 'sem lembrete' },
    ],
    note: 'Aparece na tela Hoje nos dias certos. Um toque no +1 e pronto.',
  };
}

export function buildChallengeDraft(p: { id: string; start: DateKey; withPartner: boolean; partnerName?: string | null; today: DateKey }): Draft | null {
  const j = JOURNEY_CATALOG.find((x) => x.id === p.id);
  if (!j) return null;
  return {
    type: 'challenge',
    challengeId: j.id,
    startDate: p.start,
    withPartner: p.withPartner,
    summary: [
      { label: 'Desafio', value: j.title },
      { label: 'Datas', value: `${formatShort(p.start, p.today)} a ${formatShort(addDays(p.start, j.durationDays - 1), p.today)}` },
      { label: 'Todo dia', value: j.habits.map((h) => h.title).join(' + ') },
      { label: 'Com', value: p.withPartner ? `Você e ${p.partnerName}` : 'Só você' },
    ],
    note: 'Escorregou? O desafio não zera: você retoma no dia seguinte.',
  };
}

export function buildCustomChallengeDraft(p: { days: number; prep: string; rule: string; start: DateKey; reminder: string | null; today: DateKey }): Draft {
  const end = addDays(p.start, p.days - 1);
  const habitTitle = cap(`${p.prep === 'sem' ? 'sem' : ''} ${p.rule}`.trim());
  return {
    type: 'goal',
    goal: { title: `${p.days} dias ${p.prep} ${p.rule}`, kind: 'count', target: p.days, unit: 'dias', startDate: p.start, endDate: end },
    habits: [{ title: habitTitle, schedule: { type: 'daily' }, reminderTime: p.reminder, goalIncrement: 1 }],
    summary: [
      { label: 'Desafio', value: `${p.days} dias ${p.prep} ${p.rule}` },
      { label: 'Datas', value: `${formatShort(p.start, p.today)} a ${formatShort(end, p.today)}` },
      { label: 'Todo dia', value: `Check-in “${habitTitle}”` },
      { label: 'Lembrete', value: p.reminder ?? 'sem lembrete' },
    ],
    note: 'Escorregou? Marque os outros dias normalmente — a contagem só sobe.',
  };
}

export function buildTaskDraft(p: { title: string; date: DateKey; time: string | null; today: DateKey }): Draft {
  return {
    type: 'task',
    task: { title: p.title, date: p.date, time: p.time },
    summary: [
      { label: 'Quando', value: `${formatWeekdayShort(p.date, p.today)}${p.time ? ` · ${p.time}` : ''}` },
      { label: 'Lembrete', value: p.time ? `no horário (${p.time})` : 'sem horário' },
    ],
    note: p.time ? 'Data e hora eu entendo direto, sem perguntas.' : 'Sem horário: fica na lista do dia.',
  };
}
