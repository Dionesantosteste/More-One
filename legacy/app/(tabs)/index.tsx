/**
 * Hoje — a tela de execução. Mostra só o que precisa acontecer neste dia:
 * os hábitos agendados (com o botão de check-in) e as tarefas com data de hoje.
 */

import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Button from '../../components/Button';
import EmptyState from '../../components/EmptyState';
import HabitActionCard from '../../components/HabitActionCard';
import ProgressLine from '../../components/ProgressLine';
import TaskEditModal from '../../components/TaskEditModal';
import TaskInviteModal from '../../components/TaskInviteModal';
import { ENABLE_COUPLE_TASKS, ENABLE_JOURNEYS } from '../../constants/featureFlags';
import { borderRadius, colors, fontSize, fontWeight, spacing, typography } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { checkInHabit } from '../../services/checkIn';
import { getOpenCoupleForUser, partnerDisplayName } from '../../services/couples';
import { listGoals } from '../../services/goals';
import { listLogsForDate } from '../../services/habitLogs';
import { listHabits } from '../../services/habits';
import { getActiveJourneyRun, syncJourneyDayFromHabits } from '../../services/journeyRuns';
import { getJourney } from '../../services/journeys';
import { deleteTaskForGoal, setTaskCompletedForGoal } from '../../services/projectProgress';
import { listSystems } from '../../services/systems';
import {
  acceptTaskInvite,
  createTaskInvite,
  declineTaskInvite,
  listenPendingTaskInvites,
} from '../../services/taskInvites';
import { clearTaskReminder, DEFAULT_TASK_REMINDER_OFFSET_MIN, syncTaskReminder } from '../../services/taskReminders';
import { createTask, listTasksForDate, updateTask } from '../../services/tasks';
import type { Couple, TaskInvite } from '../../types/couple';
import type { Goal, Task } from '../../types/domain';
import type { Journey, JourneyRun } from '../../types/journey';
import { formatDay } from '../../utils/goalEngine';
import { getDayTemplate, isJourneyDayComplete } from '../../utils/journeyEngine';
import { parseTaskText } from '../../utils/parseTaskText';
import {
  TodayHabitItem,
  applyCheckInToItems,
  buildTodayItems,
  formatAmount,
  formatLongDate,
  greetingForDate,
  progressRatio,
} from '../../utils/todayUtils';

/** Dados que o convite "guardar esse momento" leva para o export. */
interface SharePrompt {
  goalId: string;
  habitTitle: string;
  logId: string;
  current: number;
  target: number;
  unit: string;
}

