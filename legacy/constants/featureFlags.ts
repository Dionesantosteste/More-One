/**
 * Feature flags — reboot MVP.
 * Legado de plan-chips / trim fica desligado até portar para o fluxo pós-check-in.
 */

/**
 * Trim de vídeo longo (galeria >15s).
 * Reativar só quando o share pós-check-in for portado.
 */
export const ENABLE_VIDEO_TRIM = false;

/** Usa schema domain v2 (Goal/System/Habit) em vez do blob legado. */
export const ENABLE_DOMAIN_V2 = true;

/**
 * Parse de horário em tarefas (`medico 15:30`) + agendamento de lembrete.
 * Desligar para fallback total: salva `time` na UI, mas não pede permissão
 * nem agenda notificação (útil se o build nativo falhar).
 */
export const ENABLE_TASK_TIME_REMINDERS = true;

/**
 * AlarmKit (iOS 26+): alarme de sistema até tocar em Parar.
 * Sem módulo nativo / iOS antigo / Android → cai na notificação local.
 * Requer EAS ou dev build (não funciona no Expo Go).
 */
export const ENABLE_ALARMKIT = true;

/**
 * Desafios (biblioteca curada de programas pessoais com tarefas do dia).
 * Nome no código: Journey — distinto de Program (meta compartilhada / convite).
 * Ver PLANO_JORNADAS.md.
 */
export const ENABLE_JOURNEYS = true;

/**
 * Hub de Desafios v2: Continuar + Em alta + grid por tema.
 * false → lista flat legada (rollback sem remover código novo).
 */
export const ENABLE_CHALLENGES_HUB_V2 = true;

/**
 * Casal: pairing por código/QR + enviar tarefa ao parceiro (aceite → task pessoal).
 * Desligar esconde UI e listeners; não altera o fluxo solo de tarefas.
 */
export const ENABLE_COUPLE_TASKS = true;
