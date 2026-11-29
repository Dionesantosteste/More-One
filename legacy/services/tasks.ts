/**
 * Tarefas avulsas (coleção top-level `tasks`).
 * Podem existir soltas ou vinculadas a uma meta do tipo 'project'.
 */

import { collection, deleteDoc, deleteField, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';

import type { Task } from '../types/domain';
import { db, newId, pruneUndefined } from './firebase';

export const TASKS_COLLECTION = 'tasks';

export type CreateTaskInput = Omit<Task, 'id' | 'uid' | 'completed' | 'createdAt'>;

export async function createTask(uid: string, input: CreateTaskInput): Promise<Task> {
  // `time`, `reminderOffsetMin` e `goalId` são opcionais.
  const task: Task = pruneUndefined({
    ...input,
    id: newId(TASKS_COLLECTION),
    uid,
    completed: false,
    createdAt: new Date().toISOString(),
  });

  await setDoc(doc(db, TASKS_COLLECTION, task.id), task);
  return task;
}

export async function updateTask(
  id: string,
  updates: Partial<Omit<Task, 'time' | 'reminderOffsetMin'>> & {
    /** `null` remove o campo no Firestore. */
    time?: string | null;
    reminderOffsetMin?: number | null;
  },
): Promise<void> {
  const payload: Record<string, unknown> = { ...updates };

  if (updates.time === null) {
    payload.time = deleteField();
  }
  if (updates.reminderOffsetMin === null) {
    payload.reminderOffsetMin = deleteField();
  }

  await updateDoc(doc(db, TASKS_COLLECTION, id), payload);
}

export async function getTask(id: string): Promise<Task | null> {
  const snap = await getDoc(doc(db, TASKS_COLLECTION, id));
  return snap.exists() ? (snap.data() as Task) : null;
}

export async function listTasks(uid: string): Promise<Task[]> {
  const snap = await getDocs(query(collection(db, TASKS_COLLECTION), where('uid', '==', uid)));
  return snap.docs
    .map((d) => d.data() as Task)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''));
}

export async function listTasksForDate(uid: string, date: string): Promise<Task[]> {
  const snap = await getDocs(
    query(collection(db, TASKS_COLLECTION), where('uid', '==', uid), where('date', '==', date)),
  );
  return snap.docs
    .map((d) => d.data() as Task)
    .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
}

export async function listTasksForGoal(uid: string, goalId: string): Promise<Task[]> {
  const snap = await getDocs(
    query(collection(db, TASKS_COLLECTION), where('uid', '==', uid), where('goalId', '==', goalId)),
  );
  return snap.docs
    .map((d) => d.data() as Task)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export async function setTaskCompleted(id: string, completed: boolean): Promise<void> {
  // deleteField() em vez de undefined: undefined é ignorado na gravação e o
  // completedAt antigo continuaria no documento ao desmarcar a tarefa.
  await updateDoc(doc(db, TASKS_COLLECTION, id), {
    completed,
    completedAt: completed ? new Date().toISOString() : deleteField(),
  });
}

export async function deleteTask(id: string): Promise<void> {
  await deleteDoc(doc(db, TASKS_COLLECTION, id));
}
