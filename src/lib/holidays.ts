import { addDays } from '@/lib/dates';
import type { DateKey } from '@/types';

export interface Holiday {
  date: DateKey;
  name: string;
  /** Ponto facultativo (Carnaval, Corpus Christi): não é feriado nacional oficial. */
  optional: boolean;
}

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher, calendário gregoriano). */
export function easterSunday(year: number): DateKey {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Feriados nacionais do Brasil (Lei 662/1949, 6.802/1980, 14.759/2023) + pontos facultativos. */
export function brazilHolidays(year: number): Holiday[] {
  const easter = easterSunday(year);
  const fixed: [string, string][] = [
    ['01-01', 'Confraternização Universal'],
    ['04-21', 'Tiradentes'],
    ['05-01', 'Dia do Trabalho'],
    ['09-07', 'Independência do Brasil'],
    ['10-12', 'Nossa Senhora Aparecida'],
    ['11-02', 'Finados'],
    ['11-15', 'Proclamação da República'],
    ['11-20', 'Dia Nacional de Zumbi e da Consciência Negra'],
    ['12-25', 'Natal'],
  ];
  const list: Holiday[] = fixed.map(([md, name]) => ({ date: `${year}-${md}`, name, optional: false }));
  list.push({ date: addDays(easter, -2), name: 'Sexta-feira Santa', optional: false });
  list.push({ date: addDays(easter, -48), name: 'Carnaval (segunda)', optional: true });
  list.push({ date: addDays(easter, -47), name: 'Carnaval (terça)', optional: true });
  list.push({ date: addDays(easter, 60), name: 'Corpus Christi', optional: true });
  return list.sort((x, y) => x.date.localeCompare(y.date));
}

const cache = new Map<number, Set<DateKey>>();

/** Feriado nacional oficial (sem pontos facultativos). */
export function isNationalHoliday(key: DateKey): boolean {
  const year = Number(key.slice(0, 4));
  let set = cache.get(year);
  if (!set) {
    set = new Set(brazilHolidays(year).filter((h) => !h.optional).map((h) => h.date));
    cache.set(year, set);
  }
  return set.has(key);
}

export function holidaysBetween(start: DateKey, end: DateKey, includeOptional = false): Holiday[] {
  const out: Holiday[] = [];
  for (let y = Number(start.slice(0, 4)); y <= Number(end.slice(0, 4)); y++) {
    for (const h of brazilHolidays(y)) {
      if (h.date >= start && h.date <= end && (includeOptional || !h.optional)) out.push(h);
    }
  }
  return out;
}
