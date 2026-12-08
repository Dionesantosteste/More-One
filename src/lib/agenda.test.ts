import { describe, expect, it } from 'vitest';

import { clockOf, groupAgenda, nowIndex, periodOf, type AgendaEntry } from '@/lib/agenda';

const e = (key: string, kind: AgendaEntry<null>['kind'], time: string | null, late = false): AgendaEntry<null> => ({
  key,
  kind,
  time,
  late,
  done: false,
  data: null,
});

describe('periodOf', () => {
  it('divide o dia em manhã, tarde e noite', () => {
    expect(periodOf(null)).toBe('anytime');
    expect(periodOf('00:00')).toBe('morning');
    expect(periodOf('11:59')).toBe('morning');
    expect(periodOf('12:00')).toBe('afternoon');
    expect(periodOf('17:59')).toBe('afternoon');
    expect(periodOf('18:00')).toBe('evening');
  });
});

describe('groupAgenda', () => {
  const entries = [
    e('medico', 'task', '15:30'),
    e('agua', 'habit', null),
    e('luz', 'task', null, true),
    e('treino', 'habit', '06:30'),
    e('biblia', 'habit', '07:00'),
    e('presente', 'task', null),
    e('desafio', 'challenge', null),
    e('gratidao', 'habit', '21:30'),
  ];

  it('agrupa na ordem do dia e ordena por horário e tipo', () => {
    const s = groupAgenda(entries);
    expect(s.map((x) => x.key)).toEqual(['late', 'anytime', 'morning', 'afternoon', 'evening']);
    expect(s.map((x) => x.items.map((i) => i.key))).toEqual([['luz'], ['desafio', 'agua', 'presente'], ['treino', 'biblia'], ['medico'], ['gratidao']]);
  });

  it('esconde tipos filtrados e remove períodos vazios', () => {
    const s = groupAgenda(entries, new Set(['task']));
    expect(s.map((x) => x.key)).toEqual(['anytime', 'morning', 'evening']);
    expect(s.flatMap((x) => x.items).every((i) => i.kind !== 'task')).toBe(true);
  });
});

describe('nowIndex', () => {
  const [, , morning, afternoon] = groupAgenda([e('a', 'habit', '06:30'), e('b', 'habit', '09:00'), e('c', 'task', '15:00'), e('x', 'task', null), e('l', 'task', null, true)]);

  it('aponta o primeiro item depois de agora no período atual', () => {
    expect(nowIndex(morning, '08:00')).toBe(1);
    expect(nowIndex(morning, '05:00')).toBe(0);
    expect(nowIndex(morning, '10:00')).toBe(2);
  });

  it('não aparece em outro período nem nas seções sem horário', () => {
    expect(nowIndex(afternoon, '08:00')).toBe(-1);
    expect(nowIndex(groupAgenda([e('x', 'task', null)])[0], '08:00')).toBe(-1);
  });
});

describe('clockOf', () => {
  it('formata HH:mm', () => {
    expect(clockOf(new Date(2026, 11, 8, 7, 5))).toBe('07:05');
  });
});
