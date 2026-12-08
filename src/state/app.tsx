import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { JOURNEY_CATALOG } from '@/data/challenges';
import { addDays, todayKey } from '@/lib/dates';
import { auth, clean, db, nowIso } from '@/lib/firebase';
import { cancelHabitReminder, cancelTaskReminder, scheduleHabitReminder, scheduleTaskReminder } from '@/lib/notifications';
import { distribute } from '@/lib/planner';
import { FREE_LIMITS, getCustomerInfo, initPurchases, isPro as entitlementActive, onCustomerInfo, resetPurchases } from '@/lib/purchases';
import { dayStatus, indexLogs, type LogIndex } from '@/lib/stats';
import type { ChallengeRun, Couple, DateKey, Draft, Goal, Habit, HabitLog, Journey, Task, UserProfile } from '@/types';

const U = 'om2_users';
const C = 'om2_couples';
const I = 'om2_invites';

const userDoc = (uid: string) => doc(db, U, uid);
const sub = (uid: string, name: string) => collection(db, U, uid, name);
const newId = (uid: string, name: string) => doc(sub(uid, name)).id;

/** Projeto de dados de cada snapshot com `id`. */
function withIds<T>(snap: { docs: { id: string; data: () => unknown }[] }): T[] {
  return snap.docs.map((d) => ({ ...(d.data() as object), id: d.id }) as T);
}

export type LimitReason = 'habits' | 'goals' | 'challenge' | 'assistant';

interface AppState {
  /** Fontes/autenticação prontos para desenhar a primeira tela. */
  authReady: boolean;
  /** Perfil do usuário logado já carregou (ou não há usuário). */
  ready: boolean;
  /** Erro ao ler os dados no Firebase (ex.: regras sem permissão). */
  dataError: { uid: string; message: string } | null;
  retryData: () => void;
  user: User | null;
  profile: UserProfile | null;
  isPro: boolean;
  today: DateKey;
  habits: Habit[];
  goals: Goal[];
  tasks: Task[];
  runs: ChallengeRun[];
  logs: HabitLog[];
  logIndex: LogIndex;
  couple: Couple | null;
  coupleGoals: Goal[];
  coupleTasks: Task[];
  partnerUid: string | null;
  partnerName: string | null;
}

interface AppActions {
  setProOverride: (value: boolean) => void;
  saveProfile: (data: Partial<UserProfile>) => Promise<void>;
  canCreate: (what: LimitReason) => boolean;
  createHabit: (h: Pick<Habit, 'title' | 'schedule' | 'reminderTime'> & Partial<Habit>) => Promise<string>;
  updateHabit: (id: string, data: Partial<Habit>) => Promise<void>;
  archiveHabit: (id: string) => Promise<void>;
  toggleCheckIn: (habit: Habit, date?: DateKey) => Promise<void>;
  applyDraft: (draft: Draft) => Promise<{ route: string }>;
  updateGoal: (goal: Goal, data: Partial<Goal>) => Promise<void>;
  archiveGoal: (goal: Goal) => Promise<void>;
  createTask: (t: Pick<Task, 'title' | 'date' | 'time'>, shared?: boolean) => Promise<void>;
  toggleTask: (task: Task, shared?: boolean) => Promise<void>;
  /** Muda título, data e/ou horário (`time: null` tira o horário) e reagenda o lembrete. */
  updateTask: (task: Task, shared: boolean, patch: Partial<Pick<Task, 'title' | 'date' | 'time'>>) => Promise<void>;
  deleteTask: (task: Task, shared?: boolean) => Promise<void>;
  startChallenge: (journey: Journey, startDate: DateKey, withPartner: boolean) => Promise<string>;
  toggleChallengeStep: (run: ChallengeRun, day: number, step: number, totalSteps: number) => Promise<void>;
  abandonChallenge: (run: ChallengeRun) => Promise<void>;
  createInvite: () => Promise<string>;
  joinCouple: (code: string) => Promise<void>;
  leaveCouple: () => Promise<void>;
  sendNudge: () => Promise<void>;
  deleteAllData: () => Promise<void>;
}

