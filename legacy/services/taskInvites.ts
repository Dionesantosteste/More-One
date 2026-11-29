/**
 * Convites de tarefa entre parceiros (coleção `taskInvites`).
 *
 * A cria o convite; B aceita e aí sim `createTask` roda com uid de B.
 */

import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';

import type { CreateTaskInviteInput, TaskInvite } from '../types/couple';
import { CoupleError, getCouple, getOpenCoupleForUser, partnerUid } from './couples';
import { db, newId, pruneUndefined } from './firebase';
import { DEFAULT_TASK_REMINDER_OFFSET_MIN, syncTaskReminder } from './taskReminders';
import { createTask } from './tasks';

export const TASK_INVITES_COLLECTION = 'taskInvites';

export type TaskInviteFailure =
  | 'no_couple'
  | 'not_active'
  | 'not_pending'
  | 'not_recipient'
  | 'not_sender'
  | 'not_found';

export class TaskInviteError extends Error {
  constructor(readonly reason: TaskInviteFailure) {
    super(reason);
    this.name = 'TaskInviteError';
  }
}

export async function createTaskInvite(
  fromUid: string,
  input: CreateTaskInviteInput,
  fromDisplayName?: string | null,
): Promise<TaskInvite> {
  const couple = await getOpenCoupleForUser(fromUid);
  if (!couple) throw new CoupleError('not_found');
  if (couple.status !== 'active') throw new CoupleError('not_active');

  const toUid = partnerUid(couple, fromUid);
  if (!toUid) throw new CoupleError('not_active');

  const invite: TaskInvite = pruneUndefined({
    id: newId(TASK_INVITES_COLLECTION),
    coupleId: couple.id,
    fromUid,
    toUid,
    fromDisplayName: fromDisplayName?.trim() || 'Parceiro',
    status: 'pending' as const,
    title: input.title.trim(),
    date: input.date,
    time: input.time,
    reminderOffsetMin: input.reminderOffsetMin,
    createdAt: new Date().toISOString(),
  });

  if (!invite.title) throw new TaskInviteError('not_found');

  await setDoc(doc(db, TASK_INVITES_COLLECTION, invite.id), invite);
  return invite;
}

export async function acceptTaskInvite(uid: string, invite: TaskInvite) {
  if (invite.toUid !== uid) throw new TaskInviteError('not_recipient');
  if (invite.status !== 'pending') throw new TaskInviteError('not_pending');

  const couple = await getCouple(invite.coupleId);
  if (!couple || couple.status !== 'active') throw new CoupleError('not_active');

  const task = await createTask(uid, {
    title: invite.title,
    date: invite.date,
    ...(invite.time
      ? {
          time: invite.time,
          reminderOffsetMin: invite.reminderOffsetMin ?? DEFAULT_TASK_REMINDER_OFFSET_MIN,
        }
      : {}),
  });

  await updateDoc(doc(db, TASK_INVITES_COLLECTION, invite.id), {
    status: 'accepted',
    createdTaskId: task.id,
    respondedAt: new Date().toISOString(),
  });

  void syncTaskReminder(task, { prompt: true });

  return task;
}

export async function declineTaskInvite(uid: string, invite: TaskInvite) {
  if (invite.toUid !== uid) throw new TaskInviteError('not_recipient');
  if (invite.status !== 'pending') throw new TaskInviteError('not_pending');

  await updateDoc(doc(db, TASK_INVITES_COLLECTION, invite.id), {
    status: 'declined',
    respondedAt: new Date().toISOString(),
  });
}

/**
 * Cancela invites pending do casal (ao desconectar).
 * Consulta por fromUid/toUid (não por coupleId): as rules só permitem ler
 * convites em que o usuário é remetente ou destinatário.
 */
export async function cancelPendingInvitesForCouple(
  coupleId: string,
  uid: string,
): Promise<void> {
  const [asFrom, asTo] = await Promise.all([
    getDocs(
      query(
        collection(db, TASK_INVITES_COLLECTION),
        where('fromUid', '==', uid),
        where('status', '==', 'pending'),
      ),
    ),
    getDocs(
      query(
        collection(db, TASK_INVITES_COLLECTION),
        where('toUid', '==', uid),
        where('status', '==', 'pending'),
      ),
    ),
  ]);

  const seen = new Set<string>();
  const refs = [...asFrom.docs, ...asTo.docs].filter((d) => {
    if (seen.has(d.id)) return false;
    seen.add(d.id);
    return (d.data() as TaskInvite).coupleId === coupleId;
  });

  await Promise.all(
    refs.map((d) =>
      updateDoc(d.ref, {
        status: 'cancelled',
        respondedAt: new Date().toISOString(),
      }),
    ),
  );
}

export function listenPendingTaskInvites(
  toUid: string,
  onChange: (invites: TaskInvite[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, TASK_INVITES_COLLECTION),
    where('toUid', '==', toUid),
    where('status', '==', 'pending'),
  );

  return onSnapshot(
    q,
    (snap) => {
      const invites = snap.docs
        .map((d) => d.data() as TaskInvite)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onChange(invites);
    },
    (error) => {
      console.error('Erro no listener de convites de tarefa:', error);
      onError?.(error);
    },
  );
}
