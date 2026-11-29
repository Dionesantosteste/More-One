/**
 * Detalhe da meta.
 *
 * Metas com hábito são lidas aqui e marcadas na Hoje. Metas 'project' são
 * operadas aqui mesmo: as etapas (tarefas) é que empurram o progresso.
 * No fim da tela ficam os ajustes essenciais (alvo, prazo) e o arquivar.
 */

import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { parseISO } from 'date-fns';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Button from '../../components/Button';
import ProgressLine from '../../components/ProgressLine';
import TaskEditModal from '../../components/TaskEditModal';
import { borderRadius, colors, fontSize, fontWeight, shadows, spacing, typography } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { archiveGoal, getGoal, updateGoal } from '../../services/goals';
import { listLogsForGoal } from '../../services/habitLogs';
import { listHabitsForGoal } from '../../services/habits';
import { syncMemberProgressQuietly } from '../../services/programMembers';
import { deleteTaskForGoal, setTaskCompletedForGoal } from '../../services/projectProgress';
import { getSystemForGoal } from '../../services/systems';
import { clearTaskReminder, DEFAULT_TASK_REMINDER_OFFSET_MIN, syncTaskReminder } from '../../services/taskReminders';
import { createTask, listTasksForGoal, updateTask } from '../../services/tasks';
import type { Goal, Habit, HabitLog, System, Task } from '../../types/domain';
import { computePace, daysRemaining, formatDay } from '../../utils/goalEngine';
import { parseTaskText } from '../../utils/parseTaskText';
import {
  PACE_LABEL,
  describeSchedule,
  formatAmount,
  formatFullDate,
  formatLongDate,
  formatShortDate,
  progressRatio,
} from '../../utils/todayUtils';

const PACE_COLOR = {
  ahead: colors.paceAhead,
  on_track: colors.paceOnTrack,
  behind: colors.paceBehind,
};

