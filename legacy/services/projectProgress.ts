/**
 * Progresso de metas do tipo 'project'.
 *
 * Projetos não têm hábito recorrente: quem move o ponteiro são as tarefas
 * vinculadas (`task.goalId`). Cada tarefa concluída vale uma etapa.
 *
 * Este módulo é para tarefas o que `services/checkIn.ts` é para hábitos.
 */

import type { Goal, Task } from '../types/domain';
import { applyCheckInToProgress } from '../utils/goalEngine';
import { getGoal, reopenGoal, updateGoal } from './goals';
import { syncMemberProgressQuietly } from './programMembers';
import { clearTaskReminder } from './taskReminders';
import { deleteTask, setTaskCompleted } from './tasks';

export interface TaskToggleResult {
  /** Tarefa já com o novo estado (não precisa reler do Firestore). */
  task: Task;
  /** Meta atualizada quando a tarefa pertence a um projeto; null nos demais casos. */
  goal: Goal | null;
}

/**
 * Marca/desmarca uma tarefa e, se ela pertencer a uma meta 'project',
 * soma (ou devolve) uma etapa no progresso da meta.
 *
 * A meta é concluída ao atingir o alvo e reaberta se uma etapa for desmarcada.
 */
export async function setTaskCompletedForGoal(
  uid: string,
  task: Task,
  completed: boolean,
): Promise<TaskToggleResult> {
  await setTaskCompleted(task.id, completed);

  const nextTask: Task = {
    ...task,
    completed,
    completedAt: completed ? new Date().toISOString() : undefined,
  };

  if (!task.goalId) return { task: nextTask, goal: null };

  const goal = await getGoal(task.goalId);
  // Tarefa órfã ou apontando para meta de outro tipo/dono: só o toggle vale.
  if (!goal || goal.uid !== uid || goal.type !== 'project') {
    return { task: nextTask, goal: null };
  }

  const current = applyCheckInToProgress(goal.current, completed ? 1 : -1, goal.target);
  if (current === goal.current) return { task: nextTask, goal };

  const updates: Partial<Goal> = { current };
  const reachedTarget = current >= goal.target;

  if (reachedTarget && goal.status === 'active') {
    updates.status = 'completed';
    updates.completedAt = new Date().toISOString();
  }

  await updateGoal(goal.id, updates);

  if (!reachedTarget && goal.status === 'completed') {
    await reopenGoal(goal.id);
    const reopened: Goal = { ...goal, current, status: 'active', completedAt: undefined };
    await syncMemberProgressQuietly(reopened);
    return { task: nextTask, goal: reopened };
  }

  const nextGoal: Goal = { ...goal, ...updates };
  await syncMemberProgressQuietly(nextGoal);

  return { task: nextTask, goal: nextGoal };
}

/**
 * Exclui a tarefa. Se estava concluída e ligada a um projeto, devolve a etapa
 * no progresso antes de apagar. Cancela lembrete em best-effort.
 */
export async function deleteTaskForGoal(
  uid: string,
  task: Task,
): Promise<{ goal: Goal | null }> {
  let goal: Goal | null = null;

  if (task.completed && task.goalId) {
    const result = await setTaskCompletedForGoal(uid, task, false);
    goal = result.goal;
  }

  await clearTaskReminder(task.id);
  await deleteTask(task.id);
  return { goal };
}
