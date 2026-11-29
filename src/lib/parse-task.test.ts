import { describe, expect, it } from 'vitest';

import { parseTask } from '@/lib/parse-task';

// Domingo, 29/11/2026, 10:00
const NOW = new Date(2026, 10, 29, 10, 0, 0);

describe('parseTask', () => {
  it('entende "amanhã 15h"', () => {
    expect(parseTask('Dentista amanhã 15h', NOW)).toEqual({ title: 'Dentista', date: '2026-11-30', time: '15:00', hasWhen: true });
  });

  it('entende 15:30 e 15h30', () => {
    expect(parseTask('ir ao médico 15:30', NOW).time).toBe('15:30');
    expect(parseTask('ir ao médico 15h30', NOW)).toMatchObject({ title: 'Ir ao médico', time: '15:30', date: '2026-11-29' });
  });

  it('horário que já passou vai para amanhã', () => {
    expect(parseTask('café 8h', NOW).date).toBe('2026-11-30');
  });

  it('entende dia da semana e data', () => {
    expect(parseTask('reunião na sexta 9h', NOW)).toMatchObject({ title: 'Reunião', date: '2026-12-04', time: '09:00' });
    expect(parseTask('pagar boleto 10/12', NOW)).toMatchObject({ title: 'Pagar boleto', date: '2026-12-10' });
  });

  it('sem data nem hora fica para hoje', () => {
    expect(parseTask('comprar pão', NOW)).toEqual({ title: 'Comprar pão', date: '2026-11-29', time: undefined, hasWhen: false });
  });

  it('não confunde números soltos com hora', () => {
    expect(parseTask('ler 10 páginas', NOW).time).toBeUndefined();
  });
});
