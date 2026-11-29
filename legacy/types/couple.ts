/**
 * Casal — vínculo 1:1 + convites de tarefa entre parceiros.
 *
 * Fluxo: pairing (código/QR) → taskInvite pending → aceite → createTask no uid do receptor.
 * A coleção `tasks` continua single-owner; o convite nunca grava task no uid do outro.
 */

export type CoupleStatus = 'pending' | 'active' | 'ended';

export interface Couple {
  id: string;
  inviteCode: string;
  status: CoupleStatus;
  /** Sempre inclui createdBy; no active tem os dois uids. */
  memberUids: string[];
  createdBy: string;
  createdByName: string;
  /** Preenchido quando o segundo membro entra. */
  partnerName?: string;
  createdAt: string;
  endedAt?: string;
}

export type TaskInviteStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'cancelled'
  | 'expired';

export interface TaskInvite {
  id: string;
  coupleId: string;
  fromUid: string;
  toUid: string;
  fromDisplayName: string;
  status: TaskInviteStatus;
  title: string;
  /** 'YYYY-MM-DD' */
  date: string;
  /** 'HH:mm' */
  time?: string;
  reminderOffsetMin?: number;
  /** Preenchido no aceite. */
  createdTaskId?: string;
  createdAt: string;
  respondedAt?: string;
}

export type CreateTaskInviteInput = {
  title: string;
  date: string;
  time?: string;
  reminderOffsetMin?: number;
};
