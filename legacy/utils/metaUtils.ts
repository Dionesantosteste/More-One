import {
  format,
  parseISO,
  getDay,
  getDate,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  isWithinInterval,
  isBefore,
  isAfter,
} from 'date-fns';
import {
  Meta,
  MetaProjeto,
  MetaHabitoDiario,
  MetaQuantitativa,
  MetaPersistente,
  MetaDiasEspecificos,
  MetaType,
  Subtask,
  MetaCompletions,
} from '../types';

const getQuantIncrement = (meta: MetaQuantitativa): number =>
  Math.max(1, meta.incrementoPorClique ?? 1);

const getQuantDailyTarget = (meta: MetaQuantitativa): number | undefined => {
  if (meta.alvoDiario === undefined || meta.alvoDiario <= 0) return undefined;
  return meta.alvoDiario;
};

const getQuantProgressByDate = (meta: MetaQuantitativa): Record<string, number> =>
  meta.progressoPorData ?? {};

export const formatDateMeta = (date: Date | string): string => {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'yyyy-MM-dd');
};

/** Uma entrada por `id` (evita duplicatas no array vindo do Firestore/merge). */
export function dedupeMetasById(metas: Meta[]): Meta[] {
  const seen = new Set<string>();
  const out: Meta[] = [];
  for (const m of metas) {
    if (!m?.id || seen.has(m.id)) continue;
    seen.add(m.id);
    out.push(m);
  }
  return out;
}

/** Metas que podem ser vinculadas a um hábito: tipos suportados, ativas (não concluídas). */
export function getMetasLinkableToHabit(metas: Meta[]): Meta[] {
  return dedupeMetasById(metas).filter(
    (m) =>
      (m.tipo === 'habito-diario' || m.tipo === 'quantitativa') && !m.concluida,
  );
}

/** Verifica se a meta é relevante para a data (aparece no dia) */
export function isMetaRelevantForDate(meta: Meta, date: Date): boolean {
  const dateStr = formatDateMeta(date);
  // Comparar só a data (YYYY-MM-DD) para evitar problema de fuso
  if (meta.concluida) return false;
  if (dateStr > meta.prazo) return false; // já passou o prazo

  switch (meta.tipo) {
    case 'projeto':
      return true; // projeto aparece todo dia até o prazo (inclusive no dia do prazo)
    case 'habito-diario': {
      const criadaStr = formatDateMeta(meta.criada);
      // Mostrar a partir do dia da criação (comparar só dia, não hora)
      return dateStr >= criadaStr && meta.diasCompletos < meta.duracao;
    }
    case 'persistente': {
      const dayOfWeek = getDay(date);
      const dayOfMonth = getDate(date);
      if (meta.repeticao === 'semanal' && meta.diaSemana !== undefined) {
        return dayOfWeek === meta.diaSemana;
      }
      if (meta.repeticao === 'mensal' && meta.diaMes !== undefined) {
        return dayOfMonth === meta.diaMes;
      }
      if (meta.repeticao === 'anual') {
        return format(date, 'MM-dd') === format(parseISO(meta.prazo), 'MM-dd');
      }
      return false;
    }
    case 'dias-especificos': {
      const dayOfWeek = getDay(date); // 0=dom, 1=seg, ..., 6=sáb
      if (!meta.dias.includes(dayOfWeek)) return false;
      return meta.diasCompletos < meta.duracao;
    }
    case 'quantitativa': {
      const criadaStr = formatDateMeta(meta.criada);
      if (dateStr < criadaStr) return false;
      // Com alvo diário: repetir todos os dias até o prazo (progresso do dia está em progressoPorData).
      if (getQuantDailyTarget(meta) !== undefined) {
        return true;
      }
      return meta.progresso < meta.alvo;
    }
    default:
      return false;
  }
}

/** Metas que aparecem "hoje" (na data dada) */
export function getMetasForToday(metas: Meta[], date: Date = new Date()): Meta[] {
  return metas.filter((m) => isMetaRelevantForDate(m, date));
}

