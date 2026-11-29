/**
 * Sistemas (coleção top-level `systems`) — o "como" de cada meta.
 * Regra prática: 1 sistema por meta.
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

import type { ProposedSystem, System } from '../types/domain';
import { db, newId, pruneUndefined } from './firebase';

export const SYSTEMS_COLLECTION = 'systems';

export type CreateSystemInput = Omit<System, 'id' | 'uid' | 'createdAt'>;

export async function createSystem(uid: string, input: CreateSystemInput): Promise<System> {
  // `schedule`, `dailyTarget` e `dailyTargetUnit` são opcionais e chegam como
  // undefined em sistemas diários e em metas 'project'.
  const system: System = pruneUndefined({
    ...input,
    id: newId(SYSTEMS_COLLECTION),
    uid,
    createdAt: new Date().toISOString(),
  });

  await setDoc(doc(db, SYSTEMS_COLLECTION, system.id), system);
  return system;
}

/** Atalho: grava direto a prévia devolvida por `proposeSystem`. */
export async function createSystemFromProposal(
  uid: string,
  goalId: string,
  proposal: ProposedSystem,
): Promise<System> {
  return createSystem(uid, {
    goalId,
    frequency: proposal.frequency,
    schedule: proposal.schedule,
    dailyTarget: proposal.dailyTarget,
    dailyTargetUnit: proposal.dailyTargetUnit,
    calculationRule: proposal.calculationRule,
  });
}

export async function updateSystem(id: string, updates: Partial<System>): Promise<void> {
  await updateDoc(doc(db, SYSTEMS_COLLECTION, id), updates);
}

export async function getSystem(id: string): Promise<System | null> {
  const snap = await getDoc(doc(db, SYSTEMS_COLLECTION, id));
  return snap.exists() ? (snap.data() as System) : null;
}

export async function listSystems(uid: string): Promise<System[]> {
  const snap = await getDocs(query(collection(db, SYSTEMS_COLLECTION), where('uid', '==', uid)));
  return snap.docs
    .map((d) => d.data() as System)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getSystemForGoal(uid: string, goalId: string): Promise<System | null> {
  const snap = await getDocs(
    query(collection(db, SYSTEMS_COLLECTION), where('uid', '==', uid), where('goalId', '==', goalId)),
  );
  const systems = snap.docs.map((d) => d.data() as System);
  return systems[0] ?? null;
}

export async function deleteSystem(id: string): Promise<void> {
  await deleteDoc(doc(db, SYSTEMS_COLLECTION, id));
}
