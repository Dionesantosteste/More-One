import type Anthropic from '@anthropic-ai/sdk';

import { JOURNEY_CATALOG } from './shared/challenges.js';
import { diffDays, weekdayOf } from './shared/dates.js';
import {
  brl,
  buildAmountDraft,
  buildChallengeDraft,
  buildCustomChallengeDraft,
  buildFrequencyDraft,
  buildHabitDraft,
  buildReadingDraft,
  buildTaskDraft,
  SCOPES,
  type Scope,
} from './shared/drafts.js';
import { holidaysBetween } from './shared/holidays.js';
import { buildFrequencyPlan, buildReadingPlan, describeFrequency } from './shared/planner.js';
import type { DateKey, Draft, Schedule, Weekday } from './shared/types.js';

type Tool = Anthropic.Beta.Messages.BetaTool;

const date = { type: 'string', description: 'Data no formato YYYY-MM-DD.' } as const;
const reminder = { type: ['string', 'null'], description: 'Horário do lembrete HH:mm, ou null para nenhum.' } as const;
const readingDays = { type: 'string', enum: ['todos', 'seg_sab', 'seg_sex'] } as const;
const weekdays = {
  type: ['array', 'null'],
  items: { type: 'integer', minimum: 0, maximum: 6 },
  description: 'Dias fixos da semana (0=domingo … 6=sábado), ou null para “qualquer dia, contando por semana”.',
} as const;

function tool(name: string, description: string, properties: Record<string, unknown>): Tool {
  return {
    name,
    description,
    strict: true,
    input_schema: { type: 'object', properties, required: Object.keys(properties), additionalProperties: false },
  } as Tool;
}

/** Ferramentas que o servidor executa e devolve o resultado para a IA continuar. */
export const COMPUTE_TOOLS: Tool[] = [
  tool('calcular_leitura', 'Calcula quantos dias de leitura e capítulos por dia um plano bíblico teria. Use antes de sugerir números.', {
    escopo: { type: 'string', enum: ['biblia', 'novo_testamento', 'evangelhos'] },
    inicio: date,
    fim: date,
    dias: readingDays,
    pausar_feriados: { type: 'boolean' },
  }),
  tool('calcular_frequencia', 'Divide uma meta de N vezes em um período em vezes por semana.', {
    meta: { type: 'integer', minimum: 1 },
    inicio: date,
    fim: date,
    semanas_folga: { type: 'integer', minimum: 0, maximum: 20 },
  }),
  tool('contar_feriados', 'Lista os feriados nacionais brasileiros (e pontos facultativos) num período.', { inicio: date, fim: date }),
  tool('calcular_poupanca', 'Calcula quanto guardar por semana ou por dia para juntar um valor até uma data.', {
    valor: { type: 'number', exclusiveMinimum: 0 },
    inicio: date,
    fim: date,
    ritmo: { type: 'string', enum: ['semanal', 'diario'] },
  }),
];

