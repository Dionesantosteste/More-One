/**
 * AlarmKit (iOS 26+) — alarme de sistema que toca até o usuário parar.
 *
 * Load seguro: no Expo Go o `require` do NitroModules estoura erro fatal
 * (try/catch não segura). Por isso detectamos Expo Go e pulamos o load.
 * Sem módulo nativo / iOS antigo → caller cai no lembrete local.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

import { ENABLE_ALARMKIT } from '../constants/featureFlags';
import { colors } from '../constants/theme';
import type { Task } from '../types/domain';

const ALARM_IDS_KEY = '@OneMore:alarmKitIds';

type AlarmIdMap = Record<string, string>;

type AlarmKitModule = typeof import('react-native-ios-alarmkit');

let cachedModule: AlarmKitModule | null | undefined;

/** Expo Go não embute NitroModules / AlarmKit — nem tentar o require. */
function isExpoGo(): boolean {
  return Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
}

function loadModule(): AlarmKitModule | null {
  if (cachedModule !== undefined) return cachedModule;
  if (Platform.OS !== 'ios' || !ENABLE_ALARMKIT || isExpoGo()) {
    cachedModule = null;
    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedModule = require('react-native-ios-alarmkit') as AlarmKitModule;
    return cachedModule;
  } catch (error) {
    console.warn('[alarmKit] módulo nativo indisponível (use EAS/dev build):', error);
    cachedModule = null;
    return null;
  }
}

export function isAlarmKitAvailable(): boolean {
  const mod = loadModule();
  return Boolean(mod?.AlarmKit?.isSupported);
}

export async function getAlarmKitAuthorizationState(): Promise<
  'notDetermined' | 'authorized' | 'denied' | 'unavailable'
> {
  const mod = loadModule();
  if (!mod?.AlarmKit?.isSupported) return 'unavailable';
  try {
    return await mod.AlarmKit.getAuthorizationState();
  } catch {
    return 'unavailable';
  }
}

export async function requestAlarmKitAuthorization(): Promise<boolean> {
  const mod = loadModule();
  if (!mod?.AlarmKit?.isSupported) return false;
  try {
    return await mod.AlarmKit.requestAuthorization();
  } catch (error) {
    console.warn('[alarmKit] falha ao pedir autorização:', error);
    return false;
  }
}

/**
 * Agenda alarme one-shot no horário (já com offset aplicado).
 * Retorna true se agendou; false se indisponível/falhou (caller usa fallback).
 */
export async function scheduleTaskAlarmKit(input: {
  taskId: string;
  title: string;
  fireAt: Date;
}): Promise<boolean> {
  const mod = loadModule();
  if (!mod?.AlarmKit?.isSupported) return false;

  if (input.fireAt.getTime() <= Date.now()) {
    console.log('[alarmKit] horário já passou, não agendando');
    return false;
  }

  try {
    const authorized = await mod.AlarmKit.requestAuthorization();
    if (!authorized) return false;

    const alarmId = await ensureAlarmUuid(input.taskId);
    const config = mod.AlarmConfigurationFactory.alarm({
      schedule: {
        type: 'fixed',
        date: input.fireAt.getTime(),
      },
      attributes: {
        presentation: {
          alert: {
            title: input.title,
            stopButton: {
              text: 'Parar',
              textColor: '#FFFFFF',
              systemImageName: 'stop.circle.fill',
            },
          },
        },
        tintColor: colors.primary,
        metadata: { taskId: input.taskId },
      },
    });

    await mod.AlarmKitManager.shared.scheduleOrReschedule(alarmId, config);
    return true;
  } catch (error) {
    console.warn('[alarmKit] falha ao agendar:', error);
    return false;
  }
}

export async function cancelTaskAlarmKit(taskId: string): Promise<void> {
  const mod = loadModule();
  if (!mod?.AlarmKit?.isSupported) {
    await forgetAlarmUuid(taskId);
    return;
  }

  try {
    const map = await loadAlarmIds();
    const alarmId = map[`task:${taskId}`];
    if (alarmId) {
      await mod.AlarmKit.cancel(alarmId);
    }
  } catch (error) {
    console.warn('[alarmKit] falha ao cancelar:', error);
  } finally {
    await forgetAlarmUuid(taskId);
  }
}

async function ensureAlarmUuid(taskId: string): Promise<string> {
  const map = await loadAlarmIds();
  const key = `task:${taskId}`;
  const existing = map[key];
  if (existing) return existing;

  const id = Crypto.randomUUID();
  map[key] = id;
  await AsyncStorage.setItem(ALARM_IDS_KEY, JSON.stringify(map));
  return id;
}

async function forgetAlarmUuid(taskId: string): Promise<void> {
  const map = await loadAlarmIds();
  const key = `task:${taskId}`;
  if (!(key in map)) return;
  delete map[key];
  await AsyncStorage.setItem(ALARM_IDS_KEY, JSON.stringify(map));
}

async function loadAlarmIds(): Promise<AlarmIdMap> {
  try {
    const raw = await AsyncStorage.getItem(ALARM_IDS_KEY);
    return raw ? (JSON.parse(raw) as AlarmIdMap) : {};
  } catch {
    return {};
  }
}

/** Util para testes / UI — calcula Date do lembrete a partir da tarefa. */
export function reminderFireDate(task: Pick<Task, 'date' | 'time' | 'reminderOffsetMin'>, offsetMin: number): Date | null {
  if (!task.time) return null;
  const [hours, minutes] = task.time.split(':').map(Number);
  const [year, month, day] = task.date.split('-').map(Number);
  if (![hours, minutes, year, month, day].every(Number.isFinite)) return null;

  const target = new Date(year, month - 1, day, hours, minutes);
  target.setMinutes(target.getMinutes() - offsetMin);
  return target;
}
