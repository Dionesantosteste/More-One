/**
 * Assistente local (sem rede): entende os pedidos mais comuns por regras e faz
 * as perguntas certas. A IA (Cloud Function) usa o mesmo formato de resposta;
 * este motor é o fallback quando ela não está disponível.
 */
import { JOURNEY_CATALOG } from '@/data/challenges';
import { addDays, diffDays, formatShort, formatWeekdayShort, isTime, weekdayOf } from '@/lib/dates';
import { holidaysBetween } from '@/lib/holidays';
import { parseTask } from '@/lib/parse-task';
import { brl, buildAmountDraft, buildChallengeDraft, buildCustomChallengeDraft, buildFrequencyDraft, buildHabitDraft, buildReadingDraft, buildTaskDraft, SCOPES, type Scope } from '@/lib/assistant/drafts';
import { buildFrequencyPlan, describeFrequency } from '@/lib/planner';
import { MON_FRI, MON_SAT } from '@/lib/schedule';
import type { DateKey, Draft, Schedule, Weekday } from '@/types';

export interface Turn {
  reply: string;
  options: string[];
  draft?: Draft | null;
  /** Rascunho que pode ser criado sem confirmação (tarefa simples). */
  autoApply?: boolean;
}

export interface EngineContext {
  today: DateKey;
  now: Date;
  hasPartner: boolean;
  partnerName?: string | null;
}

type Answers = Record<string, string>;

interface FlowState {
  flow: 'reading' | 'frequency' | 'amount' | 'challenge' | 'custom-challenge' | 'habit' | 'classify' | 'number';
  step: number;
  seed: string;
  data: Record<string, unknown>;
  answers: Answers;
}

export type LocalState = FlowState | null;

interface Step {
  key: string;
  ask: (s: FlowState, c: EngineContext) => { reply: string; options: string[] } | null;
}

const year = (k: DateKey) => Number(k.slice(0, 4));
const cap = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const TIME_OPTIONS = (defaults: string[]) => [...defaults, 'Sem lembrete'];

function parseTimeAnswer(a: string): string | null {
  if (/sem lembrete|nao precisa|sem alarme/.test(norm(a))) return null;
  const m = /([01]?\d|2[0-3])[:h]?([0-5]\d)?/.exec(a);
  if (!m) return null;
  return `${m[1].padStart(2, '0')}:${m[2] ?? '00'}`;
}

function nextMonday(today: DateKey): DateKey {
  const wd = weekdayOf(today);
  return addDays(today, ((8 - wd) % 7) || 7);
}

/* ─────────────── Períodos ─────────────── */

function periodOptions(c: EngineContext, extra: string[] = []): string[] {
  const left = diffDays(c.today, `${year(c.today)}-12-31`) + 1;
  const opts: string[] = [];
  if (left >= 14) opts.push(`Até 31/dez (${left} dias)`);
  opts.push(`O ano de ${year(c.today) + 1} inteiro`, '12 meses a partir de amanhã', ...extra);
  return opts;
}

function parsePeriod(answer: string, c: EngineContext): { start: DateKey; end: DateKey } {
  const a = norm(answer);
  const y = year(c.today);
  if (a.startsWith('ate 31/dez')) return { start: c.today, end: `${y}-12-31` };
  if (a.includes(String(y + 1))) return { start: `${y + 1}-01-01`, end: `${y + 1}-12-31` };
  const days = /(\d+)\s*dias/.exec(a);
  if (days && !a.includes('ate')) return { start: c.today, end: addDays(c.today, Number(days[1]) - 1) };
  const months = /(\d+)\s*mes/.exec(a);
  if (months) {
    const start = a.includes('amanha') ? addDays(c.today, 1) : c.today;
    return { start, end: addDays(start, Math.round(Number(months[1]) * 30.42) - 1) };
  }
  const start = addDays(c.today, 1);
  return { start, end: addDays(start, 364) };
}

function scheduleFromDays(answer: string, holidays: boolean): Schedule {
  const a = norm(answer);
  if (a.includes('sexta') && a.includes('segunda')) return { type: 'weekdays', days: MON_FRI, skipHolidays: holidays };
  if (a.includes('sabado') && a.includes('segunda')) return { type: 'weekdays', days: MON_SAT, skipHolidays: holidays };
  return { type: 'daily', skipHolidays: holidays };
}