/** Metas que têm alguma atividade no período (hoje/semana/mês/ano) */
export function getMetasForPeriod(
  metas: Meta[],
  period: 'hoje' | 'semana' | 'mes' | 'ano',
  refDate: Date = new Date()
): Meta[] {
  if (period === 'hoje') return getMetasForToday(metas, refDate);

  const active = metas.filter((m) => !m.concluida);
  if (period === 'semana') {
    const start = startOfWeek(refDate, { weekStartsOn: 0 });
    const end = endOfWeek(refDate, { weekStartsOn: 0 });
    return active.filter((m) => {
      const prazo = parseISO(m.prazo);
      return isWithinInterval(prazo, { start, end }) || isAfter(prazo, end) || isBefore(parseISO(m.criada), end);
    });
  }
  if (period === 'mes') {
    const start = startOfMonth(refDate);
    const end = endOfMonth(refDate);
    return active.filter((m) => {
      const prazo = parseISO(m.prazo);
      return isWithinInterval(prazo, { start, end }) || isAfter(prazo, end) || isBefore(parseISO(m.criada), end);
    });
  }
  if (period === 'ano') {
    const start = startOfYear(refDate);
    const end = endOfYear(refDate);
    return active.filter((m) => {
      const prazo = parseISO(m.prazo);
      return isWithinInterval(prazo, { start, end }) || isAfter(prazo, end) || isBefore(parseISO(m.criada), end);
    });
  }
  return active;
}

export interface MetaStats {
  percent: number;
  label: string;
}

export function getMetaStats(meta: Meta, refDate?: Date): MetaStats {
  switch (meta.tipo) {
    case 'projeto':
      return {
        percent: meta.etapas === 0 ? 0 : Math.round((meta.etapasCompletas / meta.etapas) * 100),
        label: `${meta.etapasCompletas}/${meta.etapas} etapas`,
      };
    case 'habito-diario':
      return {
        percent: meta.duracao === 0 ? 0 : Math.round((meta.diasCompletos / meta.duracao) * 100),
        label: `${meta.diasCompletos}/${meta.duracao} dias`,
      };
    case 'persistente': {
      const count = Object.values(meta.completions).filter(Boolean).length;
      return { percent: count > 0 ? 100 : 0, label: count > 0 ? `${count} vez(es)` : 'Recorrente' };
    }
    case 'dias-especificos':
      return {
        percent: meta.duracao === 0 ? 0 : Math.round((meta.diasCompletos / meta.duracao) * 100),
        label: `${meta.diasCompletos}/${meta.duracao} dias`,
      };
    case 'quantitativa': {
      const q = meta as MetaQuantitativa;
      const daily = getQuantDailyTarget(q);
      if (daily !== undefined) {
        const d = refDate ?? new Date();
        const dateStr = formatDateMeta(d);
        const p = getQuantitativeProgressForDate(q, dateStr);
        return {
          percent: daily === 0 ? 0 : Math.min(100, Math.round((p / daily) * 100)),
          label: `${p}/${daily} ${q.unidade}`,
        };
      }
      return {
        percent: meta.alvo === 0 ? 0 : Math.round((meta.progresso / meta.alvo) * 100),
        label: `${meta.progresso}/${meta.alvo} ${meta.unidade}`,
      };
    }
    default:
      return { percent: 0, label: '' };
  }
}

export function isMetaCompletedOnDate(meta: Meta, dateStr: string): boolean {
  switch (meta.tipo) {
    case 'projeto':
      return meta.concluida;
    case 'habito-diario':
    case 'dias-especificos':
    case 'persistente':
      return meta.completions[dateStr] === true;
    default:
      return false;
  }
}

