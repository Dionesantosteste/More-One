import { httpsCallable } from 'firebase/functions';
import { z } from 'zod';

import type { EngineContext, Turn } from '@/lib/assistant/local';
import { functions } from '@/lib/firebase';

/** Liga a IA quando a Cloud Function `assistant` estiver publicada. */
export const REMOTE_ASSISTANT = process.env.EXPO_PUBLIC_ASSISTANT_REMOTE === '1';

const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const weekday = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]);
const schedule = z.union([
  z.object({ type: z.literal('daily'), skipHolidays: z.boolean().optional() }),
  z.object({ type: z.literal('weekdays'), days: z.array(weekday).min(1), skipHolidays: z.boolean().optional() }),
  z.object({ type: z.literal('weekly'), timesPerWeek: z.number().int().min(1).max(7) }),
]);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional();
const summary = z.array(z.object({ label: z.string(), value: z.string() }));

const draftSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('goal'),
    goal: z.object({
      title: z.string().min(1),
      kind: z.enum(['count', 'reading', 'amount']),
      target: z.number().positive(),
      unit: z.string(),
      startDate: dateKey,
      endDate: dateKey,
      shared: z.boolean().optional(),
      reading: z
        .object({ totalChapters: z.number(), startChapter: z.number().optional(), perDay: z.record(z.string(), z.number()), order: z.literal('canonical') })
        .nullable()
        .optional(),
    }),
    habits: z.array(z.object({ title: z.string(), schedule, reminderTime: time, goalIncrement: z.number().optional() })).min(1),
    summary,
    note: z.string().optional(),
  }),
  z.object({ type: z.literal('habit'), habit: z.object({ title: z.string(), schedule, reminderTime: time }), summary, note: z.string().optional() }),
  z.object({
    type: z.literal('challenge'),
    challengeId: z.string().nullable().optional(),
    custom: z.object({ title: z.string(), days: z.number(), dailyRule: z.string(), rules: z.array(z.string()) }).nullable().optional(),
    startDate: dateKey,
    withPartner: z.boolean(),
    summary,
    note: z.string().optional(),
  }),
  z.object({
    type: z.literal('task'),
    task: z.object({ title: z.string(), date: dateKey, time: time }),
    summary,
    note: z.string().optional(),
  }),
]);

const turnSchema = z.object({
  reply: z.string(),
  options: z.array(z.string()).max(6).default([]),
  draft: draftSchema.nullable().optional(),
  autoApply: z.boolean().optional(),
});

export interface RemoteMessage {
  role: 'user' | 'assistant';
  content: string;
}

export class AssistantLimitError extends Error {}

/** Uma rodada com a IA. Lança erro em falha de rede/limite — o chamador cai no motor local. */
export async function remoteTurn(messages: RemoteMessage[], c: EngineContext): Promise<Turn> {
  const call = httpsCallable<unknown, unknown>(functions, 'assistant', { timeout: 60_000 });
  try {
    const res = await call({ messages, today: c.today, hasPartner: c.hasPartner, partnerName: c.partnerName ?? null });
    return turnSchema.parse(res.data) as Turn;
  } catch (e) {
    if ((e as { code?: string }).code === 'functions/resource-exhausted') throw new AssistantLimitError((e as Error).message);
    throw e;
  }
}