const DAY_PRESETS: Record<number, [string, Weekday[]][]> = {
  1: [['Sábado', [6]], ['Domingo', [0]]],
  2: [['Ter e qui', [2, 4]], ['Sáb e dom', [6, 0]]],
  3: [['Seg, qua e sex', [1, 3, 5]], ['Ter, qui e sáb', [2, 4, 6]]],
  4: [['Seg, ter, qui e sex', [1, 2, 4, 5]]],
  5: [['Seg a sex', MON_FRI]],
  6: [['Seg a sáb', MON_SAT]],
};

/* ─────────────── Fluxos ─────────────── */



const READING_STEPS: Step[] = [
  {
    key: 'period',
    ask: (s, c) => {
      const scope = SCOPES[s.data.scope as Scope];
      const left = diffDays(c.today, `${year(c.today)}-12-31`) + 1;
      const lo = Math.floor(scope.total / left);
      const hi = Math.ceil(scope.total / left);
      const mins = Math.round((scope.total / left) * 4);
      const duration = mins >= 60 ? `${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}` : `${mins} min`;
      const wantsThisYear = /(este|esse|neste|nesse) ano/.test(norm(s.seed));
      let reply = `Ótimo objetivo! ${cap(scope.label)} tem ${scope.total.toLocaleString('pt-BR')} capítulos.`;
      if (wantsThisYear && left < 120) {
        reply += `\nPara terminar ainda em ${year(c.today)} (faltam ${left} dias) seriam ${lo === hi ? lo : `${lo} a ${hi}`} capítulos por dia, cerca de ${duration} de leitura. Que tal um período maior?`;
      } else {
        reply += ' Em quanto tempo você quer ler?';
      }
      const extra = s.data.scope === 'all' ? [] : ['Em 90 dias', 'Em 40 dias'];
      return { reply, options: periodOptions(c, extra) };
    },
  },
  { key: 'days', ask: () => ({ reply: 'Em quais dias você quer ler?', options: ['Todos os dias', 'Segunda a sábado', 'Segunda a sexta'] }) },
  {
    key: 'holidays',
    ask: (s, c) => {
      const p = parsePeriod(s.answers.period, c);
      const n = holidaysBetween(p.start, p.end).length;
      if (!n) return null;
      return { reply: `E nos feriados nacionais? São ${n} no período.`, options: ['Pausar nos feriados', 'Ler normalmente'] };
    },
  },
  { key: 'time', ask: () => ({ reply: 'Que horas eu te lembro?', options: TIME_OPTIONS(['06:30', '12:00', '21:00']) }) },
];

function finishReading(s: FlowState, c: EngineContext): Turn {
  const period = parsePeriod(s.answers.period, c);
  const skip = norm(s.answers.holidays ?? '').startsWith('pausar');
  const draft = buildReadingDraft({
    scope: s.data.scope as Scope,
    start: period.start,
    end: period.end,
    schedule: scheduleFromDays(s.answers.days, skip),
    reminder: parseTimeAnswer(s.answers.time ?? ''),
    today: c.today,
  });
  return { reply: 'Montei assim. Confere?', options: [], draft };
}

const FREQ_STEPS: Step[] = [
  {
    key: 'period',
    ask: (s, c) => ({
      reply: `${s.data.target} ${s.data.unit} — vamos dividir isso em um ritmo semanal. Em qual período?`,
      options: periodOptions(c, ['Em 6 meses']),
    }),
  },
  { key: 'off', ask: () => ({ reply: 'Quer reservar semanas de folga para férias ou imprevistos?', options: ['Sem folga', '2 semanas', '4 semanas'] }) },
  {
    key: 'days',
    ask: (s, c) => {
      const plan = freqPlan(s, c);
      if (plan.perWeek >= 7) return null;
      const presets = (DAY_PRESETS[plan.perWeek] ?? []).map(([l]) => l);
      return {
        reply: `Dá ${describeFrequency(plan)}. Quais dias costumam funcionar para você?`,
        options: [...presets, 'Qualquer dia, conto por semana'],
      };
    },
  },
  { key: 'time', ask: () => ({ reply: 'Que horas eu te lembro nos dias combinados?', options: TIME_OPTIONS(['06:00', '12:00', '18:30']) }) },
];