/** Para projeto: verifica se todas as subtarefas do dia estão concluídas (ou se não há subtarefas do dia, considera a meta em si) */
export function isMetaCompletedForToday(meta: Meta, date: Date): boolean {
  const dateStr = formatDateMeta(date);
  const dayOfWeek = getDay(date);

  switch (meta.tipo) {
    case 'projeto': {
      const daySubtasks = meta.subtarefas.filter((s) => s.diaSemana === undefined || s.diaSemana === dayOfWeek);
      if (daySubtasks.length === 0) return meta.concluida;
      return daySubtasks.every((s) => s.concluida);
    }
    case 'habito-diario':
    case 'dias-especificos':
    case 'persistente':
      return meta.completions[dateStr] === true;
    case 'quantitativa': {
      const dailyTarget = getQuantDailyTarget(meta);
      if (!dailyTarget) return meta.concluida;
      return getQuantitativeProgressForDate(meta, dateStr) >= dailyTarget;
    }
    default:
      return false;
  }
}

/** Marca/desmarca conclusão na data (habito-diario, persistente, dias-especificos). Retorna nova meta. */
export function toggleMetaCompletionDate(meta: Meta, dateStr: string): Meta {
  switch (meta.tipo) {
    case 'habito-diario': {
      const current = meta.completions[dateStr] === true;
      const nextCompletions: MetaCompletions = { ...meta.completions, [dateStr]: !current };
      const diasCompletos = Object.values(nextCompletions).filter(Boolean).length;
      return {
        ...meta,
        completions: nextCompletions,
        diasCompletos,
        concluida: diasCompletos >= meta.duracao,
      };
    }
    case 'persistente': {
      const current = meta.completions[dateStr] === true;
      const nextCompletions: MetaCompletions = { ...meta.completions, [dateStr]: !current };
      return { ...meta, completions: nextCompletions };
    }
    case 'dias-especificos': {
      const current = meta.completions[dateStr] === true;
      const nextCompletions: MetaCompletions = { ...meta.completions, [dateStr]: !current };
      const diasCompletos = Object.values(nextCompletions).filter(Boolean).length;
      return {
        ...meta,
        completions: nextCompletions,
        diasCompletos,
        concluida: diasCompletos >= meta.duracao,
      };
    }
    case 'projeto':
    case 'quantitativa':
      return meta;
    default:
      return meta;
  }
}

export function getQuantitativeProgressForDate(meta: MetaQuantitativa, dateStr: string): number {
  const byDate = getQuantProgressByDate(meta);
  return byDate[dateStr] ?? 0;
}

export function canAddQuantitativeProgress(meta: MetaQuantitativa, dateStr: string): boolean {
  if (meta.concluida) return false;
  const dailyTarget = getQuantDailyTarget(meta);
  if (!dailyTarget) return true;
  return getQuantitativeProgressForDate(meta, dateStr) < dailyTarget;
}

export function addQuantitativeProgress(
  meta: MetaQuantitativa,
  dateStr: string,
  amount?: number
): MetaQuantitativa {
  if (meta.concluida) return meta;

  const increment = Math.max(1, amount ?? getQuantIncrement(meta));
  const byDate = getQuantProgressByDate(meta);
  const currentDateProgress = byDate[dateStr] ?? 0;
  const dailyTarget = getQuantDailyTarget(meta);

  // Meta com alvo diário: cada dia tem o seu teto; amanhã volta a 0 na chave do dia (não encerra a meta).
  if (dailyTarget !== undefined) {
    const dailyRemaining = Math.max(0, dailyTarget - currentDateProgress);
    const effectiveIncrement = Math.min(increment, dailyRemaining);
    if (effectiveIncrement <= 0) return meta;
    const nextByDate = {
      ...byDate,
      [dateStr]: currentDateProgress + effectiveIncrement,
    };
    const sumAll = Object.values(nextByDate).reduce((s, v) => s + v, 0);
    return {
      ...meta,
      progresso: sumAll,
      progressoPorData: nextByDate,
      concluida: false,
    };
  }

  const totalRemaining = Math.max(0, meta.alvo - meta.progresso);
  if (totalRemaining <= 0) {
    return { ...meta, concluida: true };
  }

  const dailyRemaining = totalRemaining;
  const effectiveIncrement = Math.min(increment, totalRemaining, dailyRemaining);

  if (effectiveIncrement <= 0) return meta;

  const nextByDate = {
    ...byDate,
    [dateStr]: currentDateProgress + effectiveIncrement,
  };
  const nextTotal = Math.min(meta.alvo, meta.progresso + effectiveIncrement);

  return {
    ...meta,
    progresso: nextTotal,
    progressoPorData: nextByDate,
    concluida: nextTotal >= meta.alvo,
  };
}

