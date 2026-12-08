import { Link, router } from 'expo-router';
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Card, Empty, Header, Screen, tap } from '@/components/ui';
import { VoiceFab } from '@/components/voice-fab';
import { JOURNEY_CATALOG } from '@/data/challenges';
import { clockOf, groupAgenda, nowIndex, type AgendaEntry, type AgendaKind } from '@/lib/agenda';
import { addDays, diffDays, formatLong, formatShort, isTime, startOfWeek, weekdayOf, weekdayShort } from '@/lib/dates';
import { chapterRangeLabel, readingOffsetFor } from '@/lib/planner';
import { describeSchedule } from '@/lib/schedule';
import { dayStatus, habitDueOn, isDone, streak, weekCount } from '@/lib/stats';
import { useApp } from '@/state/app';
import { colors, fonts, type } from '@/theme';
import type { ChallengeRun, Habit, Journey, Task } from '@/types';

type Item =
  | { type: 'habit'; habit: Habit }
  | { type: 'task'; task: Task; shared: boolean }
  | { type: 'challenge'; run: ChallengeRun; journey: Journey; day: number; title: string };

/** Cor e ícone de cada tipo: limão = hábito, coral = desafio, índigo = tarefa. `bar` é a cor sobre fundo escuro. */
const KINDS: { kind: AgendaKind; label: string; icon: IconName; dot: string; bar: string; bg: string; fg: string }[] = [
  { kind: 'habit', label: 'Hábito', icon: 'repeat', dot: colors.lime, bar: colors.lime, bg: colors.limeSoft, fg: colors.limeInk },
  { kind: 'challenge', label: 'Desafio', icon: 'bolt', dot: colors.coral, bar: colors.coral, bg: colors.coralSoft, fg: colors.coralInk },
  { kind: 'task', label: 'Tarefa', icon: 'list', dot: colors.indigo, bar: colors.indigoLight, bg: colors.indigoSoft, fg: colors.indigoStrong },
];
const KIND = Object.fromEntries(KINDS.map((k) => [k.kind, k])) as Record<AgendaKind, (typeof KINDS)[number]>;
const PLURAL: Record<AgendaKind, string> = { habit: 'Hábitos', challenge: 'Desafios', task: 'Tarefas' };