function freqPlan(s: FlowState, c: EngineContext) {
  const period = parsePeriod(s.answers.period, c);
  const off = Number(/(\d+)/.exec(s.answers.off ?? '')?.[1] ?? 0);
  return { ...buildFrequencyPlan({ target: s.data.target as number, start: period.start, end: period.end, offWeeks: off }), period, off };
}

function finishFrequency(s: FlowState, c: EngineContext): Turn {
  const plan = freqPlan(s, c);
  const preset = (DAY_PRESETS[plan.perWeek] ?? []).find(([l]) => l === s.answers.days);
  const draft = buildFrequencyDraft({
    target: s.data.target as number,
    unit: s.data.unit as string,
    activity: s.data.activity as string,
    start: plan.period.start,
    end: plan.period.end,
    offWeeks: plan.off,
    days: preset ? preset[1] : null,
    reminder: parseTimeAnswer(s.answers.time ?? ''),
    today: c.today,
  });
  return { reply: 'Montei assim. Confere?', options: [], draft };
}

const AMOUNT_STEPS: Step[] = [
  {
    key: 'deadline',
    ask: (s) => ({ reply: `Bora juntar ${brl(s.data.target as number)}! Até quando?`, options: ['Em 6 meses', 'Em 12 meses', 'Em 3 meses'] }),
  },
  { key: 'rhythm', ask: () => ({ reply: 'Prefere guardar toda semana ou todo dia?', options: ['Toda semana', 'Todo dia'] }) },
  {
    key: 'shared',
    ask: (_s, c) => (c.hasPartner ? { reply: `É uma meta só sua ou com ${c.partnerName}?`, options: ['Só minha', `Com ${c.partnerName}`] } : null),
  },
  { key: 'time', ask: () => ({ reply: 'Que horas eu te lembro de guardar?', options: TIME_OPTIONS(['09:00', '20:00']) }) },
];

function finishAmount(s: FlowState, c: EngineContext): Turn {
  const period = parsePeriod(s.answers.deadline, c);
  const draft = buildAmountDraft({
    target: s.data.target as number,
    title: s.data.title as string,
    start: period.start,
    end: period.end,
    daily: norm(s.answers.rhythm ?? '').includes('dia'),
    shared: !!s.answers.shared && !norm(s.answers.shared).startsWith('so '),
    partnerName: c.partnerName,
    reminder: parseTimeAnswer(s.answers.time ?? ''),
    today: c.today,
  });
  return { reply: 'Montei assim. Confere?', options: [], draft };
}

function startOptions(c: EngineContext): string[] {
  const mon = nextMonday(c.today);
  const opts = ['Hoje', `Amanhã, ${formatWeekdayShort(addDays(c.today, 1))}`];
  if (mon !== addDays(c.today, 1)) opts.push(`Segunda, ${formatShort(mon)}`);
  return opts;
}

function parseStart(answer: string, c: EngineContext): DateKey {
  const a = norm(answer);
  if (a.startsWith('amanha')) return addDays(c.today, 1);
  if (a.startsWith('segunda')) return nextMonday(c.today);
  return c.today;
}

const CHALLENGE_STEPS: Step[] = [
  { key: 'start', ask: (s, c) => ({ reply: `${s.data.title}: ${s.data.tagline} Quando começa?`, options: startOptions(c) }) },
  {
    key: 'partner',
    ask: (_s, c) => (c.hasPartner ? { reply: `Quer fazer junto com ${c.partnerName}?`, options: ['Sozinho', `Com ${c.partnerName}`] } : null),
  },
];

function finishChallenge(s: FlowState, c: EngineContext): Turn {
  const draft = buildChallengeDraft({
    id: s.data.id as string,
    start: parseStart(s.answers.start, c),
    withPartner: !!s.answers.partner && !norm(s.answers.partner).startsWith('sozinho'),
    partnerName: c.partnerName,
    today: c.today,
  });
  return { reply: 'Montei assim. Confere?', options: [], draft };
}

