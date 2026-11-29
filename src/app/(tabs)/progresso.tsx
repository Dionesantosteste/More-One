import { Link } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Chip, Empty, Header, ProgressBar, Screen } from '@/components/ui';
import { addDays, startOfWeek, weekdayName, weekdayOf } from '@/lib/dates';
import { bestStreak, completionRate, dayStatus, habitDueOn, habitRate, heatLevel, isDone, streak } from '@/lib/stats';
import { useApp } from '@/state/app';
import { colors, fonts, type } from '@/theme';
import type { Weekday } from '@/types';

const HEAT = [colors.lineSoft, colors.limeSoft, colors.lime, colors.ink];
const WEEK_LABELS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

export default function Progresso() {
  const { habits, logIndex, today, isPro } = useApp();
  const [period, setPeriod] = useState<'Semana' | 'Mês'>('Mês');
  const month = period === 'Mês';

  const gridStart = month ? addDays(startOfWeek(today), -28) : startOfWeek(today);
  const days = Array.from({ length: month ? 35 : 7 }, (_, i) => addDays(gridStart, i));
  const from = month ? addDays(today, -29) : startOfWeek(today);
  const { rate, checks } = completionRate(habits, logIndex, from, today);
  const current = streak(habits, logIndex, today);
  const best = bestStreak(habits, logIndex, today);

  /** Hábito e dia da semana com mais falhas nos últimos 60 dias. */
  const insight = useMemo(() => {
    let worst: { habit: string; wd: Weekday; misses: number; rate: number } | null = null;
    for (const h of habits) {
      const misses = new Map<Weekday, { due: number; miss: number }>();
      for (let i = 1; i <= 60; i++) {
        const d = addDays(today, -i);
        if (!habitDueOn(h, logIndex, d)) continue;
        const wd = weekdayOf(d);
        const m = misses.get(wd) ?? { due: 0, miss: 0 };
        m.due++;
        if (!isDone(logIndex, h.id, d)) m.miss++;
        misses.set(wd, m);
      }
      for (const [wd, m] of misses) {
        if (m.due < 3) continue;
        const r = m.miss / m.due;
        if (r >= 0.5 && (!worst || r > worst.rate)) worst = { habit: h.title, wd, misses: m.miss, rate: r };
      }
    }
    return worst;
  }, [habits, logIndex, today]);

  if (!habits.length) {
    return (
      <Screen>
        <Header title="Progresso" />
        <Empty title="Seu progresso aparece aqui" body="Crie um hábito e marque o +1 — a sequência e o calendário começam no primeiro dia." />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header
        title="Progresso"
        right={
          <View style={styles.segment} accessibilityRole="tablist">
            {(['Semana', 'Mês'] as const).map((p) => (
              <Pressable
                key={p}
                onPress={() => setPeriod(p)}
                accessibilityRole="tab"
                accessibilityState={{ selected: p === period }}
                style={[styles.segItem, p === period && styles.segOn]}
              >
                <Text style={[styles.segText, p === period && { fontFamily: fonts.semibold, color: colors.ink }]}>{p}</Text>
              </Pressable>
            ))}
          </View>
        }
      />

      <View style={styles.stats}>
        <View style={[styles.stat, { backgroundColor: colors.ink, borderColor: colors.ink }]}>
          <Text style={[styles.statValue, { color: colors.lime }]}>{current}</Text>
          <Text style={[styles.statLabel, { color: colors.mutedOnDark }]}>dias seguidos</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{Math.round(rate * 100)}%</Text>
          <Text style={styles.statLabel}>concluído</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{checks}</Text>
          <Text style={styles.statLabel}>check-ins</Text>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={type.bodyStrong}>{month ? 'Últimas 5 semanas' : 'Esta semana'}</Text>
          <Text style={type.small}>melhor sequência: {best}</Text>
        </View>
        <View style={styles.heat}>
          {WEEK_LABELS.map((w, i) => (
            <Text key={`w${i}`} style={styles.weekLabel}>
              {w}
            </Text>
          ))}
          {days.map((d) => {
            const s = dayStatus(habits, logIndex, d);
            const lvl = d > today ? 0 : heatLevel(s);
            return (
              <View
                key={d}
                accessibilityLabel={d > today ? 'Dia futuro' : s.complete ? 'Dia completo' : s.done ? 'Dia parcial' : 'Nenhum hábito'}
                style={[styles.cell, { backgroundColor: HEAT[lvl], opacity: d > today ? 0.4 : 1 }, d === today && styles.today]}
              />
            );
          })}
        </View>
        <View style={styles.legend}>
          <Text style={type.small}>menos</Text>
          {HEAT.map((c) => (
            <View key={c} style={[styles.legendBox, { backgroundColor: c }]} />
          ))}
          <Text style={type.small}>dia completo</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={type.bodyStrong}>Por hábito</Text>
        {habits.map((h) => {
          const r = habitRate(h, logIndex, from, today);
          return (
            <View key={h.id} style={{ gap: 6 }}>
              <View style={styles.rowBetween}>
                <Text style={[type.body, { flex: 1 }]}>{h.title}</Text>
                <Text style={type.bodyStrong}>{Math.round(r * 100)}%</Text>
              </View>
              <ProgressBar value={r} height={8} />
            </View>
          );
        })}
      </View>

      {insight ? (
        isPro ? (
          <View style={[styles.card, { backgroundColor: colors.indigoSoft, borderColor: colors.indigoSoft }]}>
            <Text style={[type.label, { color: colors.indigoStrong }]}>Insight</Text>
            <Text style={type.bodyStrong}>
              Você falhou em “{insight.habit}” {insight.misses} vezes às {weekdayName(insight.wd).toLowerCase()}s nos últimos 2 meses. Que tal mudar o
              horário ou o dia?
            </Text>
          </View>
        ) : (
          <Link href={{ pathname: '/pro', params: { reason: 'insights' } }} asChild>
            <Pressable style={[styles.card, { backgroundColor: colors.indigoSoft, borderColor: colors.indigoSoft }]} accessibilityRole="link">
              <Text style={[type.label, { color: colors.indigoStrong }]}>Insight do Pro</Text>
              <Text style={type.bodyStrong}>Encontramos um padrão nas suas falhas em “{insight.habit}”. Veja qual dia está atrapalhando.</Text>
              <Text style={{ fontFamily: fonts.semibold, color: colors.indigoStrong }}>Desbloquear insights</Text>
            </Pressable>
          </Link>
        )
      ) : null}

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label={`${habits.length} hábitos ativos`} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', backgroundColor: colors.line, borderRadius: 12, padding: 3 },
  segItem: { minHeight: 38, paddingHorizontal: 14, borderRadius: 10, justifyContent: 'center' },
  segOn: { backgroundColor: colors.surface },
  segText: { fontFamily: fonts.medium, fontSize: 14, color: colors.mutedStrong },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 14, gap: 4 },
  statValue: { fontFamily: fonts.display, fontSize: 28, color: colors.ink },
  statLabel: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 22, padding: 16, gap: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  heat: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  weekLabel: { width: '12.4%', textAlign: 'center', fontFamily: fonts.semibold, fontSize: 11, color: colors.muted },
  cell: { width: '12.4%', aspectRatio: 1, borderRadius: 8 },
  today: { borderWidth: 2, borderColor: colors.indigo },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'flex-end' },
  legendBox: { width: 14, height: 14, borderRadius: 4 },
});
