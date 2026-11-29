export type FrequencyType = 'diario' | 'seg-sex' | 'fins-semana' | 'dias-totais' | 'livros';

export interface Book {
  title: string;
  startDate?: string;
  completed: boolean;
}

export interface Habit {
  id: string;
  name: string;
  identity: string;
  frequency: FrequencyType;
  goal?: number;
  goalType?: 'days' | 'books';
  reminderTime?: string;
  metaId?: string;
  linkedMetaId?: string; // ID de uma MetaHabitoDiario vinculada
  books?: Book[];
  completedDates: string[];
  skippedDates: string[];
  createdAt: string;
}

export interface Goal {
  id: string;
  name: string;
  deadline: string;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

// ========== SISTEMA DE METAS (4 TIPOS) ==========

export type MetaType = 'projeto' | 'habito-diario' | 'persistente' | 'dias-especificos' | 'quantitativa';

export interface Subtask {
  nome: string;
  diaSemana?: number; // 0=dom, 1=seg, ..., 6=sáb
  concluida: boolean;
}

/** Completions por data: "YYYY-MM-DD" -> true/false */
export type MetaCompletions = Record<string, boolean>;

/** Base comum a todas as metas */
interface MetaBase {
  id: string;
  tipo: MetaType;
  nome: string;
  objetivo?: string;
  motivo?: string;
  trackersIds?: string[];
  metadata?: any;
  prazo: string; // YYYY-MM-DD
  criada: string; // ISO
  concluida: boolean;
}

export interface MetaProjeto extends MetaBase {
  tipo: 'projeto';
  etapas: number;
  etapasCompletas: number;
  subtarefas: Subtask[];
}

export interface MetaQuantitativa extends MetaBase {
  tipo: 'quantitativa';
  unidade: string;
  alvo: number;
  progresso: number;
  incrementoPorClique?: number;
  alvoDiario?: number;
  progressoPorData?: Record<string, number>;
  resetPeriodo?: 'diario' | 'semanal' | 'nenhum';
}

export interface MetaHabitoDiario extends MetaBase {
  tipo: 'habito-diario';
  duracao: number;
  diasCompletos: number;
  completions: MetaCompletions;
}

export interface MetaPersistente extends MetaBase {
  tipo: 'persistente';
  repeticao: 'semanal' | 'mensal' | 'anual';
  diaMes?: number; // 1-31 se mensal
  diaSemana?: number; // 0-6 se semanal
  persisteAteCompletar: boolean;
  completions: MetaCompletions;
}

export interface MetaDiasEspecificos extends MetaBase {
  tipo: 'dias-especificos';
  dias: number[]; // [1, 3, 5] = Seg, Qua, Sex
  duracao: number;
  diasCompletos: number;
  completions: MetaCompletions;
}

export type Meta =
  | MetaProjeto
  | MetaHabitoDiario
  | MetaPersistente
  | MetaDiasEspecificos
  | MetaQuantitativa; // Added Quantitativa safely

export interface TemplateBundle {
  id: string;
  title: string;
  category: string;
  description: string;
  iconName: string;
  color: string;
  premium: boolean;
  habits: Partial<Habit>[]; // Prefab habits
  metas: Partial<Meta>[]; // Prefab metas
  challengeLabel?: string; 
}

export interface TodoTask {
  id: string;
  text: string;
  completed: boolean;
  createdAt: string;
  completedAt?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  habits: Habit[];
  goals: Goal[]; // legado; preferir metas
  metas: Meta[];
  todos?: TodoTask[];
  createdAt: string;
}

export interface OnboardingData {
  motivation: string;
  frequency: string;
  commitment: string;
}