const CUSTOM_STEPS: Step[] = [
  { key: 'start', ask: (s, c) => ({ reply: `Bora! ${s.data.days} dias ${s.data.prep} ${s.data.rule}. Quando começa?`, options: startOptions(c) }) },
  { key: 'time', ask: () => ({ reply: 'Quer um lembrete para o check-in do dia?', options: TIME_OPTIONS(['08:00', '21:00']) }) },
];

function finishCustom(s: FlowState, c: EngineContext): Turn {
  const draft = buildCustomChallengeDraft({
    days: s.data.days as number,
    prep: s.data.prep as string,
    rule: s.data.rule as string,
    start: parseStart(s.answers.start, c),
    reminder: parseTimeAnswer(s.answers.time ?? ''),
    today: c.today,
  });
  return { reply: 'Montei assim. Confere?', options: [], draft };
}

const HABIT_STEPS: Step[] = [
  {
    key: 'schedule',
    ask: (s) => (s.data.schedule ? null : { reply: `“${s.data.title}”. Com que frequência?`, options: ['Todo dia', 'Seg a sex', '3x por semana', '2x por semana'] }),
  },
  { key: 'time', ask: () => ({ reply: 'Que horas eu te lembro?', options: TIME_OPTIONS(['07:00', '12:00', '20:00']) }) },
];

function habitSchedule(answer: string): Schedule {
  const a = norm(answer);
  const x = /(\d)\s*x/.exec(a) ?? /(\d)\s*vezes/.exec(a);
  if (x) return { type: 'weekly', timesPerWeek: Number(x[1]) };
  if (a.includes('seg a sex') || a.includes('dias uteis')) return { type: 'weekdays', days: MON_FRI };
  return { type: 'daily' };
}

function finishHabit(s: FlowState): Turn {
  const draft = buildHabitDraft({
    title: s.data.title as string,
    schedule: (s.data.schedule as Schedule | undefined) ?? habitSchedule(s.answers.schedule ?? ''),
    reminder: parseTimeAnswer(s.answers.time ?? ''),
  });
  return { reply: 'Montei assim. Confere?', options: [], draft };
}

const FLOWS: Record<FlowState['flow'], { steps: Step[]; finish: (s: FlowState, c: EngineContext) => Turn }> = {
  reading: { steps: READING_STEPS, finish: finishReading },
  frequency: { steps: FREQ_STEPS, finish: finishFrequency },
  amount: { steps: AMOUNT_STEPS, finish: finishAmount },
  challenge: { steps: CHALLENGE_STEPS, finish: finishChallenge },
  'custom-challenge': { steps: CUSTOM_STEPS, finish: finishCustom },
  habit: { steps: HABIT_STEPS, finish: (s) => finishHabit(s) },
  classify: { steps: [], finish: () => ({ reply: '', options: [] }) },
  number: { steps: [], finish: () => ({ reply: '', options: [] }) },
};

/** Avança até a próxima pergunta aplicável, ou finaliza. */
function advance(s: FlowState, c: EngineContext): { turn: Turn; state: LocalState } {
  const flow = FLOWS[s.flow];
  for (let i = s.step; i < flow.steps.length; i++) {
    const q = flow.steps[i].ask(s, c);
    if (q) return { turn: { reply: q.reply, options: q.options }, state: { ...s, step: i } };
  }
  return { turn: flow.finish(s, c), state: null };
}

/* ─────────────── Classificação do primeiro pedido ─────────────── */

const ACTIVITIES: [RegExp, string, string][] = [
  [/academia|muscula|treino|treinar|malhar/, 'Academia', 'treinos'],
  [/corr(er|ida)/, 'Corrida', 'corridas'],
  [/nata|nadar/, 'Natação', 'treinos'],
  [/caminh/, 'Caminhada', 'caminhadas'],
  [/yoga|ioga/, 'Yoga', 'aulas'],
  [/pilates/, 'Pilates', 'aulas'],
  [/bike|pedal|ciclis/, 'Pedalar', 'pedais'],
  [/igreja|missa|culto/, 'Ir à igreja', 'vezes'],
];

