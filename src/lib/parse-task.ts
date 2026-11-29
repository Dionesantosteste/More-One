import { addDays, toKey, weekdayOf } from '@/lib/dates';
import type { DateKey } from '@/types';

export interface ParsedTask {
  title: string;
  date: DateKey;
  time?: string;
  /** true quando o texto trazia data ou hora explícita. */
  hasWhen: boolean;
}

/** 15:30 · 15h30 · 15h · 9h · às 9 */
const TIME_RE = /\b(?:[àa]s\s+)?([01]?\d|2[0-3])(?:[:h]([0-5]\d)|h)(?![\w])/i;
const DATE_RE = /\b(?:dia\s+)?([0-3]?\d)\/([01]?\d)(?:\/(\d{2,4}))?\b/;
const WEEKDAY_WORDS: [RegExp, number][] = [
  [/\b(?:no\s+|na\s+|pr[óo]xim[oa]\s+)?domingo\b/i, 0],
  [/\b(?:na\s+|pr[óo]xima\s+)?segunda(?:-feira)?\b/i, 1],
  [/\b(?:na\s+|pr[óo]xima\s+)?ter[çc]a(?:-feira)?\b/i, 2],
  [/\b(?:na\s+|pr[óo]xima\s+)?quarta(?:-feira)?\b/i, 3],
  [/\b(?:na\s+|pr[óo]xima\s+)?quinta(?:-feira)?\b/i, 4],
  [/\b(?:na\s+|pr[óo]xima\s+)?sexta(?:-feira)?\b/i, 5],
  [/\b(?:no\s+|pr[óo]ximo\s+)?s[áa]bado\b/i, 6],
];

function clean(s: string): string {
  return s.replace(/\s+/g, ' ').replace(/^[\s,.-]+|[\s,.-]+$/g, '').trim();
}

/**
 * "Dentista amanhã 15h" → { title: "Dentista", date: amanhã, time: "15:00" }.
 * Sem data no texto: hoje (ou amanhã, se o horário já passou).
 */
export function parseTask(raw: string, now: Date = new Date()): ParsedTask {
  let text = ` ${raw.trim()} `;
  const today = toKey(now);
  let date: DateKey | null = null;
  let time: string | undefined;

  const t = TIME_RE.exec(text);
  if (t) {
    time = `${t[1].padStart(2, '0')}:${t[2] ?? '00'}`;
    text = text.replace(t[0], ' ');
  }

  if (/\bdepois\s+de\s+amanh[ãa](?!\p{L})/iu.test(text)) {
    date = addDays(today, 2);
    text = text.replace(/\bdepois\s+de\s+amanh[ãa](?!\p{L})/iu, ' ');
  } else if (/\bamanh[ãa](?!\p{L})/iu.test(text)) {
    date = addDays(today, 1);
    text = text.replace(/\bamanh[ãa](?!\p{L})/iu, ' ');
  } else if (/\bhoje\b/i.test(text)) {
    date = today;
    text = text.replace(/\bhoje\b/i, ' ');
  } else {
    const d = DATE_RE.exec(text);
    if (d) {
      const year = d[3] ? (d[3].length === 2 ? 2000 + Number(d[3]) : Number(d[3])) : now.getFullYear();
      let key = `${year}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}`;
      if (!d[3] && key < today) key = `${year + 1}${key.slice(4)}`;
      date = key;
      text = text.replace(d[0], ' ');
    } else {
      for (const [re, wd] of WEEKDAY_WORDS) {
        const m = re.exec(text);
        if (m) {
          const diff = (wd - weekdayOf(today) + 7) % 7 || 7;
          date = addDays(today, diff);
          text = text.replace(m[0], ' ');
          break;
        }
      }
    }
  }

  const hasWhen = !!date || !!time;
  if (!date) {
    const nowHm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    date = time && time <= nowHm ? addDays(today, 1) : today;
  }
  const title = clean(text.replace(/\b(lembrar de|lembra de|me lembre de)\b/i, ' '));
  const pretty = title ? title.charAt(0).toUpperCase() + title.slice(1) : raw.trim();
  return { title: pretty, date, time, hasWhen };
}
