import { Link, router } from 'expo-router';
import { useMemo } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Ring } from '@/components/ring';
import { Card, Empty, Header, SectionLabel, Screen, tap } from '@/components/ui';
import { JOURNEY_CATALOG } from '@/data/challenges';
import { addDays, diffDays, formatLong, formatShort } from '@/lib/dates';
import { chapterRangeLabel, readingOffsetFor } from '@/lib/planner';
import { describeSchedule } from '@/lib/schedule';
import { dayStatus, habitDueOn, isDone, streak, weekCount } from '@/lib/stats';
import { useApp } from '@/state/app';
import { colors, fonts, type } from '@/theme';
import type { Habit, Task } from '@/types';

export default function Hoje() {
  const app = useApp();
  const { today, habits, logIndex, goals, coupleGoals, runs, tasks, coupleTasks, couple, user, partnerName } = app;

  const dueHabits = useMemo(() => habits.filter((h) => habitDueOn(h, logIndex, today)), [habits, logIndex, today]);
  const status = dayStatus(habits, logIndex, today);
  const currentStreak = streak(habits, logIndex, today);
  const left = status.due - status.done;
  const allGoals = [...goals, ...coupleGoals];

  const activeRuns = runs.filter((r) => r.status === 'active' && r.startDate <= today);
  const todayTasks = [
    ...tasks.filter((t) => t.date === today || (t.date < today && !t.done)).map((t) => ({ t, shared: false })),
    ...coupleTasks.filter((t) => t.date === today || (t.date < today && !t.done)).map((t) => ({ t, shared: true })),
  ].sort((a, b) => Number(a.t.done) - Number(b.t.done) || (a.t.time ?? '99').localeCompare(b.t.time ?? '99'));

  const nudge =
    couple?.nudge && couple.nudge.from !== user?.uid && couple.nudge.at.slice(0, 10) >= addDays(today, -1) ? couple.nudge : null;

  const metaLine = (h: Habit): string => {
    const goal = allGoals.find((g) => g.id === h.goalId);
    if (goal?.reading) {
      const n = goal.reading.perDay[today];
      if (n) return `Hoje: ${chapterRangeLabel((goal.reading.startChapter ?? 0) + readingOffsetFor(goal.reading, today), n)}`;
    }
    if (h.schedule.type === 'weekly') return `${weekCount(logIndex, h.id, today)}/${h.schedule.timesPerWeek} nesta semana${goal ? ` · ${goal.title}` : ''}`;
    return `${describeSchedule(h.schedule)}${goal ? ` · ${goal.title}` : ''}`;
  };

  const habitMenu = (h: Habit) => {
    const actions = ['Arquivar hábito', 'Cancelar'];
    const run = (i: number) => {
      if (i !== 0) return;
      Alert.alert('Arquivar hábito?', `“${h.title}” sai da tela Hoje. O histórico continua no Progresso.`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Arquivar', style: 'destructive', onPress: () => void app.archiveHabit(h.id) },
      ]);
    };
    if (Platform.OS === 'ios') ActionSheetIOS.showActionSheetWithOptions({ options: actions, destructiveButtonIndex: 0, cancelButtonIndex: 1, title: h.title }, run);
    else run(0);
  };

  const onCheck = (h: Habit) => {
    const willComplete = !isDone(logIndex, h.id, today) && left === 1;
    tap(willComplete ? 'success' : 'medium');
    void app.toggleCheckIn(h);
  };

  const taskMenu = (t: Task, shared: boolean) =>
    Alert.alert(t.title, undefined, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Apagar tarefa', style: 'destructive', onPress: () => void app.deleteTask(t, shared) },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <Screen bottomInset={110}>
        <Header
          kicker={formatLong(today)}
          title="Hoje"
          right={
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Link href="/progresso" asChild>
                <Pressable style={styles.streak} accessibilityRole="link" accessibilityLabel={`Sequência de ${currentStreak} dias`}>
                  <Icon name="flame" size={18} color={colors.coral} />
                  <Text style={styles.streakText}>{currentStreak}</Text>
                </Pressable>
              </Link>
              <Link href="/perfil" asChild>
                <Pressable style={styles.avatar} accessibilityRole="link" accessibilityLabel="Perfil e ajustes">
                  <Icon name="user" size={20} />
                </Pressable>
              </Link>
            </View>
          }
        />

        {nudge ? (
          <Card tint={colors.partnerSoft}>
            <Text style={[type.bodyStrong, { color: colors.coralInk }]}>{partnerName} mandou um incentivo para você hoje. Bora fechar o dia!</Text>
          </Card>
        ) : null}

        <Card dark style={styles.summary}>
          <Ring done={status.done} total={status.due} />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.summaryTitle}>
              {status.due === 0 ? 'Nada para hoje' : status.complete ? 'Dia completo!' : left === 1 ? 'Falta só mais um' : `Faltam ${left} hábitos`}
            </Text>
            <Text style={styles.summarySub}>
              {status.due === 0
                ? 'Toque no + para criar seu primeiro hábito.'
                : status.complete
                  ? `Sequência garantida: ${currentStreak} ${currentStreak === 1 ? 'dia' : 'dias'}.`
                  : `Complete para manter a sequência de ${currentStreak} ${currentStreak === 1 ? 'dia' : 'dias'}.`}
            </Text>
            {status.complete ? (
              <Link href="/compartilhar" asChild>
                <Pressable style={styles.shareBtn} accessibilityRole="button">
                  <Text style={styles.shareText}>Compartilhar o dia</Text>
                </Pressable>
              </Link>
            ) : null}
          </View>
        </Card>

        <View style={{ gap: 10 }}>
          <SectionLabel>Hábitos</SectionLabel>
          {dueHabits.length === 0 ? (
            <Card>
              <Empty
                title="Comece com um hábito"
                body="Diga ao assistente o que você quer construir — ele monta o hábito e o lembrete."
              />
            </Card>
          ) : (
            dueHabits.map((h) => {
              const done = isDone(logIndex, h.id, today);
              return (
                <Pressable key={h.id} onLongPress={() => habitMenu(h)} style={styles.habit} accessibilityHint="Toque e segure para mais opções">
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={type.bodyStrong}>{h.title}</Text>
                    <Text style={type.small}>{metaLine(h)}</Text>
                  </View>
                  <Pressable
                    onPress={() => onCheck(h)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: done }}
                    accessibilityLabel={done ? `Desmarcar ${h.title}` : `Marcar ${h.title}`}
                    style={[styles.check, done ? styles.checkOn : styles.checkOff]}
                  >
                    {done ? <Icon name="check" size={24} strokeWidth={2.6} /> : <Text style={styles.plusOne}>+1</Text>}
                  </Pressable>
                </Pressable>
              );
            })
          )}
        </View>

        {activeRuns.map((r) => {
          const j = JOURNEY_CATALOG.find((x) => x.id === r.challengeId);
          if (!j) return null;
          const day = Math.min(j.durationDays, diffDays(r.startDate, today) + 1);
          const dayTpl = j.days[day - 1];
          return (
            <Link key={r.id} href={{ pathname: '/desafio/[id]', params: { id: j.id, run: r.id } }} asChild>
              <Pressable style={styles.challenge} accessibilityRole="link">
                <View style={styles.challengeBadge}>
                  <Text style={styles.challengeBadgeText}>
                    {day}/{j.durationDays}
                  </Text>
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={styles.challengeKicker}>Desafio · {j.title}</Text>
                  <Text style={type.bodyStrong} numberOfLines={2}>
                    {dayTpl?.title ?? j.tagline}
                  </Text>
                </View>
                <Icon name="chevron-right" size={20} />
              </Pressable>
            </Link>
          );
        })}

        <View style={{ gap: 10 }}>
          <SectionLabel right={<Text style={type.small}>ex.: “médico 15:30”</Text>}>Tarefas</SectionLabel>
          <View style={styles.tasks}>
            {todayTasks.map(({ t, shared }) => (
              <Pressable
                key={`${shared ? 'c' : 'u'}-${t.id}`}
                onPress={() => {
                  tap();
                  void app.toggleTask(t, shared);
                }}
                onLongPress={() => taskMenu(t, shared)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: t.done }}
                style={styles.taskRow}
              >
                <View style={[styles.box, t.done && styles.boxOn]}>{t.done ? <Icon name="check" size={16} color={colors.lime} strokeWidth={3} /> : null}</View>
                <Text style={[styles.taskTitle, t.done && styles.taskDone]} numberOfLines={2}>
                  {t.title}
                  {t.date < today ? <Text style={styles.late}>{`  · ${formatShort(t.date)}`}</Text> : null}
                </Text>
                {t.time ? (
                  <View style={styles.time}>
                    <Icon name="alarm" size={14} color={colors.indigo} strokeWidth={2.2} />
                    <Text style={styles.timeText}>{t.time}</Text>
                  </View>
                ) : null}
                {shared ? (
                  <View style={styles.partnerDot} accessibilityLabel={`Compartilhada com ${partnerName}`}>
                    <Text style={styles.partnerDotText}>{(partnerName ?? 'P').charAt(0)}</Text>
                  </View>
                ) : null}
              </Pressable>
            ))}
            <Pressable onPress={() => router.push({ pathname: '/assistente', params: { mode: 'task' } })} style={styles.newTask} accessibilityRole="button">
              <Icon name="plus" size={20} color={colors.mutedStrong} />
              <Text style={styles.newTaskText}>Nova tarefa</Text>
            </Pressable>
          </View>
          {tasks.some((t) => t.date === addDays(today, 1)) ? (
            <Text style={type.small}>{tasks.filter((t) => t.date === addDays(today, 1)).length} tarefa(s) para amanhã.</Text>
          ) : null}
        </View>
      </Screen>

      <Pressable onPress={() => router.push('/assistente')} style={styles.fab} accessibilityRole="button" accessibilityLabel="Criar com o assistente">
        <Icon name="plus" size={26} color={colors.lime} strokeWidth={2.6} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  streak: { height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 6 },
  streakText: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 18, borderRadius: 24, padding: 20 },
  summaryTitle: { fontFamily: fonts.display, fontSize: 20, color: colors.onDark },
  summarySub: { fontFamily: fonts.body, fontSize: 14, color: colors.mutedOnDark, lineHeight: 20 },
  shareBtn: { marginTop: 4, alignSelf: 'flex-start', minHeight: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.lime, justifyContent: 'center' },
  shareText: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  habit: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 18, paddingVertical: 14, paddingLeft: 16, paddingRight: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  check: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.lime },
  checkOff: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.ink },
  plusOne: { fontFamily: fonts.display, fontSize: 18, color: colors.ink },
  challenge: { backgroundColor: colors.limeSoft, borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  challengeBadge: { width: 52, height: 48, borderRadius: 14, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  challengeBadgeText: { fontFamily: fonts.display, fontSize: 15, color: colors.lime },
  challengeKicker: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.7, textTransform: 'uppercase', color: '#3D4A12' },
  tasks: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 18 },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.lineSoft, minHeight: 52 },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.ink },
  taskTitle: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: colors.ink },
  taskDone: { color: colors.muted, textDecorationLine: 'line-through' },
  late: { color: colors.danger, fontFamily: fonts.semibold, fontSize: 13 },
  time: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  timeText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.indigo },
  partnerDot: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.partnerSoft, alignItems: 'center', justifyContent: 'center' },
  partnerDotText: { fontFamily: fonts.bold, fontSize: 12, color: colors.coralInk },
  newTask: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 14, minHeight: 48 },
  newTaskText: { fontFamily: fonts.body, fontSize: 15, color: colors.mutedStrong },
  fab: {
    position: 'absolute', right: 20, bottom: 20, width: 60, height: 60, borderRadius: 20, backgroundColor: colors.ink,
    alignItems: 'center', justifyContent: 'center', shadowColor: colors.ink, shadowOpacity: 0.28, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 6,
  },
});