export default function GoalDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();

  const [goal, setGoal] = useState<Goal | null>(null);
  const [system, setSystem] = useState<System | null>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  const [taskDraft, setTaskDraft] = useState('');
  const [addingTask, setAddingTask] = useState(false);
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [savingTaskEdit, setSavingTaskEdit] = useState(false);

  const [targetDraft, setTargetDraft] = useState('');
  const [deadlineDraft, setDeadlineDraft] = useState('');
  const [showPicker, setShowPicker] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!user || !id) {
        setLoading(false);
        return;
      }

      try {
        const [loadedGoal, loadedSystem, loadedHabits, loadedLogs, loadedTasks] = await Promise.all([
          getGoal(id),
          getSystemForGoal(user.uid, id),
          listHabitsForGoal(user.uid, id),
          listLogsForGoal(user.uid, id),
          listTasksForGoal(user.uid, id),
        ]);

        if (cancelled) return;
        setGoal(loadedGoal);
        setSystem(loadedSystem);
        setHabits(loadedHabits);
        setLogs(loadedLogs);
        setTasks(loadedTasks);

        if (loadedGoal) {
          setTargetDraft(String(loadedGoal.target));
          setDeadlineDraft(loadedGoal.deadline);
        }
      } catch (error) {
        console.error('Erro ao carregar meta:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id, user]);

  const handleAddTask = async () => {
    if (!user || !goal || addingTask) return;
    const parsed = parseTaskText(taskDraft);
    if (!parsed.title) return;

    setAddingTask(true);
    try {
      const task = await createTask(user.uid, {
        title: parsed.title,
        date: formatDay(),
        goalId: goal.id,
        ...(parsed.time
          ? { time: parsed.time, reminderOffsetMin: DEFAULT_TASK_REMINDER_OFFSET_MIN }
          : {}),
      });
      setTasks((prev) => [...prev, task]);
      setTaskDraft('');
      void syncTaskReminder(task, { prompt: true });
    } catch (error) {
      console.error('Erro ao criar etapa:', error);
      Alert.alert('Não deu certo', 'Não foi possível criar a etapa.');
    } finally {
      setAddingTask(false);
    }
  };

  const handleToggleTask = async (task: Task) => {
    if (!user || pendingTaskId) return;
    const next = !task.completed;

    setPendingTaskId(task.id);
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, completed: next } : t)));

    try {
      const result = await setTaskCompletedForGoal(user.uid, task, next);
      setTasks((prev) => prev.map((t) => (t.id === task.id ? result.task : t)));
      if (result.goal) setGoal(result.goal);
      if (next) {
        void clearTaskReminder(task.id);
      } else {
        void syncTaskReminder(result.task);
      }
    } catch (error) {
      console.error('Erro ao atualizar etapa:', error);
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
      Alert.alert('Não deu certo', 'Não foi possível atualizar a etapa.');
    } finally {
      setPendingTaskId(null);
    }
  };

  const openTaskActions = (task: Task) => {
    Alert.alert(task.title, 'O que deseja fazer?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Editar', onPress: () => setEditingTask(task) },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: () => {
          Alert.alert('Excluir etapa', `Apagar "${task.title}"?`, [
            { text: 'Cancelar', style: 'cancel' },
            {
              text: 'Excluir',
              style: 'destructive',
              onPress: () => void handleDeleteTask(task),
            },
          ]);
        },
      },
    ]);
  };

  const handleDeleteTask = async (task: Task) => {
    if (!user) return;
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
    try {
      const result = await deleteTaskForGoal(user.uid, task);
      if (result.goal) setGoal(result.goal);
    } catch (error) {
      console.error('Erro ao excluir etapa:', error);
      setTasks((prev) => [...prev, task]);
      Alert.alert('Não deu certo', 'Não foi possível excluir a etapa.');
    }
  };

  const handleSaveTaskEdit = async (draft: string) => {
    if (!editingTask || savingTaskEdit) return;
    const parsed = parseTaskText(draft);
    if (!parsed.title) return;

    setSavingTaskEdit(true);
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
      console.error('Erro ao editar etapa:', error);
      setTasks((prev) => prev.map((t) => (t.id === previous.id ? previous : t)));
      Alert.alert('Não deu certo', 'Não foi possível salvar a etapa.');
    } finally {
      setSavingTaskEdit(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!goal || savingEdit) return;

    const nextTarget = Number(targetDraft.replace(',', '.'));
    if (!Number.isFinite(nextTarget) || nextTarget <= 0) {
      Alert.alert('Alvo inválido', 'Informe um número maior que zero.');
      return;
    }

    setSavingEdit(true);
    try {
      // O progresso nunca pode passar do alvo: baixar o alvo comprime o current.
      const nextCurrent = Math.min(goal.current, nextTarget);
      const updates: Partial<Goal> = {
        target: nextTarget,
        deadline: deadlineDraft,
        current: nextCurrent,
      };

      await updateGoal(goal.id, updates);
      const nextGoal: Goal = { ...goal, ...updates };
      // Mexer no alvo muda o percentual: o espelho do programa acompanha.
      await syncMemberProgressQuietly(nextGoal);
      setGoal(nextGoal);
      setShowPicker(false);
      Alert.alert('Pronto', 'Meta atualizada.');
    } catch (error) {
      console.error('Erro ao salvar meta:', error);
      Alert.alert('Não deu certo', 'Não foi possível salvar as mudanças.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleArchive = () => {
    if (!goal) return;

    Alert.alert(
      'Arquivar meta',
      'A meta sai da Hoje e do painel, mas o histórico continua salvo.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Arquivar',
          style: 'destructive',
          onPress: async () => {
            try {
              await archiveGoal(goal.id);
              await syncMemberProgressQuietly({ ...goal, status: 'archived' });
              router.back();
            } catch (error) {
              console.error('Erro ao arquivar meta:', error);
              Alert.alert('Não deu certo', 'Não foi possível arquivar a meta.');
            }
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]} edges={['top']}>
        <ActivityIndicator color={colors.primary} />
      </SafeAreaView>
    );
  }

  if (!goal) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Header onBack={() => router.back()} />
        <View style={styles.center}>
          <Text style={styles.subtitle}>Meta não encontrada.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isProject = goal.type === 'project';
  const pace = computePace(goal);
  const remaining = daysRemaining(goal.deadline);
  const recentLogs = logs.slice(-5).reverse();
  const activeHabit = habits.find((h) => !h.archived) ?? habits[0] ?? null;
  const dirty = targetDraft !== String(goal.target) || deadlineDraft !== goal.deadline;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header onBack={() => router.back()} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.kicker}>
            {goal.status === 'completed' ? 'META CONCLUÍDA' : isProject ? 'PROJETO' : 'META ATIVA'}
          </Text>
          <Text style={styles.title}>{goal.title}</Text>

          <View style={styles.card}>
            <Text style={styles.bigNumber}>
              {formatAmount(goal.current)}
              <Text style={styles.bigNumberMuted}>
                {' '}
                / {formatAmount(goal.target)} {goal.unit}
              </Text>
            </Text>
            <ProgressLine progress={progressRatio(goal)} height={8} style={styles.bar} />

            <View style={styles.metaRow}>
              <View style={[styles.paceBadge, { backgroundColor: PACE_COLOR[pace.status] }]}>
                <Text style={styles.paceText}>{PACE_LABEL[pace.status]}</Text>
              </View>
              <Text style={styles.metaText}>
                {remaining > 0 ? `${remaining} dia(s) até ${formatFullDate(goal.deadline)}` : 'Prazo encerrado'}
              </Text>
            </View>

            <Text style={styles.expected}>
              Ritmo esperado hoje: {formatAmount(pace.expected)} {goal.unit}
              {pace.delta !== 0
                ? ` · ${pace.delta > 0 ? '+' : ''}${formatAmount(pace.delta)} de diferença`
                : ''}
            </Text>
          </View>

          {isProject ? (
            <>
              <Text style={styles.sectionTitle}>Etapas</Text>
              <View style={styles.card}>
                <View style={styles.taskComposer}>
                  <TextInput
                    style={styles.taskInput}
                    placeholder="Ex.: revisar PR 14:00"
                    placeholderTextColor={colors.textTertiary}
                    value={taskDraft}
                    onChangeText={setTaskDraft}
                    onSubmitEditing={handleAddTask}
                    returnKeyType="done"
                    editable={!addingTask}
                    maxLength={80}
                  />
                  <TouchableOpacity
                    style={[styles.taskAddBtn, !taskDraft.trim() && styles.taskAddBtnDisabled]}
                    onPress={handleAddTask}
                    disabled={!taskDraft.trim() || addingTask}
                    accessibilityLabel="Adicionar etapa"
                  >
                    <Ionicons name="add" size={22} color={colors.textOnPrimary} />
                  </TouchableOpacity>
                </View>

                {tasks.map((task) => (
                  <TouchableOpacity
                    key={task.id}
                    style={styles.taskRow}
                    onPress={() => handleToggleTask(task)}
                    onLongPress={() => openTaskActions(task)}
                    delayLongPress={350}
                    activeOpacity={0.7}
                    disabled={pendingTaskId !== null}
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
                    <Text style={styles.taskDate}>{formatShortDate(task.date)}</Text>
                  </TouchableOpacity>
                ))}

                {tasks.length === 0 ? (
                  <Text style={styles.taskHint}>
                    Cada etapa concluída vale 1 {goal.unit.replace(/s$/, '')} no progresso.
                    Toque longo para editar ou excluir.
                  </Text>
                ) : null}
              </View>
            </>
          ) : null}

          <Text style={styles.sectionTitle}>Seu sistema</Text>
          <View style={styles.card}>
            {system?.calculationRule ? (
              <Text style={styles.body}>{system.calculationRule}</Text>
            ) : (
              <Text style={styles.subtitle}>Esta meta ainda não tem um sistema definido.</Text>
            )}

            {isProject ? null : (
              <View style={styles.infoRow}>
                <Ionicons name="repeat-outline" size={18} color={colors.primary} />
                <Text style={styles.infoText}>{describeSchedule(system)}</Text>
              </View>
            )}

            {system?.dailyTarget ? (
              <View style={styles.infoRow}>
                <Ionicons name="flash-outline" size={18} color={colors.primary} />
                <Text style={styles.infoText}>
                  {formatAmount(system.dailyTarget)} {system.dailyTargetUnit ?? goal.unit} por dia ativo
                </Text>
              </View>
            ) : null}

            {activeHabit ? (
              <View style={styles.infoRow}>
                <Ionicons name="checkmark-circle-outline" size={18} color={colors.primary} />
                <Text style={styles.infoText}>{activeHabit.title}</Text>
              </View>
            ) : null}
          </View>

          {isProject ? null : (
            <>
              <Text style={styles.sectionTitle}>Últimos check-ins</Text>
              <View style={styles.card}>
                {recentLogs.length === 0 ? (
                  <Text style={styles.subtitle}>Nenhum check-in ainda.</Text>
                ) : (
                  recentLogs.map((log) => (
                    <View key={log.id} style={styles.logRow}>
                      <Text style={styles.logDate}>{formatLongDate(log.date)}</Text>
                      <Text style={styles.logValue}>
                        +{formatAmount(log.value)} {goal.unit}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </>
          )}

          <Text style={styles.sectionTitle}>Ajustes</Text>
          <View style={styles.card}>
            <Text style={styles.label}>ALVO ({goal.unit})</Text>
            <TextInput
              style={styles.input}
              value={targetDraft}
              onChangeText={setTargetDraft}
              keyboardType="numeric"
              placeholder="100"
              placeholderTextColor={colors.textTertiary}
              maxLength={9}
            />

            <Text style={styles.label}>PRAZO</Text>
            <TouchableOpacity
              style={styles.dateRow}
              onPress={() => setShowPicker((v) => !v)}
              activeOpacity={0.85}
            >
              <Ionicons name="calendar-outline" size={20} color={colors.primary} />
              <Text style={styles.dateText}>{formatFullDate(deadlineDraft)}</Text>
              <Text style={styles.dateAction}>{showPicker ? 'Fechar' : 'Trocar'}</Text>
            </TouchableOpacity>

            {showPicker ? (
              <DateTimePicker
                value={parseISO(deadlineDraft)}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                onChange={(event: DateTimePickerEvent, date?: Date) => {
                  if (Platform.OS === 'android') setShowPicker(false);
                  if (event.type === 'set' && date) setDeadlineDraft(formatDay(date));
                }}
                themeVariant="light"
                accentColor={colors.primary}
              />
            ) : null}

            <Button
              title="Salvar mudanças"
              onPress={handleSaveEdit}
              disabled={!dirty || savingEdit}
              loading={savingEdit}
            />
          </View>

          <TouchableOpacity style={styles.archive} onPress={handleArchive} activeOpacity={0.85}>
            <Ionicons name="archive-outline" size={20} color={colors.error} />
            <Text style={styles.archiveText}>Arquivar meta</Text>
          </TouchableOpacity>

          {isProject ? null : (
            <TouchableOpacity style={styles.hint} onPress={() => router.replace('/(tabs)')} activeOpacity={0.85}>
              <Ionicons name="sunny-outline" size={20} color={colors.primary} />
              <Text style={styles.hintText}>Marque o dia de hoje na aba Hoje</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
            </TouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <TaskEditModal
        task={editingTask}
        saving={savingTaskEdit}
        onCancel={() => setEditingTask(null)}
        onSave={(draft) => void handleSaveTaskEdit(draft)}
      />
    </SafeAreaView>
  );
}

function Header({ onBack }: { onBack: () => void }) {
  return (
    <View style={styles.header}>
      <TouchableOpacity onPress={onBack} hitSlop={12} accessibilityLabel="Voltar">
        <Ionicons name="arrow-back" size={24} color={colors.text} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.huge,
    gap: spacing.md,
  },
  kicker: {
    ...typography.label,
    color: colors.primary,
  },
  title: {
    ...typography.title,
    marginBottom: spacing.xs,
  },
  sectionTitle: {
    ...typography.titleSm,
    marginTop: spacing.lg,
  },
  card: {
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: spacing.md,
    ...shadows.card,
  },
  bigNumber: {
    ...typography.display,
    fontSize: fontSize.huge,
  },
  bigNumberMuted: {
    fontSize: fontSize.lg,
    color: colors.textSecondary,
  },
  bar: {
    marginTop: -spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  paceBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: borderRadius.round,
  },
  paceText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    color: colors.textOnPrimary,
  },
  metaText: {
    ...typography.caption,
    flexShrink: 1,
  },
  expected: {
    ...typography.caption,
    color: colors.textTertiary,
  },
  body: {
    ...typography.body,
    lineHeight: 22,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  infoText: {
    ...typography.bodyStrong,
    flex: 1,
  },
  logRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logDate: {
    ...typography.caption,
    textTransform: 'capitalize',
    flex: 1,
  },
  logValue: {
    ...typography.bodyStrong,
    color: colors.primary,
  },
  taskComposer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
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
  taskAddBtnDisabled: {
    opacity: 0.4,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.md,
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
    color: colors.primary,
    fontWeight: fontWeight.semibold,
  },
  taskDate: {
    ...typography.caption,
    color: colors.textTertiary,
  },
  taskHint: {
    ...typography.caption,
  },
  label: {
    ...typography.label,
  },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: Platform.OS === 'ios' ? spacing.md : spacing.sm,
    fontSize: fontSize.md,
    color: colors.text,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: borderRadius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dateText: {
    ...typography.bodyStrong,
    flex: 1,
  },
  dateAction: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.primary,
  },
  archive: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    padding: spacing.lg,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  archiveText: {
    ...typography.bodyStrong,
    color: colors.error,
  },
  hint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primarySoft,
  },
  hintText: {
    ...typography.bodyStrong,
    flex: 1,
    color: colors.primary,
  },
});
