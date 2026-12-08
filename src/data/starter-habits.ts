import { MON_FRI } from '@/lib/schedule';
import type { Schedule } from '@/types';

export interface StarterHabit {
  title: string;
  /** Texto curto da frequência, como aparece no cartão. */
  when: string;
  schedule: Schedule;
}

/** Hábitos sugeridos no primeiro acesso, pelas áreas escolhidas nas boas-vindas. */
export const STARTER_HABITS: Record<string, StarterHabit[]> = {
  Saúde: [
    { title: 'Beber 2 L de água', when: 'Todo dia', schedule: { type: 'daily' } },
    { title: 'Caminhar 20 min', when: 'Seg a sex', schedule: { type: 'weekdays', days: MON_FRI } },
    { title: 'Dormir antes das 23h', when: 'Todo dia', schedule: { type: 'daily' } },
  ],
  Fé: [
    { title: 'Oração da manhã', when: 'Todo dia · 5 min', schedule: { type: 'daily' } },
    { title: 'Ler 1 capítulo da Bíblia', when: 'Todo dia', schedule: { type: 'daily' } },
    { title: 'Anotar 3 gratidões', when: 'Toda noite', schedule: { type: 'daily' } },
  ],
  Disciplina: [
    { title: 'Arrumar a cama', when: 'Todo dia', schedule: { type: 'daily' } },
    { title: 'Planejar o dia em 5 min', when: 'Seg a sex', schedule: { type: 'weekdays', days: MON_FRI } },
    { title: '1 hora sem celular', when: 'Todo dia', schedule: { type: 'daily' } },
  ],
  Leitura: [
    { title: 'Ler 10 páginas', when: 'Todo dia', schedule: { type: 'daily' } },
    { title: 'Ler antes de dormir', when: 'Toda noite', schedule: { type: 'daily' } },
    { title: 'Anotar uma ideia do livro', when: '3x por semana', schedule: { type: 'weekly', timesPerWeek: 3 } },
  ],
  Relacionamento: [
    { title: 'Mandar uma mensagem de carinho', when: 'Todo dia', schedule: { type: 'daily' } },
    { title: 'Jantar sem celular', when: 'Todo dia', schedule: { type: 'daily' } },
    { title: 'Ligar para alguém da família', when: '2x por semana', schedule: { type: 'weekly', timesPerWeek: 2 } },
  ],
  Finanças: [
    { title: 'Anotar os gastos do dia', when: 'Todo dia', schedule: { type: 'daily' } },
    { title: 'Um dia sem compras por impulso', when: 'Todo dia', schedule: { type: 'daily' } },
    { title: 'Guardar um valor', when: '1x por semana', schedule: { type: 'weekly', timesPerWeek: 1 } },
  ],
  Mente: [
    { title: 'Meditar 5 min', when: 'Todo dia', schedule: { type: 'daily' } },
    { title: 'Escrever no diário', when: 'Toda noite', schedule: { type: 'daily' } },
    { title: 'Respirar fundo 1 min', when: 'Todo dia', schedule: { type: 'daily' } },
  ],
};

export const DEFAULT_AREAS = ['Saúde', 'Fé', 'Disciplina'];
export const MAX_STARTER = 3;

export function startersFor(areas: string[]): { area: string; items: StarterHabit[] }[] {
  const list = (areas.length ? areas : DEFAULT_AREAS).filter((a) => STARTER_HABITS[a]);
  return (list.length ? list : DEFAULT_AREAS).map((area) => ({ area, items: STARTER_HABITS[area] }));
}

export const REMINDER_SLOTS = [
  { label: 'Manhã', sub: 'Antes de começar o dia', time: '07:00' },
  { label: 'Tarde', sub: 'Depois do almoço', time: '13:00' },
  { label: 'Noite', sub: 'Para fechar o dia', time: '21:00' },
] as const;
