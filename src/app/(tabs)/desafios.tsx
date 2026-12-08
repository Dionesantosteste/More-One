import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ChallengeBadge } from '@/components/challenge-badge';
import { Icon } from '@/components/icon';
import { Chip, Header, ProgressBar, Screen } from '@/components/ui';
import { badgeFor } from '@/lib/badge';
import { FILTERS, matchesFilter, PRO_CHALLENGES, type ChallengeFilter } from '@/data/covers';
import { JOURNEY_CATALOG } from '@/data/challenges';
import { diffDays } from '@/lib/dates';
import { useApp } from '@/state/app';
import { colors, fonts, type } from '@/theme';

export default function Desafios() {
  const { runs, today, isPro } = useApp();
  const [filter, setFilter] = useState<ChallengeFilter>('Todos');
  const active = runs.filter((r) => r.status === 'active');
  const featured = JOURNEY_CATALOG.find((j) => j.id === 'biblia-365');
  const list = JOURNEY_CATALOG.filter((j) => j.active && j.id !== 'biblia-365' && matchesFilter(j, filter)).sort(
    (a, b) => (a.featuredOrder ?? 99) - (b.featuredOrder ?? 99),
  );

  return (
    <Screen>
      <Header kicker="Programas prontos, um dia de cada vez" title="Desafios" />

      {active.map((r) => {
        const j = JOURNEY_CATALOG.find((x) => x.id === r.challengeId);
        if (!j) return null;
        const day = Math.max(1, Math.min(j.durationDays, diffDays(r.startDate, today) + 1));
        return (
          <Link key={r.id} href={{ pathname: '/desafio/[id]', params: { id: j.id, run: r.id } }} asChild>
            <Pressable style={styles.running} accessibilityRole="link">
              <ChallengeBadge journey={j} size={64} done={r.completedDays.length} />
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={styles.runningKicker}>{r.startDate > today ? 'Começa em breve' : 'Em andamento'}</Text>
                <Text style={type.bodyStrong}>{j.title}</Text>
                <ProgressBar value={r.completedDays.length / j.durationDays} height={6} />
              </View>
              <Text style={styles.runningDay}>
                {r.startDate > today ? '—' : `${day}/${j.durationDays}`}
              </Text>
            </Pressable>
          </Link>
        );
      })}

      <Pressable onPress={() => router.push({ pathname: '/assistente', params: { mode: 'challenge' } })} style={styles.custom} accessibilityRole="button">
        <Icon name="plus" size={22} strokeWidth={2.2} />
        <Text style={[type.body, { flex: 1 }]}>
          <Text style={{ fontFamily: fonts.bold }}>Criar o seu desafio</Text> conversando com o assistente
        </Text>
      </Pressable>

      {featured ? (
        <View style={styles.featured}>
          <View style={{ flex: 1, gap: 12 }}>
            <Text style={styles.featuredKicker}>Destaque{PRO_CHALLENGES.has(featured.id) ? ' · Pro' : ''}</Text>
            <Text style={styles.featuredTitle}>{featured.title}</Text>
            <Text style={styles.featuredBody}>3 a 4 capítulos por dia. Atrasou? O plano se reorganiza sozinho.</Text>
            <Link href={{ pathname: '/desafio/[id]', params: { id: featured.id } }} asChild>
              <Pressable style={styles.featuredBtn} accessibilityRole="button">
                <Text style={styles.featuredBtnText}>{isPro || !PRO_CHALLENGES.has(featured.id) ? 'Ver plano' : 'Conhecer no Pro'}</Text>
              </Pressable>
            </Link>
          </View>
          <ChallengeBadge journey={featured} size={104} />
        </View>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
        {FILTERS.map((f) => (
          <Chip key={f} label={f} selected={f === filter} onPress={() => setFilter(f)} />
        ))}
      </ScrollView>

      <View style={styles.grid}>
        {list.map((j) => (
          <Link key={j.id} href={{ pathname: '/desafio/[id]', params: { id: j.id } }} asChild>
            <Pressable style={styles.tile} accessibilityRole="link">
              <View style={[styles.tileCover, { backgroundColor: badgeFor(j).tone.soft }]}>
                <ChallengeBadge journey={j} size={96} />
                <Text style={styles.tileChip}>{PRO_CHALLENGES.has(j.id) ? 'Pro' : `${j.durationDays} dias`}</Text>
              </View>
              <View style={{ padding: 12, gap: 4 }}>
                <Text style={styles.tileTitle}>{j.title}</Text>
                <Text style={type.small}>
                  {j.durationDays} dias{PRO_CHALLENGES.has(j.id) ? ' · Pro' : ` · ${j.tagline}`}
                </Text>
              </View>
            </Pressable>
          </Link>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  running: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 20, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  runningKicker: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 0.7, textTransform: 'uppercase', color: '#3D4A12' },
  runningDay: { fontFamily: fonts.display, fontSize: 15, color: colors.ink, paddingRight: 6 },
  custom: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#C9CAC3', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  featured: { backgroundColor: colors.ink, borderRadius: 24, padding: 20, gap: 16, flexDirection: 'row', alignItems: 'center' },
  featuredKicker: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: colors.lime },
  featuredTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 28, color: colors.onDark, letterSpacing: -0.5 },
  featuredBody: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.mutedOnDark },
  featuredBtn: { alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 18, borderRadius: 14, backgroundColor: colors.lime, justifyContent: 'center' },
  featuredBtnText: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { width: '47.5%', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 20, overflow: 'hidden' },
  tileCover: { height: 132, alignItems: 'center', justifyContent: 'center' },
  tileChip: {
    position: 'absolute',
    top: 10,
    right: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    fontFamily: fonts.bold,
    fontSize: 11,
    color: colors.ink,
  },
  tileTitle: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 19, color: colors.ink },
});
