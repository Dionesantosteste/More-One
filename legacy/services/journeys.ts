/**
 * Catálogo de desafios (Journey*) — seed local (sem Firestore).
 */

import {
  JOURNEY_CATALOG,
  JOURNEY_CATEGORY_LABEL,
  JOURNEY_DIFFICULTY_LABEL,
} from '../constants/journeys/catalog';
import type { Journey, JourneyCategory } from '../types/journey';
import {
  listActiveCategorySummaries,
  listFeaturedJourneys as pickFeatured,
  listJourneysByCategory as pickByCategory,
} from '../utils/challengeHub';

export { JOURNEY_CATEGORY_LABEL, JOURNEY_DIFFICULTY_LABEL };
export { getCategoryMeta, isJourneyCategory } from '../utils/challengeHub';

export function listJourneys(options?: {
  category?: JourneyCategory;
  featuredOnly?: boolean;
}): Journey[] {
  let list = JOURNEY_CATALOG.filter((j) => j.active);

  if (options?.category) {
    list = list.filter((j) => j.category === options.category);
  }

  if (options?.featuredOnly) {
    list = list
      .filter((j) => j.featuredOrder !== undefined)
      .sort((a, b) => (a.featuredOrder ?? 99) - (b.featuredOrder ?? 99));
    return list;
  }

  return [...list].sort((a, b) => {
    const fa = a.featuredOrder ?? 100;
    const fb = b.featuredOrder ?? 100;
    if (fa !== fb) return fa - fb;
    return a.title.localeCompare(b.title, 'pt-BR');
  });
}

/** Em alta — featuredOrder; fallback aos primeiros do catálogo. */
export function listFeaturedJourneys(limit = 4): Journey[] {
  return pickFeatured(listJourneys(), limit);
}

export function listJourneysByCategory(category: JourneyCategory): Journey[] {
  return pickByCategory(listJourneys(), category);
}

/** Temas com pelo menos 1 desafio ativo (para o grid do hub). */
export function listChallengeCategories() {
  return listActiveCategorySummaries(listJourneys());
}

export function getJourney(id: string): Journey | null {
  return JOURNEY_CATALOG.find((j) => j.id === id || j.slug === id) ?? null;
}

export function getJourneyBySlug(slug: string): Journey | null {
  return JOURNEY_CATALOG.find((j) => j.slug === slug) ?? null;
}
