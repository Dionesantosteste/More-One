import type { DateKey, Weekday } from '@/types';

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const WEEKDAYS_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

const pad = (n: number) => String(n).padStart(2, '0');

/** Data local → YYYY-MM-DD. */
export function toKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** YYYY-MM-DD → Date às 12:00 locais (imune a horário de verão). */
export function fromKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function todayKey(now: Date = new Date()): DateKey {
  return toKey(now);
}

export function addDays(key: DateKey, days: number): DateKey {
  const d = fromKey(key);
  d.setDate(d.getDate() + days);
  return toKey(d);
}

/** Diferença em dias (b - a). */
export function diffDays(a: DateKey, b: DateKey): number {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86_400_000);
}

export function weekdayOf(key: DateKey): Weekday {
  return fromKey(key).getDay() as Weekday;
}

/** Segunda-feira da semana da data. */
export function startOfWeek(key: DateKey): DateKey {
  const wd = weekdayOf(key);
  return addDays(key, wd === 0 ? -6 : 1 - wd);
}

/** Lista inclusiva de datas entre a e b. */
export function eachDay(a: DateKey, b: DateKey): DateKey[] {
  const out: DateKey[] = [];
  for (let k = a; k <= b; k = addDays(k, 1)) out.push(k);
  return out;
}

export function endOfYear(year: number): DateKey {
  return `${year}-12-31`;
}

export function yearOf(key: DateKey): number {
  return Number(key.slice(0, 4));
}

/** "Domingo, 29 de novembro" */
export function formatLong(key: DateKey): string {
  const d = fromKey(key);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

/** "29/nov" ou "29/nov/2027" quando o ano difere do atual. */
export function formatShort(key: DateKey, reference: DateKey = todayKey()): string {
  const d = fromKey(key);
  const base = `${d.getDate()}/${MONTHS_SHORT[d.getMonth()]}`;
  return yearOf(key) === yearOf(reference) ? base : `${base}/${d.getFullYear()}`;
}

/** "seg, 30/nov" */
export function formatWeekdayShort(key: DateKey, reference: DateKey = todayKey()): string {
  return `${WEEKDAYS_SHORT[weekdayOf(key)]}, ${formatShort(key, reference)}`;
}

export function weekdayName(wd: Weekday): string {
  return WEEKDAYS[wd];
}

export function weekdayShort(wd: Weekday): string {
  return WEEKDAYS_SHORT[wd];
}

export function greeting(now: Date = new Date()): string {
  const h = now.getHours();
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

/** Valida HH:mm. */
export function isTime(value: string | null | undefined): value is string {
  return !!value && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}
