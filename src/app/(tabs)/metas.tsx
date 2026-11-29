import { Link, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GoalCard } from '@/components/goal-card';
import { Icon } from '@/components/icon';
import { Header, SectionLabel, Screen } from '@/components/ui';
import { useApp } from '@/state/app';
import { colors, fonts, type } from '@/theme';

export default function Metas() {
  const { goals, coupleGoals, habits, today, partnerName, canCreate, isPro } = useApp();
  const all = [...goals, ...coupleGoals];
  const active = all.filter((g) => g.status === 'active').sort((a, b) => a.endDate.localeCompare(b.endDate));
  const done = all.filter((g) => g.status === 'done');

  const openNew = () => router.push(canCreate('goals') ? { pathname: '/assistente', params: { mode: 'goal' } } : { pathname: '/pro', params: { reason: 'goals' } });

  return (
    <Screen>
      <Header
        kicker={active.length === 1 ? '1 meta ativa' : `${active.length} metas ativas`}
        title="Metas"
        right={
          <Pressable onPress={openNew} style={styles.add} accessibilityRole="button" accessibilityLabel="Nova meta pelo assistente">
            <Icon name="plus" size={22} color={colors.lime} strokeWidth={2.4} />
          </Pressable>
        }
      />

      <Pressable onPress={openNew} style={styles.cta} accessibilityRole="button">
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.ctaKicker}>Nova meta</Text>
          <Text style={styles.ctaText}>Diga o que quer conquistar. Ex.: “ir à academia 150 vezes no ano”.</Text>
        </View>
        <Icon name="chevron-right" size={20} color={colors.lime} />
      </Pressable>

      {active.map((g) => (
        <GoalCard key={g.id} goal={g} habits={habits} today={today} partnerName={partnerName} />
      ))}

      {done.length ? (
        <View style={{ gap: 10 }}>
          <SectionLabel>Concluídas</SectionLabel>
          {done.map((g) => (
            <GoalCard key={g.id} goal={g} habits={habits} today={today} partnerName={partnerName} />
          ))}
        </View>
      ) : null}

      {!isPro ? (
        <Link href={{ pathname: '/pro', params: { reason: 'goals' } }} asChild>
          <Pressable style={styles.pro} accessibilityRole="link">
            <Icon name="lock" size={22} />
            <Text style={[type.body, { flex: 1 }]}>
              <Text style={{ fontFamily: fonts.bold }}>Metas ilimitadas</Text> e previsão de conclusão no Pro
            </Text>
            <Icon name="chevron-right" size={18} />
          </Pressable>
        </Link>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  add: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  cta: { backgroundColor: colors.ink, borderRadius: 22, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  ctaKicker: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: colors.lime },
  ctaText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.onDark },
  pro: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#C9CAC3', borderRadius: 22, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
