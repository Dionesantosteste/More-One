/**
 * JourneyRuns — inscrição do usuário numa jornada curada.
 *
 * Coleção top-level `journeyRuns`. Soft-fail: miss não zera o progresso.
 */

import { addDays } from 'date-fns';
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';

import type { Goal, Habit, HabitLog, System } from '../types/domain';
import type { Journey, JourneyRun, StartJourneyResult } from '../types/journey';
import { goalTypeForHabitKind } from '../types/journey';
import { formatDay, proposeSystem } from '../utils/goalEngine';
import { computeShareUnlocks } from '../utils/journeyEngine';
import { db, newId, pruneUndefined } from './firebase';
import { createGoal } from './goals';
import { createHabit } from './habits';
import { listLogsForDate } from './habitLogs';
import { getJourney } from './journeys';
import { createSystemFromProposal } from './systems';

export const JOURNEY_RUNS_COLLECTION = 'journeyRuns';

export type JourneyRunFailure =
  | 'not_found'
  | 'inactive'
  | 'already_active'
  | 'run_not_active'
  | 'day_already_logged';

export class JourneyRunError extends Error {
  constructor(readonly reason: JourneyRunFailure) {
    super(reason);
    this.name = 'JourneyRunError';
  }
}

export async function getJourneyRun(id: string): Promise<JourneyRun | null> {
  const snap = await getDoc(doc(db, JOURNEY_RUNS_COLLECTION, id));
  return snap.exists() ? (snap.data() as JourneyRun) : null;
}