/** Hora atual (HH:mm), atualizada a cada minuto. */
function useClock(): string {
  const [now, setNow] = useState(() => clockOf(new Date()));
  useEffect(() => {
    const id = setInterval(() => setNow(clockOf(new Date())), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function Hoje() {
  const app = useApp();
  const { today, habits, logIndex, goals, coupleGoals, runs, tasks, coupleTasks, couple, user, partnerName } = app;
  const [hidden, setHidden] = useState<Set<AgendaKind>>(() => new Set());
  const now = useClock();

  const status = dayStatus(habits, logIndex, today);
  const currentStreak = streak(habits, logIndex, today);
  const left = status.due - status.done;
  const allGoals = [...goals, ...coupleGoals];

  const entries = useMemo<AgendaEntry<Item>[]>(() => {
    const list: AgendaEntry<Item>[] = [];
    for (const h of habits) {
      if (!habitDueOn(h, logIndex, today)) continue;
      list.push({ kind: 'habit', key: `h-${h.id}`, time: isTime(h.reminderTime) ? h.reminderTime : null, done: isDone(logIndex, h.id, today), data: { type: 'habit', habit: h } });
    }
    for (const r of runs) {
      if (r.status !== 'active' || r.startDate > today) continue;
      const j = JOURNEY_CATALOG.find((x) => x.id === r.challengeId);
      if (!j) continue;
      const day = Math.min(j.durationDays, diffDays(r.startDate, today) + 1);
      const title = j.days[day - 1]?.title ?? j.tagline;
      list.push({ kind: 'challenge', key: `r-${r.id}`, time: null, done: r.completedDays.includes(day), data: { type: 'challenge', run: r, journey: j, day, title } });
    }
    const addTasks = (src: Task[], shared: boolean) => {
      for (const t of src) {
        if (t.date !== today && (t.date > today || t.done)) continue;
        list.push({ kind: 'task', key: `${shared ? 'c' : 'u'}-${t.id}`, time: isTime(t.time) ? t.time : null, late: t.date < today, done: t.done, data: { type: 'task', task: t, shared } });
      }
    };
    addTasks(tasks, false);
    addTasks(coupleTasks, true);
    return list;
  }, [habits, logIndex, runs, tasks, coupleTasks, today]);

  const sections = useMemo(() => groupAgenda(entries, hidden), [entries, hidden]);
  const doneCount = entries.filter((e) => e.done).length;
  const segments = [...entries].sort((a, b) => KINDS.findIndex((k) => k.kind === a.kind) - KINDS.findIndex((k) => k.kind === b.kind));

  const week = useMemo(() => {
    const monday = startOfWeek(today);
    return Array.from({ length: 7 }, (_, i) => {
      const key = addDays(monday, i);
      const s = key <= today ? dayStatus(habits, logIndex, key) : null;
      const dot = !s || s.due === 0 ? 'transparent' : s.complete ? colors.lime : s.done > 0 ? colors.partner : key === today ? colors.lineStrong : colors.line;
      return { key, letter: weekdayShort(weekdayOf(key)).charAt(0).toUpperCase(), n: Number(key.slice(8)), dot };
    });
  }, [today, habits, logIndex]);

  const nudge =
    couple?.nudge && couple.nudge.from !== user?.uid && couple.nudge.at.slice(0, 10) >= addDays(today, -1) ? couple.nudge : null;
  const tomorrowCount = tasks.filter((t) => t.date === addDays(today, 1)).length;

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

  const onTask = (t: Task, shared: boolean) => {
    tap();
    void app.toggleTask(t, shared);
  };

  const taskMenu = (t: Task, shared: boolean) =>
    Alert.alert(t.title, undefined, [
      { text: 'Editar', onPress: () => router.push({ pathname: '/tarefa/[id]', params: { id: t.id, shared: shared ? '1' : '0' } }) },
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Apagar tarefa', style: 'destructive', onPress: () => void app.deleteTask(t, shared) },
    ]);

  const toggleKind = (k: AgendaKind) => {
    tap();
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  };

  const renderEntry = (e: AgendaEntry<Item>) => {
    const k = KIND[e.kind];
    const it = e.data;
    let body: ReactNode;
    let control: ReactNode = null;
    let onLongPress: (() => void) | undefined;
    let cardStyle = null;

    if (it.type === 'habit') {
      const h = it.habit;
      body = (
        <>
          <Text style={[styles.itemTitle, e.done && styles.doneText]}>{h.title}</Text>
          <Text style={type.small}>{metaLine(h)}</Text>
        </>
      );
      onLongPress = () => habitMenu(h);
      control = (
        <Pressable
          onPress={() => onCheck(h)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: e.done }}
          accessibilityLabel={e.done ? `Desmarcar ${h.title}` : `Marcar ${h.title}`}
          hitSlop={6}
          style={[styles.square, e.done && styles.squareOn]}
        >
          {e.done ? <Icon name="check" size={22} strokeWidth={2.6} /> : <Text style={styles.plusOne}>+1</Text>}
        </Pressable>
      );
    } else if (it.type === 'task') {
      const { task: t, shared } = it;
      const late = !!e.late;
      body = (
        <>
          <Text style={[styles.itemTitle, e.done && styles.doneText]} numberOfLines={2}>
            {t.title}
          </Text>
          {late ? <Text style={[type.small, styles.lateText]}>Era para {formatShort(t.date, today)}</Text> : null}
        </>
      );
      onLongPress = () => taskMenu(t, shared);
      control = (
        <>
          {shared ? (
            <View style={styles.partnerDot} accessibilityLabel={`Compartilhada com ${partnerName}`}>
              <Text style={styles.partnerDotText}>{(partnerName ?? 'P').charAt(0)}</Text>
            </View>
          ) : null}
          <Pressable
            onPress={() => onTask(t, shared)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: e.done }}
            accessibilityLabel={e.done ? `Desmarcar ${t.title}` : `Concluir ${t.title}`}
            hitSlop={10}
            style={[styles.circle, late && { borderColor: colors.danger }, e.done && { backgroundColor: late ? colors.danger : colors.indigo }]}
          >
            {e.done ? <Icon name="check" size={15} color={colors.surface} strokeWidth={3} /> : null}
          </Pressable>
        </>
      );
      if (late) cardStyle = styles.lateCard;
    } else {
      body = (
        <>
          <Text style={[styles.itemTitle, e.done && styles.doneText]} numberOfLines={2}>
            {it.title}
          </Text>
          <Text style={type.small}>
            {it.journey.title} · dia {it.day}/{it.journey.durationDays}
          </Text>
        </>
      );
      control = e.done ? (
        <View style={[styles.square, styles.squareOn]}>
          <Icon name="check" size={22} strokeWidth={2.6} />
        </View>
      ) : (
        <Icon name="chevron-right" size={20} color={colors.coralInk} />
      );
      cardStyle = styles.challengeCard;
    }

    const card = (
      <View style={[styles.card, { borderLeftColor: e.late ? colors.danger : k.dot }, cardStyle, e.done && it.type === 'habit' && styles.habitDone]}>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={[styles.tag, { backgroundColor: e.late ? colors.surface : k.bg }]}>
            <Icon name={k.icon} size={12} color={e.late ? colors.danger : k.fg} strokeWidth={2.4} />
            <Text style={[styles.tagText, { color: e.late ? colors.danger : k.fg }]}>{k.label}</Text>
          </View>
          {body}
        </View>
        {control}
      </View>
    );

    return (
      <View key={e.key} style={styles.item}>
        <Text style={styles.time}>{e.time ?? ''}</Text>
        <View style={styles.rail}>
          <View style={styles.railLine} />
          <View style={[styles.railDot, { backgroundColor: e.late ? colors.danger : k.dot }]} />
        </View>
        <View style={{ flex: 1 }}>
          {it.type === 'challenge' ? (
            <Link href={{ pathname: '/desafio/[id]', params: { id: it.journey.id, run: it.run.id } }} asChild>
              <Pressable accessibilityRole="link" accessibilityLabel={`Desafio ${it.journey.title}, dia ${it.day}: ${it.title}`}>
                {card}
              </Pressable>
            </Link>
          ) : (
            <Pressable onLongPress={onLongPress} accessibilityHint={it.type === 'task' ? 'Toque e segure para editar ou apagar' : 'Toque e segure para mais opções'}>
              {card}
            </Pressable>
          )}
        </View>
      </View>
    );
  };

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

        <Link href="/progresso" asChild>
          <Pressable style={styles.week} accessibilityRole="link" accessibilityLabel="Ver progresso da semana">
            {week.map((d) => {
              const isToday = d.key === today;
              return (
                <View key={d.key} style={[styles.day, isToday && styles.dayToday]}>
                  <Text style={[styles.dayLetter, isToday && { color: colors.mutedOnDark }]}>{d.letter}</Text>
                  <Text style={[styles.dayNum, isToday && { color: colors.onDark }]}>{d.n}</Text>
                  <View style={[styles.dayDot, { backgroundColor: d.dot }]} />
                </View>
              );
            })}
          </Pressable>
        </Link>

        {nudge ? (
          <Card tint={colors.partnerSoft}>
            <Text style={[type.bodyStrong, { color: colors.coralInk }]}>{partnerName} mandou um incentivo para você hoje. Bora fechar o dia!</Text>
          </Card>
        ) : null}

        {entries.length === 0 ? (
          <Card>
            <Empty
              title="Seu dia está livre"
              body="Toque no microfone e diga o que quer construir ou fazer hoje — o assistente monta o hábito, a tarefa e o lembrete."
            />
          </Card>
        ) : (
          <View style={styles.progress}>
            <View style={styles.progressHead}>
              <Text style={styles.progressTitle}>
                {doneCount === entries.length ? 'Dia completo!' : `${doneCount} de ${entries.length} feitos`}
              </Text>
              {status.due > 0 ? (
                <Text style={styles.progressSub}>
                  {status.complete ? `Sequência garantida: ${currentStreak} ${currentStreak === 1 ? 'dia' : 'dias'}` : `${left} ${left === 1 ? 'hábito' : 'hábitos'} pela sequência`}
                </Text>
              ) : null}
            </View>
            <View style={styles.segments} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {segments.map((e) => (
                <View key={e.key} style={[styles.segment, { backgroundColor: e.done ? KIND[e.kind].bar : colors.inkLine }]} />
              ))}
            </View>
            <View style={styles.filters}>
              {KINDS.map(({ kind, icon, bar }) => {
                const all = entries.filter((e) => e.kind === kind);
                if (!all.length) return null;
                const off = hidden.has(kind);
                const done = all.filter((e) => e.done).length;
                return (
                  <Pressable
                    key={kind}
                    onPress={() => toggleKind(kind)}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: !off }}
                    accessibilityLabel={`Mostrar ${PLURAL[kind].toLowerCase()}`}
                    style={[styles.filter, off && { opacity: 0.45 }]}
                  >
                    <View style={styles.filterHead}>
                      <Icon name={icon} size={13} color={bar} strokeWidth={2.4} />
                      <Text style={styles.filterLabel}>{PLURAL[kind]}</Text>
                    </View>
                    <Text style={styles.filterNum}>
                      {done}
                      <Text style={styles.filterTotal}>/{all.length}</Text>
                    </Text>
                    <View style={styles.miniBar}>
                      <View style={{ width: `${(done / all.length) * 100}%`, height: '100%', borderRadius: 3, backgroundColor: bar }} />
                    </View>
                  </Pressable>
                );
              })}
            </View>
            {status.complete ? (
              <Link href="/compartilhar" asChild>
                <Pressable style={styles.shareBtn} accessibilityRole="button">
                  <Text style={styles.shareText}>Compartilhar o dia</Text>
                </Pressable>
              </Link>
            ) : null}
          </View>
        )}

        {sections.map((s) => {
          const nowAt = nowIndex(s, now);
          const late = s.key === 'late';
          return (
            <View key={s.key}>
              <View style={styles.periodHead}>
                <Text style={[type.label, { fontSize: 12 }, late && { color: colors.danger }]} accessibilityRole="header">
                  {s.title}
                </Text>
              </View>
              {s.items.map((e, i) => (
                <Fragment key={e.key}>
                  {i === nowAt ? <NowLine now={now} /> : null}
                  {renderEntry(e)}
                </Fragment>
              ))}
              {nowAt === s.items.length ? <NowLine now={now} /> : null}
            </View>
          );
        })}

        <View style={{ gap: 8 }}>
          <Pressable onPress={() => router.push({ pathname: '/assistente', params: { mode: 'task' } })} style={styles.newTask} accessibilityRole="button">
            <Icon name="plus" size={20} color={colors.mutedStrong} />
            <Text style={styles.newTaskText}>Nova tarefa</Text>
            <Text style={[type.small, { marginLeft: 'auto' }]}>ex.: “médico 15:30”</Text>
          </Pressable>
          {tomorrowCount ? (
            <Text style={type.small}>
              {tomorrowCount} {tomorrowCount === 1 ? 'tarefa' : 'tarefas'} para amanhã.
            </Text>
          ) : null}
        </View>
      </Screen>

      <VoiceFab />
    </View>
  );
}

