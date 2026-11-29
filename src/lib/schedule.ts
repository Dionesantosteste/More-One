import { eachDay, weekdayOf, weekdayShort } from '@/lib/dates';
import { isNationalHoliday } from '@/lib/holidays';
import type { DateKey, Schedule, Weekday } from '@/types';

export const ALL_DAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];
export const MON_FRI: Weekday[] = [1, 2, 3, 4, 5];
export const MON_SAT: Weekday[] = [1, 2, 3, 4, 5, 6];

/**
 * O hábito aparece neste dia?
 * Para `weekly` (N vezes/semana) ele aparece todo dia até bater a cota da semana.
 */
export function isScheduledOn(schedule: Schedule, key: DateKey): boolean {
  if (schedule.type === 'weekly') return true;
  if (schedule.skipHolidays && isNationalHoliday(key)) return false;
  if (schedule.type === 'daily') return true;
  return schedule.days.includes(weekdayOf(key));
}

/** Datas de execução no intervalo (inclusive). Para `weekly`, retorna todos os dias. */
export function scheduledDates(schedule: Schedule, start: DateKey, end: DateKey): DateKey[] {
  return eachDay(start, end).filter((k) => isScheduledOn(schedule, k));
}

function daysLabel(days: Weekday[]): string {
  const sorted = [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const key = sorted.join(',');
  if (key === '1,2,3,4,5') return 'Seg a sex';
  if (key === '1,2,3,4,5,6') return 'Seg a sáb';
  if (key === '0,6' || key === '6,0') return 'Fins de semana';
  if (sorted.length === 7) return 'Todo dia';
  const names = sorted.map((d) => weekdayShort(d));
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}` : names[0];
}

export function describeSchedule(schedule: Schedule): string {
  if (schedule.type === 'weekly') return `${schedule.timesPerWeek}x por semana`;
  const base = schedule.type === 'daily' ? 'Todo dia' : daysLabel(schedule.days);
  return schedule.skipHolidays ? `${base}, exceto feriados` : base;
}
