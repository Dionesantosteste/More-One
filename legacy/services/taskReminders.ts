/**
 * Lembretes de tarefa com fallback.
 *
 * Preferência: AlarmKit (iOS 26+) → notificação local → none.
 * Nunca propaga erro para a UI — criar/concluir tarefa não depende disso.
 */

import { Alert, Platform } from 'react-native';

import { ENABLE_TASK_TIME_REMINDERS } from '../constants/featureFlags';
import type { Task } from '../types/domain';
import {
  cancelTaskAlarmKit,
  getAlarmKitAuthorizationState,
  isAlarmKitAvailable,
  reminderFireDate,
  requestAlarmKitAuthorization,
  scheduleTaskAlarmKit,
} from './alarmKit';
import {
  cancelTaskReminder,
  ensureNotificationPermissions,
  getNotificationPermissionStatus,
  openAppNotificationSettings,
  scheduleTaskReminder,
} from './notifications';

/** Backend efetivamente usado. */
export type ReminderBackend = 'none' | 'local' | 'alarmkit';

/** Minutos antes do horário da tarefa (padrão). */
export const DEFAULT_TASK_REMINDER_OFFSET_MIN = 15;

export type SyncTaskReminderOptions = {
  /**
   * Se true e a permissão não estiver concedida, mostra diálogo explicando
   * que sem permissão não há lembrete. Default: false (ex.: ao desmarcar).
   */
  prompt?: boolean;
};

/**
 * Agenda ou cancela o lembrete conforme o estado da tarefa.
 */
export async function syncTaskReminder(
  task: Task,
  options: SyncTaskReminderOptions = {},
): Promise<ReminderBackend> {
  if (!ENABLE_TASK_TIME_REMINDERS) {
    return 'none';
  }

  if (!task.time || task.completed) {
    await clearTaskReminder(task.id);
    return 'none';
  }

  const offsetMin = task.reminderOffsetMin ?? DEFAULT_TASK_REMINDER_OFFSET_MIN;
  const fireAt = reminderFireDate(task, offsetMin);
  if (!fireAt || fireAt.getTime() <= Date.now()) {
    console.log('[taskReminders] horário do lembrete já passou');
    await clearTaskReminder(task.id);
    return 'none';
  }

  try {
    // 1) AlarmKit quando disponível (alarme até Parar).
    const alarmkit = await tryAlarmKitPath(task, fireAt, options.prompt === true);
    if (alarmkit) {
      // Evita dois avisos se antes havia notificação local.
      await cancelTaskReminder(task.id).catch(() => {});
      return 'alarmkit';
    }

    // 2) Fallback: notificação local.
    const localAllowed = options.prompt
      ? await ensureNotificationPermissionsWithPrompt()
      : await ensureNotificationPermissions();

    if (!localAllowed) {
      console.log('[taskReminders] sem permissão — tarefa salva sem lembrete');
      return 'none';
    }

    await scheduleTaskReminder({
      taskId: task.id,
      title: task.title,
      date: task.date,
      time: task.time,
      offsetMin,
    });
    return 'local';
  } catch (error) {
    console.warn('[taskReminders] falha ao agendar — fallback none:', error);
    return 'none';
  }
}

/** Cancela AlarmKit + notificação local sem lançar. */
export async function clearTaskReminder(taskId: string): Promise<void> {
  if (!ENABLE_TASK_TIME_REMINDERS) return;

  await cancelTaskAlarmKit(taskId).catch((error) => {
    console.warn('[taskReminders] falha ao cancelar AlarmKit:', error);
  });

  try {
    await cancelTaskReminder(taskId);
  } catch (error) {
    console.warn('[taskReminders] falha ao cancelar notificação:', error);
  }
}

async function tryAlarmKitPath(
  task: Task,
  fireAt: Date,
  prompt: boolean,
): Promise<boolean> {
  if (!isAlarmKitAvailable()) return false;

  const auth = await getAlarmKitAuthorizationState();
  if (auth === 'unavailable') return false;

  if (auth === 'authorized') {
    return scheduleTaskAlarmKit({ taskId: task.id, title: task.title, fireAt });
  }

  if (!prompt) return false;

  if (auth === 'notDetermined') {
    const wants = await askAlert(
      'Ativar alarme?',
      'No iPhone compatível, o One More pode tocar um alarme até você tocar em Parar. Sem permissão, tentamos um aviso simples (notificação).',
      { cancel: 'Agora não', confirm: 'Permitir alarme' },
    );
    if (!wants) return false;

    const granted = await requestAlarmKitAuthorization();
    if (!granted) {
      await explainAlarmDenied();
      return false;
    }

    return scheduleTaskAlarmKit({ taskId: task.id, title: task.title, fireAt });
  }

  // denied
  await explainAlarmDenied();
  return false;
}

async function ensureNotificationPermissionsWithPrompt(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  const status = await getNotificationPermissionStatus();
  if (status === 'granted') return true;

  if (status === 'undetermined') {
    const wantsPermission = await askAlert(
      'Ativar lembretes?',
      'Essa tarefa tem horário. Se você não permitir notificações, não vai receber o aviso 15 minutos antes.',
      { cancel: 'Agora não', confirm: 'Permitir' },
    );
    if (!wantsPermission) return false;

    const granted = await ensureNotificationPermissions();
    if (granted) return true;

    await explainNotificationDenied();
    return false;
  }

  await explainNotificationDenied();
  return false;
}

async function explainAlarmDenied(): Promise<void> {
  const openSettings = await askAlert(
    'Alarme não autorizado',
    'Sem permissão de alarme, vamos tentar um lembrete por notificação. Você também pode ativar alarmes do One More em Ajustes.',
    { cancel: 'Continuar', confirm: 'Abrir ajustes' },
  );
  if (openSettings) {
    await openAppNotificationSettings();
  }
}

async function explainNotificationDenied(): Promise<void> {
  const openSettings = await askAlert(
    'Notificações desativadas',
    'A tarefa foi salva, mas você não vai receber o lembrete. Toque em “Ativar notificações” para abrir os ajustes do One More e ligar as notificações.',
    { cancel: 'Agora não', confirm: 'Ativar notificações' },
  );
  if (openSettings) {
    await openAppNotificationSettings();
  }
}

function askAlert(
  title: string,
  message: string,
  buttons: { cancel: string; confirm: string },
): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: buttons.cancel, style: 'cancel', onPress: () => resolve(false) },
      { text: buttons.confirm, onPress: () => resolve(true) },
    ]);
  });
}
