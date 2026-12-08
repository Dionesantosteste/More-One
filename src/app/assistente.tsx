import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Chip, tap } from '@/components/ui';
import { PRO_CHALLENGES } from '@/data/covers';
import { greeting, localTurn, type EngineContext, type LocalState, type Turn } from '@/lib/assistant/local';
import { AssistantLimitError, REMOTE_ASSISTANT, remoteTurn, type RemoteMessage } from '@/lib/assistant/remote';
import { useVoice } from '@/lib/voice';
import { useApp } from '@/state/app';
import { colors, fonts } from '@/theme';
import type { Draft } from '@/types';

type Item =
  | { id: number; kind: 'bot' | 'me'; text: string }
  | { id: number; kind: 'card'; draft: Draft; status: 'Rascunho' | 'Criado' | 'Criada' };

type Phase = 'idle' | 'asking' | 'confirm' | 'done';
type NewItem = Item extends infer T ? (T extends Item ? Omit<T, 'id'> : never) : never;

const KIND_LABEL: Record<Draft['type'], string> = { goal: 'Meta + hábito', habit: 'Hábito', challenge: 'Desafio', task: 'Tarefa' };

export default function Assistente() {
  const { mode, say } = useLocalSearchParams<{ mode?: string; say?: string }>();
  const insets = useSafeAreaInsets();
  const app = useApp();
  const hello = greeting(mode, app.partnerName);

  const [items, setItems] = useState<Item[]>([{ id: 0, kind: 'bot', text: hello.reply }]);
  const [options, setOptions] = useState<string[]>(hello.options);
  const [phase, setPhase] = useState<Phase>('idle');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [createdRoute, setCreatedRoute] = useState<string>('/');
  const [typing, setTyping] = useState(false);
  const [input, setInput] = useState('');
  const local = useRef<LocalState>(null);
  const seed = useRef<string>('');
  const history = useRef<RemoteMessage[]>([]);
  const useRemote = useRef(REMOTE_ASSISTANT);
  const nextId = useRef(1);
  const scroll = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    const t = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(t);
  }, [items, typing]);

  const push = (...add: NewItem[]) => setItems((prev) => [...prev, ...add.map((a) => ({ ...a, id: nextId.current++ }) as Item)]);
  const ctx = (): EngineContext => ({ today: app.today, now: new Date(), hasPartner: !!app.partnerUid, partnerName: app.partnerName });

  /** Rascunho bloqueado pelo plano grátis? */
  const blockedBy = (d: Draft): string | null => {
    if (d.type === 'goal' && !app.canCreate('goals')) return 'goals';
    if ((d.type === 'habit' || d.type === 'goal') && !app.canCreate('habits')) return 'habits';
    if (d.type === 'challenge' && d.challengeId && PRO_CHALLENGES.has(d.challengeId) && !app.isPro) return 'challenge';
    return null;
  };

  const apply = async (d: Draft, auto: boolean) => {
    try {
      const { route } = await app.applyDraft(d);
      tap('success');
      setCreatedRoute(route);
      setItems((prev) => prev.map((it) => (it.kind === 'card' && it.draft === d ? { ...it, status: d.type === 'task' ? 'Criada' : 'Criado' } : it)));
      push({
        kind: 'bot',
        text: auto
          ? 'Já está na sua lista de hoje.'
          : d.type === 'challenge'
            ? 'Pronto! O desafio já aparece em Hoje no dia de começar.'
            : d.type === 'goal'
              ? 'Pronto! A meta está em Metas e o hábito já aparece em Hoje nos dias certos.'
              : 'Pronto! Já está na tela Hoje.',
      });
      setPhase('done');
      setOptions([]);
    } catch (e) {
      push({ kind: 'bot', text: `Não consegui salvar agora (${(e as Error).message}). Tente de novo em instantes.` });
      setPhase('confirm');
    }
  };

  const handleTurn = async (turn: Turn) => {
    if (turn.reply) push({ kind: 'bot', text: turn.reply });
    history.current.push({ role: 'assistant', content: turn.reply + (turn.options.length ? `\nOpções: ${turn.options.join(' | ')}` : '') });
    if (turn.draft) {
      const d = turn.draft;
      push({ kind: 'card', draft: d, status: 'Rascunho' });
      const blocked = blockedBy(d);
      if (blocked) {
        push({ kind: 'bot', text: 'Esse plano passa do limite do plano grátis. No Pro você cria metas, hábitos e desafios sem limite.' });
        setDraft(d);
        setPhase('confirm');
        setOptions(['Conhecer o Pro', 'Criar outra coisa']);
        return;
      }
      setDraft(d);
      if (turn.autoApply) {
        await apply(d, true);
        return;
      }
      setPhase('confirm');
      setOptions([]);
      return;
    }
    setPhase('asking');
    setOptions(turn.options);
  };

  const send = async (raw: string) => {
    const text = raw.trim();
    if (!text || typing) return;
    setInput('');
    if (text === 'Conhecer o Pro') {
      router.push({ pathname: '/pro', params: { reason: 'assistant' } });
      return;
    }
    if (text === 'Criar outra coisa') return reset();
    if (phase === 'idle' || phase === 'done') {
      seed.current = text;
      local.current = null;
      history.current = [];
      if (phase === 'done') setPhase('idle');
    }
    push({ kind: 'me', text });
    history.current.push({ role: 'user', content: text });
    setOptions([]);
    setTyping(true);
    try {
      let turn: Turn;
      if (useRemote.current) {
        try {
          turn = await remoteTurn(history.current, ctx());
        } catch (e) {
          if (e instanceof AssistantLimitError) {
            push({ kind: 'bot', text: 'Você usou todas as conversas com IA de hoje. Sigo no modo rápido, que entende os pedidos mais comuns.' });
          }
          useRemote.current = false;
          const r = localTurn(seed.current, null, ctx(), mode);
          local.current = r.state;
          turn = r.turn;
          if (text !== seed.current) {
            const r2 = localTurn(text, local.current, ctx(), mode);
            local.current = r2.state;
            turn = r2.turn;
          }
        }
      } else {
        await new Promise((res) => setTimeout(res, 450));
        const r = localTurn(text, local.current, ctx(), mode);
        local.current = r.state;
        turn = r.turn;
      }
      await handleTurn(turn);
    } finally {
      setTyping(false);
    }
  };

  const adjust = () => {
    push({ kind: 'me', text: 'Quero ajustar' });
    setDraft(null);
    if (useRemote.current) {
      void send('Quero ajustar alguns detalhes desse plano.');
      return;
    }
    const r = localTurn(seed.current, null, ctx(), mode);
    local.current = r.state;
    void handleTurn({ ...r.turn, reply: `Claro, vamos de novo. ${r.turn.reply}` });
  };

  const reset = () => {
    local.current = null;
    history.current = [];
    seed.current = '';
    setDraft(null);
    setPhase('idle');
    const h = greeting(mode, app.partnerName);
    setItems([{ id: nextId.current++, kind: 'bot', text: h.reply }]);
    setOptions(h.options);
  };

  const voice = useVoice((text) => void send(text));
  const sentSay = useRef(false);

  // Fala gravada segurando o + na tela Hoje: já chega como a primeira mensagem.
  useEffect(() => {
    if (!say || sentSay.current) return;
    sentSay.current = true;
    void send(say);
  });

  const onMic = async () => {
    if (voice.listening) return voice.stop();
    tap('medium');
    const r = await voice.start();
    if (r === 'asked') await voice.start();
  };

  const showMic = voice.supported && !input.trim();

  type ChipAction = 'create' | 'adjust' | 'go' | 'reset' | 'send';
  const chips: { label: string; action: ChipAction; primary?: boolean }[] = typing
    ? []
    : phase === 'confirm' && draft && !blockedBy(draft)
      ? [
          { label: draft.type === 'challenge' ? 'Criar desafio' : draft.type === 'goal' ? 'Criar meta' : 'Criar', action: 'create', primary: true },
          { label: 'Ajustar', action: 'adjust' },
        ]
      : phase === 'done'
        ? [
            { label: createdRoute === '/' ? 'Ir para Hoje' : 'Ver o que criei', action: 'go', primary: true },
            { label: 'Criar outra coisa', action: 'reset' },
          ]
        : options.map((o) => ({ label: o, action: 'send' as const }));

  const onChip = (c: { label: string; action: ChipAction }) => {
    if (c.action === 'create' && draft) void apply(draft, false);
    else if (c.action === 'adjust') adjust();
    else if (c.action === 'go') router.replace(createdRoute as Href);
    else if (c.action === 'reset') reset();
    else void send(c.label);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} style={styles.round} accessibilityRole="button" accessibilityLabel="Fechar">
          <Icon name="chevron-left" size={20} />
        </Pressable>
        <View style={styles.logo}>
          <Text style={styles.logoText}>+1</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.title}>Assistente</Text>
          <Text style={styles.subtitle}>Metas, hábitos, desafios e tarefas por conversa</Text>
        </View>
        <Pressable onPress={reset} style={styles.round} accessibilityRole="button" accessibilityLabel="Nova conversa">
          <Icon name="refresh" size={20} />
        </Pressable>
      </View>

      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={styles.log} accessibilityLiveRegion="polite">
        {items.map((m) =>
          m.kind === 'card' ? (
            <View key={m.id} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.cardKind}>{KIND_LABEL[m.draft.type]}</Text>
                <Text style={styles.cardStatus}>{m.status}</Text>
              </View>
              <Text style={styles.cardTitle}>
                {m.draft.type === 'goal'
                  ? m.draft.goal.title
                  : m.draft.type === 'habit'
                    ? m.draft.habit.title
                    : m.draft.type === 'task'
                      ? m.draft.task.title
                      : (m.draft.summary[0]?.value ?? 'Desafio')}
              </Text>
              <View style={{ gap: 8 }}>
                {m.draft.summary.map((r) => (
                  <View key={r.label} style={styles.row}>
                    <Text style={styles.rowKey}>{r.label}</Text>
                    <Text style={styles.rowVal}>{r.value}</Text>
                  </View>
                ))}
              </View>
              {m.draft.note ? <Text style={styles.note}>{m.draft.note}</Text> : null}
            </View>
          ) : (
            <View key={m.id} style={m.kind === 'bot' ? styles.bot : styles.me}>
              <Text style={[styles.msg, m.kind === 'me' && { color: colors.onDark }]}>{m.text}</Text>
            </View>
          ),
        )}
        {typing ? (
          <View style={[styles.bot, { flexDirection: 'row', gap: 5 }]} accessibilityLabel="Assistente digitando">
            {[0, 1, 2].map((i) => (
              <View key={i} style={styles.dot} />
            ))}
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.composer, { paddingBottom: insets.bottom + 10 }]}>
        {chips.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingHorizontal: 12 }} style={{ marginHorizontal: -12 }}>
            {chips.map((c) => (
              <Chip key={c.label} label={c.label} onPress={() => onChip(c)} primary={c.primary} />
            ))}
          </ScrollView>
        ) : null}
        {voice.error ? <Text style={styles.voiceError}>{voice.error}</Text> : null}
        <View style={styles.inputRow}>
          <TextInput
            value={voice.listening ? voice.transcript : input}
            onChangeText={setInput}
            onSubmitEditing={() => void send(input)}
            editable={!voice.listening}
            placeholder={voice.listening ? 'Ouvindo… fale o que quer criar' : mode === 'task' ? 'Ex.: dentista amanhã 15h' : 'Ex.: quero ler a Bíblia este ano'}
            placeholderTextColor={voice.listening ? colors.ink : colors.muted}
            returnKeyType="send"
            style={[styles.input, voice.listening && styles.inputListening]}
            accessibilityLabel="Mensagem para o assistente"
          />
          {showMic ? (
            <Pressable
              onPress={() => void onMic()}
              disabled={typing}
              style={[styles.send, voice.listening && styles.micOn]}
              accessibilityRole="button"
              accessibilityLabel={voice.listening ? 'Parar e enviar' : 'Falar'}
              accessibilityHint={voice.listening ? undefined : 'Grave o que você quer criar. Toque de novo para enviar.'}
            >
              <Icon name="mic" size={20} color={voice.listening ? colors.ink : colors.lime} strokeWidth={2.4} />
            </Pressable>
          ) : (
            <Pressable onPress={() => void send(input)} style={styles.send} accessibilityRole="button" accessibilityLabel="Enviar">
              <Icon name="send" size={20} color={colors.lime} strokeWidth={2.4} />
            </Pressable>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  logoText: { fontFamily: fonts.display, fontSize: 16, color: colors.lime },
  title: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  subtitle: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  log: { padding: 16, gap: 10 },
  bot: { alignSelf: 'flex-start', maxWidth: '86%', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 18, borderBottomLeftRadius: 6, paddingHorizontal: 14, paddingVertical: 12 },
  me: { alignSelf: 'flex-end', maxWidth: '82%', backgroundColor: colors.ink, borderRadius: 18, borderBottomRightRadius: 6, paddingHorizontal: 14, paddingVertical: 12 },
  msg: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.ink },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.muted },
  card: { alignSelf: 'stretch', backgroundColor: colors.ink, borderRadius: 22, padding: 16, gap: 12 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between' },
  cardKind: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: colors.lime },
  cardStatus: { fontFamily: fonts.body, fontSize: 12, color: colors.mutedOnDark },
  cardTitle: { fontFamily: fonts.display, fontSize: 22, lineHeight: 26, color: colors.onDark },
  row: { flexDirection: 'row', gap: 10 },
  rowKey: { width: 82, fontFamily: fonts.body, fontSize: 14, color: colors.mutedOnDark },
  rowVal: { flex: 1, fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.onDark },
  note: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.mutedOnDark, borderTopWidth: 1, borderTopColor: colors.inkLine, paddingTop: 10 },
  composer: { paddingTop: 10, paddingHorizontal: 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface, gap: 10 },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: { flex: 1, minHeight: 48, borderRadius: 24, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.bg, paddingHorizontal: 16, fontFamily: fonts.body, fontSize: 15, color: colors.ink },
  inputListening: { borderColor: colors.ink, backgroundColor: colors.limeSoft },
  micOn: { backgroundColor: colors.lime },
  voiceError: { fontFamily: fonts.body, fontSize: 13, color: colors.danger, paddingHorizontal: 4 },
  send: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
});
