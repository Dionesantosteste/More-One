import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  Platform,
  KeyboardAvoidingView,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Meta,
  MetaProjeto,
  MetaHabitoDiario,
  MetaPersistente,
  MetaDiasEspecificos,
  MetaQuantitativa,
  Subtask,
} from '../types';
import { formatDateMeta, META_TYPE_LABELS } from '../utils/metaUtils';
import Button from './Button';
import theme from '../constants/theme';

const DIAS_SEMANA_OPTIONS = [
  { value: 0, label: 'Dom' },
  { value: 1, label: 'Seg' },
  { value: 2, label: 'Ter' },
  { value: 3, label: 'Qua' },
  { value: 4, label: 'Qui' },
  { value: 5, label: 'Sex' },
  { value: 6, label: 'Sáb' },
];

export interface EditMetaModalProps {
  visible: boolean;
  meta: Meta;
  onClose: () => void;
  onSave: (updated: Meta) => Promise<void>;
}

function buildUpdatedMeta(prev: Meta, state: FormState): { ok: true; meta: Meta } | { ok: false; message: string } {
  if (!state.nome.trim()) return { ok: false, message: 'Indique o nome da meta.' };
  const prazoStr = formatDateMeta(state.prazo);

  const baseCommon = {
    nome: state.nome.trim(),
    objetivo: state.objetivo.trim() || undefined,
    motivo: state.motivo.trim() || undefined,
    prazo: prazoStr,
  };

  switch (prev.tipo) {
    case 'projeto': {
      const nomes = state.etapasNomes.map((n) => n.trim()).filter((n) => n.length > 0);
      const namesFinal = nomes.length ? nomes : ['Etapa 1'];
      const subtarefas: Subtask[] = namesFinal.map((nome, i) => ({
        nome: nome || `Etapa ${i + 1}`,
        concluida: prev.subtarefas[i]?.concluida ?? false,
      }));
      const etapasCompletas = subtarefas.filter((s) => s.concluida).length;
      const out: MetaProjeto = {
        ...prev,
        ...baseCommon,
        tipo: 'projeto',
        subtarefas,
        etapas: subtarefas.length,
        etapasCompletas,
        concluida: subtarefas.length > 0 && etapasCompletas >= subtarefas.length,
      };
      return { ok: true, meta: out };
    }
    case 'habito-diario': {
      const d = Math.max(1, parseInt(state.duracao, 10) || 7);
      if (d < prev.diasCompletos) {
        return {
          ok: false,
          message: `A duração não pode ser menor que os dias já concluídos (${prev.diasCompletos}).`,
        };
      }
      const out: MetaHabitoDiario = {
        ...prev,
        ...baseCommon,
        tipo: 'habito-diario',
        duracao: d,
      };
      return { ok: true, meta: out };
    }
    case 'persistente': {
      const out: MetaPersistente = {
        ...prev,
        ...baseCommon,
        tipo: 'persistente',
        repeticao: state.repeticao,
        diaSemana: state.repeticao === 'semanal' ? state.diaSemana : undefined,
        diaMes: state.repeticao === 'mensal' ? state.diaMes : undefined,
      };
      return { ok: true, meta: out };
    }
    case 'dias-especificos': {
      const d = Math.max(1, parseInt(state.duracaoDiasEspecificos, 10) || 12);
      if (d < prev.diasCompletos) {
        return {
          ok: false,
          message: `A duração não pode ser menor que as conclusões já feitas (${prev.diasCompletos}).`,
        };
      }
      const dias = state.diasEspecificos.length ? [...state.diasEspecificos] : [1, 3, 5];
      const out: MetaDiasEspecificos = {
        ...prev,
        ...baseCommon,
        tipo: 'dias-especificos',
        dias,
        duracao: d,
      };
      return { ok: true, meta: out };
    }
    case 'quantitativa': {
      const alvo = Math.max(1, parseInt(state.quantAlvo, 10) || 1);
      if (alvo < prev.progresso) {
        return {
          ok: false,
          message: `O alvo total não pode ser menor que o progresso atual (${prev.progresso}).`,
        };
      }
      const incrementoPorClique = Math.max(1, parseInt(state.quantIncremento, 10) || 1);
      const alvoDiarioParsed = parseInt(state.quantAlvoDiario, 10);
      const out: MetaQuantitativa = {
        ...prev,
        ...baseCommon,
        tipo: 'quantitativa',
        unidade: state.quantUnidade.trim() || 'un',
        alvo,
        incrementoPorClique,
        alvoDiario: Number.isNaN(alvoDiarioParsed) ? undefined : Math.max(1, alvoDiarioParsed),
      };
      return { ok: true, meta: out };
    }
    default:
      return { ok: false, message: 'Tipo de meta não suportado.' };
  }
}

