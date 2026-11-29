/**
 * Notificações locais via expo-notifications.
 * Lembretes para hábitos e tarefas — sem push server, apenas scheduling local.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

const NOTIFICATION_IDS_KEY = '@OneMore:notificationIds';

interface NotificationIdMap {
  [key: string]: string | string[];
}

/**
 * Garante permissões de notificação. Retorna true se concedida.
 * Pede permissão apenas quando necessário (não no app launch).
 */
export async function ensureNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  
  if (existingStatus === 'granted') return true;

  if (existingStatus !== 'denied') {
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  }

  return false;
}

/**
 * Verifica status atual da permissão sem pedir.
 */
export async function getNotificationPermissionStatus(): Promise<'granted' | 'denied' | 'undetermined'> {
  if (Platform.OS === 'web') return 'denied';
  
  const { status } = await Notifications.getPermissionsAsync();
  
  if (status === 'granted') return 'granted';
  if (status === 'denied') return 'denied';
  return 'undetermined';
}

/**
 * Abre a tela de ajustes do app para o usuário permitir notificações.
 * - iOS: página do One More em Ajustes (a Apple não permite ir direto ao toggle).
 * - Android: tela de notificações do app.
 */
export async function openAppNotificationSettings(): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    if (Platform.OS === 'android') {
      const pkg = Constants.expoConfig?.android?.package ?? 'com.onemore.habittracker';

      await Linking.sendIntent('android.settings.APP_NOTIFICATION_SETTINGS', [
        { key: 'android.provider.extra.APP_PACKAGE', value: pkg },
      ]);
      return;
    }

    // iOS: abre Ajustes → One More (usuário toca em Notificações).
    await Linking.openSettings();
  } catch (error) {
    console.warn('[notifications] falha ao abrir configurações:', error);
    await Linking.openSettings().catch(() => {});
  }
}

/**
 * Carrega mapa de IDs de notificações agendadas do AsyncStorage.
 */
async function loadNotificationIds(): Promise<NotificationIdMap> {
  try {
    const raw = await AsyncStorage.getItem(NOTIFICATION_IDS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/**
 * Salva mapa de IDs de notificações.
 */
async function saveNotificationIds(map: NotificationIdMap): Promise<void> {
  await AsyncStorage.setItem(NOTIFICATION_IDS_KEY, JSON.stringify(map));
}

/**
 * Agenda lembrete para um hábito.
 * @param habitId ID do hábito
 * @param title Título da notificação
 * @param time Horário no formato 'HH:mm'
 * @param weekdays Array de dias da semana [0=Dom..6=Sáb]. Se omitido, agenda diariamente.
 */
export async function scheduleHabitReminder({
  habitId,
  title,
  time,
  weekdays,
}: {
  habitId: string;
  title: string;
  time: string;
  weekdays?: number[];
}): Promise<void> {
  // Cancela notificações anteriores para esse hábito
  await cancelHabitReminder(habitId);

  const [hours, minutes] = time.split(':').map(Number);
  
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    console.warn('[notifications] Formato de hora inválido:', time);
    return;
  }

  const ids: string[] = [];
  
  // Se não especificar weekdays, agenda diariamente
  if (!weekdays || weekdays.length === 0) {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'One More',
        body: title,
        sound: true,
        priority: Notifications.AndroidNotificationPriority.HIGH,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: hours,
        minute: minutes,
      },
    });
    ids.push(id);
  } else {
    // Agenda um trigger para cada dia da semana
    for (const weekday of weekdays) {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: 'One More',
          body: title,
          sound: true,
          priority: Notifications.AndroidNotificationPriority.HIGH,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday: weekday === 0 ? 1 : weekday + 1, // expo usa 1=Dom..7=Sáb
          hour: hours,
          minute: minutes,
        },
      });
      ids.push(id);
    }
  }

  // Salva IDs para permitir cancelamento futuro
  const map = await loadNotificationIds();
  map[`habit:${habitId}`] = ids.length === 1 ? ids[0] : ids;
  await saveNotificationIds(map);
}

/**
 * Cancela lembrete de um hábito.
 */
export async function cancelHabitReminder(habitId: string): Promise<void> {
  const map = await loadNotificationIds();
  const key = `habit:${habitId}`;
  const stored = map[key];

  if (!stored) return;

  const ids = Array.isArray(stored) ? stored : [stored];
  
  for (const id of ids) {
    await Notifications.cancelScheduledNotificationAsync(id);
  }

  delete map[key];
  await saveNotificationIds(map);
}

/**
 * Agenda lembrete para uma tarefa.
 * @param taskId ID da tarefa
 * @param title Título da notificação
 * @param date Data da tarefa 'YYYY-MM-DD'
 * @param time Horário 'HH:mm'
 * @param offsetMin Minutos antes do horário para notificar (padrão: 15)
 */
export async function scheduleTaskReminder({
  taskId,
  title,
  date,
  time,
  offsetMin = 15,
}: {
  taskId: string;
  title: string;
  date: string;
  time: string;
  offsetMin?: number;
}): Promise<void> {
  // Cancela notificação anterior para essa tarefa
  await cancelTaskReminder(taskId);

  const [hours, minutes] = time.split(':').map(Number);
  const [year, month, day] = date.split('-').map(Number);

  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || 
      !Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    console.warn('[notifications] Formato de data/hora inválido:', { date, time });
    return;
  }

  // Calcula o timestamp da notificação
  const targetDate = new Date(year, month - 1, day, hours, minutes);
  targetDate.setMinutes(targetDate.getMinutes() - offsetMin);

  // Não agenda se já passou
  if (targetDate.getTime() <= Date.now()) {
    console.log('[notifications] Data da tarefa já passou, não agendando:', targetDate);
    return;
  }

  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: 'One More',
      body: offsetMin > 0 ? `${title} em ${offsetMin} min` : title,
      sound: true,
      priority: Notifications.AndroidNotificationPriority.HIGH,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: targetDate,
    },
  });

  // Salva ID
  const map = await loadNotificationIds();
  map[`task:${taskId}`] = id;
  await saveNotificationIds(map);
}

/**
 * Cancela lembrete de uma tarefa.
 */
export async function cancelTaskReminder(taskId: string): Promise<void> {
  const map = await loadNotificationIds();
  const key = `task:${taskId}`;
  const id = map[key];

  if (!id || typeof id !== 'string') return;

  await Notifications.cancelScheduledNotificationAsync(id);
  delete map[key];
  await saveNotificationIds(map);
}

/**
 * Cancela todas as notificações agendadas e limpa o mapa.
 */
export async function cancelAllNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await AsyncStorage.removeItem(NOTIFICATION_IDS_KEY);
}

/**
 * Configura o handler de notificações para exibir em foreground.
 */
export function setupNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}
