/**
 * Metas (coleção top-level `goals`, filtrada por `uid`).
 *
 * As consultas usam apenas `where('uid')` e ordenam em memória — assim não
 * dependemos de índices compostos no Firestore.
 */

import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

import type { CreateGoalInput, Goal, GoalStatus } from '../types/domain';
import { db, newId, pruneUndefined } from './firebase';
import { deleteLog, listLogsForGoal } from './habitLogs';
import { deleteHabit, listHabitsForGoal, unarchiveHabit } from './habits';
import { deleteSystem, getSystemForGoal } from './systems';
import { clearTaskReminder } from './taskReminders';
import { deleteTask, listTasksForGoal } from './tasks';

export const GOALS_COLLECTION = 'goals';

export async function createGoal(uid: string, input: CreateGoalInput): Promise<Goal> {
  const goal: Goal = pruneUndefined({
    id: newId(GOALS_COLLECTION),
    uid,
    type: input.type,
    title: input.title,
    target: input.target,
    unit: input.unit,
    current: input.current ?? 0,
    deadline: input.deadline,
    status: 'active' as const,
    createdAt: new Date().toISOString(),
    // undefined em metas pessoais — `pruneUndefined` remove a chave.
    programId: input.programId,
  });

  await setDoc(doc(db, GOALS_COLLECTION, goal.id), goal);
  return goal;
}

export async function updateGoal(id: string, updates: Partial<Goal>): Promise<void> {
  await updateDoc(doc(db, GOALS_COLLECTION, id), pruneUndefined(updates));
}

export async function getGoal(id: string): Promise<Goal | null> {
  const snap = await getDoc(doc(db, GOALS_COLLECTION, id));
  return snap.exists() ? (snap.data() as Goal) : null;
}

export async function listGoals(uid: string, status?: GoalStatus): Promise<Goal[]> {
  const snap = await getDocs(query(collection(db, GOALS_COLLECTION), where('uid', '==', uid)));
  const goals = snap.docs.map((d) => d.data() as Goal);

  return goals
    .filter((g) => (status ? g.status === status : true))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Marca a meta como concluída (usado quando o progresso atinge o alvo). */
export async function completeGoal(id: string): Promise<void> {
  await updateGoal(id, { status: 'completed', completedAt: new Date().toISOString() });
}

/**
 * Reabre uma meta que voltou a ficar abaixo do alvo (ex.: etapa de projeto
 * desmarcada). `deleteField()` em vez de undefined: `updateGoal` ignora
 * undefined e o `completedAt` antigo continuaria no documento.
 */
export async function reopenGoal(id: string): Promise<void> {
  await updateDoc(doc(db, GOALS_COLLECTION, id), {
    status: 'active',
    completedAt: deleteField(),
  });
}

export async function archiveGoal(id: string): Promise<void> {
  await updateGoal(id, { status: 'archived' });
}

/** Volta uma meta arquivada para ativa (histórico e progresso permanecem). */
export async function unarchiveGoal(id: string): Promise<void> {
  await updateGoal(id, { status: 'active' });
}

/**
 * Restaura meta + hábitos arquivados juntos.
 * Não reabre jornada abandonada — só a meta avulsa.
 */
export async function restoreArchivedGoal(uid: string, goalId: string): Promise<Goal> {
  const goal = await getGoal(goalId);
  if (!goal || goal.uid !== uid) {
    throw new Error('goal_not_found');
  }

  await unarchiveGoal(goalId);
  const habits = await listHabitsForGoal(uid, goalId);
  await Promise.all(habits.filter((h) => h.archived).map((h) => unarchiveHabit(h.id)));

  return { ...goal, status: 'active' };
}

/**
 * Apaga a meta e o rastro ligado (sistema, hábitos, logs, tarefas).
 * Irreversível — use só após confirmação explícita na UI.
 */
export async function deleteGoalCascade(uid: string, goalId: string): Promise<void> {
  const goal = await getGoal(goalId);
  if (!goal || goal.uid !== uid) {
    throw new Error('goal_not_found');
  }

  const [habits, system, tasks, logs] = await Promise.all([
    listHabitsForGoal(uid, goalId),
    getSystemForGoal(uid, goalId),
    listTasksForGoal(uid, goalId),
    listLogsForGoal(uid, goalId),
  ]);

  await Promise.all(tasks.map((t) => clearTaskReminder(t.id).catch(() => undefined)));

  await Promise.all([
    ...habits.map((h) => deleteHabit(h.id)),
    ...tasks.map((t) => deleteTask(t.id)),
    ...logs.map((l) => deleteLog(l.id)),
    system ? deleteSystem(system.id) : Promise.resolve(),
  ]);

  await deleteDoc(doc(db, GOALS_COLLECTION, goalId));
}

/** Volta uma meta arquivada para ativa (histórico e progresso permanecem). */
export async function unarchiveGoal(id: string): Promise<void> {
  await updateGoal(id, { status: 'active' });
}

/**
 * Restaura meta + hábitos arquivados juntos.
 * Não reabre jornada abandonada — só a meta avulsa.
 */
export async function restoreArchivedGoal(uid: string, goalId: string): Promise<Goal> {
  const goal = await getGoal(goalId);
  if (!goal || goal.uid !== uid) {
    throw new Error('goal_not_found');
  }

  await unarchiveGoal(goalId);
  const habits = await listHabitsForGoal(uid, goalId);
  await Promise.all(habits.filter((h) => h.archived).map((h) => unarchiveHabit(h.id)));

  return { ...goal, status: 'active' };
}

/**
 * Apaga a meta e o rastro ligado (sistema, hábitos, logs, tarefas).
 * Irreversível — use só após confirmação explícita na UI.
 */
export async function deleteGoalCascade(uid: string, goalId: string): Promise<void> {
  const goal = await getGoal(goalId);
  if (!goal || goal.uid !== uid) {
    throw new Error('goal_not_found');
  }

  const [habits, system, tasks, logs] = await Promise.all([
    listHabitsForGoal(uid, goalId),
    getSystemForGoal(uid, goalId),
    listTasksForGoal(uid, goalId),
    listLogsForGoal(uid, goalId),
  ]);

  await Promise.all(tasks.map((t) => clearTaskReminder(uid, t.id).catch(() => undefined)));

  await Promise.all([
    ...habits.map((h) => deleteHabit(h.id)),
    ...tasks.map((t) => deleteTask(t.id)),
    ...logs.map((l) => deleteLog(l.id)),
    system ? deleteSystem(system.id) : Promise.resolve(),
  ]);

  await deleteDoc(doc(db, GOALS_COLLECTION, goalId));
}
