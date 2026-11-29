import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Pill, ProgressBar } from '@/components/ui';
import { diffDays, formatShort } from '@/lib/dates';
import { goalPace, type PaceStatus } from '@/lib/planner';
import { colors, fonts, type } from '@/theme';
import type { DateKey, Goal, Habit } from '@/types';

export const PACE_STYLE: Record<PaceStatus, { bg: string; fg: string }> = {
  ahead: { bg: colors.indigoSoft, fg: colors.indigoStrong },
  on: { bg: colors.limeSoft, fg: colors.limeInk },
  behind: { bg: colors.coralSoft, fg: colors.coralInk },
  done: { bg: colors.ink, fg: colors.lime },
};

export function formatAmount(n: number, unit: string): string {
  const v = Number.isInteger(n) ? n.toLocaleString('pt-BR') : n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  if (unit === 'R$') return `R$ ${v}`;
  return `${v} ${unit}`;
}

export function GoalCard({ goal, habits, today, partnerName }: { goal: Goal; habits: Habit[]; today: DateKey; partnerName?: string | null }) {
  const pace = goalPace(goal, today);
  const p = PACE_STYLE[pace.status];
  const days = diffDays(today, goal.endDate);
  const linked = habits.filter((h) => h.goalId === goal.id);
  return (
    <Link href={{ pathname: '/meta/[id]', params: { id: goal.id, couple: goal.coupleId ?? '' } }} asChild>
      <Pressable style={styles.card} accessibilityRole="link">
        <View style={styles.top}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={type.h3}>{goal.title}</Text>
            <Text style={type.small}>
              Até {formatShort(goal.endDate, today)} · {days >= 0 ? `${days} dias` : 'prazo encerrado'}
              {goal.coupleId && partnerName ? ` · com ${partnerName}` : ''}
            </Text>
          </View>
          <Pill label={pace.label} bg={p.bg} fg={p.fg} />
        </View>
        <View style={{ gap: 8 }}>
          <View style={styles.values}>
            <Text style={type.number}>{formatAmount(goal.current, goal.unit)}</Text>
            <Text style={type.small}>de {formatAmount(goal.target, goal.unit)}</Text>
          </View>
          <ProgressBar value={goal.current / goal.target} />
        </View>
        {linked.length ? (
          <View style={styles.tags}>
            {linked.map((h) => (
              <View key={h.id} style={styles.tag}>
                <Text style={styles.tagText}>{h.title}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 22, padding: 18, gap: 14 },
  top: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  values: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { minHeight: 30, paddingHorizontal: 10, borderRadius: 10, backgroundColor: colors.bg, justifyContent: 'center' },
  tagText: { fontFamily: fonts.medium, fontSize: 13, color: colors.ink },
});