const CATALOG_KEYS: [RegExp, string][] = [
  [/gratid/, 'gratidao-7'],
  [/21 dias sem procrastin|procrastin.*21/, 'procrastinar-21'],
  [/procrastin/, 'procrastinar-7'],
  [/com deus|devocional/, 'com-deus-7'],
  [/ora[cç]|orar/, 'oracao-21'],
  [/detox|celular|redes sociais|tela/, 'detox-21'],
  [/casamento|relacionamento|casal/, 'casamento-21'],
  [/economiz|gastar menos/, 'economizar-30'],
  [/disciplina/, 'disciplina-30'],
  [/leitura|ler mais|livro/, 'leitura-30'],
];

function parseMoney(t: string): number | null {
  const n = norm(t);
  const mil = /(\d+(?:[.,]\d+)?)\s*mil/.exec(n);
  if (mil) return Math.round(Number(mil[1].replace(',', '.')) * 1000);
  const rs = /r\$\s*([\d.]+(?:,\d{1,2})?)/.exec(n) ?? /([\d.]+(?:,\d{1,2})?)\s*reais/.exec(n);
  if (rs) return Number(rs[1].replace(/\./g, '').replace(',', '.'));
  return null;
}

function stripIntent(t: string): string {
  return t
    .replace(/^(eu\s+)?(quero|vou|preciso|gostaria de|queria|bora|criar( um)?( h[áa]bito)?( de)?|come[çc]ar a|h[áa]bito de)\s+/i, '')
    .replace(/\s+(todo dia|todos os dias|diariamente|de segunda a sexta|(\d)\s*x por semana|\d vezes por semana)\b.*$/i, '')
    .replace(/[.!?]+$/, '')
    .trim();
}

function start(text: string, c: EngineContext, hint?: string): { turn: Turn; state: LocalState } {
  const t = norm(text);
  const base = (flow: FlowState['flow'], data: Record<string, unknown>): FlowState => ({ flow, step: 0, seed: text, data, answers: {} });

  if (/biblia|evangelho|novo testamento/.test(t) && !/desafio de 7|7 dias com deus/.test(t)) {
    const scope: Scope = /evangelho/.test(t) ? 'gospels' : /novo testamento/.test(t) ? 'nt' : 'all';
    return advance(base('reading', { scope }), c);
  }

  const money = parseMoney(text);
  if (money && /juntar|guardar|poupar|economizar|reserva|investir/.test(t)) {
    const purpose = /\bpara (a |o )?([^,.!?]+)/.exec(text)?.[0];
    return advance(base('amount', { target: money, title: `Juntar ${brl(money)}${purpose ? ` ${purpose}` : ''}` }), c);
  }

  const times = /(\d{2,4})\s*(vezes|x\b|treinos|aulas|corridas|dias)/.exec(t);
  if (times && !/dias\s+(sem|de|com)\b/.test(t)) {
    const act = ACTIVITIES.find(([re]) => re.test(t));
    const activity = act?.[1] ?? (cap(stripIntent(text).replace(/\d+\s*(vezes|x|dias).*/i, '').replace(/^(ir (a|à|ao|na|no)\s+)/i, '').trim()) || 'Atividade');
    const unit = act?.[2] ?? 'vezes';
    return advance(base('frequency', { target: Number(times[1]), activity, unit }), c);
  }

  const custom = /(\d+)\s*dias\s+(sem|de|com)\s+([^,.!?]+)/.exec(text);
  const catalog = CATALOG_KEYS.find(([re]) => re.test(t));
  if ((hint === 'challenge' || /desafio/.test(t)) && catalog && !custom) {
    const j = JOURNEY_CATALOG.find((x) => x.id === catalog[1]);
    if (j) return advance(base('challenge', { id: j.id, title: j.title, tagline: j.tagline }), c);
  }
  if (custom) {
    return advance(base('custom-challenge', { days: Number(custom[1]), prep: custom[2].toLowerCase(), rule: custom[3].trim().toLowerCase() }), c);
  }

  const task = parseTask(text, c.now);
  const habitWords = /todo dia|todos os dias|diariamente|toda (semana|manha|noite)|\d\s*x por semana|vezes por semana|habito/.test(t);
  if (!habitWords && (task.hasWhen || hint === 'task')) {
    const draft = buildTaskDraft({ title: task.title, date: task.date, time: task.time ?? null, today: c.today });
    return { turn: { reply: 'Anotado!', options: [], draft, autoApply: true }, state: null };
  }

  if (habitWords || hint === 'habit') {
    const schedule = habitWords ? habitSchedule(t) : undefined;
    return advance(base('habit', { title: cap(stripIntent(text)) || text, schedule: habitWords ? schedule : undefined }), c);
  }

  return {
    turn: {
      reply: `Entendi: “${text.trim()}”. Para eu montar do jeito certo, isso é…`,
      options: ['Um hábito', 'Uma meta com número', 'Uma tarefa', 'Um desafio de X dias'],
    },
    state: base('classify', {}),
  };
}

