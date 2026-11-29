/**
 * Extrai horário de um texto de tarefa.
 * Ex.: "ir ao medico 15:30" → { title: "ir ao medico", time: "15:30" }
 *
 * Aceita `HH:mm`, `H:mm`, `HHhmm` / `Hhmm` com minutos 00–59.
 * Usa só o primeiro match; não interpreta datas nem linguagem natural.
 */

export type ParsedTaskText = {
  title: string;
  /** Horário normalizado `HH:mm`, se encontrado. */
  time?: string;
};

/** `\b` evita capturar pedaços de palavras; minutos inválidos (ex. 2:1) não batem. */
const TIME_RE = /\b([01]?\d|2[0-3])[:hH]([0-5]\d)\b/;

export function parseTaskText(raw: string): ParsedTaskText {
  const trimmed = raw.trim();
  if (!trimmed) return { title: '' };

  const match = TIME_RE.exec(trimmed);
  if (!match || match.index === undefined) {
    return { title: trimmed };
  }

  const hours = Number(match[1]);
  const minutes = match[2];
  const time = `${String(hours).padStart(2, '0')}:${minutes}`;

  const title = `${trimmed.slice(0, match.index)} ${trimmed.slice(match.index + match[0].length)}`
    .replace(/\s+/g, ' ')
    .trim();

  // Só horário no input: mantém o texto original como título e ainda salva `time`.
  if (!title) {
    return { title: trimmed, time };
  }

  return { title, time };
}

/** Casos de referência (sem runner de testes no repo). */
export const PARSE_TASK_TEXT_CASES: Array<{
  input: string;
  title: string;
  time?: string;
}> = [
  { input: 'ir ao medico 15:30', title: 'ir ao medico', time: '15:30' },
  { input: 'Ir ao médico 15h30', title: 'Ir ao médico', time: '15:30' },
  { input: '9:05 café', title: 'café', time: '09:05' },
  { input: 'comprar pão', title: 'comprar pão' },
  { input: 'meta 2:1', title: 'meta 2:1' },
  { input: 'reunião 25:00', title: 'reunião 25:00' },
  { input: 'call 15:30 e 16:00', title: 'call e 16:00', time: '15:30' },
  { input: 'treino 8:00', title: 'treino', time: '08:00' },
];