const Ctx = createContext<(AppState & AppActions) | null>(null);

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp fora do AppProvider');
  return v;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  // Estados "com chave": quando a chave muda (outro usuário/casal), o valor antigo some sozinho.
  const [profileSnap, setProfileSnap] = useState<{ uid: string; data: UserProfile | null } | null>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [runs, setRuns] = useState<ChallengeRun[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [coupleSnap, setCouple] = useState<{ cid: string; value: Couple | null } | null>(null);
  const [coupleGoalsSnap, setCoupleGoals] = useState<{ cid: string; value: Goal[] } | null>(null);
  const [coupleTasksSnap, setCoupleTasks] = useState<{ cid: string; value: Task[] } | null>(null);
  const [entitled, setEntitled] = useState(false);
  const [proOverride, setProOverride] = useState(process.env.EXPO_PUBLIC_FORCE_PRO === '1');
  const [today, setToday] = useState(todayKey());
  const [dataError, setDataError] = useState<{ uid: string; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Vira o dia sem reabrir o app.
  useEffect(() => {
    const t = setInterval(() => setToday((prev) => (prev === todayKey() ? prev : todayKey())), 60_000);
    return () => clearInterval(t);
  }, []);

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u);
        setAuthReady(true);
        if (!u) void resetPurchases();
      }),
    [],
  );

  // Assinatura Pro (RevenueCat).
  useEffect(() => {
    if (!user) return;
    let off = () => {};
    void (async () => {
      try {
        await initPurchases(user.uid);
        setEntitled(entitlementActive(await getCustomerInfo()));
        off = onCustomerInfo((info) => setEntitled(entitlementActive(info)));
      } catch (e) {
        console.warn('[purchases]', e);
      }
    })();
    return () => off();
  }, [user]);

  // Dados do usuário.
  useEffect(() => {
    if (!user) return;
    const uid = user.uid;
    const since = addDays(todayKey(), -400);
    const fail = (e: { code?: string; message: string }) => {
      console.warn('[firestore]', e.code, e.message);
      setDataError({
        uid,
        message: e.code === 'permission-denied' ? 'O servidor recusou o acesso aos seus dados (permissão).' : 'Não foi possível carregar seus dados agora.',
      });
    };
    const offs = [
      onSnapshot(
        userDoc(uid),
        (s) => {
          setDataError(null);
          setProfileSnap({ uid, data: s.exists() ? (s.data() as UserProfile) : null });
        },
        fail,
      ),
      onSnapshot(sub(uid, 'habits'), (s) => setHabits(withIds<Habit>(s).filter((h) => !h.archived).sort((a, b) => a.createdAt.localeCompare(b.createdAt))), fail),
      onSnapshot(sub(uid, 'goals'), (s) => setGoals(withIds<Goal>(s).filter((g) => g.status !== 'archived')), fail),
      onSnapshot(sub(uid, 'tasks'), (s) => setTasks(withIds<Task>(s)), fail),
      onSnapshot(sub(uid, 'runs'), (s) => setRuns(withIds<ChallengeRun>(s)), fail),
      onSnapshot(query(sub(uid, 'logs'), where('date', '>=', since)), (s) => setLogs(withIds<HabitLog>(s)), fail),
    ];
    return () => offs.forEach((o) => o());
  }, [user, attempt]);

  const profileReady = !user || profileSnap?.uid === user.uid;
  const profile = user && profileSnap?.uid === user.uid ? profileSnap.data : null;

  // Casal.
  const coupleId = profile?.coupleId ?? null;
  useEffect(() => {
    if (!coupleId) return;
    const cid = coupleId;
    const offs = [
      onSnapshot(doc(db, C, cid), (s) => setCouple({ cid, value: s.exists() ? { ...(s.data() as Couple), id: s.id } : null })),
      onSnapshot(collection(db, C, cid, 'goals'), (s) => setCoupleGoals({ cid, value: withIds<Goal>(s).filter((g) => g.status !== 'archived') })),
      onSnapshot(collection(db, C, cid, 'tasks'), (s) => setCoupleTasks({ cid, value: withIds<Task>(s) })),
    ];
    return () => offs.forEach((o) => o());
  }, [coupleId]);
  const couple = coupleId && coupleSnap?.cid === coupleId ? coupleSnap.value : null;
  const coupleGoals = useMemo(() => (coupleId && coupleGoalsSnap?.cid === coupleId ? coupleGoalsSnap.value : []), [coupleId, coupleGoalsSnap]);
  const coupleTasks = useMemo(() => (coupleId && coupleTasksSnap?.cid === coupleId ? coupleTasksSnap.value : []), [coupleId, coupleTasksSnap]);

  const uid = user?.uid ?? '';
  const isPro = entitled || proOverride;
  const logIndex = useMemo(() => indexLogs(logs), [logs]);
  const partnerUid = couple?.members.find((m) => m !== uid) ?? null;
  const partnerName = partnerUid ? (couple?.names[partnerUid] ?? 'Parceiro') : null;

  const canCreate = useCallback(
    (what: LimitReason) => {
      if (isPro) return true;
      if (what === 'habits') return habits.length < FREE_LIMITS.habits;
      if (what === 'goals') return goals.filter((g) => g.status === 'active').length + coupleGoals.length < FREE_LIMITS.goals;
      return true;
    },
    [isPro, habits.length, goals, coupleGoals.length],
  );

  const goalRef = useCallback(
    (goal: Pick<Goal, 'id' | 'coupleId'>): DocumentReference =>
      goal.coupleId ? doc(db, C, goal.coupleId, 'goals', goal.id) : doc(db, U, uid, 'goals', goal.id),
    [uid],
  );

  const saveProfile = useCallback(
    async (data: Partial<UserProfile>) => {
      await setDoc(userDoc(uid), clean({ createdAt: profile?.createdAt ?? nowIso(), ...data }), { merge: true });
    },
    [uid, profile?.createdAt],
  );

  const createHabit: AppActions['createHabit'] = useCallback(
    async (h) => {
      const id = newId(uid, 'habits');
      const habit: Habit = clean({ archived: false, createdAt: nowIso(), ...h, id }) as Habit;
      const { id: _omit, ...data } = habit;
      await setDoc(doc(db, U, uid, 'habits', id), data);
      void scheduleHabitReminder(habit).catch(() => {});
      return id;
    },
    [uid],
  );

  const updateHabit = useCallback(
    async (id: string, data: Partial<Habit>) => {
      await updateDoc(doc(db, U, uid, 'habits', id), clean(data as Record<string, unknown>));
      const current = habits.find((h) => h.id === id);
      if (current) void scheduleHabitReminder({ ...current, ...data }).catch(() => {});
    },
    [uid, habits],
  );

  const archiveHabit = useCallback(
    async (id: string) => {
      await updateDoc(doc(db, U, uid, 'habits', id), { archived: true });
      void cancelHabitReminder(id).catch(() => {});
    },
    [uid],
  );

  /** Quanto o check-in soma na meta ligada. */
  const amountFor = useCallback(
    (habit: Habit, date: DateKey): number => {
      if (!habit.goalId) return 0;
      const goal = [...goals, ...coupleGoals].find((g) => g.id === habit.goalId);
      if (!goal) return 0;
      if (goal.reading) {
        const planned = goal.reading.perDay[date];
        if (planned) return planned;
        const left = Math.max(0, goal.target - goal.current);
        const futureDays = Object.keys(goal.reading.perDay).filter((d) => d >= date).length || 1;
        return distribute(left, futureDays)[0] ?? 0;
      }
      return habit.goalIncrement ?? 1;
    },
    [goals, coupleGoals],
  );

  const toggleCheckIn = useCallback(
    async (habit: Habit, date: DateKey = today) => {
      const logId = `${habit.id}_${date}`;
      const logRef = doc(db, U, uid, 'logs', logId);
      const goal = habit.goalId ? [...goals, ...coupleGoals].find((g) => g.id === habit.goalId) : undefined;
      const existing = logIndex.get(`${habit.id}|${date}`);
      const batch = writeBatch(db);
      if (existing) {
        batch.delete(logRef);
        if (goal && existing.amount) {
          batch.update(goalRef(goal), goal.coupleId ? { current: increment(-existing.amount), [`contributions.${uid}`]: increment(-existing.amount) } : { current: increment(-existing.amount) });
        }
      } else {
        const amount = amountFor(habit, date);
        batch.set(logRef, { habitId: habit.id, date, amount, createdAt: nowIso() });
        if (goal && amount) {
          batch.update(goalRef(goal), goal.coupleId ? { current: increment(amount), [`contributions.${uid}`]: increment(amount) } : { current: increment(amount) });
        }
      }
      await batch.commit();
      if (goal && !existing) {
        const next = goal.current + amountFor(habit, date);
        if (next >= goal.target && goal.status === 'active') await updateDoc(goalRef(goal), { status: 'done' });
      }
    },
    [uid, today, goals, coupleGoals, logIndex, amountFor, goalRef],
  );

  const createTask = useCallback(
    async (t: Pick<Task, 'title' | 'date' | 'time'>, shared = false) => {
      const ref = shared && coupleId ? doc(collection(db, C, coupleId, 'tasks')) : doc(sub(uid, 'tasks'));
      const task = clean({ ...t, done: false, createdAt: nowIso(), ownerUid: uid, assignee: shared ? ('both' as const) : undefined });
      await setDoc(ref, task);
      void scheduleTaskReminder({ ...task, id: ref.id }).catch(() => {});
    },
    [uid, coupleId],
  );

  const taskRef = useCallback(
    (task: Task, shared: boolean) => (shared && coupleId ? doc(db, C, coupleId, 'tasks', task.id) : doc(db, U, uid, 'tasks', task.id)),
    [uid, coupleId],
  );

  const toggleTask = useCallback(
    async (task: Task, shared = false) => {
      await updateDoc(taskRef(task, shared), { done: !task.done });
      if (!task.done) void cancelTaskReminder(task.id).catch(() => {});
      else void scheduleTaskReminder({ ...task, done: false }).catch(() => {});
    },
    [taskRef],
  );

  const updateTask = useCallback(
    async (task: Task, shared: boolean, patch: Partial<Pick<Task, 'title' | 'date' | 'time'>>) => {
      const changes: Partial<Pick<Task, 'title' | 'date' | 'time'>> = {};
      if (patch.title !== undefined) changes.title = patch.title.trim();
      if (patch.date !== undefined) changes.date = patch.date;
      if (patch.time !== undefined) changes.time = patch.time || null;
      await updateDoc(taskRef(task, shared), changes);
      void scheduleTaskReminder({ ...task, ...changes }).catch(() => {});
    },
    [taskRef],
  );

  const deleteTask = useCallback(
    async (task: Task, shared = false) => {
      await deleteDoc(taskRef(task, shared));
      void cancelTaskReminder(task.id).catch(() => {});
    },
    [taskRef],
  );

  const startChallenge = useCallback(
    async (journey: Journey, startDate: DateKey, withPartner: boolean) => {
      const runId = newId(uid, 'runs');
      const habitId = newId(uid, 'habits');
      const habit: Habit = {
        id: habitId,
        title: journey.habits[0]?.title ?? journey.title,
        schedule: { type: 'daily' },
        runId,
        archived: false,
        createdAt: `${startDate}T00:00:00.000Z` < nowIso() ? nowIso() : `${startDate}T00:00:00.000Z`,
      };
      const run: Omit<ChallengeRun, 'id'> = clean({
        challengeId: journey.id,
        startDate,
        completedDays: [],
        steps: {},
        habitId,
        coupleId: withPartner ? coupleId : null,
        status: 'active' as const,
        createdAt: nowIso(),
      });
      const batch = writeBatch(db);
      const { id: _h, ...habitData } = habit;
      batch.set(doc(db, U, uid, 'habits', habitId), habitData);
      batch.set(doc(db, U, uid, 'runs', runId), run);
      await batch.commit();
      return runId;
    },
    [uid, coupleId],
  );

  const toggleChallengeStep = useCallback(
    async (run: ChallengeRun, day: number, step: number, totalSteps: number) => {
      const current = run.steps[String(day)] ?? [];
      const next = current.includes(step) ? current.filter((s) => s !== step) : [...current, step];
      const dayDone = next.length >= totalSteps;
      const journey = JOURNEY_CATALOG.find((j) => j.id === run.challengeId);
      const completedDays = dayDone ? Array.from(new Set([...run.completedDays, day])) : run.completedDays.filter((d) => d !== day);
      const finished = !!journey && completedDays.length >= journey.durationDays;
      await updateDoc(doc(db, U, uid, 'runs', run.id), {
        [`steps.${day}`]: next,
        completedDays,
        status: finished ? 'completed' : 'active',
      });
      // O hábito do desafio acompanha o fechamento do dia.
      const habit = habits.find((h) => h.id === run.habitId);
      const date = addDays(run.startDate, day - 1);
      if (habit && date <= today) {
        const has = logIndex.has(`${habit.id}|${date}`);
        if (dayDone !== has) await toggleCheckIn(habit, date);
      }
    },
    [uid, habits, logIndex, today, toggleCheckIn],
  );

  const abandonChallenge = useCallback(
    async (run: ChallengeRun) => {
      await updateDoc(doc(db, U, uid, 'runs', run.id), { status: 'abandoned' });
      if (run.habitId) await archiveHabit(run.habitId);
    },
    [uid, archiveHabit],
  );

  const applyDraft = useCallback(
    async (draft: Draft): Promise<{ route: string }> => {
      if (draft.type === 'task') {
        await createTask(draft.task, false);
        return { route: '/' };
      }
      if (draft.type === 'habit') {
        await createHabit(draft.habit);
        return { route: '/' };
      }
      if (draft.type === 'challenge') {
        const journey: Journey | undefined = draft.challengeId
          ? JOURNEY_CATALOG.find((j) => j.id === draft.challengeId)
          : draft.custom
            ? {
                id: `custom-${Date.now()}`,
                slug: 'custom',
                title: draft.custom.title,
                tagline: draft.custom.dailyRule,
                category: 'life',
                difficulty: 2,
                durationDays: draft.custom.days,
                objective: draft.custom.dailyRule,
                rules: draft.custom.rules,
                habits: [{ title: draft.custom.dailyRule, kind: 'boolean' }],
                days: Array.from({ length: draft.custom.days }, (_, i) => ({ day: i + 1, title: `Dia ${i + 1}`, prompt: draft.custom!.dailyRule })),
                shareCopy: { startedHook: '', progressHook: '', completedHook: '' },
                theme: { accentKey: 'life', iconKey: 'flash' },
                active: true,
              }
            : undefined;
        if (!journey) throw new Error('Desafio não encontrado');
        if (!draft.challengeId) {
          // Desafio personalizado vira um hábito diário com prazo.
          await createHabit({ title: journey.habits[0].title, schedule: { type: 'daily' } });
          return { route: '/' };
        }
        const runId = await startChallenge(journey, draft.startDate, draft.withPartner);
        return { route: `/desafio/${journey.id}?run=${runId}` };
      }
      // Meta + hábitos ligados.
      const shared = !!draft.goal.shared && !!coupleId;
      const goalCol = shared ? collection(db, C, coupleId as string, 'goals') : sub(uid, 'goals');
      const goalDocRef = doc(goalCol);
      const habitIds = draft.habits.map(() => newId(uid, 'habits'));
      const batch = writeBatch(db);
      batch.set(
        goalDocRef,
        clean({
          title: draft.goal.title,
          kind: draft.goal.kind,
          target: draft.goal.target,
          unit: draft.goal.unit,
          current: 0,
          startDate: draft.goal.startDate,
          endDate: draft.goal.endDate,
          habitIds,
          reading: draft.goal.reading ?? null,
          coupleId: shared ? coupleId : null,
          contributions: shared ? {} : undefined,
          status: 'active' as const,
          createdAt: nowIso(),
        }),
      );
      const created: Habit[] = draft.habits.map((h, i) =>
        clean({
          ...h,
          id: habitIds[i],
          goalId: goalDocRef.id,
          goalCoupleId: shared ? coupleId : null,
          archived: false,
          createdAt: nowIso(),
        }) as Habit,
      );
      for (const h of created) {
        const { id, ...data } = h;
        batch.set(doc(db, U, uid, 'habits', id), data);
      }
      await batch.commit();
      created.forEach((h) => void scheduleHabitReminder(h).catch(() => {}));
      return { route: shared ? '/juntos' : '/metas' };
    },
    [uid, coupleId, createTask, createHabit, startChallenge],
  );

  const updateGoal = useCallback(async (goal: Goal, data: Partial<Goal>) => {
    await updateDoc(goalRef(goal), clean(data as Record<string, unknown>));
  }, [goalRef]);

  const archiveGoal = useCallback(
    async (goal: Goal) => {
      await updateDoc(goalRef(goal), { status: 'archived' });
      for (const h of habits.filter((x) => x.goalId === goal.id)) await archiveHabit(h.id);
    },
    [goalRef, habits, archiveHabit],
  );

  const createInvite = useCallback(async () => {
    let cid = coupleId;
    if (!cid) {
      const ref = doc(collection(db, C));
      cid = ref.id;
      await setDoc(ref, { members: [uid], names: { [uid]: profile?.name ?? 'Você' }, createdAt: nowIso() });
      await saveProfile({ coupleId: cid });
    }
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const code = Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
    await setDoc(doc(db, I, code), { coupleId: cid, ownerUid: uid, ownerName: profile?.name ?? '', createdAt: nowIso() });
    return code;
  }, [uid, coupleId, profile?.name, saveProfile]);

  const joinCouple = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim().toUpperCase();
      const inviteRef = doc(db, I, code);
      await runTransaction(db, async (tx) => {
        const inv = await tx.get(inviteRef);
        if (!inv.exists()) throw new Error('Código não encontrado. Confira e tente de novo.');
        const { coupleId: cid, ownerUid } = inv.data() as { coupleId: string; ownerUid: string };
        if (ownerUid === uid) throw new Error('Este é o seu próprio código. Envie para a outra pessoa.');
        const coupleRef = doc(db, C, cid);
        const c = await tx.get(coupleRef);
        if (!c.exists()) throw new Error('Convite expirado.');
        const members = (c.data().members as string[]) ?? [];
        if (members.length >= 2 && !members.includes(uid)) throw new Error('Este casal já está completo.');
        tx.update(coupleRef, { members: arrayUnion(uid), [`names.${uid}`]: profile?.name ?? 'Parceiro' });
        tx.set(userDoc(uid), { coupleId: cid }, { merge: true });
        tx.delete(inviteRef);
      });
    },
    [uid, profile?.name],
  );

  const leaveCouple = useCallback(async () => {
    if (!coupleId) return;
    await updateDoc(doc(db, C, coupleId), { members: arrayRemove(uid) });
    await saveProfile({ coupleId: null });
  }, [uid, coupleId, saveProfile]);

  const sendNudge = useCallback(async () => {
    if (!coupleId) return;
    await updateDoc(doc(db, C, coupleId), { nudge: { from: uid, at: nowIso() } });
  }, [uid, coupleId]);

  const deleteAllData = useCallback(async () => {
    if (!uid) return;
    if (coupleId) await leaveCouple().catch(() => {});
    for (const name of ['habits', 'goals', 'tasks', 'runs', 'logs']) {
      const snap = await getDocs(sub(uid, name));
      for (let i = 0; i < snap.docs.length; i += 400) {
        const b = writeBatch(db);
        snap.docs.slice(i, i + 400).forEach((d) => b.delete(d.ref));
        await b.commit();
      }
    }
    await deleteDoc(userDoc(uid));
  }, [uid, coupleId, leaveCouple]);

  const value = useMemo(
    () => ({
      authReady,
      ready: authReady && profileReady,
      dataError: user && dataError?.uid === user.uid ? dataError : null,
      retryData: () => {
        setDataError(null);
        setAttempt((n) => n + 1);
      },
      user,
      profile,
      isPro,
      today,
      habits,
      goals,
      tasks,
      runs,
      logs,
      logIndex,
      couple,
      coupleGoals,
      coupleTasks,
      partnerUid,
      partnerName,
      setProOverride,
      saveProfile,
      canCreate,
      createHabit,
      updateHabit,
      archiveHabit,
      toggleCheckIn,
      applyDraft,
      updateGoal,
      archiveGoal,
      createTask,
      toggleTask,
      updateTask,
      deleteTask,
      startChallenge,
      toggleChallengeStep,
      abandonChallenge,
      createInvite,
      joinCouple,
      leaveCouple,
      sendNudge,
      deleteAllData,
    }),
    [
      authReady, profileReady, dataError, user, profile, isPro, today, habits, goals, tasks, runs, logs, logIndex, couple, coupleGoals, coupleTasks,
      partnerUid, partnerName, saveProfile, canCreate, createHabit, updateHabit, archiveHabit, toggleCheckIn, applyDraft, updateGoal,
      archiveGoal, createTask, toggleTask, updateTask, deleteTask, startChallenge, toggleChallengeStep, abandonChallenge, createInvite, joinCouple,
      leaveCouple, sendNudge, deleteAllData,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Progresso de hoje do parceiro (leitura permitida pelas regras do casal). */
export function usePartnerToday(partnerUid: string | null, today: DateKey) {
  const key = `${partnerUid}|${today}`;
  const [state, setState] = useState<{ key: string; value: { due: number; done: number } | null } | null>(null);
  useEffect(() => {
    if (!partnerUid) return;
    const k = `${partnerUid}|${today}`;
    let habits: Habit[] = [];
    let logs: HabitLog[] = [];
    const recompute = () => setState({ key: k, value: dayStatus(habits, indexLogs(logs), today) });
    const fail = () => setState({ key: k, value: null });
    const offs = [
      onSnapshot(sub(partnerUid, 'habits'), (s) => {
        habits = withIds<Habit>(s).filter((h) => !h.archived);
        recompute();
      }, fail),
      onSnapshot(query(sub(partnerUid, 'logs'), where('date', '>=', addDays(today, -7))), (s) => {
        logs = withIds<HabitLog>(s);
        recompute();
      }, fail),
    ];
    return () => offs.forEach((o) => o());
  }, [partnerUid, today]);
  return partnerUid && state?.key === key ? state.value : null;
}

/** Lê um convite sem entrar (para mostrar "Convite de Ana"). */
export async function peekInvite(code: string) {
  const s = await getDoc(doc(db, I, code.trim().toUpperCase()));
  return s.exists() ? (s.data() as { ownerName: string }) : null;
}
