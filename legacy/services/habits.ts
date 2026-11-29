/**
 * Hábitos (coleção top-level `habits`) — a ação que executa o sistema.
 */

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

import type { Habit } from '../types/domain';
import { db, newId, pruneUndefined } from './firebase';

export const HABITS_COLLECTION = 'habits';

export type CreateHabitInput = Omit<Habit, 'id' | 'uid' | 'createdAt'>;

export async function createHabit(uid: string, input: CreateHabitInput): Promise<Habit> {
  // `reminderTime` é opcional e pode chegar como undefined.
  const habit: Habit = pruneUndefined({
    ...input,
    id: newId(HABITS_COLLECTION),
    uid,
    archived: input.archived ?? false,
    createdAt: new Date().toISOString(),
  });

  await setDoc(doc(db, HABITS_COLLECTION, habit.id), habit);
  return habit;
}

export async function updateHabit(id: string, updates: Partial<Habit>): Promise<void> {
  await updateDoc(doc(db, HABITS_COLLECTION, id), updates);
}

export async function getHabit(id: string): Promise<Habit | null> {
  const snap = await getDoc(doc(db, HABITS_COLLECTION, id));
  return snap.exists() ? (snap.data() as Habit) : null;
}

export async function listHabits(uid: string, includeArchived = false): Promise<Habit[]> {
  const snap = await getDocs(query(collection(db, HABITS_COLLECTION), where('uid', '==', uid)));
  return snap.docs
    .map((d) => d.data() as Habit)
    .filter((h) => (includeArchived ? true : !h.archived))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function listHabitsForGoal(uid: string, goalId: string): Promise<Habit[]> {
  const habits = await listHabits(uid, true);
  return habits.filter((h) => h.goalId === goalId);
}

export async function archiveHabit(id: string): Promise<void> {
  await updateHabit(id, { archived: true });
}

export async function unarchiveHabit(id: string): Promise<void> {
  await updateHabit(id, { archived: false });
}

export async function deleteHabit(id: string): Promise<void> {
  await deleteDoc(doc(db, HABITS_COLLECTION, id));
}
