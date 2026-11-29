import { describe, expect, it } from 'vitest';

import { localTurn, type EngineContext, type LocalState } from '@/lib/assistant/local';

const ctx: EngineContext = { today: '2026-11-29', now: new Date(2026, 10, 29, 10, 0), hasPartner: true, partnerName: 'Ana' };

/** Roda a conversa respondendo com as falas dadas e devolve a última rodada. */
function talk(first: string, answers: string[], hint?: string) {
  let r = localTurn(first, null, ctx, hint);
  let state: LocalState = r.state;
  const asked = [r.turn.reply];
  for (const a of answers) {
    r = localTurn(a, state, ctx);
    state = r.state;
    asked.push(r.turn.reply);
  }
  return { ...r.turn, asked, state };
}

describe('assistente local', () => {
  it('Bíblia: avisa que este ano não dá e monta 355 dias em 2027', () => {
    const first = localTurn('Quero ler a Bíblia este ano', null, ctx);
    expect(first.turn.reply).toContain('faltam 33 dias');
    expect(first.turn.reply).toContain('36 a 37 capítulos por dia, cerca de 2h24');
    const r = talk('Quero ler a Bíblia este ano', ['O ano de 2027 inteiro', 'Todos os dias', 'Pausar nos feriados', '06:30']);
    expect(r.draft?.type).toBe('goal');
    if (r.draft?.type !== 'goal') return;
    expect(r.draft.goal.target).toBe(1189);
    expect(Object.keys(r.draft.goal.reading!.perDay)).toHaveLength(355);
    expect(r.draft.habits[0].reminderTime).toBe('06:30');
    expect(r.draft.summary.find((s) => s.label === 'Ritmo')?.value).toBe('355 dias de leitura: 231 com 3 cap. e 124 com 4 cap.');
  });

  it('Evangelhos começam em Mateus', () => {
    const r = talk('quero ler os evangelhos', ['Em 40 dias', 'Todos os dias', 'Ler normalmente', 'Sem lembrete']);
    if (r.draft?.type !== 'goal') throw new Error('sem rascunho');
    expect(r.draft.goal.target).toBe(89);
    expect(r.draft.goal.reading?.startChapter).toBe(929);
  });

  it('Academia 150 vezes: 3x por semana em seg, qua e sex', () => {
    const r = talk('Quero ir à academia 150 vezes no ano', ['O ano de 2027 inteiro', 'Sem folga', 'Seg, qua e sex', '18:30']);
    expect(r.asked[2]).toContain('3x por semana em 52 semanas (sobram 6 de folga)');
    if (r.draft?.type !== 'goal') throw new Error('sem rascunho');
    expect(r.draft.goal).toMatchObject({ target: 150, unit: 'treinos', kind: 'count', endDate: '2027-12-31' });
    expect(r.draft.habits[0]).toMatchObject({ title: 'Academia', schedule: { type: 'weekdays', days: [1, 3, 5] }, goalIncrement: 1 });
  });

  it('Juntar dinheiro com o parceiro', () => {
    const r = talk('juntar R$ 5.000 para a viagem', ['Em 12 meses', 'Toda semana', 'Com Ana', 'Sem lembrete']);
    if (r.draft?.type !== 'goal') throw new Error('sem rascunho');
    expect(r.draft.goal).toMatchObject({ kind: 'amount', target: 5000, shared: true });
    expect(r.draft.habits[0].goalIncrement).toBe(97);
  });

  it('Desafio do catálogo e desafio personalizado', () => {
    const cat = talk('quero um desafio de gratidão', ['Hoje', 'Sozinho']);
    expect(cat.draft).toMatchObject({ type: 'challenge', challengeId: 'gratidao-7', startDate: '2026-11-29', withPartner: false });
    const custom = talk('Desafio 21 dias sem açúcar', ['Amanhã, seg, 30/nov', '21:00']);
    if (custom.draft?.type !== 'goal') throw new Error('sem rascunho');
    expect(custom.draft.goal).toMatchObject({ target: 21, unit: 'dias', startDate: '2026-11-30', endDate: '2026-12-20' });
    expect(custom.draft.habits[0].title).toBe('Sem açúcar');
  });

  it('Tarefa com data e hora é criada direto', () => {
    const r = localTurn('Dentista amanhã 15h', null, ctx);
    expect(r.turn.autoApply).toBe(true);
    expect(r.turn.draft).toMatchObject({ type: 'task', task: { title: 'Dentista', date: '2026-11-30', time: '15:00' } });
  });

  it('Hábito diário', () => {
    const r = talk('Beber 2 L de água todo dia', ['07:00']);
    expect(r.draft).toMatchObject({ type: 'habit', habit: { title: 'Beber 2 L de água', schedule: { type: 'daily' }, reminderTime: '07:00' } });
  });

  it('Pedido vago pergunta o tipo', () => {
    const r = localTurn('meditar', null, ctx);
    expect(r.turn.options).toContain('Um hábito');
    const next = localTurn('Um hábito', r.state, ctx);
    expect(next.turn.reply).toContain('Meditar');
  });
});
