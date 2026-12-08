import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Button, Chip, Empty, SectionLabel, tap } from '@/components/ui';
import { addDays, formatLong, isTime } from '@/lib/dates';
import { useApp } from '@/state/app';
import { colors, fonts, space, type } from '@/theme';
import type { DateKey, Task } from '@/types';

/** Põe os dois-pontos enquanto a pessoa digita: "153" → "15:3", "1530" → "15:30". Apagar funciona normalmente. */
function maskTime(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  return digits.length <= 2 ? digits : `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

/** Ao sair do campo: "9" → "09:00", "15" → "15:00", "930" → "09:30". */
function completeTime(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 1 || digits.length === 2) return `${digits.padStart(2, '0')}:00`;
  if (digits.length === 3) return `0${digits[0]}:${digits.slice(1)}`;
  return value;
}

export default function EditarTarefa() {
  const { id, shared } = useLocalSearchParams<{ id: string; shared?: string }>();
  const isShared = shared === '1';
  const app = useApp();
  const task = (isShared ? app.coupleTasks : app.tasks).find((t) => t.id === id);

  if (!task) {
    return (
      <Shell>
        <Empty
          title="Tarefa não encontrada"
          body="Ela pode ter sido apagada. Volte para Hoje e confira a lista."
          action={<Button label="Voltar" variant="outline" onPress={() => router.back()} />}
        />
      </Shell>
    );
  }
  return <Form task={task} shared={isShared} />;
}

function Shell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} style={styles.round} accessibilityRole="button" accessibilityLabel="Fechar sem salvar">
          <Icon name="close" size={20} />
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">
          Editar tarefa
        </Text>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

function Form({ task, shared }: { task: Task; shared: boolean }) {
  const app = useApp();
  const { today, partnerName } = app;
  const [title, setTitle] = useState(task.title);
  const [date, setDate] = useState<DateKey>(task.date);
  const [time, setTime] = useState(task.time ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tomorrow = addDays(today, 1);
  const trimmed = title.trim();
  const timeOk = time === '' || isTime(completeTime(time));
  const changed = trimmed !== task.title || date !== task.date || (completeTime(time) || null) !== (task.time ?? null);

  const save = async () => {
    const finalTime = completeTime(time);
    if (!trimmed) return setError('Dê um nome para a tarefa.');
    if (!timeOk) return setError('Use o horário no formato 15:30, ou toque em “Sem horário”.');
    setError(null);
    setSaving(true);
    try {
      await app.updateTask(task, shared, { title: trimmed, date, time: finalTime || null });
      tap('success');
      router.back();
    } catch (e) {
      setError(`Não consegui salvar agora (${(e as Error).message}). Tente de novo.`);
      setSaving(false);
    }
  };

  return (
    <Shell footer={<Button label="Salvar" onPress={() => void save()} loading={saving} disabled={!changed || !trimmed} />}>
      {shared ? <Text style={type.small}>Tarefa compartilhada com {partnerName ?? 'seu par'}. A mudança aparece para os dois.</Text> : null}

      <View style={styles.field}>
        <SectionLabel>Título</SectionLabel>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Ex.: dentista"
          placeholderTextColor={colors.muted}
          style={styles.input}
          returnKeyType="done"
          maxLength={120}
          accessibilityLabel="Título da tarefa"
        />
      </View>

      <View style={styles.field}>
        <SectionLabel>Data</SectionLabel>
        <View style={styles.stepper}>
          <Pressable onPress={() => setDate(addDays(date, -1))} style={styles.round} accessibilityRole="button" accessibilityLabel="Dia anterior" hitSlop={6}>
            <Icon name="chevron-left" size={20} />
          </Pressable>
          <Text style={styles.dateText} accessibilityLiveRegion="polite">
            {date === today ? 'Hoje' : date === tomorrow ? 'Amanhã' : formatLong(date)}
          </Text>
          <Pressable onPress={() => setDate(addDays(date, 1))} style={styles.round} accessibilityRole="button" accessibilityLabel="Próximo dia" hitSlop={6}>
            <Icon name="chevron-right" size={20} />
          </Pressable>
        </View>
        <View style={styles.chips}>
          <Chip label="Hoje" selected={date === today} onPress={() => setDate(today)} />
          <Chip label="Amanhã" selected={date === tomorrow} onPress={() => setDate(tomorrow)} />
          <Chip label="+1 semana" onPress={() => setDate(addDays(date, 7))} />
        </View>
      </View>

      <View style={styles.field}>
        <SectionLabel>Horário</SectionLabel>
        <View style={styles.chips}>
          <TextInput
            value={time}
            onChangeText={(v) => setTime(maskTime(v))}
            onBlur={() => setTime((v) => completeTime(v))}
            placeholder="15:30"
            placeholderTextColor={colors.muted}
            keyboardType="number-pad"
            maxLength={5}
            style={[styles.input, styles.timeInput, !timeOk && { borderColor: colors.danger }]}
            accessibilityLabel="Horário da tarefa, no formato horas e minutos"
          />
          <Chip label="Sem horário" selected={time === ''} onPress={() => setTime('')} />
        </View>
        <Text style={type.small}>{time === '' ? 'Sem horário, a tarefa não toca lembrete.' : 'O lembrete toca neste horário.'}</Text>
      </View>

      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </Shell>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  body: { padding: space.xl, gap: space.xxl },
  field: { gap: space.md },
  input: { minHeight: 52, borderRadius: 16, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface, paddingHorizontal: 16, fontFamily: fonts.medium, fontSize: 16, color: colors.ink },
  timeInput: { width: 110, textAlign: 'center', fontFamily: fonts.semibold },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 8 },
  dateText: { flex: 1, textAlign: 'center', fontFamily: fonts.semibold, fontSize: 16, color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  error: { fontFamily: fonts.body, fontSize: 14, color: colors.danger },
  footer: { paddingTop: 12, paddingHorizontal: space.xl, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface },
});