function NowLine({ now }: { now: string }) {
  return (
    <View style={styles.now} accessibilityLabel={`Agora, ${now}`}>
      <Text style={styles.nowText}>{now}</Text>
      <View style={styles.nowLine}>
        <View style={styles.nowDot} />
      </View>
    </View>
  );
}

const TIME_W = 46;
const RAIL_W = 18;

const styles = StyleSheet.create({
  streak: { height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 6 },
  streakText: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },

  week: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, alignItems: 'center', gap: 3, paddingTop: 8, paddingBottom: 9, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  dayToday: { backgroundColor: colors.ink, borderColor: colors.ink },
  dayLetter: { fontFamily: fonts.semibold, fontSize: 11, color: colors.muted },
  dayNum: { fontFamily: fonts.display, fontSize: 17, color: colors.ink },
  dayDot: { width: 6, height: 6, borderRadius: 3 },

  progress: { backgroundColor: colors.ink, borderRadius: 24, padding: 18, gap: 14 },
  progressTitle: { fontFamily: fonts.display, fontSize: 20, color: colors.onDark },
  progressSub: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedOnDark },
  progressHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  segments: { flexDirection: 'row', gap: 3, height: 10 },
  segment: { flex: 1, borderRadius: 3 },
  filters: { flexDirection: 'row', gap: 8 },
  filter: { flex: 1, backgroundColor: colors.inkSoft, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, gap: 6 },
  filterHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  filterLabel: { fontFamily: fonts.semibold, fontSize: 12, color: colors.mutedOnDark },
  filterNum: { fontFamily: fonts.display, fontSize: 20, color: colors.onDark },
  filterTotal: { fontFamily: fonts.display, fontSize: 14, color: colors.mutedOnDark },
  miniBar: { height: 6, borderRadius: 3, backgroundColor: colors.inkLine, overflow: 'hidden' },
  shareBtn: { alignSelf: 'flex-start', minHeight: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.lime, justifyContent: 'center' },
  shareText: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },

  periodHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  item: { flexDirection: 'row', alignItems: 'stretch' },
  time: { width: TIME_W, paddingTop: 16, fontFamily: fonts.displaySemi, fontSize: 14, color: colors.mutedStrong },
  rail: { width: RAIL_W, alignItems: 'center' },
  railLine: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: colors.line },
  railDot: { marginTop: 19, width: 12, height: 12, borderRadius: 6, borderWidth: 2.5, borderColor: colors.bg },
  card: { marginVertical: 4, marginLeft: 6, borderRadius: 16, borderLeftWidth: 5, paddingVertical: 11, paddingLeft: 12, paddingRight: 10, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  habitDone: { backgroundColor: colors.limeFaint },
  lateCard: { backgroundColor: colors.coralSoft, borderColor: colors.partnerSoft, borderLeftColor: colors.danger },
  challengeCard: { backgroundColor: colors.coralSoft, borderColor: colors.coralSoft, borderLeftColor: colors.coral },
  tag: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  tagText: { fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: 0.6, textTransform: 'uppercase' },
  itemTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink },
  doneText: { color: colors.muted, textDecorationLine: 'line-through' },
  lateText: { color: colors.danger, fontFamily: fonts.semibold },
  square: { width: 44, height: 44, borderRadius: 14, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  squareOn: { backgroundColor: colors.lime, borderColor: colors.lime },
  plusOne: { fontFamily: fonts.display, fontSize: 16, color: colors.ink },
  circle: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.indigo, alignItems: 'center', justifyContent: 'center' },
  partnerDot: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.partnerSoft, alignItems: 'center', justifyContent: 'center' },
  partnerDotText: { fontFamily: fonts.bold, fontSize: 12, color: colors.coralInk },

  now: { flexDirection: 'row', alignItems: 'center', marginVertical: 4 },
  nowText: { width: TIME_W, fontFamily: fonts.bold, fontSize: 12, color: colors.coral },
  nowLine: { flex: 1, height: 2, backgroundColor: colors.coral, justifyContent: 'center' },
  nowDot: { position: 'absolute', left: RAIL_W / 2 - 5, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.coral },

  newTask: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, minHeight: 52, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.lineStrong },
  newTaskText: { fontFamily: fonts.medium, fontSize: 15, color: colors.mutedStrong },
});
