/**
 * Vínculo de casal (coleção top-level `couples`).
 *
 * Um casal pendente ou ativo por pessoa no MVP. Pairing por código (e QR que
 * embute o mesmo código). Depois de ativo, tarefas cruzam via `taskInvites`.
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

import type { Couple } from '../types/couple';
import { db, newId, pruneUndefined } from './firebase';

export const COUPLES_COLLECTION = 'couples';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const CODE_MAX_ATTEMPTS = 6;

export type CoupleFailure =
  | 'invalid_code'
  | 'not_found'
  | 'not_pending'
  | 'full'
  | 'already_member'
  | 'already_coupled'
  | 'self_join'
  | 'not_active'
  | 'not_member';

export class CoupleError extends Error {
  constructor(readonly reason: CoupleFailure) {
    super(reason);
    this.name = 'CoupleError';
  }
}

function randomInviteCode(): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeCoupleInviteCode(code: string): string {
  return code.replace(/\s/g, '').toUpperCase();
}

/** Deep link embutido no QR — o scheme `onemore` já está no app.json. */
export function coupleInviteDeepLink(inviteCode: string): string {
  return `onemore://couple/join?code=${normalizeCoupleInviteCode(inviteCode)}`;
}

export function parseCoupleInviteFromQr(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const normalized = normalizeCoupleInviteCode(trimmed);
  if (/^[A-Z0-9]{6}$/.test(normalized)) return normalized;

  const match = trimmed.match(/[?&#]code=([A-Za-z0-9]+)/i);
  if (match?.[1]) {
    const n = normalizeCoupleInviteCode(match[1]);
    return n.length >= 4 ? n : null;
  }

  return null;
}

async function generateInviteCode(): Promise<string> {
  for (let attempt = 0; attempt < CODE_MAX_ATTEMPTS; attempt++) {
    const code = randomInviteCode();
    const existing = await getCoupleByInviteCode(code);
    if (!existing) return code;
  }
  throw new Error('Não foi possível gerar um código de convite livre.');
}

export async function getCouple(id: string): Promise<Couple | null> {
  const snap = await getDoc(doc(db, COUPLES_COLLECTION, id));
  return snap.exists() ? (snap.data() as Couple) : null;
}

export async function getCoupleByInviteCode(code: string): Promise<Couple | null> {
  const normalized = normalizeCoupleInviteCode(code);
  if (!normalized) return null;

  const snap = await getDocs(
    query(collection(db, COUPLES_COLLECTION), where('inviteCode', '==', normalized)),
  );
  return (snap.docs[0]?.data() as Couple | undefined) ?? null;
}

/** Casal pending ou active em que o uid participa (no máximo um no MVP). */
export async function getOpenCoupleForUser(uid: string): Promise<Couple | null> {
  const snap = await getDocs(
    query(collection(db, COUPLES_COLLECTION), where('memberUids', 'array-contains', uid)),
  );
  const open = snap.docs
    .map((d) => d.data() as Couple)
    .filter((c) => c.status === 'pending' || c.status === 'active')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return open[0] ?? null;
}

export function partnerUid(couple: Couple, uid: string): string | null {
  return couple.memberUids.find((m) => m !== uid) ?? null;
}

export function partnerDisplayName(couple: Couple, uid: string): string {
  if (uid === couple.createdBy) {
    return couple.partnerName?.trim() || 'Parceiro';
  }
  return couple.createdByName?.trim() || 'Parceiro';
}

export async function createCoupleInvite(
  uid: string,
  displayName?: string | null,
): Promise<Couple> {
  const existing = await getOpenCoupleForUser(uid);
  if (existing) throw new CoupleError('already_coupled');

  const couple: Couple = pruneUndefined({
    id: newId(COUPLES_COLLECTION),
    inviteCode: await generateInviteCode(),
    status: 'pending' as const,
    memberUids: [uid],
    createdBy: uid,
    createdByName: displayName?.trim() || 'Parceiro',
    createdAt: new Date().toISOString(),
  });

  await setDoc(doc(db, COUPLES_COLLECTION, couple.id), couple);
  return couple;
}

export async function joinCouple(
  uid: string,
  code: string,
  displayName?: string | null,
): Promise<Couple> {
  const normalized = normalizeCoupleInviteCode(code);
  if (normalized.length < 4) throw new CoupleError('invalid_code');

  const open = await getOpenCoupleForUser(uid);
  if (open) throw new CoupleError('already_coupled');

  const couple = await getCoupleByInviteCode(normalized);
  if (!couple) throw new CoupleError('not_found');
  if (couple.status !== 'pending') throw new CoupleError('not_pending');
  if (couple.memberUids.includes(uid)) throw new CoupleError('already_member');
  if (couple.createdBy === uid) throw new CoupleError('self_join');
  if (couple.memberUids.length >= 2) throw new CoupleError('full');

  const next: Couple = pruneUndefined({
    ...couple,
    status: 'active' as const,
    memberUids: [couple.createdBy, uid],
    partnerName: displayName?.trim() || 'Parceiro',
  });

  await updateDoc(doc(db, COUPLES_COLLECTION, couple.id), {
    status: next.status,
    memberUids: next.memberUids,
    partnerName: next.partnerName,
  });

  return next;
}

export async function endCouple(uid: string, coupleId: string): Promise<void> {
  const couple = await getCouple(coupleId);
  if (!couple) throw new CoupleError('not_found');
  if (!couple.memberUids.includes(uid)) throw new CoupleError('not_member');
  if (couple.status === 'ended') return;

  await updateDoc(doc(db, COUPLES_COLLECTION, coupleId), {
    status: 'ended',
    endedAt: new Date().toISOString(),
  });
}
