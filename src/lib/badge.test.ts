import { describe, expect, it } from 'vitest';

import { JOURNEY_CATALOG } from '@/data/challenges';
import { BADGE_ICONS, badgeFor, ringDash } from '@/lib/badge';

describe('badgeFor', () => {
  it('dá ícone e cor a todo desafio do catálogo', () => {
    for (const j of JOURNEY_CATALOG) {
      const b = badgeFor(j);
      expect(b.icon.length).toBeGreaterThan(0);
      expect(b.tone.main).toMatch(/^#/);
    }
  });

  it('desafio criado no assistente usa a categoria', () => {
    expect(badgeFor({ id: 'meu-desafio', category: 'money' }).icon).toBe(BADGE_ICONS.coin);
    expect(badgeFor({ id: 'meu-desafio', category: 'faith' }).icon).toBe(BADGE_ICONS.cross);
  });
});

describe('ringDash', () => {
  it('divide o anel em um segmento por dia', () => {
    const [dash, gap] = ringDash(210, 7).split(' ').map(Number);
    expect((dash + gap) * 7).toBeCloseTo(210, 1);
  });

  it('desafio longo vira pontilhado', () => {
    expect(ringDash(289, 365)).toBe('1 2.6');
  });
});
