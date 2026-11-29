import type { Journey } from '@/types';

/** `require` estático: o Metro resolve os caminhos em build time. */
export const CHALLENGE_COVERS: Record<string, number> = {
  'gratidao-7': require('../../assets/challenges/gratidao-7.jpg'),
  'procrastinar-7': require('../../assets/challenges/procrastinar-7.jpg'),
  'com-deus-7': require('../../assets/challenges/com-deus-7.jpg'),
  'oracao-21': require('../../assets/challenges/oracao-21.jpg'),
  'biblia-365': require('../../assets/challenges/com-deus-7.jpg'),
  'procrastinar-21': require('../../assets/challenges/procrastinar-21.jpg'),
  'detox-21': require('../../assets/challenges/detox-21.jpg'),
  'casamento-21': require('../../assets/challenges/casamento-21.jpg'),
  'leitura-30': require('../../assets/challenges/leitura-30.jpg'),
  'economizar-30': require('../../assets/challenges/economizar-30.jpg'),
  'disciplina-30': require('../../assets/challenges/disciplina-30.jpg'),
};

/** Desafios exclusivos do Pro. */
export const PRO_CHALLENGES = new Set(['biblia-365', 'detox-21', 'disciplina-30', 'economizar-30', 'procrastinar-21']);

export type ChallengeFilter = 'Todos' | 'Fé' | 'Mente' | 'Corpo' | 'Casal' | 'Finanças';

export const FILTERS: ChallengeFilter[] = ['Todos', 'Fé', 'Mente', 'Corpo', 'Casal', 'Finanças'];

export function matchesFilter(j: Journey, f: ChallengeFilter): boolean {
  if (f === 'Todos') return true;
  if (f === 'Fé') return j.category === 'faith';
  if (f === 'Mente') return j.category === 'mind' || j.category === 'life' || j.category === 'transformation';
  if (f === 'Corpo') return j.category === 'body';
  if (f === 'Casal') return j.category === 'relationships';
  return j.category === 'money';
}

/** Passos do dia: um por hábito do desafio; o primeiro traz o texto do dia. */
export function stepsFor(j: Journey, day: number): { title: string; desc?: string }[] {
  const tpl = j.days[day - 1];
  return j.habits.map((h, i) => ({
    title: h.dailyTarget ? `${h.title} (${h.dailyTarget} ${h.unit ?? ''})`.replace(' )', ')') : h.title,
    desc: i === 0 ? tpl?.prompt : undefined,
  }));
}
