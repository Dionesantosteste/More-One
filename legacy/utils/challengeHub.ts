/**
 * Helpers do hub de Desafios (UI) — puros, sem Firebase.
 */

import { JOURNEY_CATEGORY_LABEL } from '../constants/journeys/catalog';
import { JOURNEY_COVER_IMAGES } from '../constants/journeys/covers';
import type { Journey, JourneyCategory, JourneyDifficulty } from '../types/journey';

/** Ordem de exibição no grid (categorias vazias são filtradas depois). */
export const CHALLENGE_CATEGORY_ORDER: JourneyCategory[] = [
  'faith',
  'mind',
  'body',
  'money',
  'relationships',
  'life',
  'transformation',
];

export type CategoryIconKey =
  | 'book-outline'
  | 'flash-outline'
  | 'fitness-outline'
  | 'wallet-outline'
  | 'heart-outline'
  | 'leaf-outline'
  | 'rocket-outline';

export interface ChallengeCategoryMeta {
  category: JourneyCategory;
  label: string;
  blurb: string;
  iconKey: CategoryIconKey;
}

const CATEGORY_META: Record<JourneyCategory, Omit<ChallengeCategoryMeta, 'category' | 'label'>> = {
  faith: { blurb: 'Oração, gratidão e presença.', iconKey: 'book-outline' },
  mind: { blurb: 'Foco, hábitos e constância.', iconKey: 'flash-outline' },
  body: { blurb: 'Movimento e energia no dia a dia.', iconKey: 'fitness-outline' },
  money: { blurb: 'Consciência e escolhas financeiras.', iconKey: 'wallet-outline' },
  relationships: { blurb: 'Cuidar de quem importa.', iconKey: 'heart-outline' },
  life: { blurb: 'Rotina e equilíbrio.', iconKey: 'leaf-outline' },
  transformation: { blurb: 'Mudanças mais profundas.', iconKey: 'rocket-outline' },
};

export interface ChallengeCategorySummary {
  category: JourneyCategory;
  label: string;
  blurb: string;
  iconKey: CategoryIconKey;
  count: number;
  /** Capa do primeiro desafio (featuredOrder / título). */
  previewJourneyId: string | null;
  previewCover: number | null;
}

export function isJourneyCategory(value: string): value is JourneyCategory {
  return (CHALLENGE_CATEGORY_ORDER as string[]).includes(value);
}

export function getCategoryMeta(category: JourneyCategory): ChallengeCategoryMeta {
  const meta = CATEGORY_META[category];
  return {
    category,
    label: JOURNEY_CATEGORY_LABEL[category],
    blurb: meta.blurb,
    iconKey: meta.iconKey,
  };
}

export function listFeaturedJourneys(catalog: Journey[], limit = 4): Journey[] {
  const featured = catalog
    .filter((j) => j.active && j.featuredOrder !== undefined)
    .sort((a, b) => (a.featuredOrder ?? 99) - (b.featuredOrder ?? 99));

  if (featured.length > 0) return featured.slice(0, limit);
  return catalog.filter((j) => j.active).slice(0, limit);
}

export function listJourneysByCategory(catalog: Journey[], category: JourneyCategory): Journey[] {
  return catalog
    .filter((j) => j.active && j.category === category)
    .sort((a, b) => {
      const fa = a.featuredOrder ?? 100;
      const fb = b.featuredOrder ?? 100;
      if (fa !== fb) return fa - fb;
      return a.title.localeCompare(b.title, 'pt-BR');
    });
}

/** Só categorias com pelo menos 1 desafio ativo. */
export function listActiveCategorySummaries(catalog: Journey[]): ChallengeCategorySummary[] {
  return CHALLENGE_CATEGORY_ORDER.flatMap((category) => {
    const items = listJourneysByCategory(catalog, category);
    if (items.length === 0) return [];

    const preview = items[0];
    const meta = getCategoryMeta(category);
    return [
      {
        ...meta,
        count: items.length,
        previewJourneyId: preview?.id ?? null,
        previewCover: preview ? (JOURNEY_COVER_IMAGES[preview.id] ?? null) : null,
      },
    ];
  });
}

export function filterJourneys(
  journeys: Journey[],
  options?: {
    durationDays?: number;
    difficulty?: JourneyDifficulty;
  },
): Journey[] {
  let list = journeys;
  if (options?.durationDays != null) {
    list = list.filter((j) => j.durationDays === options.durationDays);
  }
  if (options?.difficulty != null) {
    list = list.filter((j) => j.difficulty === options.difficulty);
  }
  return list;
}
