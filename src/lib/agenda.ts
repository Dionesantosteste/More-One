/**
 * Agenda da tela Hoje: junta hábitos, tarefas e desafios numa linha do tempo
 * dividida por período (atrasadas, ao longo do dia, manhã, tarde, noite).
 */

export type AgendaKind = 'habit' | 'task' | 'challenge';
export type PeriodKey = 'late' | 'anytime' | 'morning' | 'afternoon' | 'evening';

export interface AgendaEntry<T> {
  kind: AgendaKind;
  key: string;
  /** HH:mm, ou null quando não tem horário. */
  time: string | null;
  /** Tarefa de um dia anterior que ainda não foi feita. */
  late?: boolean;
  done: boolean;
  data: T;
}

export interface AgendaSection<T> {
  key: PeriodKey;
  title: string;
  items: AgendaEntry<T>[];
}

const PERIODS: { key: PeriodKey; title: string }[] = [
  { key: 'late', title: 'Atrasadas' },
  { key: 'anytime', title: 'Ao longo do dia' },
  { key: 'morning', title: 'Manhã' },
  { key: 'afternoon', title: 'Tarde' },
  { key: 'evening', title: 'Noite' },
];

const KIND_ORDER: Record<AgendaKind, number> = { challenge: 0, habit: 1, task: 2 };

/** Período de um horário HH:mm. Sem horário = ao longo do dia. */
export function periodOf(time: string | null | undefined): Exclude<PeriodKey, 'late'> {
  if (!time) return 'anytime';
  const h = Number(time.slice(0, 2));
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
}

/** Agrupa por período, na ordem do dia, sem os tipos ocultos. Períodos vazios saem. */
export function groupAgenda<T>(entries: AgendaEntry<T>[], hidden: ReadonlySet<AgendaKind> = new Set()): AgendaSection<T>[] {
  const visible = entries.filter((e) => !hidden.has(e.kind));
  return PERIODS.map(({ key, title }) => ({
    key,
    title,
    items: visible
      .filter((e) => (e.late ? 'late' : periodOf(e.time)) === key)
      .sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99') || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]),
  })).filter((s) => s.items.length > 0);
}

/**
 * Onde desenhar a linha “agora” dentro da seção: índice do primeiro item depois
 * do horário atual. -1 quando o horário atual não é deste período.
 */
export function nowIndex<T>(section: AgendaSection<T>, now: string): number {
  if (section.key === 'late' || section.key === 'anytime' || periodOf(now) !== section.key) return -1;
  const i = section.items.findIndex((e) => (e.time ?? '99') > now);
  return i < 0 ? section.items.length : i;
}

/** HH:mm de uma data. */
export function clockOf(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
