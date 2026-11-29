import {
  TemplateBundle,
  UserProfile,
  Habit,
  Meta,
  MetaType,
  MetaProjeto,
  MetaHabitoDiario,
  MetaPersistente,
  MetaDiasEspecificos,
  MetaQuantitativa,
  TodoTask,
  FrequencyType,
} from '../types';
import { createEmptyMeta, formatDateMeta, generateMetaId } from './metaUtils';

export type BuiltTemplateItems = {
  habits: Habit[];
  metas: Meta[];
  todos: TodoTask[];
};

function uniqueId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

function normalizePrazo(prazo?: string, fallbackDays = 30): string {
  if (!prazo) {
    return formatDateMeta(new Date(Date.now() + fallbackDays * 86400000));
  }
  if (prazo.includes('T')) return formatDateMeta(prazo);
  return prazo.slice(0, 10);
}

function buildHabit(partial: Partial<Habit>): Habit {
  const frequency = (partial.frequency || 'diario') as FrequencyType;
  return {
    id: uniqueId('hb'),
    name: partial.name?.trim() || 'Novo hábito',
    identity: partial.identity?.trim() || 'Eu evoluo um pouco mais',
    frequency,
    completedDates: [],
    skippedDates: [],
    createdAt: new Date().toISOString(),
    ...(partial.goal !== undefined ? { goal: partial.goal } : {}),
    ...(partial.goalType ? { goalType: partial.goalType } : {}),
    ...(partial.reminderTime ? { reminderTime: partial.reminderTime } : {}),
  };
}

function buildMeta(partial: Partial<Meta>): Meta {
  const tipo: MetaType = partial.tipo || 'quantitativa';
  const nome = partial.nome?.trim() || 'Objetivo importante';
  const prazo = normalizePrazo(partial.prazo);
  const base = createEmptyMeta(tipo, nome, prazo);

  const shared = {
    ...base,
    id: generateMetaId(),
    nome,
    prazo,
    objetivo: partial.objetivo,
    motivo: partial.motivo,
    criada: new Date().toISOString(),
    concluida: false,
  };

  switch (tipo) {
    case 'projeto': {
      const p = partial as Partial<MetaProjeto>;
      const subtarefas =
        p.subtarefas && p.subtarefas.length > 0
          ? p.subtarefas.map((s) => ({
              nome: s.nome?.trim() || 'Etapa',
              concluida: false,
              ...(s.diaSemana !== undefined ? { diaSemana: s.diaSemana } : {}),
            }))
          : [{ nome: 'Etapa 1', concluida: false }];
      return {
        ...shared,
        tipo: 'projeto',
        etapas: subtarefas.length,
        etapasCompletas: 0,
        subtarefas,
      } as MetaProjeto;
    }
    case 'habito-diario': {
      const p = partial as Partial<MetaHabitoDiario>;
      return {
        ...shared,
        tipo: 'habito-diario',
        duracao: Math.max(1, p.duracao ?? 7),
        diasCompletos: 0,
        completions: {},
      } as MetaHabitoDiario;
    }
    case 'persistente': {
      const p = partial as Partial<MetaPersistente>;
      return {
        ...shared,
        tipo: 'persistente',
        repeticao: p.repeticao || 'semanal',
        diaSemana: p.diaSemana ?? 1,
        diaMes: p.diaMes,
        persisteAteCompletar: p.persisteAteCompletar ?? false,
        completions: {},
      } as MetaPersistente;
    }
    case 'dias-especificos': {
      const p = partial as Partial<MetaDiasEspecificos>;
      return {
        ...shared,
        tipo: 'dias-especificos',
        dias: p.dias && p.dias.length > 0 ? [...p.dias] : [1, 3, 5],
        duracao: Math.max(1, p.duracao ?? 12),
        diasCompletos: 0,
        completions: {},
      } as MetaDiasEspecificos;
    }
    case 'quantitativa':
    default: {
      const p = partial as Partial<MetaQuantitativa>;
      return {
        ...shared,
        tipo: 'quantitativa',
        unidade: p.unidade?.trim() || 'un',
        alvo: Math.max(1, p.alvo ?? 1),
        progresso: 0,
        incrementoPorClique: Math.max(1, p.incrementoPorClique ?? 1),
        alvoDiario: p.alvoDiario,
        resetPeriodo: p.resetPeriodo || (p.alvoDiario ? 'diario' : 'nenhum'),
        progressoPorData: {},
      } as MetaQuantitativa;
    }
  }
}

function buildTodo(partial: Partial<TodoTask>): TodoTask {
  return {
    id: uniqueId('todo'),
    text: partial.text?.trim() || 'Nova tarefa',
    completed: false,
    createdAt: new Date().toISOString(),
  };
}

/** Monta itens tipados a partir do bundle (sem gravar). */
export function buildFromTemplate(template: TemplateBundle): BuiltTemplateItems {
  return {
    habits: (template.habits || []).map(buildHabit),
    metas: (template.metas || []).map(buildMeta),
    todos: (template.todos || []).map(buildTodo),
  };
}

export type ApplyTemplateResult = BuiltTemplateItems & {
  ok: true;
};

/**
 * Aplica um pacote ao perfil: apenas concatena arrays existentes.
 * Não sobrescreve hábitos/metas/todos anteriores.
 */
export const applyTemplateBundle = async (
  template: TemplateBundle,
  userProfile: UserProfile,
  updateFn: (updates: Partial<UserProfile>) => Promise<void>
): Promise<ApplyTemplateResult> => {
  if (!userProfile) {
    throw new Error('Perfil indisponível para instalar o plano.');
  }

  const built = buildFromTemplate(template);

  const updates: Partial<UserProfile> = {
    habits: [...(userProfile.habits || []), ...built.habits],
    metas: [...(userProfile.metas || []), ...built.metas],
  };

  if (built.todos.length > 0) {
    updates.todos = [...(userProfile.todos || []), ...built.todos];
  }

  await updateFn(updates);

  return { ok: true, ...built };
};