type FormState = {
  nome: string;
  objetivo: string;
  motivo: string;
  prazo: Date;
  etapasNomes: string[];
  duracao: string;
  repeticao: 'semanal' | 'mensal' | 'anual';
  diaSemana: number;
  diaMes: number;
  diasEspecificos: number[];
  duracaoDiasEspecificos: string;
  quantUnidade: string;
  quantAlvo: string;
  quantIncremento: string;
  quantAlvoDiario: string;
};

function metaToForm(meta: Meta): FormState {
  const base: FormState = {
    nome: meta.nome,
    objetivo: meta.objetivo ?? '',
    motivo: meta.motivo ?? '',
    prazo: parseISO(meta.prazo),
    etapasNomes: [''],
    duracao: '7',
    repeticao: 'semanal',
    diaSemana: 1,
    diaMes: 15,
    diasEspecificos: [1, 3, 5],
    duracaoDiasEspecificos: '12',
    quantUnidade: '',
    quantAlvo: '',
    quantIncremento: '',
    quantAlvoDiario: '',
  };

  if (meta.tipo === 'projeto') {
    base.etapasNomes = meta.subtarefas.length ? meta.subtarefas.map((s) => s.nome) : [''];
  }
  if (meta.tipo === 'habito-diario') {
    base.duracao = String(meta.duracao);
  }
  if (meta.tipo === 'persistente') {
    base.repeticao = meta.repeticao;
    base.diaSemana = meta.diaSemana ?? 1;
    base.diaMes = meta.diaMes ?? 15;
  }
  if (meta.tipo === 'dias-especificos') {
    base.diasEspecificos = [...meta.dias];
    base.duracaoDiasEspecificos = String(meta.duracao);
  }
  if (meta.tipo === 'quantitativa') {
    base.quantUnidade = meta.unidade;
    base.quantAlvo = String(meta.alvo);
    base.quantIncremento = String(meta.incrementoPorClique ?? 1);
    base.quantAlvoDiario = meta.alvoDiario != null ? String(meta.alvoDiario) : '';
  }
  return base;
}

