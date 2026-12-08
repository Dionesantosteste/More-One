import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Button, tap } from '@/components/ui';
import { MAX_STARTER, REMINDER_SLOTS, startersFor, type StarterHabit } from '@/data/starter-habits';
import { ensurePermission } from '@/lib/notifications';
import { describeSchedule } from '@/lib/schedule';
import { isDone } from '@/lib/stats';
import { useApp } from '@/state/app';
import { colors, fonts } from '@/theme';

type Step = 'habits' | 'reminder' | 'done';
const SLOT_ICON: Record<string, IconName> = { Manhã: 'sunrise', Tarde: 'sun', Noite: 'moon' };

/**
 * Primeiro acesso, depois do nome: escolher até 3 hábitos, horário do lembrete
 * (com a permissão explicada antes) e marcar o primeiro +1.
 */
export function Onboarding({ name, areas, onBack }: { name: string; areas: string[]; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const app = useApp();
  const groups = startersFor(areas);
  const [step, setStep] = useState<Step>('habits');
  const [picked, setPicked] = useState<string[]>([groups[0].items[0].title]);
  const [slot, setSlot] = useState<(typeof REMINDER_SLOTS)[number]['label']>('Manhã');
  const [createdIds, setCreatedIds] = useState<string[]>([]);
  const [reminderOn, setReminderOn] = useState(false);
  const [busy, setBusy] = useState(false);

  const dark = step !== 'done';
  const stepNum = step === 'habits' ? 1 : step === 'reminder' ? 2 : 3;
  const full = picked.length >= MAX_STARTER;
  const firstName = name.trim().split(' ')[0];

  const finish = async () => {
    setBusy(true);
    try {
      await app.saveProfile({ name: name.trim() || 'Você', areas, onboarded: true });
    } finally {
      setBusy(false);
    }
  };

  const toggle = (h: StarterHabit) => {
    tap();
    setPicked((prev) => (prev.includes(h.title) ? prev.filter((t) => t !== h.title) : prev.length >= MAX_STARTER ? prev : [...prev, h.title]));
  };

  /** Cria os hábitos escolhidos (uma vez) com ou sem lembrete. */
  const createHabits = async (withReminder: boolean) => {
    setBusy(true);
    try {
      const time = REMINDER_SLOTS.find((s) => s.label === slot)?.time ?? null;
      const all = groups.flatMap((g) => g.items);
      const ids: string[] = [];
      for (const title of picked) {
        const h = all.find((x) => x.title === title);
        if (!h) continue;
        ids.push(await app.createHabit({ title: h.title, schedule: h.schedule, reminderTime: withReminder ? time : null }));
      }
      setCreatedIds(ids);
      setReminderOn(withReminder);
      setStep('done');
    } finally {
      setBusy(false);
    }
  };

  const activateReminders = async () => {
    const granted = await ensurePermission().catch(() => false);
    await createHabits(granted);
  };

  const created = app.habits.filter((h) => createdIds.includes(h.id));
  const doneCount = created.filter((h) => isDone(app.logIndex, h.id, app.today)).length;
  const slotTime = REMINDER_SLOTS.find((s) => s.label === slot)?.time;

  const back = () => {
    if (step === 'reminder') setStep('habits');
    else if (step === 'habits') onBack();
  };

  const fg = dark ? colors.onDark : colors.ink;
  const muted = dark ? colors.mutedOnDark : colors.muted;

  return (
    <View style={[styles.root, { backgroundColor: dark ? colors.ink : colors.bg, paddingTop: insets.top + 8 }]}>
      <View style={styles.top}>
        {step !== 'done' ? (
          <Pressable onPress={back} style={[styles.round, { backgroundColor: colors.inkSoft }]} accessibilityRole="button" accessibilityLabel="Voltar" hitSlop={6}>
            <Icon name="chevron-left" size={20} color={fg} />
          </Pressable>
        ) : (
          <View style={{ width: 44 }} />
        )}
        <View style={styles.bars} accessibilityRole="progressbar" accessibilityLabel={`Passo ${stepNum} de 3`}>
          {[1, 2, 3].map((n) => (
            <View key={n} style={[styles.bar, { backgroundColor: n <= stepNum ? (dark ? colors.lime : colors.ink) : dark ? colors.inkLine : colors.line }]} />
          ))}
        </View>
        <Pressable onPress={() => void finish()} accessibilityRole="button" hitSlop={10} style={styles.skip}>
          <Text style={[styles.skipText, { color: muted }]}>Pular</Text>
        </Pressable>
      </View>

      {step === 'habits' ? (
        <>
          <ScrollView contentContainerStyle={styles.body}>
            <View style={{ gap: 10 }}>
              <Text style={styles.kicker}>Passo 1 de 3</Text>
              <Text style={[styles.title, { color: fg }]} accessibilityRole="header">
                Por onde você quer começar{firstName ? `, ${firstName}` : ''}?
              </Text>
              <Text style={[styles.sub, { color: muted }]}>Escolha até 3. Começar pequeno é o que faz durar — dá para criar mais depois.</Text>
            </View>
            {groups.map((g) => (
              <View key={g.area} style={{ gap: 8 }}>
                <Text style={styles.area}>{g.area}</Text>
                {g.items.map((h) => {
                  const on = picked.includes(h.title);
                  return (
                    <Pressable
                      key={h.title}
                      onPress={() => toggle(h)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on, disabled: !on && full }}
                      style={[styles.option, on ? styles.optionOn : styles.optionOff, !on && full && { opacity: 0.45 }]}
                    >
                      <View style={[styles.check, on ? { backgroundColor: colors.lime } : { borderWidth: 1.5, borderColor: colors.muted }]}>
                        {on ? <Icon name="check" size={16} strokeWidth={3} /> : null}
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={styles.optionTitle}>{h.title}</Text>
                        <Text style={styles.optionSub}>{h.when}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: insets.bottom + 16, borderTopColor: colors.inkLine }]}>
            <Button
              label={picked.length === 0 ? 'Escolha pelo menos 1' : `Continuar com ${picked.length} ${picked.length === 1 ? 'hábito' : 'hábitos'}`}
              disabled={picked.length === 0}
              onPress={() => setStep('reminder')}
            />
          </View>
        </>
      ) : null}

      {step === 'reminder' ? (
        <>
          <ScrollView contentContainerStyle={styles.body}>
            <View style={{ gap: 10 }}>
              <Text style={styles.kicker}>Passo 2 de 3</Text>
              <Text style={[styles.title, { color: fg }]} accessibilityRole="header">
                Quando é melhor te lembrar?
              </Text>
              <Text style={[styles.sub, { color: muted }]}>Um lembrete no horário certo ajuda muito a não esquecer. Você muda isso quando quiser.</Text>
            </View>
            <View style={{ gap: 10 }} accessibilityRole="radiogroup">
              {REMINDER_SLOTS.map((s) => {
                const on = s.label === slot;
                return (
                  <Pressable
                    key={s.label}
                    onPress={() => {
                      tap();
                      setSlot(s.label);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    style={[styles.slot, on ? styles.optionOn : styles.optionOff]}
                  >
                    <View style={[styles.slotIcon, { backgroundColor: on ? colors.lime : colors.inkLine }]}>
                      <Icon name={SLOT_ICON[s.label]} size={22} color={on ? colors.ink : colors.onDark} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.optionTitle}>{s.label}</Text>
                      <Text style={styles.optionSub}>{s.sub}</Text>
                    </View>
                    <Text style={styles.slotTime}>{s.time}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.tip}>
              <Icon name="alarm" size={20} color={colors.lime} />
              <Text style={[styles.optionSub, { flex: 1, fontSize: 14, lineHeight: 20 }]}>
                Em seguida o iPhone pergunta se o One More pode mandar notificações. Toque em{' '}
                <Text style={{ fontFamily: fonts.bold, color: colors.onDark }}>Permitir</Text> para os lembretes chegarem.
              </Text>
            </View>
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: insets.bottom + 16, borderTopColor: colors.inkLine }]}>
            <Button label="Ativar lembretes" loading={busy} onPress={() => void activateReminders()} />
            <Button label="Agora não" variant="outlineDark" disabled={busy} onPress={() => void createHabits(false)} />
          </View>
        </>
      ) : null}

      {step === 'done' ? (
        <>
          <ScrollView contentContainerStyle={styles.body}>
            <View style={{ gap: 10 }}>
              <Text style={[styles.kicker, { color: '#3D4A12' }]}>Passo 3 de 3</Text>
              <Text style={[styles.title, { color: fg }]} accessibilityRole="header">
                {doneCount ? 'É isso. Todo dia, um passo a mais.' : 'Tudo pronto. Que tal o primeiro agora?'}
              </Text>
              <Text style={[styles.sub, { color: muted }]}>
                {doneCount
                  ? 'Seus hábitos já estão na tela Hoje. Amanhã eles aparecem de novo.'
                  : `Você começa com ${created.length} ${created.length === 1 ? 'hábito' : 'hábitos'}. Se já fez algum hoje, marque.`}
              </Text>
            </View>
            <View style={{ gap: 10 }}>
              {created.map((h, i) => {
                const done = isDone(app.logIndex, h.id, app.today);
                return (
                  <View key={h.id} style={styles.habit}>
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={styles.habitTitle}>{h.title}</Text>
                      <Text style={styles.habitSub}>
                        {describeSchedule(h.schedule)}
                        {h.reminderTime ? ` · lembrete ${h.reminderTime}` : ''}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        tap(done ? 'light' : 'success');
                        void app.toggleCheckIn(h);
                      }}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: done }}
                      accessibilityLabel={done ? `Desmarcar ${h.title}` : `Marcar ${h.title}`}
                      style={[styles.plus, done ? styles.plusOn : styles.plusOff, i === 0 && doneCount === 0 && styles.glow]}
                    >
                      {done ? <Icon name="check" size={24} strokeWidth={2.6} /> : <Text style={styles.plusText}>+1</Text>}
                    </Pressable>
                  </View>
                );
              })}
            </View>
            {doneCount === 0 ? (
              <View style={styles.coach}>
                <Text style={styles.coachText}>
                  Fez agora? Toque no <Text style={{ color: colors.lime, fontFamily: fonts.bold }}>+1</Text>. É assim todo dia: um toque e pronto.
                </Text>
              </View>
            ) : (
              <View style={styles.celebrate} accessibilityRole="alert">
                <Icon name="flame" size={28} color={colors.coral} />
                <View style={{ gap: 2 }}>
                  <Text style={styles.celebrateTitle}>Primeiro +1!</Text>
                  <Text style={styles.celebrateSub}>Sua sequência começou: 1 dia.</Text>
                </View>
              </View>
            )}
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: insets.bottom + 16, borderTopColor: 'transparent' }]}>
            <Text style={[styles.optionSub, { textAlign: 'center', color: colors.muted }]}>
              {reminderOn ? `Lembrete todo dia às ${slotTime}.` : 'Sem lembretes por enquanto — dá para ativar depois.'}
            </Text>
            <Button label="Ir para o meu dia" variant="dark" loading={busy} onPress={() => void finish()} />
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 24, paddingBottom: 12 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  bars: { flex: 1, flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 6, borderRadius: 3 },
  skip: { minWidth: 44, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center' },
  skipText: { fontFamily: fonts.semibold, fontSize: 15 },
  body: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24, gap: 22 },
  kicker: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1, textTransform: 'uppercase', color: colors.lime },
  title: { fontFamily: fonts.display, fontSize: 32, lineHeight: 35, letterSpacing: -0.6 },
  sub: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  area: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: colors.mutedOnDark },
  option: { minHeight: 60, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  optionOn: { borderColor: colors.lime, backgroundColor: 'rgba(200,240,74,0.12)' },
  optionOff: { borderColor: colors.inkLine, backgroundColor: colors.inkSoft },
  check: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  optionTitle: { fontFamily: fonts.semibold, fontSize: 16, color: colors.onDark },
  optionSub: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedOnDark },
  slot: { minHeight: 68, borderRadius: 18, borderWidth: 1.5, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 14 },
  slotIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  slotTime: { fontFamily: fonts.display, fontSize: 20, color: colors.onDark },
  tip: { backgroundColor: colors.inkSoft, borderRadius: 16, padding: 14, flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  footer: { paddingHorizontal: 24, paddingTop: 14, gap: 10, borderTopWidth: 1 },
  habit: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 18, paddingVertical: 14, paddingLeft: 16, paddingRight: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  habitTitle: { fontFamily: fonts.semibold, fontSize: 16, color: colors.ink },
  habitSub: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  plus: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  plusOn: { backgroundColor: colors.lime },
  plusOff: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.ink },
  glow: { shadowColor: colors.lime, shadowOpacity: 1, shadowRadius: 8, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  plusText: { fontFamily: fonts.display, fontSize: 18, color: colors.ink },
  coach: { alignSelf: 'flex-end', maxWidth: 260, backgroundColor: colors.ink, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 },
  coachText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.onDark },
  celebrate: { backgroundColor: colors.ink, borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  celebrateTitle: { fontFamily: fonts.display, fontSize: 18, color: colors.onDark },
  celebrateSub: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedOnDark },
});
