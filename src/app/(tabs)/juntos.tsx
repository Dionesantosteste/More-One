import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { formatAmount } from '@/components/goal-card';
import { Icon } from '@/components/icon';
import { Button, Card, Header, ProgressBar, Screen, SectionLabel, tap } from '@/components/ui';
import { CHALLENGE_COVERS } from '@/data/covers';
import { JOURNEY_CATALOG } from '@/data/challenges';
import { diffDays, formatWeekdayShort } from '@/lib/dates';
import { parseTask } from '@/lib/parse-task';
import { dayStatus } from '@/lib/stats';
import { usePartnerToday, useApp } from '@/state/app';
import { colors, fonts, type } from '@/theme';

function Avatar({ letter, partner }: { letter: string; partner?: boolean }) {
  return (
    <View style={[styles.avatar, partner ? { backgroundColor: colors.partnerSoft, marginLeft: -12 } : { backgroundColor: colors.ink }]}>
      <Text style={[styles.avatarText, { color: partner ? colors.coralInk : colors.lime }]}>{letter.toUpperCase()}</Text>
    </View>
  );
}

export default function Juntos() {
  const app = useApp();
  const { couple, partnerUid, partnerName, profile, user, today, habits, logIndex, coupleGoals, coupleTasks, runs } = app;
  const partner = usePartnerToday(partnerUid, today);
  const [sent, setSent] = useState(false);
  const [draft, setDraft] = useState('');

  if (!couple || !partnerUid) {
    return (
      <Screen>
        <Header kicker="Hábitos a dois" title="Juntos" />
        <Card dark style={{ gap: 14, padding: 20 }}>
          <Text style={styles.darkTitle}>Faça o One More com quem você ama.</Text>
          <Text style={styles.darkBody}>Vejam o progresso um do outro, dividam metas como “juntar para a viagem”, organizem as tarefas da casa e façam desafios a dois.</Text>
          <Button label="Juntar contas" onPress={() => router.push('/parear')} />
        </Card>
        {couple && couple.members.length < 2 ? <Text style={type.small}>Convite criado. Assim que a outra pessoa entrar, tudo aparece aqui.</Text> : null}
      </Screen>
    );
  }

  const me = dayStatus(habits, logIndex, today);
  const sharedRuns = runs.filter((r) => r.coupleId === couple.id && r.status === 'active');
  const openTasks = coupleTasks.filter((t) => !t.done || t.date === today).sort((a, b) => Number(a.done) - Number(b.done) || a.date.localeCompare(b.date));

  const addTask = async () => {
    const p = parseTask(draft);
    if (!p.title) return;
    setDraft('');
    tap();
    await app.createTask({ title: p.title, date: p.date, time: p.time ?? null }, true);
  };

  return (
    <Screen>
      <Header
        kicker={`Você e ${partnerName}`}
        title="Juntos"
        right={
          <View style={{ flexDirection: 'row' }}>
            <Avatar letter={profile?.name?.charAt(0) ?? 'V'} />
            <Avatar letter={partnerName?.charAt(0) ?? 'P'} partner />
          </View>
        }
      />

      <Card dark style={{ gap: 16, padding: 20, borderRadius: 24 }}>
        <View style={styles.grid2}>
          <View style={styles.mini}>
            <Text style={styles.miniLabel}>Você hoje</Text>
            <Text style={styles.miniValue}>
              {me.done}/{me.due}
            </Text>
            <ProgressBar value={me.due ? me.done / me.due : 0} color={colors.lime} track={colors.inkLine} height={6} />
          </View>
          <View style={styles.mini}>
            <Text style={styles.miniLabel}>{partnerName} hoje</Text>
            <Text style={styles.miniValue}>{partner ? `${partner.done}/${partner.due}` : '—'}</Text>
            <ProgressBar value={partner?.due ? partner.done / partner.due : 0} color={colors.partner} track={colors.inkLine} height={6} />
          </View>
        </View>
        {sent ? (
          <View style={styles.sent} accessibilityRole="alert">
            <Icon name="check" size={18} color={colors.lime} strokeWidth={2.6} />
            <Text style={styles.sentText}>Incentivo enviado</Text>
          </View>
        ) : (
          <Button
            label={`Mandar um incentivo para ${partnerName}`}
            onPress={() => {
              void app.sendNudge();
              tap('success');
              setSent(true);
            }}
          />
        )}
      </Card>

      <View style={{ gap: 10 }}>
        <SectionLabel>Metas do casal</SectionLabel>
        {coupleGoals.length ? (
          coupleGoals.map((g) => {
            const mine = g.contributions?.[user?.uid ?? ''] ?? 0;
            const theirs = g.contributions?.[partnerUid] ?? 0;
            return (
              <Link key={g.id} href={{ pathname: '/meta/[id]', params: { id: g.id, couple: couple.id } }} asChild>
                <Pressable style={styles.goal} accessibilityRole="link">
                  <View style={styles.rowBetween}>
                    <Text style={[type.bodyStrong, { flex: 1 }]}>{g.title}</Text>
                    <Text style={styles.goalValue}>{formatAmount(g.current, g.unit)}</Text>
                  </View>
                  <View style={styles.stack} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: g.target, now: g.current }}>
                    <View style={{ width: `${Math.min(100, (mine / g.target) * 100)}%`, backgroundColor: colors.ink }} />
                    <View style={{ width: `${Math.min(100, (theirs / g.target) * 100)}%`, backgroundColor: colors.partner }} />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 16 }}>
                    <Text style={type.small}>● Você {formatAmount(mine, g.unit)}</Text>
                    <Text style={type.small}>● {partnerName} {formatAmount(theirs, g.unit)}</Text>
                  </View>
                </Pressable>
              </Link>
            );
          })
        ) : (
          <Pressable onPress={() => router.push({ pathname: '/assistente', params: { mode: 'couple-goal' } })} style={styles.dashed} accessibilityRole="button">
            <Icon name="plus" size={20} />
            <Text style={[type.body, { flex: 1 }]}>Criar uma meta a dois, ex.: “juntar R$ 5.000 para a viagem”</Text>
          </Pressable>
        )}
      </View>

      <View style={{ gap: 10 }}>
        <SectionLabel>Tarefas da casa</SectionLabel>
        <View style={styles.tasks}>
          {openTasks.map((t) => (
            <Pressable
              key={t.id}
              onPress={() => void app.toggleTask(t, true)}
              onLongPress={() => void app.deleteTask(t, true)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: t.done }}
              style={styles.taskRow}
            >
              <View style={[styles.box, t.done && styles.boxOn]}>{t.done ? <Icon name="check" size={16} color={colors.lime} strokeWidth={3} /> : null}</View>
              <Text style={[styles.taskTitle, t.done && styles.taskDone]}>{t.title}</Text>
              <Text style={type.small}>
                {t.ownerUid === user?.uid ? 'Você' : partnerName}
                {t.date !== today ? ` · ${formatWeekdayShort(t.date)}` : ''}
                {t.time ? ` ${t.time}` : ''}
              </Text>
            </Pressable>
          ))}
          <View style={styles.addRow}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={() => void addTask()}
              placeholder="Nova tarefa da casa (ex.: mercado sábado 10h)"
              placeholderTextColor={colors.muted}
              returnKeyType="done"
              style={styles.addInput}
              accessibilityLabel="Nova tarefa da casa"
            />
            <Pressable onPress={() => void addTask()} style={styles.addBtn} accessibilityRole="button" accessibilityLabel="Adicionar tarefa">
              <Icon name="plus" size={20} color={colors.lime} strokeWidth={2.4} />
            </Pressable>
          </View>
        </View>
      </View>

      {sharedRuns.map((r) => {
        const j = JOURNEY_CATALOG.find((x) => x.id === r.challengeId);
        if (!j) return null;
        return (
          <Link key={r.id} href={{ pathname: '/desafio/[id]', params: { id: j.id, run: r.id } }} asChild>
            <Pressable style={styles.challenge} accessibilityRole="link">
              <Image source={CHALLENGE_COVERS[j.id]} style={{ width: 56, height: 56, borderRadius: 14 }} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={type.label}>
                  Desafio a dois · dia {Math.max(1, diffDays(r.startDate, today) + 1)} de {j.durationDays}
                </Text>
                <Text style={type.bodyStrong}>{j.title}</Text>
              </View>
              <Icon name="chevron-right" size={18} />
            </Pressable>
          </Link>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.bg },
  avatarText: { fontFamily: fonts.bold, fontSize: 15 },
  darkTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.onDark },
  darkBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.mutedOnDark },
  grid2: { flexDirection: 'row', gap: 10 },
  mini: { flex: 1, backgroundColor: colors.inkSoft, borderRadius: 16, padding: 14, gap: 8 },
  miniLabel: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedOnDark },
  miniValue: { fontFamily: fonts.display, fontSize: 24, color: colors.onDark },
  sent: { minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.inkBorder, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  sentText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.lime },
  goal: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 20, padding: 16, gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  goalValue: { fontFamily: fonts.bold, fontSize: 14, color: colors.indigoStrong },
  stack: { height: 10, borderRadius: 5, backgroundColor: colors.lineSoft, flexDirection: 'row', overflow: 'hidden' },
  dashed: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#C9CAC3', borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  tasks: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 20 },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.ink },
  taskTitle: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: colors.ink },
  taskDone: { color: colors.muted, textDecorationLine: 'line-through' },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10 },
  addInput: { flex: 1, minHeight: 44, borderRadius: 12, backgroundColor: colors.bg, paddingHorizontal: 12, fontFamily: fonts.body, fontSize: 15, color: colors.ink },
  addBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  challenge: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 20, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
