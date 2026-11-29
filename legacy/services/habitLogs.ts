/**
 * Check-ins (coleção top-level `habitLogs`) — o histórico que alimenta a meta.
 */

import { collection, deleteDoc, doc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';

import type { HabitLog } from '../types/domain';
import { db, newId, pruneUndefined } from './firebase';

export const HABIT_LOGS_COLLECTION = 'habitLogs';

export type CreateLogInput = Omit<HabitLog, 'id' | 'uid' | 'createdAt'>;

export async function createLog(uid: string, input: CreateLogInput): Promise<HabitLog> {
  // `photoUrl` é opcional e chega como undefined em check-ins sem foto.
  const log: HabitLog = pruneUndefined({
    ...input,
    id: newId(HABIT_LOGS_COLLECTION),
    uid,
    createdAt: new Date().toISOString(),
  });

  await setDoc(doc(db, HABIT_LOGS_COLLECTION, log.id), log);
  return log;
}

export async function updateLog(id: string, updates: Partial<HabitLog>): Promise<void> {
  await updateDoc(doc(db, HABIT_LOGS_COLLECTION, id), pruneUndefined(updates));
}

/** Todos os check-ins do usuário num dia ('YYYY-MM-DD'). */
export async function listLogsForDate(uid: string, date: string): Promise<HabitLog[]> {
  const snap = await getDocs(
    query(collection(db, HABIT_LOGS_COLLECTION), where('uid', '==', uid), where('date', '==', date)),
  );
  return snap.docs.map((d) => d.data() as HabitLog);
}

export async function listLogsForHabit(uid: string, habitId: string): Promise<HabitLog[]> {
  const snap = await getDocs(
    query(collection(db, HABIT_LOGS_COLLECTION), where('uid', '==', uid), where('habitId', '==', habitId)),
  );
  return snap.docs
    .map((d) => d.data() as HabitLog)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export async function listLogsForGoal(uid: string, goalId: string): Promise<HabitLog[]> {
  const snap = await getDocs(
    query(collection(db, HABIT_LOGS_COLLECTION), where('uid', '==', uid), where('goalId', '==', goalId)),
  );
  return snap.docs
    .map((d) => d.data() as HabitLog)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Check-in do hábito numa data específica (usado para evitar duplicidade). */
export async function getLogForHabitOnDate(
  uid: string,
  habitId: string,
  date: string,
): Promise<HabitLog | null> {
  const logs = await listLogsForDate(uid, date);
  return logs.find((l) => l.habitId === habitId) ?? null;
}

export async function deleteLog(id: string): Promise<void> {
  await deleteDoc(doc(db, HABIT_LOGS_COLLECTION, id));
}
