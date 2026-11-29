import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { fromKey, isTime } from '@/lib/dates';
import type { Habit, Task, Weekday } from '@/types';

/**
 * Lembretes locais. Não usam push (o perfil da App Store não tem esse entitlement),
 * então funcionam offline e sem servidor.
 */

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const next = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return next.granted;
}

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('lembretes', {
    name: 'Lembretes',
    // eslint-disable-next-line import/namespace -- enum reexportado via `export *`
    importance: Notifications.AndroidImportance.HIGH,
  });
}

const tag = (kind: 'habit' | 'task', id: string) => `${kind}:${id}`;

async function cancelTagged(prefix: string) {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    all
      .filter((n) => typeof n.content.data?.tag === 'string' && (n.content.data.tag as string).startsWith(prefix))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

/** Lembrete recorrente do hábito, nos dias da agenda. */
export async function scheduleHabitReminder(habit: Habit): Promise<void> {
  await cancelTagged(tag('habit', habit.id));
  if (habit.archived || !isTime(habit.reminderTime)) return;
  if (!(await ensurePermission())) return;
  await ensureChannel();
  const [hour, minute] = habit.reminderTime.split(':').map(Number);
  const content = {
    title: habit.title,
    body: 'Hora do seu +1 de hoje.',
    data: { tag: tag('habit', habit.id), route: '/' },
  };
  const s = habit.schedule;
  if (s.type === 'weekdays') {
    await Promise.all(
      s.days.map((d: Weekday) =>
        Notifications.scheduleNotificationAsync({
          content,
          trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: d + 1, hour, minute, channelId: 'lembretes' },
        }),
      ),
    );
    return;
  }
  await Notifications.scheduleNotificationAsync({
    content,
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: 'lembretes' },
  });
}

export async function cancelHabitReminder(habitId: string) {
  await cancelTagged(tag('habit', habitId));
}

/** Lembrete único da tarefa no horário (nível "time sensitive" para furar o modo foco). */
export async function scheduleTaskReminder(task: Pick<Task, 'id' | 'title' | 'date' | 'time' | 'done'>): Promise<void> {
  await cancelTagged(tag('task', task.id));
  if (task.done || !isTime(task.time)) return;
  const when = fromKey(task.date);
  const [h, m] = task.time.split(':').map(Number);
  when.setHours(h, m, 0, 0);
  if (when.getTime() <= Date.now()) return;
  if (!(await ensurePermission())) return;
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: task.title,
      body: `Agora, ${task.time}.`,
      data: { tag: tag('task', task.id), route: '/' },
      interruptionLevel: 'timeSensitive',
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: 'lembretes' },
  });
}

export async function cancelTaskReminder(taskId: string) {
  await cancelTagged(tag('task', taskId));
}

export async function cancelAllReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