/** Uma rodada da conversa local. */
export function localTurn(text: string, state: LocalState, c: EngineContext, hint?: string): { turn: Turn; state: LocalState } {
  if (!state) return start(text, c, hint);

  if (state.flow === 'classify') {
    const a = norm(text);
    if (a.startsWith('um habito')) return advance({ flow: 'habit', step: 0, seed: state.seed, data: { title: cap(stripIntent(state.seed)) }, answers: {} }, c);
    if (a.startsWith('uma tarefa')) return start(state.seed, c, 'task');
    if (a.startsWith('uma meta')) return { turn: { reply: 'Qual é o número e a unidade? Ex.: 150 vezes, 12 livros, R$ 5.000.', options: [] }, state: { ...state, flow: 'number' } };
    if (a.startsWith('um desafio')) return { turn: { reply: 'Quantos dias?', options: ['7 dias', '21 dias', '30 dias'] }, state: { ...state, flow: 'number', data: { challenge: true } } };
    return start(text, c);
  }

  if (state.flow === 'number') {
    if (state.data.challenge) {
      const days = Number(/(\d+)/.exec(text)?.[1] ?? 21);
      return advance({ flow: 'custom-challenge', step: 0, seed: state.seed, data: { days, prep: 'de', rule: stripIntent(state.seed).toLowerCase() }, answers: {} }, c);
    }
    return start(`${stripIntent(state.seed)} ${text}`, c);
  }

  const flow = FLOWS[state.flow];
  const step = flow.steps[state.step];
  if (!step) return advance(state, c);
  if (step.key === 'time' && !parseTimeAnswer(text) && !/sem/.test(norm(text)) && !isTime(text)) {
    return { turn: { reply: 'Me diga um horário (ex.: 7h ou 21:30) ou toque em “Sem lembrete”.', options: step.ask(state, c)?.options ?? [] }, state };
  }
  const next: FlowState = { ...state, answers: { ...state.answers, [step.key]: text }, step: state.step + 1 };
  return advance(next, c);
}

/** Saudação inicial por contexto. */
export function greeting(mode?: string, partnerName?: string | null): { reply: string; options: string[] } {
  if (mode === 'task') return { reply: 'Qual a tarefa? Pode escrever do seu jeito, com dia e hora: “dentista amanhã 15h”.', options: ['Dentista amanhã 15h', 'Pagar conta de luz sexta', 'Ligar para a mãe hoje 19h'] };
  if (mode === 'challenge') return { reply: 'Qual desafio você quer encarar? Pode ser um dos prontos ou um seu.', options: ['21 dias sem açúcar', 'Desafio de gratidão', '30 dias de leitura', '21 dias sem redes sociais'] };
  if (mode === 'couple-goal' && partnerName) return { reply: `O que você e ${partnerName} querem conquistar juntos?`, options: ['Juntar R$ 5.000 para a viagem', 'Desafio casamento forte', 'Caminhar 100 vezes juntos'] };
  return {
    reply: 'Oi! Me diga o que você quer conquistar, do seu jeito. Eu faço as perguntas certas e monto a meta, os hábitos ou o desafio.',
    options: ['Quero ler a Bíblia este ano', 'Ir à academia 150 vezes no ano', 'Desafio 21 dias sem açúcar', 'Beber 2 L de água todo dia', 'Dentista amanhã 15h'],
  };
}