export async function listJourneyRuns(
  uid: string,
  status?: JourneyRun['status'],
): Promise<JourneyRun[]> {
  const snap = await getDocs(
    query(collection(db, JOURNEY_RUNS_COLLECTION), where('uid', '==', uid)),
  );
  return snap.docs
    .map((d) => d.data() as JourneyRun)
    .filter((r) => (status ? r.status === status : true))
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export async function getActiveJourneyRun(uid: string): Promise<JourneyRun | null> {
  const active = await listJourneyRuns(uid, 'active');
  return active[0] ?? null;
}

/**
 * Trava em memória contra o duplo-toque em "Começar desafio": a checagem de
 * `already_active` faz leitura + escrita separadas (sem transação), então um
 * segundo toque antes do primeiro terminar veria "nenhuma ativa" e criaria
 * uma segunda cadeia inteira. Isso fecha a janela de corrida no mesmo
 * processo — não protege contra dois dispositivos simultâneos, caso raro
 * que exigiria transação cruzando coleções.
 */
const startingUids = new Set<string>();

/**
 * Inicia uma jornada: instala Meta→Sistema→Hábito para cada pilar e cria a run.
 * MVP: no máximo 1 jornada ativa.
 *
 * A run é gravada ANTES da cadeia de Goal/System/Habit, com `linkedGoalIds`/
 * `linkedHabitIds` vazios, e atualizada a cada hábito instalado. Sem isso,
 * uma falha no meio do loop (rede cai no 2º hábito, por exemplo) deixava
 * Goal/System/Habit órfãos — gravados, mas sem nenhuma run referenciando-os.
 * Gravando a run primeiro, uma falha no meio deixa rastro parcial e
 * recuperável em vez de lixo invisível.
 */
export async function startJourney(uid: string, journeyId: string): Promise<StartJourneyResult> {
  if (startingUids.has(uid)) throw new JourneyRunError('already_active');

  const journey = getJourney(journeyId);
  if (!journey) throw new JourneyRunError('not_found');
  if (!journey.active) throw new JourneyRunError('inactive');

  startingUids.add(uid);
  try {
    const existing = await getActiveJourneyRun(uid);
    if (existing) throw new JourneyRunError('already_active');

    const now = new Date();
    const startDate = formatDay(now);
    const deadline = formatDay(addDays(now, journey.durationDays - 1));

    const runId = newId(JOURNEY_RUNS_COLLECTION);
    const runRef = doc(db, JOURNEY_RUNS_COLLECTION, runId);
    let run: JourneyRun = pruneUndefined({
      id: runId,
      uid,
      journeyId: journey.id,
      status: 'active' as const,
      startedAt: now.toISOString(),
      createdAt: now.toISOString(),
      startDate,
      currentDay: 1,
      completedDays: 0,
      skippedOrMissedDays: 0,
      linkedHabitIds: [] as string[],
      linkedGoalIds: [] as string[],
      dayLogs: {},
      shareUnlocked: ['started'] as JourneyRun['shareUnlocked'],
    });
    await setDoc(runRef, run);

    const linkedGoalIds: string[] = [];
    const linkedHabitIds: string[] = [];

    for (const template of journey.habits) {
      const goalType = goalTypeForHabitKind(template.kind);
      const daily = template.dailyTarget ?? 1;
      const target =
        goalType === 'frequency' ? journey.durationDays : journey.durationDays * daily;
      const unit =
        template.unit ??
        (goalType === 'frequency' ? 'dias' : goalType === 'duration' ? 'min' : 'unidades');

      const goal: Goal = await createGoal(uid, {
        type: goalType,
        title: `${journey.title}: ${template.title}`,
        target,
        unit,
        deadline,
        current: 0,
      });

      const proposal = proposeSystem({
        type: goalType,
        target,
        unit,
        deadline,
        current: 0,
        startDate,
        title: template.title,
        frequency: 'daily',
      });

      const system: System = await createSystemFromProposal(uid, goal.id, proposal);
      const habit: Habit = await createHabit(uid, {
        systemId: system.id,
        goalId: goal.id,
        title: template.title,
      });

      linkedGoalIds.push(goal.id);
      linkedHabitIds.push(habit.id);
      // Grava a cada iteração: se a próxima falhar, a run fica com o que já
      // foi ligado até aqui em vez de zero.
      await updateDoc(runRef, { linkedGoalIds, linkedHabitIds });
    }

    run = { ...run, linkedGoalIds, linkedHabitIds };
    return { run, journey };
  } finally {
    startingUids.delete(uid);
  }
}

async function persistRun(run: JourneyRun, journey: Journey): Promise<JourneyRun> {
  const shareUnlocked = computeShareUnlocks(run, journey.durationDays);
  const next: JourneyRun = { ...run, shareUnlocked };
  await setDoc(doc(db, JOURNEY_RUNS_COLLECTION, run.id), pruneUndefined(next));
  return next;
}

/** Marca o dia de calendário como completo e avança currentDay (soft). */
export async function completeJourneyDay(
  runId: string,
  date: string = formatDay(),
): Promise<JourneyRun> {
  const run = await getJourneyRun(runId);
  if (!run) throw new JourneyRunError('not_found');
  if (run.status !== 'active') throw new JourneyRunError('run_not_active');
  if (run.dayLogs[date]) throw new JourneyRunError('day_already_logged');

  const journey = getJourney(run.journeyId);
  if (!journey) throw new JourneyRunError('not_found');

  const completedDays = run.completedDays + 1;
  const finished = completedDays >= journey.durationDays;

  const updated: JourneyRun = {
    ...run,
    dayLogs: { ...run.dayLogs, [date]: 'completed' },
    completedDays,
    currentDay: Math.min(journey.durationDays, run.currentDay + 1),
    status: finished ? 'completed' : 'active',
    completedAt: finished ? new Date().toISOString() : run.completedAt,
  };

  return persistRun(updated, journey);
}

/** Soft-fail: registra miss sem zerar. */
export async function missJourneyDay(
  runId: string,
  date: string = formatDay(),
): Promise<JourneyRun> {
  const run = await getJourneyRun(runId);
  if (!run) throw new JourneyRunError('not_found');
  if (run.status !== 'active') throw new JourneyRunError('run_not_active');
  if (run.dayLogs[date]) throw new JourneyRunError('day_already_logged');

  const journey = getJourney(run.journeyId);
  if (!journey) throw new JourneyRunError('not_found');

  const updated: JourneyRun = {
    ...run,
    dayLogs: { ...run.dayLogs, [date]: 'missed' },
    skippedOrMissedDays: run.skippedOrMissedDays + 1,
    lastMissedAt: new Date().toISOString(),
    // Avança o ponteiro do programa para não travar no mesmo "dia N"
    currentDay: Math.min(journey.durationDays, run.currentDay + 1),
  };

  return persistRun(updated, journey);
}

/**
 * Fecha o dia sozinho quando todos os hábitos ligados à jornada já foram
 * marcados como concluídos hoje na tela Hoje.
 *
 * Antes disso, "marcar os hábitos na Hoje" e "fechar o dia da jornada" eram
 * dois passos manuais desconectados — fácil esquecer o segundo e a jornada
 * ficar travada num dia que, na prática, já foi cumprido. `logsForDate`
 * opcional evita uma segunda leitura quando a tela já buscou os check-ins
 * do dia por outro motivo.
 */
export async function syncJourneyDayFromHabits(
  uid: string,
  run: JourneyRun,
  date: string = formatDay(),
  logsForDate?: HabitLog[],
): Promise<{ run: JourneyRun; autoCompleted: boolean }> {
  if (run.status !== 'active' || run.dayLogs[date] || run.linkedHabitIds.length === 0) {
    return { run, autoCompleted: false };
  }

  const logs = logsForDate ?? (await listLogsForDate(uid, date));
  const doneHabitIds = new Set(logs.filter((l) => l.completed).map((l) => l.habitId));
  const allDone = run.linkedHabitIds.every((habitId) => doneHabitIds.has(habitId));
  if (!allDone) return { run, autoCompleted: false };

  try {
    const updated = await completeJourneyDay(run.id, date);
    return { run: updated, autoCompleted: true };
  } catch {
    // Corrida com um "Concluir dia" manual no mesmo instante: mantém o run atual.
    return { run, autoCompleted: false };
  }
}

export async function abandonJourneyRun(runId: string): Promise<JourneyRun> {
  const run = await getJourneyRun(runId);
  if (!run) throw new JourneyRunError('not_found');
  if (run.status !== 'active') throw new JourneyRunError('run_not_active');

  const updated: JourneyRun = { ...run, status: 'abandoned' };
  await updateDoc(doc(db, JOURNEY_RUNS_COLLECTION, run.id), { status: 'abandoned' });
  return updated;
}
