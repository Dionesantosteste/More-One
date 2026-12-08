import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChallengeBadge } from '@/components/challenge-badge';
import { Icon } from '@/components/icon';
import { Button, Card, SectionLabel, tap } from '@/components/ui';
import { PRO_CHALLENGES, stepsFor } from '@/data/covers';
import { badgeFor } from '@/lib/badge';
import { JOURNEY_CATALOG, JOURNEY_CATEGORY_LABEL } from '@/data/challenges';
import { addDays, diffDays, formatShort } from '@/lib/dates';
import { useApp } from '@/state/app';
import { colors, fonts, type } from '@/theme';

export default function DesafioDetalhe() {
  const { id, run: runParam } = useLocalSearchParams<{ id: string; run?: string }>();
  const insets = useSafeAreaInsets();
  const app = useApp();
  const { runs, today, isPro, couple, partnerName } = app;
  const journey = JOURNEY_CATALOG.find((j) => j.id === id);
  const run = runs.find((r) => r.id === runParam) ?? runs.find((r) => r.challengeId === id && r.status === 'active');
  const [withPartner, setWithPartner] = useState(false);
  const [busy, setBusy] = useState(false);

  const currentDay = run && journey ? Math.max(1, Math.min(journey.durationDays, diffDays(run.startDate, today) + 1)) : 1;
  const [pickedDay, setViewDay] = useState<number | null>(null);
  const viewDay = pickedDay ?? currentDay;

  if (!journey) return null;
  const locked = PRO_CHALLENGES.has(journey.id) && !isPro;
  const notStarted = run && run.startDate > today;

  const start = async (offset: number) => {
    if (locked) {
      router.push({ pathname: '/pro', params: { reason: 'challenge' } });
      return;
    }
    setBusy(true);
    try {
      const runId = await app.startChallenge(journey, addDays(today, offset), withPartner);
      tap('success');
      router.setParams({ run: runId });
    } finally {
      setBusy(false);
    }
  };

  const abandon = () =>
    run &&
    Alert.alert('Sair do desafio?', 'Você pode começar de novo quando quiser.', [
      { text: 'Continuar no desafio', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => void app.abandonChallenge(run).then(() => router.back()) },
    ]);

  const steps = stepsFor(journey, viewDay);
  const doneSteps = run?.steps[String(viewDay)] ?? [];
  const dayComplete = !!run?.completedDays.includes(viewDay);
  const tpl = journey.days[viewDay - 1];
  // Desafios longos (Bíblia em 1 ano) mostram só a janela em volta de hoje.
  const first = journey.durationDays <= 31 ? 1 : Math.max(1, currentDay - 6);
  const last = journey.durationDays <= 31 ? journey.durationDays : Math.min(journey.durationDays, currentDay + 7);
  const strip = Array.from({ length: last - first + 1 }, (_, i) => first + i);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
      <View>
        <View
          style={{ height: 280, backgroundColor: badgeFor(journey).tone.soft, alignItems: 'center', justifyContent: 'center', paddingTop: insets.top / 2 }}
          accessible
          accessibilityLabel={run ? `Medalha do desafio: ${run.completedDays.length} de ${journey.durationDays} dias concluídos` : `Medalha do desafio ${journey.title}`}
        >
          <ChallengeBadge journey={journey} size={168} done={run?.completedDays.length} />
        </View>
        <Pressable onPress={() => router.back()} style={[styles.back, { top: insets.top + 8 }]} accessibilityRole="button" accessibilityLabel="Voltar">
          <Icon name="chevron-left" size={22} />
        </Pressable>
      </View>

      <View style={styles.sheet}>
        <View style={{ gap: 6 }}>
          <Text style={type.small}>
            {JOURNEY_CATEGORY_LABEL[journey.category]} · {journey.durationDays} dias{PRO_CHALLENGES.has(journey.id) ? ' · Pro' : ''}
          </Text>
          <Text style={type.title}>{journey.title}</Text>
          <Text style={type.body}>{journey.objective}</Text>
        </View>

        {!run ? (
          <>
            <Card>
              <SectionLabel>Regras</SectionLabel>
              {journey.rules.map((r) => (
                <View key={r} style={styles.rule}>
                  <View style={styles.dot} />
                  <Text style={[type.body, { flex: 1 }]}>{r}</Text>
                </View>
              ))}
            </Card>
            {couple && partnerName ? (
              <Card style={styles.rowBetween}>
                <Text style={[type.bodyStrong, { flex: 1 }]}>Fazer junto com {partnerName}</Text>
                <Switch value={withPartner} onValueChange={setWithPartner} trackColor={{ true: colors.ink }} accessibilityLabel={`Fazer junto com ${partnerName}`} />
              </Card>
            ) : null}
            {locked ? (
              <Button label="Desbloquear no Pro" variant="dark" onPress={() => router.push({ pathname: '/pro', params: { reason: 'challenge' } })} />
            ) : (
              <View style={{ gap: 10 }}>
                <Button label="Começar hoje" loading={busy} onPress={() => void start(0)} />
                <Button label={`Começar amanhã, ${formatShort(addDays(today, 1))}`} variant="outline" disabled={busy} onPress={() => void start(1)} />
              </View>
            )}
          </>
        ) : notStarted ? (
          <Card tint={colors.limeSoft}>
            <Text style={type.bodyStrong}>Começa em {formatShort(run.startDate)}. Ele aparece na tela Hoje no dia certo.</Text>
            <Button label="Cancelar desafio" variant="outline" onPress={abandon} />
          </Card>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} accessibilityLabel="Dias do desafio">
              {strip.map((d) => {
                const done = run.completedDays.includes(d);
                const isToday = d === currentDay;
                const future = d > currentDay;
                const selected = d === viewDay;
                return (
                  <Pressable
                    key={d}
                    disabled={future}
                    onPress={() => setViewDay(d)}
                    accessibilityRole="button"
                    accessibilityLabel={`Dia ${d}${done ? ', concluído' : isToday ? ', hoje' : ''}`}
                    accessibilityState={{ selected, disabled: future }}
                    style={[
                      styles.day,
                      done && { backgroundColor: colors.ink, borderColor: colors.ink },
                      isToday && !done && { backgroundColor: colors.lime, borderColor: colors.ink },
                      selected && { borderWidth: 2, borderColor: colors.indigo },
                    ]}
                  >
                    <Text style={[styles.dayLabel, { color: done ? colors.lime : future ? colors.muted : colors.ink }]}>DIA</Text>
                    <Text style={[styles.dayNum, { color: done ? colors.lime : future ? colors.muted : colors.ink }]}>{d}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={{ gap: 10 }}>
              <SectionLabel>
                Dia {viewDay} · {tpl?.title ?? ''}
              </SectionLabel>
              <View style={styles.steps}>
                {steps.map((s, i) => {
                  const checked = doneSteps.includes(i);
                  return (
                    <Pressable
                      key={i}
                      onPress={() => {
                        tap(doneSteps.length + 1 === steps.length && !checked ? 'success' : 'light');
                        void app.toggleChallengeStep(run, viewDay, i, steps.length);
                      }}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      style={styles.step}
                    >
                      <View style={[styles.box, checked && styles.boxOn]}>{checked ? <Icon name="check" size={16} color={colors.lime} strokeWidth={3} /> : null}</View>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={type.bodyStrong}>{s.title}</Text>
                        {s.desc ? <Text style={[type.small, { fontSize: 14, lineHeight: 20 }]}>{s.desc}</Text> : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {tpl?.verseOrQuote ? (
              <Card dark>
                <Text style={styles.quote}>{tpl.verseOrQuote}</Text>
              </Card>
            ) : null}

            {dayComplete ? (
              <Button label={`Dia ${viewDay} concluído · Compartilhar`} onPress={() => router.push({ pathname: '/compartilhar', params: { run: run.id, day: String(viewDay) } })} />
            ) : (
              <View style={styles.pending}>
                <Text style={styles.pendingText}>
                  {steps.length - doneSteps.length === 1 ? 'Falta 1 passo para fechar o dia' : `Faltam ${steps.length - doneSteps.length} passos para fechar o dia`}
                </Text>
              </View>
            )}

            <Text style={[type.small, { textAlign: 'center' }]}>
              {run.completedDays.length} de {journey.durationDays} dias concluídos. Escorregou? O desafio não zera.
            </Text>
            <Button label="Sair do desafio" variant="ghost" onPress={abandon} />
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  back: { position: 'absolute', left: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  sheet: { marginTop: -28, backgroundColor: colors.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 24, gap: 20 },
  rule: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.ink, marginTop: 7 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  day: { width: 46, height: 56, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  dayLabel: { fontFamily: fonts.semibold, fontSize: 10, opacity: 0.85 },
  dayNum: { fontFamily: fonts.display, fontSize: 18 },
  steps: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 20 },
  step: { flexDirection: 'row', gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: colors.lineSoft, alignItems: 'flex-start' },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  boxOn: { backgroundColor: colors.ink },
  quote: { fontFamily: fonts.displaySemi, fontSize: 19, lineHeight: 26, color: colors.onDark },
  pending: { minHeight: 56, borderRadius: 16, backgroundColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  pendingText: { fontFamily: fonts.semibold, fontSize: 16, color: colors.mutedStrong },
});
