import { router, useLocalSearchParams } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { formatAmount, PACE_STYLE } from '@/components/goal-card';
import { Icon } from '@/components/icon';
import { Button, Card, IconButton, Pill, ProgressBar, Screen, SectionLabel } from '@/components/ui';
import { diffDays, formatShort } from '@/lib/dates';
import { chapterRangeLabel, goalPace, readingOffsetFor, rebalanceReading } from '@/lib/planner';
import { describeSchedule } from '@/lib/schedule';
import { useApp } from '@/state/app';
import { colors, fonts, type } from '@/theme';

export default function MetaDetalhe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { goals, coupleGoals, habits, today, updateGoal, archiveGoal, couple, partnerUid, user } = useApp();
  const goal = [...goals, ...coupleGoals].find((g) => g.id === id);

  if (!goal) {
    return (
      <Screen>
        <IconButton label="Voltar" onPress={() => router.back()}>
          <Icon name="chevron-left" />
        </IconButton>
        <Text style={type.body}>Meta não encontrada.</Text>
      </Screen>
    );
  }

  const pace = goalPace(goal, today);
  const p = PACE_STYLE[pace.status];
  const linked = habits.filter((h) => h.goalId === goal.id);
  const daysLeft = Math.max(0, diffDays(today, goal.endDate));
  const remaining = Math.max(0, goal.target - goal.current);
  const todayChapters = goal.reading?.perDay[today];

  const rebalance = () => {
    if (!goal.reading) return;
    const next = rebalanceReading(goal.reading, goal.current, today);
    const future = Object.entries(next.perDay).filter(([d]) => d >= today);
    const per = future.length ? Math.ceil(remaining / future.length) : remaining;
    Alert.alert('Redistribuir leitura?', `Os ${remaining} capítulos que faltam ficam em ${future.length} dias, até ${per} por dia, sem mudar o prazo.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Redistribuir', onPress: () => void updateGoal(goal, { reading: next }) },
    ]);
  };

  const archive = () =>
    Alert.alert('Arquivar meta?', 'Os hábitos ligados também saem da tela Hoje. O histórico fica no Progresso.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Arquivar',
        style: 'destructive',
        onPress: async () => {
          await archiveGoal(goal);
          router.back();
        },
      },
    ]);

  return (
    <Screen>
      <IconButton label="Voltar" onPress={() => router.back()}>
        <Icon name="chevron-left" />
      </IconButton>

      <View style={{ gap: 8 }}>
        <Pill label={pace.label} bg={p.bg} fg={p.fg} />
        <Text style={type.title}>{goal.title}</Text>
        <Text style={type.small}>
          {formatShort(goal.startDate, today)} a {formatShort(goal.endDate, today)} · {daysLeft} dias restantes
        </Text>
      </View>

      <Card dark style={{ gap: 14 }}>
        <View style={styles.values}>
          <Text style={styles.big}>{formatAmount(goal.current, goal.unit)}</Text>
          <Text style={styles.of}>de {formatAmount(goal.target, goal.unit)}</Text>
        </View>
        <ProgressBar value={goal.current / goal.target} color={colors.lime} track={colors.inkLine} />
        {goal.reading && todayChapters ? (
          <Text style={styles.darkLine}>Leitura de hoje: {chapterRangeLabel((goal.reading.startChapter ?? 0) + readingOffsetFor(goal.reading, today), todayChapters)}</Text>
        ) : null}
        {!goal.reading && remaining > 0 && daysLeft > 0 ? (
          <Text style={styles.darkLine}>
            Faltam {formatAmount(remaining, goal.unit)}: cerca de {Math.max(1, Math.round((remaining / daysLeft) * 7 * 10) / 10)} por semana até o prazo.
          </Text>
        ) : null}
      </Card>

      {goal.coupleId && couple ? (
        <Card>
          <SectionLabel>Quem somou</SectionLabel>
          {[user?.uid, partnerUid].filter(Boolean).map((uid) => (
            <View key={uid} style={styles.row}>
              <Text style={type.body}>{uid === user?.uid ? 'Você' : (couple.names[uid as string] ?? 'Parceiro')}</Text>
              <Text style={type.bodyStrong}>{formatAmount(goal.contributions?.[uid as string] ?? 0, goal.unit)}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      <View style={{ gap: 10 }}>
        <SectionLabel>Hábitos desta meta</SectionLabel>
        {linked.length ? (
          linked.map((h) => (
            <Card key={h.id} style={styles.row}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={type.bodyStrong}>{h.title}</Text>
                <Text style={type.small}>
                  {describeSchedule(h.schedule)}
                  {h.reminderTime ? ` · lembrete ${h.reminderTime}` : ''}
                </Text>
              </View>
            </Card>
          ))
        ) : (
          <Text style={type.small}>Nenhum hábito ligado.</Text>
        )}
      </View>

      {goal.reading && pace.status === 'behind' ? <Button label="Redistribuir o que faltou" variant="dark" onPress={rebalance} /> : null}
      <Button label="Arquivar meta" variant="outline" onPress={archive} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  values: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  big: { fontFamily: fonts.display, fontSize: 32, color: colors.onDark },
  of: { fontFamily: fonts.body, fontSize: 14, color: colors.mutedOnDark },
  darkLine: { fontFamily: fonts.medium, fontSize: 14, color: colors.mutedOnDark, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});
