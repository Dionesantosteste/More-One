import type { Journey, JourneyCategory } from '@/types';
import { colors } from '@/theme';

/** Ícones de traço (viewBox 24) usados no centro da medalha de cada desafio. */
export const BADGE_ICONS = {
  heart: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  cross: 'M12 3v18M6 9h12',
  flame: 'M12 3c3 4 5 6 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3 0-5 1-8.5z',
  rings: 'M4 14a5 5 0 1 0 10 0a5 5 0 1 0-10 0M10 14a5 5 0 1 0 10 0a5 5 0 1 0-10 0',
  book: 'M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3zM21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z',
  coin: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M15 9.5c-.6-1-1.7-1.5-3-1.5-1.7 0-3 .9-3 2s1.3 1.8 3 2 3 .9 3 2-1.3 2-3 2c-1.3 0-2.4-.5-3-1.5M12 6.5v11',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  clock: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 8v4l3 2',
  phoneOff: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM4 4l16 16',
  star: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
} as const;

export type BadgeIcon = keyof typeof BADGE_ICONS;

/** main = disco da medalha, soft = fundo da capa, ink = ícone sobre o disco. */
export interface BadgeTone {
  main: string;
  soft: string;
  ink: string;
}

const TONES = {
  lime: { main: colors.lime, soft: colors.limeSoft, ink: colors.ink },
  indigo: { main: colors.indigo, soft: colors.indigoSoft, ink: colors.surface },
  coral: { main: colors.coral, soft: colors.coralSoft, ink: colors.surface },
  ink: { main: colors.ink, soft: colors.lineSoft, ink: colors.lime },
  olive: { main: colors.limeInk, soft: colors.limeSoft, ink: colors.lime },
  deep: { main: colors.indigoStrong, soft: colors.indigoSoft, ink: colors.surface },
} satisfies Record<string, BadgeTone>;

type ToneName = keyof typeof TONES;

const BY_CATEGORY: Record<JourneyCategory, { icon: BadgeIcon; tone: ToneName }> = {
  faith: { icon: 'cross', tone: 'indigo' },
  mind: { icon: 'star', tone: 'lime' },
  body: { icon: 'bolt', tone: 'deep' },
  money: { icon: 'coin', tone: 'olive' },
  relationships: { icon: 'heart', tone: 'coral' },
  life: { icon: 'flag', tone: 'ink' },
  transformation: { icon: 'flag', tone: 'ink' },
};

/** Desafios do catálogo com ícone/cor próprios; os demais (inclusive os criados no assistente) seguem a categoria. */
const BY_ID: Record<string, { icon: BadgeIcon; tone?: ToneName }> = {
  'gratidao-7': { icon: 'heart', tone: 'lime' },
  'procrastinar-7': { icon: 'clock', tone: 'lime' },
  'procrastinar-21': { icon: 'clock', tone: 'ink' },
  'com-deus-7': { icon: 'cross' },
  'oracao-21': { icon: 'flame' },
  'biblia-365': { icon: 'book', tone: 'lime' },
  'detox-21': { icon: 'phoneOff', tone: 'ink' },
  'casamento-21': { icon: 'rings' },
  'leitura-30': { icon: 'book', tone: 'ink' },
  'economizar-30': { icon: 'coin' },
  'disciplina-30': { icon: 'bolt' },
};

export function badgeFor(j: Pick<Journey, 'id' | 'category'>): { icon: string; tone: BadgeTone } {
  const base = BY_CATEGORY[j.category] ?? BY_CATEGORY.life;
  const own = BY_ID[j.id];
  return { icon: BADGE_ICONS[own?.icon ?? base.icon], tone: TONES[own?.tone ?? base.tone] };
}

/** Anel em volta da medalha: um segmento por dia. Desafios longos viram um pontilhado fino. */
export function ringDash(circumference: number, days: number, gap = 3): string {
  if (days <= 0) return `${circumference} 0`;
  if (days > 60) return '1 2.6';
  const seg = circumference / days;
  const g = Math.min(gap, seg / 2);
  return `${(seg - g).toFixed(2)} ${g.toFixed(2)}`;
}