export default function TodayScreen() {
  const { user, account } = useAuth();

  const [items, setItems] = useState<TodayHabitItem[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Goal[]>([]);
  const [hasHabits, setHasHabits] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingHabitId, setPendingHabitId] = useState<string | null>(null);
  const [taskDraft, setTaskDraft] = useState('');
  const [addingTask, setAddingTask] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [sharePrompt, setSharePrompt] = useState<SharePrompt | null>(null);
  const [journeyRun, setJourneyRun] = useState<JourneyRun | null>(null);
  const [journey, setJourney] = useState<Journey | null>(null);
  const [activeCouple, setActiveCouple] = useState<Couple | null>(null);
  const [incomingInvite, setIncomingInvite] = useState<TaskInvite | null>(null);
  const [respondingInvite, setRespondingInvite] = useState(false);
  const [sendingInvite, setSendingInvite] = useState(false);
  // O state de `pendingHabitId` só bloqueia o toque seguinte após re-render;
  // o ref fecha a janela de dois toques no mesmo tick.
  const checkingIn = useRef(false);
  // Evita load antigo sobrescrever tarefas recém-criadas ao voltar de aba/foco.
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    const seq = ++loadSeq.current;
    const today = formatDay();

    try {
      const [goals, systems, habits, logs, todayTasks, activeRun] = await Promise.all([
        listGoals(user.uid, 'active'),
        listSystems(user.uid),
        listHabits(user.uid),
        listLogsForDate(user.uid, today),
        listTasksForDate(user.uid, today),
        ENABLE_JOURNEYS ? getActiveJourneyRun(user.uid) : Promise.resolve(null),
      ]);

      if (seq !== loadSeq.current) return;

      setHasHabits(habits.length > 0);
      setItems(buildTodayItems({ goals, systems, habits, logs }));
      setTasks(todayTasks);

      // Se os hábitos da jornada já foram marcados hoje, fecha o dia sem
      // depender de o usuário voltar na run pra apertar "Concluir dia".
      const syncedRun =
        activeRun && ENABLE_JOURNEYS
          ? (await syncJourneyDayFromHabits(user.uid, activeRun, today, logs)).run
          : activeRun;

      if (seq !== loadSeq.current) return;

      setJourneyRun(syncedRun);
      setJourney(syncedRun ? getJourney(syncedRun.journeyId) : null);

      // Projetos não têm hábito: sem um card próprio eles sumiriam da Hoje.
      const goalIdsWithHabit = new Set(habits.filter((h) => !h.archived).map((h) => h.goalId));
      setProjects(goals.filter((g) => g.type === 'project' && !goalIdsWithHabit.has(g.id)));

      if (ENABLE_COUPLE_TASKS) {
        const couple = await getOpenCoupleForUser(user.uid);
        if (seq !== loadSeq.current) return;
        setActiveCouple(couple?.status === 'active' ? couple : null);
      } else {
        setActiveCouple(null);
      }
    } catch (error) {
      if (seq !== loadSeq.current) return;
      console.error('Erro ao carregar o dia:', error);
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [user]);

  // Recarrega ao voltar da criação de meta ou do detalhe.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useEffect(() => {
    if (!ENABLE_COUPLE_TASKS || !user) {
      setIncomingInvite(null);
      return;
    }

    return listenPendingTaskInvites(user.uid, (invites) => {
      setIncomingInvite(invites[0] ?? null);
    });
  }, [user]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const handleCheckIn = async (item: TodayHabitItem) => {
    if (!user || checkingIn.current || item.doneToday) return;

    checkingIn.current = true;
    setPendingHabitId(item.habit.id);
    try {
      const result = await checkInHabit({
        uid: user.uid,
        habit: item.habit,
        goal: item.goal,
        system: item.system,
      });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

      if (result.duplicate) {
        await load();
        return;
      }

      setItems((prev) =>
        applyCheckInToItems(prev, {
          habitId: item.habit.id,
          goal: result.goal,
          log: result.log,
        }),
      );

      setSharePrompt({
        goalId: result.goal.id,
        habitTitle: item.habit.title,
        logId: result.log.id,
        current: result.goal.current,
        target: result.goal.target,
        unit: result.goal.unit,
      });
    } catch (error) {
      console.error('Erro no check-in:', error);
      Alert.alert('Não deu certo', 'Não foi possível registrar agora. Tente de novo.');
    } finally {
      checkingIn.current = false;
      setPendingHabitId(null);
    }
  };

  const openShareMoment = () => {
    if (!sharePrompt) return;
    const { goalId, habitTitle, logId, current, target, unit } = sharePrompt;
    setSharePrompt(null);

    router.push({
      pathname: '/share-moment',
      params: {
        goalId,
        habitTitle,
        logId,
        current: String(current),
        target: String(target),
        unit,
      },
    });
  };

  const handleToggleTask = async (task: Task) => {
    if (!user) return;
    const next = !task.completed;
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, completed: next } : t)));

    try {
      // Tarefa de projeto move o progresso da meta; tarefa solta só alterna.
      const result = await setTaskCompletedForGoal(user.uid, task, next);
      setTasks((prev) => prev.map((t) => (t.id === task.id ? result.task : t)));
      // O projeto continua em tela mesmo ao concluir — o próximo load o remove.
      if (result.goal) {
        setProjects((prev) => prev.map((g) => (g.id === result.goal!.id ? result.goal! : g)));
      }
      // Lembrete é best-effort: concluir cancela; reabrir tenta reagendar.
      if (next) {
        void clearTaskReminder(task.id);
      } else {
        void syncTaskReminder(result.task);
      }
    } catch (error) {
      console.error('Erro ao atualizar tarefa:', error);
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, completed: task.completed } : t)));
    }
  };

  const handleAddTask = async () => {
    if (!user || addingTask) return;
    const parsed = parseTaskText(taskDraft);
    if (!parsed.title) return;

    setAddingTask(true);
    try {
      const task = await createTask(user.uid, {
        title: parsed.title,
        date: formatDay(),
        ...(parsed.time
          ? { time: parsed.time, reminderOffsetMin: DEFAULT_TASK_REMINDER_OFFSET_MIN }
          : {}),
      });
      setTasks((prev) => [...prev, task]);
      setTaskDraft('');
      Haptics.selectionAsync().catch(() => {});
      // Agenda depois de salvar — falha de notificação não desfaz a tarefa.
      void syncTaskReminder(task, { prompt: true });
    } catch (error) {
      console.error('Erro ao criar tarefa:', error);
      Alert.alert('Não deu certo', 'Não foi possível criar a tarefa.');
    } finally {
      setAddingTask(false);
    }
  };

  const handleSendTaskToPartner = async () => {
    if (!user || !activeCouple || sendingInvite || addingTask) return;
    const parsed = parseTaskText(taskDraft);
    if (!parsed.title) return;

    const partnerName = partnerDisplayName(activeCouple, user.uid);
    setSendingInvite(true);
    try {
      await createTaskInvite(
        user.uid,
        {
          title: parsed.title,
          date: formatDay(),
          ...(parsed.time
            ? { time: parsed.time, reminderOffsetMin: DEFAULT_TASK_REMINDER_OFFSET_MIN }
            : {}),
        },
        account?.displayName,
      );
      setTaskDraft('');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert(
        'Enviado ao parceiro',
        `A tarefa não fica na sua lista — ela aparece para ${partnerName} aceitar. Use + se quiser guardar também para você.`,
      );
    } catch (error) {
      console.error('Erro ao enviar tarefa ao parceiro:', error);
      Alert.alert('Não deu certo', 'Não foi possível enviar a tarefa. Tente de novo.');
    } finally {
      setSendingInvite(false);
    }
  };

  const handleAcceptInvite = async () => {
    if (!user || !incomingInvite || respondingInvite) return;
    setRespondingInvite(true);
    try {
      const task = await acceptTaskInvite(user.uid, incomingInvite);
      setIncomingInvite(null);
      if (task.date === formatDay()) {
        setTasks((prev) =>
          [...prev, task].sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '')),
        );
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (error) {
      console.error('Erro ao aceitar convite de tarefa:', error);
      Alert.alert('Não deu certo', 'Não foi possível aceitar a tarefa.');
    } finally {
      setRespondingInvite(false);
    }
  };

  const handleDeclineInvite = async () => {
    if (!user || !incomingInvite || respondingInvite) return;
    setRespondingInvite(true);
    try {
      await declineTaskInvite(user.uid, incomingInvite);
      setIncomingInvite(null);
    } catch (error) {
      console.error('Erro ao recusar convite de tarefa:', error);
      Alert.alert('Não deu certo', 'Não foi possível recusar agora.');
    } finally {
      setRespondingInvite(false);
    }
  };

  const openTaskActions = (task: Task) => {
    Haptics.selectionAsync().catch(() => {});
    Alert.alert(task.title, 'O que deseja fazer?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Editar', onPress: () => setEditingTask(task) },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: () => confirmDeleteTask(task),
      },
    ]);
  };

  const confirmDeleteTask = (task: Task) => {
    Alert.alert('Excluir tarefa', `Apagar "${task.title}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: () => void handleDeleteTask(task),
      },
    ]);
  };

  const handleDeleteTask = async (task: Task) => {
    if (!user) return;
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
    try {
      const result = await deleteTaskForGoal(user.uid, task);
      if (result.goal) {
        setProjects((prev) => prev.map((g) => (g.id === result.goal!.id ? result.goal! : g)));
      }
    } catch (error) {
      console.error('Erro ao excluir tarefa:', error);
      setTasks((prev) => [...prev, task].sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '')));
      Alert.alert('Não deu certo', 'Não foi possível excluir a tarefa.');
    }
  };

  const handleSaveTaskEdit = async (draft: string) => {
    if (!user || !editingTask || savingEdit) return;
    const parsed = parseTaskText(draft);
    if (!parsed.title) return;

    setSavingEdit(true);
    const previous = editingTask;
    const nextTask: Task = {
      ...previous,
      title: parsed.title,
      time: parsed.time,
      reminderOffsetMin: parsed.time ? DEFAULT_TASK_REMINDER_OFFSET_MIN : undefined,
    };

    setTasks((prev) => prev.map((t) => (t.id === previous.id ? nextTask : t)));
    setEditingTask(null);

    try {
      await updateTask(previous.id, {
        title: parsed.title,
        time: parsed.time ?? null,
        reminderOffsetMin: parsed.time ? DEFAULT_TASK_REMINDER_OFFSET_MIN : null,
      });
      void syncTaskReminder(nextTask, { prompt: true });
    } catch (error) {
      console.error('Erro ao editar tarefa:', error);
      setTasks((prev) => prev.map((t) => (t.id === previous.id ? previous : t)));
      Alert.alert('Não deu certo', 'Não foi possível salvar a tarefa.');
    } finally {
      setSavingEdit(false);
    }
  };

  const firstName = (account?.displayName ?? '').trim().split(' ')[0];
  const doneCount = items.filter((i) => i.doneToday).length;

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]} edges={['top']}>
        <ActivityIndicator color={colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />
        }
      >
        <Text style={styles.date}>{formatLongDate()}</Text>
        <Text style={styles.greeting}>
          {greetingForDate()}
          {firstName ? `, ${firstName}` : ''}.
        </Text>

        {ENABLE_JOURNEYS && journeyRun && journey ? (
          <TouchableOpacity
            style={styles.journeyCard}
            activeOpacity={0.9}
            onPress={() =>
              router.push({ pathname: '/journey/run/[id]', params: { id: journeyRun.id } })
            }
          >
            <Text style={styles.journeyLabel}>DESAFIO</Text>
            <Text style={styles.journeyTitle}>{journey.title}</Text>
            <Text style={styles.journeyMeta}>
              Dia {Math.min(journeyRun.currentDay, journey.durationDays)} / {journey.durationDays}
              {isJourneyDayComplete(journeyRun) ? ' · hoje ok' : ''}
            </Text>
            {(() => {
              const day = getDayTemplate(
                journey,
                Math.min(journeyRun.currentDay, journey.durationDays),
              );
              return day ? (
                <Text style={styles.journeyPrompt} numberOfLines={2}>
                  {day.prompt}
                </Text>
              ) : null;
            })()}
          </TouchableOpacity>
        ) : null}

        {items.length > 0 ? (
          <Text style={styles.summary}>
            {doneCount === items.length
              ? 'Tudo feito por hoje. Bonito de ver.'
              : `${doneCount} de ${items.length} concluído(s) hoje.`}
          </Text>
        ) : null}

        {/* Só projetos ativos: o vazio de "sistemas" seria uma falsa lacuna. */}
        {items.length === 0 && projects.length > 0 ? null : (
          <>
            <Text style={styles.sectionTitle}>Para hoje</Text>

            {items.length === 0 ? (
              <EmptyState
                title={hasHabits ? 'Nenhuma meta ativa' : 'Comece pelo que importa'}
                subtitle={
                  hasHabits
                    ? 'Suas metas podem estar concluídas ou arquivadas. Crie uma nova para continuar.'
                    : 'Crie uma meta e o app monta o sistema — o hábito do dia aparece aqui.'
                }
                actionLabel={hasHabits ? undefined : 'Criar minha primeira meta'}
                onAction={hasHabits ? undefined : () => router.push('/goal/create')}
              />
            ) : (
              <View style={styles.list}>
                {items.map((item) => (
                  <HabitActionCard
                    key={item.habit.id}
                    title={item.habit.title}
                    progressLabel={item.progressLabel}
                    progress={item.progress}
                    doneToday={item.doneToday}
                    muted={!item.scheduledToday}
                    caption={item.caption}
                    actionLabel={item.actionLabel}
                    loading={pendingHabitId === item.habit.id}
                    onAction={() => handleCheckIn(item)}
                    onPressDetail={() =>
                      router.push({ pathname: '/goal/[id]', params: { id: item.goal.id } })
                    }
                  />
                ))}
              </View>
            )}
          </>
        )}

        {projects.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>Projetos</Text>
            <View style={styles.list}>
              {projects.map((project) => (
                <TouchableOpacity
                  key={project.id}
                  style={styles.projectCard}
                  activeOpacity={0.85}
                  onPress={() => router.push({ pathname: '/goal/[id]', params: { id: project.id } })}
                >
                  <View style={styles.projectHeader}>
                    <Text style={styles.projectTitle} numberOfLines={1}>
                      {project.title}
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
                  </View>
                  <Text style={styles.projectCaption}>
                    Projeto · {formatAmount(project.current)}/{formatAmount(project.target)}{' '}
                    {project.unit}
                  </Text>
                  <ProgressLine progress={progressRatio(project)} height={6} />
                </TouchableOpacity>
              ))}
            </View>
          </>
        ) : null}

        <Text style={styles.sectionTitle}>Tarefas</Text>
        <View style={styles.taskCard}>
          <View style={styles.taskComposer}>
            <TextInput
              style={styles.taskInput}
              placeholder="Ex.: médico 15:30"
              placeholderTextColor={colors.textTertiary}
              value={taskDraft}
              onChangeText={setTaskDraft}
              onSubmitEditing={handleAddTask}
              returnKeyType="done"
              editable={!addingTask && !sendingInvite}
            />
            {ENABLE_COUPLE_TASKS && activeCouple ? (
              <TouchableOpacity
                style={[
                  styles.taskSendBtn,
                  (!taskDraft.trim() || sendingInvite) && styles.taskAddBtnDisabled,
                ]}
                onPress={() => void handleSendTaskToPartner()}
                disabled={!taskDraft.trim() || sendingInvite || addingTask}
                accessibilityLabel="Enviar tarefa ao parceiro"
              >
                {sendingInvite ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Ionicons name="paper-plane-outline" size={20} color={colors.primary} />
                )}
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={[styles.taskAddBtn, !taskDraft.trim() && styles.taskAddBtnDisabled]}
              onPress={handleAddTask}
              disabled={!taskDraft.trim() || addingTask || sendingInvite}
              accessibilityLabel="Adicionar tarefa"
            >
              <Ionicons name="add" size={22} color={colors.textOnPrimary} />
            </TouchableOpacity>
          </View>
          {ENABLE_COUPLE_TASKS && activeCouple && user ? (
            <Text style={styles.taskCoupleHint}>
              + para você · avião para {partnerDisplayName(activeCouple, user.uid)}
            </Text>
          ) : null}
          {tasks.map((task) => (
            <TouchableOpacity
              key={task.id}
              style={[styles.taskRow, styles.taskRowDivider]}
              onPress={() => handleToggleTask(task)}
              onLongPress={() => openTaskActions(task)}
              delayLongPress={350}
              activeOpacity={0.7}
            >
              <Ionicons
                name={task.completed ? 'checkmark-circle' : 'ellipse-outline'}
                size={24}
                color={task.completed ? colors.success : colors.textTertiary}
              />
              <Text style={[styles.taskTitle, task.completed && styles.taskTitleDone]}>
                {task.title}
              </Text>
              {task.time ? <Text style={styles.taskTime}>{task.time}</Text> : null}
            </TouchableOpacity>
          ))}
          {tasks.length === 0 ? (
            <Text style={styles.taskHint}>
              Tarefas pontuais do dia — sem virar hábito. Toque longo para editar ou excluir.
            </Text>
          ) : null}
        </View>
      </ScrollView>

      <TaskEditModal
        task={editingTask}
        saving={savingEdit}
        onCancel={() => setEditingTask(null)}
        onSave={(draft) => void handleSaveTaskEdit(draft)}
      />

      {ENABLE_COUPLE_TASKS ? (
        <TaskInviteModal
          invite={incomingInvite}
          busy={respondingInvite}
          onAccept={() => void handleAcceptInvite()}
          onDecline={() => void handleDeclineInvite()}
        />
      ) : null}

      <Modal
        visible={sharePrompt !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSharePrompt(null)}
      >
        <View style={styles.promptBackdrop}>
          <View style={styles.promptSheet}>
            <Text style={styles.promptTitle}>Feito!</Text>
            <Text style={styles.promptBody}>
              {sharePrompt
                ? `${sharePrompt.current} de ${sharePrompt.target} ${sharePrompt.unit}. Guardar esse momento?`
                : 'Guardar esse momento?'}
            </Text>
            <Button title="Tirar foto" onPress={openShareMoment} />
            <Button title="Agora não" variant="ghost" onPress={() => setSharePrompt(null)} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    // Espaço para o FAB e a tab bar.
    paddingBottom: 140,
  },
  date: {
    ...typography.label,
    color: colors.primary,
  },
  greeting: {
    ...typography.title,
    marginTop: spacing.xs,
  },
  journeyCard: {
    marginTop: spacing.xl,
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primarySoft,
  },
  journeyLabel: {
    ...typography.label,
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  journeyTitle: {
    ...typography.titleSm,
  },
  journeyMeta: {
    ...typography.caption,
    marginTop: spacing.xs,
  },
  journeyPrompt: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  summary: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  sectionTitle: {
    ...typography.titleSm,
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  list: {
    gap: spacing.md,
  },
  projectCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  projectHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  projectTitle: {
    ...typography.bodyStrong,
    fontSize: fontSize.md,
    flex: 1,
  },
  projectCaption: {
    ...typography.caption,
  },
  taskCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  taskComposer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  taskInput: {
    flex: 1,
    fontSize: fontSize.md,
    color: colors.text,
    paddingVertical: spacing.sm,
  },
  taskAddBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskSendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskAddBtnDisabled: {
    opacity: 0.4,
  },
  taskCoupleHint: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
  },
  taskRowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  taskTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
    color: colors.text,
    flex: 1,
  },
  taskTitleDone: {
    color: colors.textTertiary,
    textDecorationLine: 'line-through',
  },
  taskTime: {
    ...typography.caption,
  },
  taskHint: {
    ...typography.caption,
    paddingBottom: spacing.md,
  },
  promptBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  promptSheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: borderRadius.xxl,
    borderTopRightRadius: borderRadius.xxl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.huge,
    gap: spacing.md,
  },
  promptTitle: {
    ...typography.title,
  },
  promptBody: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
});
