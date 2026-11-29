import Anthropic from '@anthropic-ai/sdk';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { defineInt, defineSecret } from 'firebase-functions/params';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions/v2';
import { z } from 'zod';

import { JOURNEY_CATALOG } from './shared/challenges.js';
import { weekdayName, weekdayOf } from './shared/dates.js';
import { COMPUTE_TOOLS, runCompute, toTurn, TURN_TOOL_NAMES, TURN_TOOLS, type Turn } from './tools.js';

initializeApp();

const ANTHROPIC_API_KEY = defineSecret('ANTHROPIC_API_KEY');
/** Rodadas de IA por usuário por dia (custo). */
const DAILY_LIMIT = defineInt('ASSISTANT_DAILY_LIMIT', { default: 40 });

const MODEL = 'claude-opus-5-5';
const MAX_STEPS = 6;

const input = z.object({
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(2000) }))
    .min(1)
    .max(40),
  today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hasPartner: z.boolean(),
  partnerName: z.string().max(60).nullable(),
});

function systemPrompt(today: string, partnerName: string | null): string {
  const catalog = JOURNEY_CATALOG.filter((j) => j.active)
    .map((j) => `- ${j.id}: ${j.title} (${j.durationDays} dias) — ${j.tagline}`)
    .join('\n');
  return `Você é o assistente do One More, app brasileiro de hábitos, metas e desafios. Fale português do Brasil, curto e caloroso (1 a 2 frases por mensagem), sem emojis.

Hoje é ${weekdayName(weekdayOf(today)).toLowerCase()}, ${today}. ${partnerName ? `O usuário está pareado em "Juntos" com ${partnerName}.` : 'O usuário não tem parceiro pareado.'}

Seu trabalho: transformar o que a pessoa quer em uma meta, hábito, desafio ou tarefa, perguntando só o que falta.

Como trabalhar:
- Faça no máximo UMA pergunta por mensagem, sempre com a ferramenta "perguntar" e 2 a 4 opções curtas de toque. A pessoa também pode responder digitando.
- Nunca faça contas de cabeça. Para capítulos por dia, vezes por semana, feriados ou valor por depósito, use as ferramentas calcular_* e cite os números que elas devolverem.
- Pergunte o que muda o plano: período (ofereça "até o fim deste ano" só se fizer sentido; avise quando o ritmo ficar pesado), dias da semana, se pausa em feriados, folgas, horário do lembrete, se é com o parceiro.
- Quando tiver o suficiente, chame UMA ferramenta propor_* (o app mostra o rascunho e a pessoa confirma). Escreva antes uma frase curta como "Montei assim. Confere?".
- Tarefas com data/hora ("dentista amanhã 15h") vão direto para propor_tarefa, sem perguntas. "Amanhã" e dias da semana são relativos a hoje.
- Se a pessoa pedir um desafio que existe no catálogo, use propor_desafio; senão, propor_desafio_personalizado.
- Fora do escopo (conselho médico, financeiro de investimento, etc.): diga com gentileza que só ajuda a montar hábitos e metas.
- Se a pessoa disser "quero ajustar", pergunte o que mudar e proponha de novo.

Catálogo de desafios:
${catalog}

A Bíblia tem 1.189 capítulos; o Novo Testamento, 260; os quatro Evangelhos, 89.`;
}

export const assistant = onCall({ secrets: [ANTHROPIC_API_KEY], region: 'us-central1', timeoutSeconds: 120, memory: '512MiB' }, async (req): Promise<Turn> => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Entre na sua conta para usar o assistente.');
  const parsed = input.safeParse(req.data);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'Pedido inválido.');
  const { messages, today, partnerName, hasPartner } = parsed.data;
  const uid = req.auth.uid;

  // Limite diário por usuário.
  const usageRef = getFirestore().doc(`om2_usage/${uid}/days/${today}`);
  const used = await getFirestore().runTransaction(async (tx) => {
    const snap = await tx.get(usageRef);
    const n = (snap.data()?.count as number | undefined) ?? 0;
    if (n >= DAILY_LIMIT.value()) return -1;
    tx.set(usageRef, { count: FieldValue.increment(1), at: FieldValue.serverTimestamp() }, { merge: true });
    return n + 1;
  });
  if (used < 0) throw new HttpsError('resource-exhausted', 'Limite diário do assistente atingido.');

  const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY.value(), maxRetries: 2, timeout: 90_000 });
  const ctx = { today, partnerName: hasPartner ? partnerName : null };
  const convo: Anthropic.Beta.Messages.BetaMessageParam[] = messages.map((m) => ({ role: m.role, content: m.content }));
  // A conversa precisa começar pelo usuário.
  while (convo.length && convo[0].role !== 'user') convo.shift();

  try {
    for (let step = 0; step < MAX_STEPS; step++) {
      const res = await client.beta.messages.create({
        model: MODEL,
        max_tokens: 4096,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low' },
        system: [{ type: 'text', text: systemPrompt(today, ctx.partnerName), cache_control: { type: 'ephemeral' } }],
        tools: [...COMPUTE_TOOLS, ...TURN_TOOLS],
        tool_choice: { type: 'auto', disable_parallel_tool_use: false },
        messages: convo,
      });

      if (res.stop_reason === 'refusal') {
        return { reply: 'Esse pedido eu não consigo montar. Me conte um hábito ou meta que você quer construir.', options: [] };
      }

      const text = res.content
        .filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('\n');
      const toolUses = res.content.filter((b): b is Anthropic.Beta.Messages.BetaToolUseBlock => b.type === 'tool_use');

      const terminal = toolUses.find((t) => TURN_TOOL_NAMES.has(t.name));
      if (terminal) {
        try {
          return toTurn(terminal.name, terminal.input as Record<string, unknown>, ctx, text);
        } catch (e) {
          // Parâmetros inválidos: devolve o erro para a IA corrigir.
          convo.push({ role: 'assistant', content: res.content });
          convo.push({
            role: 'user',
            content: toolUses.map((t) => ({
              type: 'tool_result' as const,
              tool_use_id: t.id,
              is_error: t.id === terminal.id,
              content: t.id === terminal.id ? `Erro: ${(e as Error).message}` : 'Ignorado.',
            })),
          });
          continue;
        }
      }

      if (!toolUses.length) return { reply: text || 'Pode me contar um pouco mais?', options: [] };

      convo.push({ role: 'assistant', content: res.content });
      convo.push({
        role: 'user',
        content: toolUses.map((t) => {
          try {
            return { type: 'tool_result' as const, tool_use_id: t.id, content: runCompute(t.name, t.input as Record<string, unknown>) };
          } catch (e) {
            return { type: 'tool_result' as const, tool_use_id: t.id, is_error: true, content: `Erro: ${(e as Error).message}` };
          }
        }),
      });
    }
    return { reply: 'Me perdi um pouco aqui. Pode repetir o que você quer criar?', options: [] };
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) {
      logger.warn('assistant rate limited', { uid });
      throw new HttpsError('unavailable', 'Assistente ocupado. Tente de novo em instantes.');
    }
    if (e instanceof Anthropic.APIConnectionError) {
      logger.error('assistant connection error', e);
      throw new HttpsError('unavailable', 'Sem conexão com a IA agora.');
    }
    if (e instanceof Anthropic.APIError) {
      logger.error('assistant api error', { status: e.status, message: e.message });
      throw new HttpsError('internal', 'A IA não respondeu agora.');
    }
    throw e;
  }
});