/** Ferramentas que encerram a rodada: viram pergunta ou rascunho para o app. */
export const TURN_TOOLS: Tool[] = [
  tool('perguntar', 'Faz UMA pergunta curta ao usuário com 2 a 4 opções de toque. Use para cada detalhe que faltar.', {
    pergunta: { type: 'string' },
    opcoes: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 4 },
  }),
  tool('propor_meta_leitura', 'Propõe uma meta de leitura bíblica com hábito diário. O plano por dia é calculado pelo servidor.', {
    escopo: { type: 'string', enum: ['biblia', 'novo_testamento', 'evangelhos'] },
    inicio: date,
    fim: date,
    dias: readingDays,
    pausar_feriados: { type: 'boolean' },
    lembrete: reminder,
  }),
  tool('propor_meta_frequencia', 'Propõe meta de fazer algo N vezes num período (academia, corrida, igreja…) com hábito semanal.', {
    atividade: { type: 'string', description: 'Nome curto do hábito, ex.: "Academia".' },
    unidade: { type: 'string', description: 'Plural da contagem, ex.: "treinos", "corridas", "vezes".' },
    meta: { type: 'integer', minimum: 1 },
    inicio: date,
    fim: date,
    semanas_folga: { type: 'integer', minimum: 0, maximum: 20 },
    dias_semana: weekdays,
    lembrete: reminder,
  }),
  tool('propor_meta_valor', 'Propõe meta de juntar um valor em reais com depósito semanal ou diário.', {
    titulo: { type: 'string', description: 'Ex.: "Juntar R$ 5.000 para a viagem".' },
    valor: { type: 'number', exclusiveMinimum: 0 },
    inicio: date,
    fim: date,
    ritmo: { type: 'string', enum: ['semanal', 'diario'] },
    compartilhada: { type: 'boolean', description: 'true se for com o parceiro de Juntos.' },
    lembrete: reminder,
  }),
  tool('propor_habito', 'Propõe um hábito sem meta numérica.', {
    titulo: { type: 'string' },
    tipo_agenda: { type: 'string', enum: ['todo_dia', 'dias_fixos', 'vezes_por_semana'] },
    dias_semana: weekdays,
    vezes_por_semana: { type: ['integer', 'null'], minimum: 1, maximum: 7 },
    lembrete: reminder,
  }),
  tool('propor_desafio', 'Propõe um desafio do catálogo do app.', {
    desafio_id: { type: 'string', enum: JOURNEY_CATALOG.filter((j) => j.active).map((j) => j.id) },
    inicio: date,
    com_parceiro: { type: 'boolean' },
  }),
  tool('propor_desafio_personalizado', 'Propõe um desafio de N dias que não existe no catálogo, ex.: "21 dias sem açúcar".', {
    dias: { type: 'integer', minimum: 3, maximum: 365 },
    preposicao: { type: 'string', enum: ['sem', 'de', 'com'] },
    regra: { type: 'string', description: 'Ex.: "açúcar", "corrida", "leitura".' },
    inicio: date,
    lembrete: reminder,
  }),
  tool('propor_tarefa', 'Cria uma tarefa pontual com data e, se houver, hora.', {
    titulo: { type: 'string' },
    data: date,
    hora: { type: ['string', 'null'] },
  }),
];

const SCOPE_MAP: Record<string, Scope> = { biblia: 'all', novo_testamento: 'nt', evangelhos: 'gospels' };

function readingSchedule(dias: string, pausar: boolean): Schedule {
  if (dias === 'seg_sex') return { type: 'weekdays', days: [1, 2, 3, 4, 5], skipHolidays: pausar };
  if (dias === 'seg_sab') return { type: 'weekdays', days: [1, 2, 3, 4, 5, 6], skipHolidays: pausar };
  return { type: 'daily', skipHolidays: pausar };
}

const isTime = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const asReminder = (v: unknown) => (isTime(v) ? v : null);
const asDays = (v: unknown): Weekday[] | null =>
  Array.isArray(v) && v.length ? (Array.from(new Set(v.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))) as Weekday[]) : null;

function checkRange(inicio: DateKey, fim: DateKey) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio) || !/^\d{4}-\d{2}-\d{2}$/.test(fim) || fim < inicio) throw new Error('Período inválido: fim antes do início.');
  if (diffDays(inicio, fim) > 3 * 366) throw new Error('Período longo demais (máx. 3 anos).');
}

/** Executa uma ferramenta de cálculo e devolve JSON em texto para a IA. */
export function runCompute(name: string, input: Record<string, unknown>): string {
  const i = input as Record<string, never>;
  switch (name) {
    case 'calcular_leitura': {
      checkRange(i.inicio, i.fim);
      const scope = SCOPES[SCOPE_MAP[i.escopo] ?? 'all'];
      const plan = buildReadingPlan({ totalChapters: scope.total, start: i.inicio, end: i.fim, schedule: readingSchedule(i.dias, i.pausar_feriados) });
      return JSON.stringify({
        capitulos_total: scope.total,
        dias_de_leitura: plan.dates.length,
        distribuicao: plan.breakdown,
        minutos_por_dia: plan.minutesPerDay,
        feriados_pausados: plan.holidaysSkipped,
      });
    }
    case 'calcular_frequencia': {
      checkRange(i.inicio, i.fim);
      const plan = buildFrequencyPlan({ target: i.meta, start: i.inicio, end: i.fim, offWeeks: i.semanas_folga });
      return JSON.stringify({ ...plan, resumo: describeFrequency(plan) });
    }
    case 'contar_feriados': {
      checkRange(i.inicio, i.fim);
      return JSON.stringify(holidaysBetween(i.inicio, i.fim, true).map((h) => ({ ...h, dia_semana: weekdayOf(h.date) })));
    }
    case 'calcular_poupanca': {
      checkRange(i.inicio, i.fim);
      const days = diffDays(i.inicio, i.fim) + 1;
      const sessions = i.ritmo === 'diario' ? days : Math.max(1, Math.round(days / 7));
      const per = Math.ceil(Number(i.valor) / sessions);
      return JSON.stringify({ depositos: sessions, valor_por_deposito: per, texto: `${brl(per)} ${i.ritmo === 'diario' ? 'por dia' : 'por semana'}` });
    }
    default:
      throw new Error(`Ferramenta desconhecida: ${name}`);
  }
}