export default function EditMetaModal({ visible, meta, onClose, onSave }: EditMetaModalProps) {
  const insets = useSafeAreaInsets();
  const scrollMaxH = Math.round(Dimensions.get('window').height * 0.72);
  const [saving, setSaving] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [form, setForm] = useState<FormState>(() => metaToForm(meta));

  useEffect(() => {
    if (visible) {
      setForm(metaToForm(meta));
      setShowDatePicker(false);
    }
  }, [visible, meta.id]);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
  };

  const addEtapa = () => {
    if (meta.tipo !== 'projeto') return;
    setForm((f) => ({ ...f, etapasNomes: [...f.etapasNomes, ''] }));
  };

  const removeEtapa = (index: number) => {
    if (meta.tipo !== 'projeto') return;
    setForm((f) => ({
      ...f,
      etapasNomes: f.etapasNomes.length > 1 ? f.etapasNomes.filter((_, i) => i !== index) : f.etapasNomes,
    }));
  };

  const updateEtapaNome = (index: number, nome: string) => {
    setForm((f) => ({
      ...f,
      etapasNomes: f.etapasNomes.map((n, i) => (i === index ? nome : n)),
    }));
  };

  const toggleDiaEspecifico = (d: number) => {
    if (meta.tipo !== 'dias-especificos') return;
    setForm((f) => {
      const cur = f.diasEspecificos;
      if (cur.includes(d)) {
        if (cur.length <= 1) return f;
        return { ...f, diasEspecificos: cur.filter((x) => x !== d) };
      }
      return { ...f, diasEspecificos: [...cur, d].sort((a, b) => a - b) };
    });
  };

  const onDateChange = (event: { type: string }, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
      if (event.type === 'dismissed') return;
      if (selectedDate) setField('prazo', selectedDate);
      return;
    }
    if (selectedDate) setField('prazo', selectedDate);
  };

  const handleSave = async () => {
    const result = buildUpdatedMeta(meta, form);
    if (!result.ok) {
      Alert.alert('Não foi possível salvar', result.message);
      return;
    }
    setSaving(true);
    try {
      await onSave(result.meta);
      onClose();
    } catch (e) {
      console.error(e);
      Alert.alert('Erro', 'Não foi possível salvar a meta.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 4 : 0}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title} numberOfLines={1}>
              Editar · {META_TYPE_LABELS[meta.tipo]}
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={12}>
              <Ionicons name="close" size={28} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={[styles.scroll, { maxHeight: scrollMaxH }]}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator={false}
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          >
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nome</Text>
              <TextInput
                style={styles.input}
                placeholder="Nome da meta"
                placeholderTextColor={theme.colors.textSecondary}
                value={form.nome}
                onChangeText={(t) => setField('nome', t)}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Por que? (motivo)</Text>
              <TextInput
                style={styles.input}
                placeholder="Opcional"
                placeholderTextColor={theme.colors.textSecondary}
                value={form.motivo}
                onChangeText={(t) => setField('motivo', t)}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Objetivo central</Text>
              <TextInput
                style={styles.input}
                placeholder="Opcional"
                placeholderTextColor={theme.colors.textSecondary}
                value={form.objetivo}
                onChangeText={(t) => setField('objetivo', t)}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Prazo</Text>
              <TouchableOpacity style={styles.dateButton} onPress={() => setShowDatePicker(true)}>
                <Text style={styles.dateButtonText}>
                  {format(form.prazo, "d 'de' MMMM 'de' yyyy", { locale: ptBR })}
                </Text>
                <Ionicons name="calendar-outline" size={20} color="#BB86FC" />
              </TouchableOpacity>
            </View>

            {showDatePicker && (
              <View style={styles.datePickerWrap}>
                <DateTimePicker
                  value={form.prazo}
                  mode="date"
                  display="spinner"
                  onChange={onDateChange}
                  locale="pt-BR"
                />
                <TouchableOpacity style={styles.datePickerDone} onPress={() => setShowDatePicker(false)}>
                  <Text style={styles.datePickerDoneText}>OK</Text>
                </TouchableOpacity>
              </View>
            )}

            {meta.tipo === 'projeto' && (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Etapas</Text>
                {form.etapasNomes.map((nome, index) => (
                  <View key={index} style={styles.etapaRow}>
                    <TextInput
                      style={styles.etapaInput}
                      placeholder={`Etapa ${index + 1}`}
                      placeholderTextColor="rgba(255, 255, 255, 0.5)"
                      value={nome}
                      onChangeText={(text) => updateEtapaNome(index, text)}
                    />
                    <TouchableOpacity
                      style={styles.etapaRemove}
                      onPress={() => removeEtapa(index)}
                      disabled={form.etapasNomes.length === 1}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={22}
                        color={form.etapasNomes.length === 1 ? 'rgba(255,255,255,0.3)' : '#CF6679'}
                      />
                    </TouchableOpacity>
                  </View>
                ))}
                <TouchableOpacity style={styles.addEtapaButton} onPress={addEtapa}>
                  <Ionicons name="add-circle-outline" size={24} color="#BB86FC" />
                  <Text style={styles.addEtapaButtonText}>Adicionar etapa</Text>
                </TouchableOpacity>
              </View>
            )}

            {meta.tipo === 'habito-diario' && !meta.concluida && (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Duração (dias)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: 21"
                  placeholderTextColor="rgba(255, 255, 255, 0.5)"
                  value={form.duracao}
                  onChangeText={(t) => setField('duracao', t)}
                  keyboardType="number-pad"
                />
                <Text style={styles.hint}>Já concluiu {meta.diasCompletos} dias.</Text>
              </View>
            )}

            {meta.tipo === 'persistente' && (
              <>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Repetir</Text>
                  <View style={styles.rowOptions}>
                    {(['semanal', 'mensal', 'anual'] as const).map((r) => (
                      <TouchableOpacity
                        key={r}
                        style={[styles.optionChip, form.repeticao === r && styles.optionChipActive]}
                        onPress={() => setField('repeticao', r)}
                      >
                        <Text
                          style={[styles.optionChipText, form.repeticao === r && styles.optionChipTextActive]}
                        >
                          {r === 'semanal' ? 'Semanal' : r === 'mensal' ? 'Mensal' : 'Anual'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                {form.repeticao === 'semanal' && (
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Dia da semana</Text>
                    <View style={styles.rowOptions}>
                      {DIAS_SEMANA_OPTIONS.map((opt) => (
                        <TouchableOpacity
                          key={opt.value}
                          style={[
                            styles.optionChip,
                            form.diaSemana === opt.value && styles.optionChipActive,
                          ]}
                          onPress={() => setField('diaSemana', opt.value)}
                        >
                          <Text
                            style={[
                              styles.optionChipText,
                              form.diaSemana === opt.value && styles.optionChipTextActive,
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}
                {form.repeticao === 'mensal' && (
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Dia do mês (1–31)</Text>
                    <TextInput
                      style={styles.input}
                      value={String(form.diaMes)}
                      onChangeText={(t) =>
                        setField('diaMes', Math.min(31, Math.max(1, parseInt(t, 10) || 1)))
                      }
                      keyboardType="number-pad"
                    />
                  </View>
                )}
              </>
            )}

            {meta.tipo === 'dias-especificos' && !meta.concluida && (
              <>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Dias da semana</Text>
                  <View style={styles.rowOptions}>
                    {DIAS_SEMANA_OPTIONS.map((opt) => (
                      <TouchableOpacity
                        key={opt.value}
                        style={[
                          styles.optionChip,
                          form.diasEspecificos.includes(opt.value) && styles.optionChipActive,
                        ]}
                        onPress={() => toggleDiaEspecifico(opt.value)}
                      >
                        <Text
                          style={[
                            styles.optionChipText,
                            form.diasEspecificos.includes(opt.value) && styles.optionChipTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Duração (vezes nesses dias)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: 12"
                    placeholderTextColor="rgba(255, 255, 255, 0.5)"
                    value={form.duracaoDiasEspecificos}
                    onChangeText={(t) => setField('duracaoDiasEspecificos', t)}
                    keyboardType="number-pad"
                  />
                  <Text style={styles.hint}>Já concluiu {meta.diasCompletos} vezes.</Text>
                </View>
              </>
            )}

            {meta.tipo === 'quantitativa' && (
              <>
                <Text style={styles.readonlyLine}>
                  Progresso atual: {meta.progresso} {meta.unidade}
                </Text>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Unidade</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="ml, páginas…"
                    placeholderTextColor="rgba(255, 255, 255, 0.5)"
                    value={form.quantUnidade}
                    onChangeText={(t) => setField('quantUnidade', t)}
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Alvo total</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: 2000"
                    placeholderTextColor="rgba(255, 255, 255, 0.5)"
                    value={form.quantAlvo}
                    onChangeText={(t) => setField('quantAlvo', t)}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Incremento por clique</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: 500"
                    placeholderTextColor="rgba(255, 255, 255, 0.5)"
                    value={form.quantIncremento}
                    onChangeText={(t) => setField('quantIncremento', t)}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Alvo diário (opcional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Vazio = sem limite diário"
                    placeholderTextColor="rgba(255, 255, 255, 0.5)"
                    value={form.quantAlvoDiario}
                    onChangeText={(t) => setField('quantAlvoDiario', t)}
                    keyboardType="number-pad"
                  />
                </View>
              </>
            )}

            <View style={styles.buttonGroup}>
              <Button title="Salvar alterações" onPress={handleSave} loading={saving} />
              <Button title="Cancelar" onPress={onClose} variant="secondary" disabled={saving} />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.82)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#1E1E1E',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '92%',
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  title: { flex: 1, fontSize: 18, fontWeight: '700', color: '#FFFFFF', marginRight: 12 },
  scroll: { flexShrink: 1 },
  scrollContent: { padding: 20, paddingBottom: 160 },
  inputGroup: { marginBottom: 18 },
  label: { fontSize: 14, fontWeight: '600', color: '#FFFFFF', marginBottom: 8 },
  input: {
    backgroundColor: '#121212',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#FFFFFF',
  },
  hint: {
    marginTop: 8,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.45)',
  },
  readonlyLine: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.55)',
    marginBottom: 12,
  },
  dateButton: {
    backgroundColor: '#121212',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateButtonText: { fontSize: 16, color: '#FFFFFF' },
  datePickerWrap: { marginVertical: 8, alignItems: 'center' },
  datePickerDone: {
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
    backgroundColor: '#BB86FC',
    borderRadius: 12,
  },
  datePickerDoneText: { fontSize: 16, fontWeight: '600', color: '#121212' },
  etapaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  etapaInput: {
    flex: 1,
    backgroundColor: '#121212',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: '#FFFFFF',
  },
  etapaRemove: { padding: 8 },
  addEtapaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    marginTop: 4,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#BB86FC',
    borderStyle: 'dashed',
  },
  addEtapaButtonText: { fontSize: 16, fontWeight: '600', color: '#BB86FC' },
  rowOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionChip: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: '#121212',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  optionChipActive: { backgroundColor: 'rgba(187, 134, 252, 0.2)', borderColor: '#BB86FC' },
  optionChipText: { fontSize: 13, color: 'rgba(255, 255, 255, 0.7)' },
  optionChipTextActive: { color: '#BB86FC', fontWeight: '600' },
  buttonGroup: { marginTop: 8, gap: 12 },
});
