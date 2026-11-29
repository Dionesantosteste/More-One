import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Chip, Header, ProgressBar, Screen } from '@/components/ui';
import { CHALLENGE_COVERS, FILTERS, matchesFilter, PRO_CHALLENGES, type ChallengeFilter } from '@/data/covers';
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
              <Image source={CHALLENGE_COVERS[j.id]} style={styles.runningImg} contentFit="cover" />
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
          <View style={styles.row}>
            <Text style={styles.featuredKicker}>Destaque{PRO_CHALLENGES.has(featured.id) ? ' · Pro' : ''}</Text>
            <Text style={styles.featuredMeta}>1.189 capítulos</Text>
          </View>
          <Text style={styles.featuredTitle}>{featured.title}</Text>
          <Text style={styles.featuredBody}>3 a 4 capítulos por dia. Atrasou? O plano se reorganiza sozinho.</Text>
          <Link href={{ pathname: '/desafio/[id]', params: { id: featured.id } }} asChild>
            <Pressable style={styles.featuredBtn} accessibilityRole="button">
              <Text style={styles.featuredBtnText}>{isPro || !PRO_CHALLENGES.has(featured.id) ? 'Ver plano' : 'Conhecer no Pro'}</Text>
            </Pressable>
          </Link>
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
              <Image source={CHALLENGE_COVERS[j.id]} style={styles.tileImg} contentFit="cover" />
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
  runningImg: { width: 64, height: 64, borderRadius: 14 },
  runningKicker: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 0.7, textTransform: 'uppercase', color: '#3D4A12' },
  runningDay: { fontFamily: fonts.display, fontSize: 15, color: colors.ink, paddingRight: 6 },
  custom: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#C9CAC3', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  featured: { backgroundColor: colors.ink, borderRadius: 24, padding: 20, gap: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  featuredKicker: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: colors.lime },
  featuredMeta: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedOnDark },
  featuredTitle: { fontFamily: fonts.display, fontSize: 26, color: colors.onDark, letterSpacing: -0.5 },
  featuredBody: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.mutedOnDark },
  featuredBtn: { alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 18, borderRadius: 14, backgroundColor: colors.lime, justifyContent: 'center' },
  featuredBtnText: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { width: '47.5%', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 20, overflow: 'hidden' },
  tileImg: { width: '100%', height: 120 },
  tileTitle: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 19, color: colors.ink },
});