/** Alterna conclusão de uma subtarefa em meta projeto. Retorna nova MetaProjeto. */
export function toggleSubtask(meta: MetaProjeto, subtaskIndex: number): MetaProjeto {
  const subtarefas = meta.subtarefas.map((s, i) =>
    i === subtaskIndex ? { ...s, concluida: !s.concluida } : s
  );
  const etapasCompletas = subtarefas.filter((s) => s.concluida).length;
  return {
    ...meta,
    subtarefas,
    etapasCompletas,
    concluida: etapasCompletas >= meta.etapas,
  };
}

export function generateMetaId(): string {
  return `meta_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/** Labels para exibição do tipo de meta */
export const META_TYPE_LABELS: Record<MetaType, string> = {
  projeto: 'Projeto',
  'habito-diario': 'Hábito diário',
  persistente: 'Persistente',
  'dias-especificos': 'Dias específicos',
  quantitativa: 'Quantitativa',
};

/** Cor de destaque por tipo (lista, cartões, criar meta) — cada tipo distinto */
export const META_TYPE_UI_COLORS: Record<MetaType, string> = {
  projeto: '#BB86FC',
  'habito-diario': '#03DAC6',
  persistente: '#CF6679',
  'dias-especificos': '#FFB74D',
  quantitativa: '#7C4DFF',
};

/** Cria meta inicial por tipo (nome e prazo podem ser preenchidos no passo 2) */
export function createEmptyMeta(
  tipo: MetaType,
  nome: string = '',
  prazo: string = formatDateMeta(new Date())
): Meta {
  const base = {
    id: generateMetaId(),
    tipo,
    nome: nome || 'Nova meta',
    prazo: prazo || formatDateMeta(new Date()),
    criada: new Date().toISOString(),
    concluida: false,
  };
  switch (tipo) {
    case 'projeto':
      return {
        ...base,
        tipo: 'projeto',
        etapas: 1,
        etapasCompletas: 0,
        subtarefas: [{ nome: 'Etapa 1', concluida: false }],
      } as MetaProjeto;
    case 'habito-diario':
      return {
        ...base,
        tipo: 'habito-diario',
        duracao: 7,
        diasCompletos: 0,
        completions: {},
      } as MetaHabitoDiario;
    case 'persistente':
      return {
        ...base,
        tipo: 'persistente',
        repeticao: 'semanal',
        diaSemana: 1,
        persisteAteCompletar: false,
        completions: {},
      } as MetaPersistente;
    case 'dias-especificos':
      return {
        ...base,
        tipo: 'dias-especificos',
        dias: [1, 3, 5],
        duracao: 12,
        diasCompletos: 0,
        completions: {},
      } as MetaDiasEspecificos;
    case 'quantitativa':
      return {
        ...base,
        tipo: 'quantitativa',
        unidade: 'un',
        alvo: 100,
        progresso: 0,
        incrementoPorClique: 1,
        resetPeriodo: 'nenhum',
        progressoPorData: {},
      } as MetaQuantitativa;
    default:
      return base as Meta;
  }
}

/** Cria subtarefas para projeto: N etapas podem ser auto-divididas em subtarefas com dia da semana opcional */
export function buildSubtasksFromEtapas(etapas: number, diasDaSemana?: number[]): Subtask[] {
  const list: Subtask[] = [];
  for (let i = 0; i < etapas; i++) {
    list.push({
      nome: `Etapa ${i + 1}`,
      diaSemana: diasDaSemana?.[i],
      concluida: false,
    });
  }
  return list;
}
