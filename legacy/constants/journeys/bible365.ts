/**
 * Plano Bíblia em 1 Ano — cânon protestante (66 livros / 1.189 capítulos).
 * Distribui ~3–4 capítulos por dia em 365 dias, na ordem canônica.
 */

import type { JourneyDayTemplate } from '../../types/journey';

export interface BibleBook {
  name: string;
  chapters: number;
}

/** Capítulos por livro (AT + NT). Soma = 1.189. */
export const BIBLE_BOOKS: BibleBook[] = [
  { name: 'Gênesis', chapters: 50 },
  { name: 'Êxodo', chapters: 40 },
  { name: 'Levítico', chapters: 27 },
  { name: 'Números', chapters: 36 },
  { name: 'Deuteronômio', chapters: 34 },
  { name: 'Josué', chapters: 24 },
  { name: 'Juízes', chapters: 21 },
  { name: 'Rute', chapters: 4 },
  { name: '1 Samuel', chapters: 31 },
  { name: '2 Samuel', chapters: 24 },
  { name: '1 Reis', chapters: 22 },
  { name: '2 Reis', chapters: 25 },
  { name: '1 Crônicas', chapters: 29 },
  { name: '2 Crônicas', chapters: 36 },
  { name: 'Esdras', chapters: 10 },
  { name: 'Neemias', chapters: 13 },
  { name: 'Ester', chapters: 10 },
  { name: 'Jó', chapters: 42 },
  { name: 'Salmos', chapters: 150 },
  { name: 'Provérbios', chapters: 31 },
  { name: 'Eclesiastes', chapters: 12 },
  { name: 'Cânticos', chapters: 8 },
  { name: 'Isaías', chapters: 66 },
  { name: 'Jeremias', chapters: 52 },
  { name: 'Lamentações', chapters: 5 },
  { name: 'Ezequiel', chapters: 48 },
  { name: 'Daniel', chapters: 12 },
  { name: 'Oséias', chapters: 14 },
  { name: 'Joel', chapters: 3 },
  { name: 'Amós', chapters: 9 },
  { name: 'Obadias', chapters: 1 },
  { name: 'Jonas', chapters: 4 },
  { name: 'Miqueias', chapters: 7 },
  { name: 'Naum', chapters: 3 },
  { name: 'Habacuque', chapters: 3 },
  { name: 'Sofonias', chapters: 3 },
  { name: 'Ageu', chapters: 2 },
  { name: 'Zacarias', chapters: 14 },
  { name: 'Malaquias', chapters: 4 },
  { name: 'Mateus', chapters: 28 },
  { name: 'Marcos', chapters: 16 },
  { name: 'Lucas', chapters: 24 },
  { name: 'João', chapters: 21 },
  { name: 'Atos', chapters: 28 },
  { name: 'Romanos', chapters: 16 },
  { name: '1 Coríntios', chapters: 16 },
  { name: '2 Coríntios', chapters: 13 },
  { name: 'Gálatas', chapters: 6 },
  { name: 'Efésios', chapters: 6 },
  { name: 'Filipenses', chapters: 4 },
  { name: 'Colossenses', chapters: 4 },
  { name: '1 Tessalonicenses', chapters: 5 },
  { name: '2 Tessalonicenses', chapters: 3 },
  { name: '1 Timóteo', chapters: 6 },
  { name: '2 Timóteo', chapters: 4 },
  { name: 'Tito', chapters: 3 },
  { name: 'Filemom', chapters: 1 },
  { name: 'Hebreus', chapters: 13 },
  { name: 'Tiago', chapters: 5 },
  { name: '1 Pedro', chapters: 5 },
  { name: '2 Pedro', chapters: 3 },
  { name: '1 João', chapters: 5 },
  { name: '2 João', chapters: 1 },
  { name: '3 João', chapters: 1 },
  { name: 'Judas', chapters: 1 },
  { name: 'Apocalipse', chapters: 22 },
];

export const BIBLE_TOTAL_CHAPTERS = BIBLE_BOOKS.reduce((sum, b) => sum + b.chapters, 0);
export const BIBLE_365_DAYS = 365;

export interface BibleChapterRef {
  book: string;
  chapter: number;
}

export function flattenBibleChapters(): BibleChapterRef[] {
  const list: BibleChapterRef[] = [];
  for (const book of BIBLE_BOOKS) {
    for (let c = 1; c <= book.chapters; c++) {
      list.push({ book: book.name, chapter: c });
    }
  }
  return list;
}

/** Formata um bloco do dia: "Gênesis 1–3" ou "Gênesis 50; Êxodo 1–2". */
export function formatReadingRange(chapters: BibleChapterRef[]): string {
  if (chapters.length === 0) return '';

  type Segment = { book: string; start: number; end: number };
  const segments: Segment[] = [];

  for (const ref of chapters) {
    const last = segments[segments.length - 1];
    if (last && last.book === ref.book && last.end + 1 === ref.chapter) {
      last.end = ref.chapter;
    } else {
      segments.push({ book: ref.book, start: ref.chapter, end: ref.chapter });
    }
  }

  return segments
    .map((s) => (s.start === s.end ? `${s.book} ${s.start}` : `${s.book} ${s.start}–${s.end}`))
    .join('; ');
}

/**
 * Divide os 1.189 capítulos em 365 dias (~3–4 caps/dia).
 * Usa ceil(restante/dias) para terminar exatamente no Apocalipse 22.
 */
export function buildBible365Days(): JourneyDayTemplate[] {
  const all = flattenBibleChapters();
  if (all.length !== BIBLE_TOTAL_CHAPTERS) {
    throw new Error(`Esperado ${BIBLE_TOTAL_CHAPTERS} capítulos, obtido ${all.length}`);
  }

  const days: JourneyDayTemplate[] = [];
  let cursor = 0;

  for (let day = 1; day <= BIBLE_365_DAYS; day++) {
    const remainingChapters = all.length - cursor;
    const remainingDays = BIBLE_365_DAYS - day + 1;
    const count = Math.ceil(remainingChapters / remainingDays);
    const slice = all.slice(cursor, cursor + count);
    cursor += count;

    const reading = formatReadingRange(slice);
    days.push({
      day,
      title: reading,
      prompt: `Leia ${reading}. Depois anote um verso ou ideia que falou com você.`,
      verseOrQuote: reading,
    });
  }

  if (cursor !== all.length) {
    throw new Error(`Plano incompleto: consumiu ${cursor} de ${all.length} capítulos`);
  }

  return days;
}