export interface Turn {
  reply: string;
  options: string[];
  draft?: Draft | null;
  autoApply?: boolean;
}

/** Converte uma ferramenta de rodada em resposta para o app. */
export function toTurn(name: string, input: Record<string, unknown>, ctx: { today: DateKey; partnerName: string | null }, text: string): Turn {
  const i = input as Record<string, never>;
  const reply = text.trim() || 'Montei assim. Confere?';
  const turn = (draft: Draft | null, auto = false): Turn => ({ reply: draft ? reply : text, options: [], draft, autoApply: auto });
  switch (name) {
    case 'perguntar':
      return { reply: [text.trim(), String(i.pergunta)].filter(Boolean).join('\n'), options: (i.opcoes as string[]).slice(0, 4) };
    case 'propor_meta_leitura':
      checkRange(i.inicio, i.fim);
      return turn(
        buildReadingDraft({
          scope: SCOPE_MAP[i.escopo] ?? 'all',
          start: i.inicio,
          end: i.fim,
          schedule: readingSchedule(i.dias, i.pausar_feriados),
          reminder: asReminder(i.lembrete),
          today: ctx.today,
        }),
      );
    case 'propor_meta_frequencia':
      checkRange(i.inicio, i.fim);
      return turn(
        buildFrequencyDraft({
          target: i.meta,
          unit: i.unidade,
          activity: i.atividade,
          start: i.inicio,
          end: i.fim,
          offWeeks: i.semanas_folga,
          days: asDays(i.dias_semana),
          reminder: asReminder(i.lembrete),
          today: ctx.today,
        }),
      );
    case 'propor_meta_valor':
      checkRange(i.inicio, i.fim);
      return turn(
        buildAmountDraft({
          target: Number(i.valor),
          title: i.titulo,
          start: i.inicio,
          end: i.fim,
          daily: i.ritmo === 'diario',
          shared: !!i.compartilhada && !!ctx.partnerName,
          partnerName: ctx.partnerName,
          reminder: asReminder(i.lembrete),
          today: ctx.today,
        }),
      );
    case 'propor_habito': {
      const days = asDays(i.dias_semana);
      const schedule: Schedule =
        i.tipo_agenda === 'dias_fixos' && days
          ? { type: 'weekdays', days }
          : i.tipo_agenda === 'vezes_por_semana' && i.vezes_por_semana
            ? { type: 'weekly', timesPerWeek: Number(i.vezes_por_semana) }
            : { type: 'daily' };
      return turn(buildHabitDraft({ title: i.titulo, schedule, reminder: asReminder(i.lembrete) }));
    }
    case 'propor_desafio':
      return turn(buildChallengeDraft({ id: i.desafio_id, start: i.inicio, withPartner: !!i.com_parceiro && !!ctx.partnerName, partnerName: ctx.partnerName, today: ctx.today }));
    case 'propor_desafio_personalizado':
      return turn(buildCustomChallengeDraft({ days: i.dias, prep: i.preposicao, rule: i.regra, start: i.inicio, reminder: asReminder(i.lembrete), today: ctx.today }));
    case 'propor_tarefa':
      return turn(buildTaskDraft({ title: i.titulo, date: i.data, time: asReminder(i.hora), today: ctx.today }), true);
    default:
      throw new Error(`Ferramenta desconhecida: ${name}`);
  }
}

export const TURN_TOOL_NAMES = new Set(TURN_TOOLS.map((t) => t.name));
