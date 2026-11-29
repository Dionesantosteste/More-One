import React, { useMemo, useState } from 'react';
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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useAuth } from '../../contexts/AuthContext';
import MetaCard from '../../components/MetaCard';
import Button from '../../components/Button';
import { TEMPLATE_BUNDLES } from '../../constants/templates';
import { applyTemplateBundle } from '../../utils/templateUtils';
import {
  Meta,
  MetaType,
  MetaProjeto,
  MetaHabitoDiario,
  MetaPersistente,
  MetaDiasEspecificos,
  MetaQuantitativa,
  Subtask,
  Habit,
} from '../../types';
import {
  getMetasForPeriod,
  getMetasForToday,
  toggleMetaCompletionDate,
  addQuantitativeProgress,
  formatDateMeta,
  META_TYPE_LABELS,
  META_TYPE_UI_COLORS,
  generateMetaId,
} from '../../utils/metaUtils';
import { clearLinkedMetaFromHabits, generateHabitId } from '../../utils/habitUtils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import theme from '../../constants/theme';

const PERIODS: { key: 'hoje' | 'semana' | 'mes' | 'ano'; label: string }[] = [
  { key: 'hoje', label: 'Hoje' },
  { key: 'semana', label: 'Semana' },
  { key: 'mes', label: 'Mês' },
  { key: 'ano', label: 'Ano' },
];

const PERIOD_HINTS: Record<(typeof PERIODS)[number]['key'], string> = {
  hoje: 'Metas com ação ou lembrete para hoje.',
  semana: 'Metas ativas ou com prazo nesta semana.',
  mes: 'Metas ativas ou com prazo neste mês.',
  ano: 'Metas ativas ou com prazo neste ano.',
};

const META_TYPES_ORDER: MetaType[] = [
  'projeto',
  'habito-diario',
  'dias-especificos',
  'persistente',
  'quantitativa',
];

const DIAS_SEMANA_OPTIONS = [
  { value: 0, label: 'Dom' },
  { value: 1, label: 'Seg' },
  { value: 2, label: 'Ter' },
  { value: 3, label: 'Qua' },
  { value: 4, label: 'Qui' },
  { value: 5, label: 'Sex' },
  { value: 6, label: 'Sáb' },
];

export default function GoalsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { userProfile, updateUserProfile } = useAuth();
  const [period, setPeriod] = useState<'hoje' | 'semana' | 'mes' | 'ano'>('hoje');
  const [typeFilter, setTypeFilter] = useState<MetaType | 'todas'>('todas');
  const [showAddHub, setShowAddHub] = useState(false);
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [showAddStep2, setShowAddStep2] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [createdMeta, setCreatedMeta] = useState<Meta | null>(null);
  const [selectedType, setSelectedType] = useState<MetaType | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showContextMenu, setShowContextMenu] = useState(false);
  const [selectedMeta, setSelectedMeta] = useState<Meta | null>(null);

  const metas = userProfile?.metas ?? [];
  const habits = userProfile?.habits ?? [];
  const refDate = new Date();
  const listMetas =
    period === 'hoje'
      ? getMetasForToday(metas, refDate)
      : getMetasForPeriod(metas, period, refDate);

  const filteredMetas = useMemo(() => {
    if (typeFilter === 'todas') return listMetas;
    return listMetas.filter((m) => m.tipo === typeFilter);
  }, [listMetas, typeFilter]);

  // Form state (step 2)
  const [nome, setNome] = useState('');
  const [objetivo, setObjetivo] = useState('');
  const [motivo, setMotivo] = useState('');
  const [prazo, setPrazo] = useState(new Date());
  const [etapasNomes, setEtapasNomes] = useState<string[]>(['']);
  const [duracao, setDuracao] = useState('7');
  const [repeticao, setRepeticao] = useState<'semanal' | 'mensal' | 'anual'>('semanal');
  const [diaSemana, setDiaSemana] = useState(1);
  const [diaMes, setDiaMes] = useState(15);
  const [diasEspecificos, setDiasEspecificos] = useState<number[]>([1, 3, 5]);
  const [duracaoDiasEspecificos, setDuracaoDiasEspecificos] = useState('12');
  const [quantUnidade, setQuantUnidade] = useState('');
  const [quantAlvo, setQuantAlvo] = useState('');
  const [quantIncremento, setQuantIncremento] = useState('');
  const [quantAlvoDiario, setQuantAlvoDiario] = useState('');

  const resetForm = () => {
    setNome('');
    setObjetivo('');
    setMotivo('');
    setPrazo(new Date());
    setEtapasNomes(['']);
    setDuracao('7');
    setRepeticao('semanal');
    setDiaSemana(1);
    setDiaMes(15);
    setDiasEspecificos([1, 3, 5]);
    setDuracaoDiasEspecificos('12');
    setQuantUnidade('');
    setQuantAlvo('');
    setQuantIncremento('');
    setQuantAlvoDiario('');
    setSelectedType(null);
  };

  const openAddFlow = () => {
    resetForm();
    setShowAddHub(true);
  };

  const openTemplatesFromHub = () => {
    setShowAddHub(false);
    setShowTemplatesModal(true);
  };

  const openTypePickerFromHub = () => {
    setShowAddHub(false);
    setShowTypeModal(true);
  };

  const chooseType = (tipo: MetaType) => {
    setSelectedType(tipo);
    setShowTypeModal(false);
    setShowAddStep2(true);
  };

  const buildMetaFromForm = (): Meta | null => {
    if (!selectedType || !nome.trim()) return null;
    const prazoStr = formatDateMeta(prazo);
    const id = generateMetaId();
    const base = {
      id,
      tipo: selectedType,
      nome: nome.trim(),
      objetivo: objetivo.trim() || undefined,
      motivo: motivo.trim() || undefined,
      prazo: prazoStr,
      criada: new Date().toISOString(),
      concluida: false,
    };

    switch (selectedType) {
      case 'projeto': {
        const nomes = etapasNomes.filter((n) => n.trim().length > 0);
        const subtarefas: Subtask[] = (nomes.length ? nomes : ['Etapa 1']).map((nome, i) => ({
          nome: nome.trim() || `Etapa ${i + 1}`,
          concluida: false,
        }));
        return {
          ...base,
          tipo: 'projeto',
          etapas: subtarefas.length,
          etapasCompletas: 0,
          subtarefas,
        } as MetaProjeto;
      }
      case 'habito-diario': {
        const d = Math.max(1, parseInt(duracao, 10) || 7);
        return {
          ...base,
          tipo: 'habito-diario',
          duracao: d,
          diasCompletos: 0,
          completions: {},
        } as MetaHabitoDiario;
      }
      case 'persistente':
        return {
          ...base,
          tipo: 'persistente',
          repeticao,
          diaSemana: repeticao === 'semanal' ? diaSemana : undefined,
          diaMes: repeticao === 'mensal' ? diaMes : undefined,
          persisteAteCompletar: false,
          completions: {},
        } as MetaPersistente;
      case 'dias-especificos': {
        const d = Math.max(1, parseInt(duracaoDiasEspecificos, 10) || 12);
        return {
          ...base,
          tipo: 'dias-especificos',
          dias: diasEspecificos.length ? [...diasEspecificos] : [1, 3, 5],
          duracao: d,
          diasCompletos: 0,
          completions: {},
        } as MetaDiasEspecificos;
      }
      case 'quantitativa': {
        const alvo = Math.max(1, parseInt(quantAlvo, 10) || 1);
        const incrementoPorClique = Math.max(1, parseInt(quantIncremento, 10) || 1);
        const alvoDiarioParsed = parseInt(quantAlvoDiario, 10);
        return {
          ...base,
          tipo: 'quantitativa',
          unidade: quantUnidade.trim() || 'un',
          alvo,
          progresso: 0,
          incrementoPorClique,
          alvoDiario: Number.isNaN(alvoDiarioParsed) ? undefined : Math.max(1, alvoDiarioParsed),
          resetPeriodo: 'diario',
          progressoPorData: {},
        } as MetaQuantitativa;
      }
      default:
        return null;
    }
  };

  const handleSaveMeta = async () => {
    const newMeta = buildMetaFromForm();
    if (!newMeta) {
      Alert.alert('Erro', 'Preencha o nome da meta');
      return;
    }
    try {
      await updateUserProfile({ metas: [...metas, newMeta] });
      setCreatedMeta(newMeta);
      resetForm();
      setShowAddStep2(false);
      // Mostrar modal de sucesso para tipos de meta que suportam vínculo por hábito no Hoje.
      if (newMeta.tipo === 'habito-diario' || newMeta.tipo === 'quantitativa') {
        setShowSuccessModal(true);
      }
    } catch (e) {
      console.error('Erro ao salvar meta:', e);
      Alert.alert(
        'Erro ao salvar',
        'Não foi possível salvar a meta. Verifique sua conexão e as regras do Firestore.'
      );
    }
  };

  const handleToggleMetaToday = async (m: Meta) => {
    const todayStr = formatDateMeta(new Date());
    const updated =
      m.tipo === 'quantitativa'
        ? addQuantitativeProgress(m, todayStr)
        : toggleMetaCompletionDate(m, todayStr);
    if (updated === m) return;
    const newMetas = metas.map((meta) => (meta.id === m.id ? updated : meta));
    await updateUserProfile({ metas: newMetas });
  };

  const handlePressMeta = (m: Meta) => {
    router.push(`/meta/${m.id}` as any);
  };

  const handleLongPressMeta = (m: Meta) => {
    setSelectedMeta(m);
    setShowContextMenu(true);
  };

  const handleDeleteMeta = () => {
    if (!selectedMeta) return;
    Alert.alert(
      'Excluir meta',
      `Tem certeza que deseja excluir "${selectedMeta.nome}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            const id = selectedMeta.id;
            const newMetas = metas.filter((m) => m.id !== id);
            const newHabits = clearLinkedMetaFromHabits(habits, id);
            await updateUserProfile({ metas: newMetas, habits: newHabits });
            setShowContextMenu(false);
            setSelectedMeta(null);
          },
        },
      ]
    );
  };

  const addEtapa = () => {
    setEtapasNomes((prev) => [...prev, '']);
  };

  const removeEtapa = (index: number) => {
    setEtapasNomes((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const updateEtapaNome = (index: number, nome: string) => {
    setEtapasNomes((prev) => prev.map((n, i) => (i === index ? nome : n)));
  };

  const toggleDiaEspecifico = (d: number) => {
    if (diasEspecificos.includes(d)) {
      if (diasEspecificos.length <= 1) return;
      setDiasEspecificos(diasEspecificos.filter((x) => x !== d));
    } else {
      setDiasEspecificos([...diasEspecificos, d].sort((a, b) => a - b));
    }
  };

  const onDateChange = (event: { type: string }, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
      if (event.type === 'dismissed') return;
      if (selectedDate) setPrazo(selectedDate);
      return;
    }
    // iOS: manter picker visível até tocar em OK
    if (selectedDate) setPrazo(selectedDate);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Metas</Text>
          <Text style={styles.subtitle}>
            {filteredMetas.length === listMetas.length
              ? `${listMetas.length} ${listMetas.length === 1 ? 'meta' : 'metas'} neste período`
              : `${filteredMetas.length} de ${listMetas.length} metas`}
            {'\n'}
            <Text style={styles.periodHintInline}>{PERIOD_HINTS[period]}</Text>
          </Text>
        </View>
      </View>

      <View style={styles.tabs}>
        {PERIODS.map((p) => (
          <TouchableOpacity
            key={p.key}
            style={[styles.tab, period === p.key && styles.tabActive]}
            onPress={() => setPeriod(p.key)}
          >
            <Text style={[styles.tabText, period === p.key && styles.tabTextActive]}>
              {p.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {listMetas.length > 0 && (
        <ScrollView
          horizontal
          style={styles.filterScroll}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterChipsRow}
        >
          <TouchableOpacity
            style={[styles.filterChip, typeFilter === 'todas' && styles.filterChipActive]}
            onPress={() => setTypeFilter('todas')}
          >
            <Text style={[styles.filterChipText, typeFilter === 'todas' && styles.filterChipTextActive]}>
              Todas
            </Text>
          </TouchableOpacity>
          {META_TYPES_ORDER.map((tipo) => (
            <TouchableOpacity
              key={tipo}
              style={[
                styles.filterChip,
                typeFilter === tipo && styles.filterChipActive,
                typeFilter === tipo && { borderColor: META_TYPE_UI_COLORS[tipo] },
              ]}
              onPress={() => setTypeFilter(tipo)}
            >
              <Text
                style={[
                  styles.filterChipText,
                  typeFilter === tipo && styles.filterChipTextActive,
                  typeFilter === tipo && { color: META_TYPE_UI_COLORS[tipo] },
                ]}
              >
                {META_TYPE_LABELS[tipo]}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      <View style={styles.listSection}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
        {listMetas.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="flag-outline" size={64} color="rgba(255, 255, 255, 0.3)" />
            <Text style={styles.emptyText}>Nenhuma meta neste período</Text>
            <Text style={styles.emptySubtext}>
              Toque em + para escolher rotina pronta ou criar uma meta manual.
            </Text>
          </View>
        ) : filteredMetas.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="funnel-outline" size={56} color="rgba(255, 255, 255, 0.3)" />
            <Text style={styles.emptyText}>Nenhuma meta deste tipo</Text>
            <Text style={styles.emptySubtext}>Tente outro filtro ou mostre todas.</Text>
            <TouchableOpacity style={styles.clearFilterBtn} onPress={() => setTypeFilter('todas')}>
              <Text style={styles.clearFilterBtnText}>Mostrar todas</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredMetas.map((meta) => (
            <MetaCard
              key={meta.id}
              meta={meta}
              onPress={handlePressMeta}
              onLongPress={handleLongPressMeta}
              onMenuPress={handleLongPressMeta}
              onToggle={period === 'hoje' ? handleToggleMetaToday : undefined}
              refDate={refDate}
            />
          ))
        )}
        </ScrollView>
      </View>

      <TouchableOpacity
        style={styles.addButton}
        onPress={openAddFlow}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={28} color="#121212" />
      </TouchableOpacity>

      {/* Hub: rotina vs criar manual */}
      <Modal
        visible={showAddHub}
        animationType="slide"
        transparent
        onRequestClose={() => setShowAddHub(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Nova meta</Text>
              <TouchableOpacity onPress={() => setShowAddHub(false)}>
                <Ionicons name="close" size={28} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            <Text style={styles.hubLead}>Como quer adicionar?</Text>

            <TouchableOpacity style={styles.hubOption} onPress={openTemplatesFromHub} activeOpacity={0.75}>
              <View style={[styles.hubOptionIcon, { backgroundColor: 'rgba(187, 134, 252, 0.18)' }]}>
                <Ionicons name="albums-outline" size={26} color="#BB86FC" />
              </View>
              <View style={styles.hubOptionText}>
                <Text style={styles.hubOptionTitle}>Rotinas prontas</Text>
                <Text style={styles.hubOptionDesc}>Instalar pacotes com hábitos e metas já combinados.</Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color="rgba(255,255,255,0.35)" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.hubOption} onPress={openTypePickerFromHub} activeOpacity={0.75}>
              <View style={[styles.hubOptionIcon, { backgroundColor: 'rgba(3, 218, 198, 0.15)' }]}>
                <Ionicons name="create-outline" size={26} color="#03DAC6" />
              </View>
              <View style={styles.hubOptionText}>
                <Text style={styles.hubOptionTitle}>Criar meta manual</Text>
                <Text style={styles.hubOptionDesc}>Escolher o tipo e preencher nome, prazo e detalhes.</Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color="rgba(255,255,255,0.35)" />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Só rotinas prontas */}
      <Modal
        visible={showTemplatesModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowTemplatesModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeaderTri}>
              <TouchableOpacity
                onPress={() => {
                  setShowTemplatesModal(false);
                  setShowAddHub(true);
                }}
                hitSlop={12}
              >
                <Ionicons name="chevron-back" size={28} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.modalTitleCenter}>Rotinas prontas</Text>
              <TouchableOpacity onPress={() => setShowTemplatesModal(false)} hitSlop={12}>
                <Ionicons name="close" size={28} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.templatesScroll}>
              {TEMPLATE_BUNDLES.map((bundle) => (
                <TouchableOpacity
                  key={bundle.id}
                  style={[styles.templateCard, { borderColor: bundle.color + '40' }]}
                  activeOpacity={0.8}
                  onPress={async () => {
                    setShowTemplatesModal(false);
                    Alert.alert(
                      'Instalar rotina?',
                      `Adicionar ${bundle.habits.length} hábitos e ${bundle.metas.length} metas do pacote «${bundle.title}» ao perfil?`,
                      [
                        { text: 'Cancelar', style: 'cancel' },
                        {
                          text: 'Instalar',
                          onPress: async () => {
                            await applyTemplateBundle(bundle, userProfile!, updateUserProfile);
                            Alert.alert('Pronto', 'Rotina instalada. Veja no Hoje e em Metas.');
                          },
                        },
                      ]
                    );
                  }}
                >
                  <View style={[styles.templateIcon, { backgroundColor: bundle.color + '20' }]}>
                    <Ionicons name={bundle.iconName as any} size={28} color={bundle.color} />
                  </View>
                  <Text style={styles.templateTitle}>{bundle.title}</Text>
                  <Text style={styles.templateDesc}>{bundle.description}</Text>
                  <View style={styles.templateBadge}>
                    <Text style={[styles.templateBadgeText, { color: bundle.color }]}>
                      {bundle.habits.length} hábitos · {bundle.metas.length} metas
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Só escolha de tipo */}
      <Modal
        visible={showTypeModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowTypeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.modalContentTall]}>
            <View style={styles.modalHeaderTri}>
              <TouchableOpacity
                onPress={() => {
                  setShowTypeModal(false);
                  setShowAddHub(true);
                }}
                hitSlop={12}
              >
                <Ionicons name="chevron-back" size={28} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.modalTitleCenter}>Tipo de meta</Text>
              <TouchableOpacity onPress={() => setShowTypeModal(false)} hitSlop={12}>
                <Ionicons name="close" size={28} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.typeGrid}>
              <TouchableOpacity
                style={[styles.typeCard, { borderColor: `${META_TYPE_UI_COLORS.projeto}66` }]}
                onPress={() => chooseType('projeto')}
                activeOpacity={0.7}
              >
                <View style={styles.typeCardHeader}>
                  <View
                    style={[
                      styles.iconBox,
                      { backgroundColor: `${META_TYPE_UI_COLORS.projeto}26` },
                    ]}
                  >
                    <Ionicons name="layers" size={28} color={META_TYPE_UI_COLORS.projeto} />
                  </View>
                  <Text style={[styles.typeLabel, { color: META_TYPE_UI_COLORS.projeto }]}>Projeto em etapas</Text>
                </View>
                <Text style={styles.typeDesc}>Objetivos grandes divididos em tarefas.</Text>
                <View style={styles.exampleBox}>
                  <Ionicons name="information-circle-outline" size={14} color="rgba(255,255,255,0.4)" />
                  <Text style={styles.typeExample}>Criar um app, planejar casamento…</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.typeCard, { borderColor: `${META_TYPE_UI_COLORS['habito-diario']}66` }]}
                onPress={() => chooseType('habito-diario')}
                activeOpacity={0.7}
              >
                <View style={styles.typeCardHeader}>
                  <View
                    style={[styles.iconBox, { backgroundColor: `${META_TYPE_UI_COLORS['habito-diario']}26` }]}
                  >
                    <Ionicons name="calendar-outline" size={28} color={META_TYPE_UI_COLORS['habito-diario']} />
                  </View>
                  <Text style={[styles.typeLabel, { color: META_TYPE_UI_COLORS['habito-diario'] }]}>Hábito diário</Text>
                </View>
                <Text style={styles.typeDesc}>Fazer todos os dias por um certo tempo.</Text>
                <View style={styles.exampleBox}>
                  <Ionicons name="information-circle-outline" size={14} color="rgba(255,255,255,0.4)" />
                  <Text style={styles.typeExample}>Ler todos os dias por 30 dias.</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.typeCard, { borderColor: `${META_TYPE_UI_COLORS['dias-especificos']}66` }]}
                onPress={() => chooseType('dias-especificos')}
                activeOpacity={0.7}
              >
                <View style={styles.typeCardHeader}>
                  <View
                    style={[styles.iconBox, { backgroundColor: `${META_TYPE_UI_COLORS['dias-especificos']}26` }]}
                  >
                    <Ionicons name="today-outline" size={28} color={META_TYPE_UI_COLORS['dias-especificos']} />
                  </View>
                  <Text style={[styles.typeLabel, { color: META_TYPE_UI_COLORS['dias-especificos'] }]}>
                    Dias específicos
                  </Text>
                </View>
                <Text style={styles.typeDesc}>Só em certos dias da semana, um número de vezes.</Text>
                <View style={styles.exampleBox}>
                  <Ionicons name="information-circle-outline" size={14} color="rgba(255,255,255,0.4)" />
                  <Text style={styles.typeExample}>Academia seg, qua e sex (12×).</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.typeCard, { borderColor: `${META_TYPE_UI_COLORS.persistente}66` }]}
                onPress={() => chooseType('persistente')}
                activeOpacity={0.7}
              >
                <View style={styles.typeCardHeader}>
                  <View style={[styles.iconBox, { backgroundColor: `${META_TYPE_UI_COLORS.persistente}26` }]}>
                    <Ionicons name="repeat" size={28} color={META_TYPE_UI_COLORS.persistente} />
                  </View>
                  <Text style={[styles.typeLabel, { color: META_TYPE_UI_COLORS.persistente }]}>Missão persistente</Text>
                </View>
                <Text style={styles.typeDesc}>Lembretes semanais, mensais ou anuais.</Text>
                <View style={styles.exampleBox}>
                  <Ionicons name="information-circle-outline" size={14} color="rgba(255,255,255,0.4)" />
                  <Text style={styles.typeExample}>Pagar fatura dia 10, renovar plano…</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.typeCard, { borderColor: `${META_TYPE_UI_COLORS.quantitativa}66` }]}
                onPress={() => chooseType('quantitativa')}
                activeOpacity={0.7}
              >
                <View style={styles.typeCardHeader}>
                  <View style={[styles.iconBox, { backgroundColor: `${META_TYPE_UI_COLORS.quantitativa}26` }]}>
                    <Ionicons name="stats-chart-outline" size={28} color={META_TYPE_UI_COLORS.quantitativa} />
                  </View>
                  <Text style={[styles.typeLabel, { color: META_TYPE_UI_COLORS.quantitativa }]}>Meta quantitativa</Text>
                </View>
                <Text style={styles.typeDesc}>Acumular unidades (água, páginas…) com toques rápidos.</Text>
                <View style={styles.exampleBox}>
                  <Ionicons name="information-circle-outline" size={14} color="rgba(255,255,255,0.4)" />
                  <Text style={styles.typeExample}>2 L (+500 ml), 250 páginas (+10).</Text>
                </View>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Step 2: Formulário */}
      <Modal
        visible={showAddStep2}
        animationType="slide"
        transparent
        onRequestClose={() => {
          setShowAddStep2(false);
          resetForm();
        }}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 4 : 0}
        >
          <View style={styles.modalOverlay}>
            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={[styles.modalContent, { paddingBottom: 140 }]}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
            >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Nova meta {selectedType ? `– ${META_TYPE_LABELS[selectedType]}` : ''}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setShowAddStep2(false);
                  resetForm();
                }}
              >
                <Ionicons name="close" size={28} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nome</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Gravar 8 vídeos"
                placeholderTextColor={theme.colors.textSecondary}
                value={nome}
                onChangeText={setNome}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Por que? (Motivo)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Para melhorar minha saúde"
                placeholderTextColor={theme.colors.textSecondary}
                value={motivo}
                onChangeText={setMotivo}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>O que é? (Objetivo central)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Chegar a 70kg"
                placeholderTextColor={theme.colors.textSecondary}
                value={objetivo}
                onChangeText={setObjetivo}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Prazo</Text>
              <TouchableOpacity style={styles.dateButton} onPress={() => setShowDatePicker(true)}>
                <Text style={styles.dateButtonText}>
                  {format(prazo, "d 'de' MMMM 'de' yyyy", { locale: ptBR })}
                </Text>
                <Ionicons name="calendar-outline" size={20} color="#BB86FC" />
              </TouchableOpacity>
            </View>
            {showDatePicker && (
              <View style={styles.datePickerWrap}>
                <DateTimePicker
                  value={prazo}
                  mode="date"
                  display="spinner"
                  onChange={onDateChange}
                  minimumDate={new Date()}
                  locale="pt-BR"
                />
                <TouchableOpacity
                  style={styles.datePickerDone}
                  onPress={() => setShowDatePicker(false)}
                >
                  <Text style={styles.datePickerDoneText}>OK</Text>
                </TouchableOpacity>
              </View>
            )}

            {selectedType === 'projeto' && (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Etapas</Text>
                {etapasNomes.map((nome, index) => (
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
                      disabled={etapasNomes.length === 1}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={22}
                        color={etapasNomes.length === 1 ? 'rgba(255,255,255,0.3)' : '#CF6679'}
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

            {selectedType === 'habito-diario' && (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Duração (dias)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: 21"
                  placeholderTextColor="rgba(255, 255, 255, 0.5)"
                  value={duracao}
                  onChangeText={setDuracao}
                  keyboardType="number-pad"
                />
              </View>
            )}

            {selectedType === 'persistente' && (
              <>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Repetir</Text>
                  <View style={styles.rowOptions}>
                    {(['semanal', 'mensal', 'anual'] as const).map((r) => (
                      <TouchableOpacity
                        key={r}
                        style={[styles.optionChip, repeticao === r && styles.optionChipActive]}
                        onPress={() => setRepeticao(r)}
                      >
                        <Text style={[styles.optionChipText, repeticao === r && styles.optionChipTextActive]}>
                          {r === 'semanal' ? 'Semanal' : r === 'mensal' ? 'Mensal' : 'Anual'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                {repeticao === 'semanal' && (
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Dia da semana</Text>
                    <View style={styles.rowOptions}>
                      {DIAS_SEMANA_OPTIONS.map((opt) => (
                        <TouchableOpacity
                          key={opt.value}
                          style={[styles.optionChip, diaSemana === opt.value && styles.optionChipActive]}
                          onPress={() => setDiaSemana(opt.value)}
                        >
                          <Text style={[styles.optionChipText, diaSemana === opt.value && styles.optionChipTextActive]}>
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}
                {repeticao === 'mensal' && (
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Dia do mês (1-31)</Text>
                    <TextInput
                      style={styles.input}
                      value={String(diaMes)}
                      onChangeText={(t) => setDiaMes(Math.min(31, Math.max(1, parseInt(t, 10) || 1)))}
                      keyboardType="number-pad"
                    />
                  </View>
                )}
              </>
            )}

            {selectedType === 'dias-especificos' && (
              <>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Dias da semana</Text>
                  <View style={styles.rowOptions}>
                    {DIAS_SEMANA_OPTIONS.map((opt) => (
                      <TouchableOpacity
                        key={opt.value}
                        style={[
                          styles.optionChip,
                          diasEspecificos.includes(opt.value) && styles.optionChipActive,
                        ]}
                        onPress={() => toggleDiaEspecifico(opt.value)}
                      >
                        <Text
                          style={[
                            styles.optionChipText,
                            diasEspecificos.includes(opt.value) && styles.optionChipTextActive,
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
                    value={duracaoDiasEspecificos}
                    onChangeText={setDuracaoDiasEspecificos}
                    keyboardType="number-pad"
                  />
                </View>
              </>
            )}

            {selectedType === 'quantitativa' && (
              <>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Unidade</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: ml, páginas, minutos"
                    placeholderTextColor="rgba(255, 255, 255, 0.5)"
                    value={quantUnidade}
                    onChangeText={setQuantUnidade}
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Alvo total</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: 2000"
                    placeholderTextColor="rgba(255, 255, 255, 0.5)"
                    value={quantAlvo}
                    onChangeText={setQuantAlvo}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Incremento por clique</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: 500"
                    placeholderTextColor="rgba(255, 255, 255, 0.5)"
                    value={quantIncremento}
                    onChangeText={setQuantIncremento}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Alvo diário (opcional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: 2000 (deixe vazio para sem limite diário)"
                    placeholderTextColor="rgba(255, 255, 255, 0.5)"
                    value={quantAlvoDiario}
                    onChangeText={setQuantAlvoDiario}
                    keyboardType="number-pad"
                  />
                </View>
              </>
            )}

            <View style={styles.buttonGroup}>
              <Button title="Criar meta" onPress={handleSaveMeta} />
            </View>
          </ScrollView>
        </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Context menu */}
      <Modal
        visible={showContextMenu}
        animationType="fade"
        transparent
        onRequestClose={() => setShowContextMenu(false)}
      >
        <TouchableOpacity
          style={styles.contextMenuOverlay}
          activeOpacity={1}
          onPress={() => setShowContextMenu(false)}
        >
          <View style={styles.contextMenu}>
            <TouchableOpacity
              style={styles.contextMenuItem}
              onPress={() => {
                if (selectedMeta) {
                  setShowContextMenu(false);
                  router.push(`/meta/${selectedMeta.id}` as any);
                }
              }}
            >
              <Ionicons name="open-outline" size={24} color="#FFFFFF" />
              <Text style={styles.contextMenuText}>Abrir</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.contextMenuItem}
              onPress={() => {
                if (!selectedMeta) return;
                const mid = selectedMeta.id;
                setShowContextMenu(false);
                router.push(`/meta/${mid}?edit=1` as any);
              }}
            >
              <Ionicons name="pencil-outline" size={24} color="#FFFFFF" />
              <Text style={styles.contextMenuText}>Editar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.contextMenuItem, styles.contextMenuItemDanger]}
              onPress={handleDeleteMeta}
            >
              <Ionicons name="trash-outline" size={24} color="#CF6679" />
              <Text style={[styles.contextMenuText, styles.contextMenuTextDanger]}>Excluir</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Modal de Sucesso: criar hábito vinculado */}
      <Modal
        visible={showSuccessModal}
        animationType="fade"
        transparent
        onRequestClose={() => setShowSuccessModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', alignItems: 'center', padding: 32 }}>
          <View style={{ backgroundColor: '#1E1E1E', borderRadius: 24, padding: 28, width: '100%', alignItems: 'center' }}>
            <Text style={{ fontSize: 40, marginBottom: 12 }}>🎯</Text>
            <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '800', textAlign: 'center', marginBottom: 8 }}>
              Meta criada!
            </Text>
            <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14, textAlign: 'center', marginBottom: 28, lineHeight: 20 }}>
              Quer criar um hábito diário vinculado a{' '}
              <Text style={{ color: '#BB86FC', fontWeight: '700' }}>
                {'\u201C'}{createdMeta?.nome}{'\u201D'}
              </Text>
              {' '}para marcar o progresso automaticamente?
            </Text>

            <TouchableOpacity
              style={{ backgroundColor: '#BB86FC', borderRadius: 14, paddingVertical: 16, width: '100%', alignItems: 'center', marginBottom: 12 }}
              onPress={async () => {
                if (!createdMeta) return;
                const newHabit: Habit = {
                  id: generateHabitId(),
                  name: createdMeta.nome,
                  identity: '',
                  frequency: 'diario',
                  linkedMetaId: createdMeta.id,
                  completedDates: [],
                  skippedDates: [],
                  createdAt: new Date().toISOString(),
                };
                const existingHabits = userProfile?.habits || [];
                await updateUserProfile({ habits: [...existingHabits, newHabit] });
                setShowSuccessModal(false);
                Alert.alert('✅ Pronto!', `O hábito "${createdMeta.nome}" foi criado e vinculado à sua meta. Aparecerá no Hoje!`);
              }}
            >
              <Text style={{ color: '#121212', fontWeight: '800', fontSize: 16 }}>✅ Sim, criar hábito vinculado</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={{ paddingVertical: 14, width: '100%', alignItems: 'center' }}
              onPress={() => setShowSuccessModal(false)}
            >
              <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 15 }}>Não, vou vincular depois</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    paddingTop: 60,
    flexShrink: 0,
  },
  headerText: { flex: 1, minWidth: 0 },
  title: { fontSize: 32, fontWeight: '600', color: '#FFFFFF' },
  subtitle: { fontSize: 14, color: 'rgba(255, 255, 255, 0.7)', marginTop: 4, lineHeight: 20 },
  periodHintInline: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.45)',
    lineHeight: 16,
  },
  filterScroll: {
    flexGrow: 0,
    flexShrink: 0,
    maxHeight: 48,
  },
  filterChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 6,
    flexGrow: 0,
  },
  listSection: {
    flex: 1,
    minHeight: 0,
  },
  filterChip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: '#1E1E1E',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  filterChipActive: {
    backgroundColor: 'rgba(187, 134, 252, 0.18)',
    borderColor: '#BB86FC',
  },
  filterChipText: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.65)',
    fontWeight: '500',
  },
  filterChipTextActive: {
    color: '#BB86FC',
    fontWeight: '600',
  },
  clearFilterBtn: {
    marginTop: 20,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(187, 134, 252, 0.2)',
  },
  clearFilterBtnText: {
    color: '#BB86FC',
    fontSize: 15,
    fontWeight: '600',
  },
  hubLead: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.55)',
    marginBottom: 20,
  },
  hubOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#252525',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 12,
    gap: 14,
  },
  hubOptionIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubOptionText: { flex: 1, minWidth: 0 },
  hubOptionTitle: { fontSize: 17, fontWeight: '700', color: '#FFFFFF', marginBottom: 4 },
  hubOptionDesc: { fontSize: 13, color: 'rgba(255, 255, 255, 0.55)', lineHeight: 18 },
  modalHeaderTri: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
    gap: 8,
  },
  modalTitleCenter: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  modalContentTall: {
    maxHeight: '88%',
  },
  addButton: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#BB86FC',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
    zIndex: 10,
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    gap: 8,
    marginBottom: 8,
    flexShrink: 0,
  },
  tab: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#1E1E1E',
  },
  tabActive: { backgroundColor: '#BB86FC' },
  tabText: { fontSize: 14, color: 'rgba(255, 255, 255, 0.7)' },
  tabTextActive: { fontSize: 14, fontWeight: '600', color: '#121212' },
  scrollView: { flex: 1 },
  content: { padding: 24, paddingTop: 4, paddingBottom: 120 },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: { fontSize: 18, fontWeight: '600', color: 'rgba(255, 255, 255, 0.7)', marginTop: 16 },
  emptySubtext: { fontSize: 14, color: 'rgba(255, 255, 255, 0.5)', marginTop: 8, textAlign: 'center' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  modalScroll: { maxHeight: '90%' },
  modalContent: {
    backgroundColor: '#1E1E1E',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: { fontSize: 24, fontWeight: '600', color: '#FFFFFF' },
  templatesScroll: { gap: 16, paddingRight: 24 },
  templateCard: {
    width: 260,
    backgroundColor: '#1E1E1E',
    borderRadius: 20,
    padding: 20,
    borderWidth: 2,
  },
  templateIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  templateTitle: { fontSize: 20, fontWeight: '700', color: '#FFFFFF', marginBottom: 8 },
  templateDesc: { fontSize: 13, color: 'rgba(255,255,255,0.6)', lineHeight: 18, marginBottom: 16 },
  templateBadge: { backgroundColor: 'rgba(255,255,255,0.05)', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, alignSelf: 'flex-start' },
  templateBadgeText: { fontSize: 12, fontWeight: '700' },
  typeGrid: { flexDirection: 'column', gap: 16, paddingBottom: 28 },
  typeCard: {
    width: '100%',
    backgroundColor: '#1E1E1E',
    borderRadius: 20,
    padding: 20,
    borderWidth: 2,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  typeCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  typeLabel: { fontSize: 20, fontWeight: '700' },
  typeDesc: { fontSize: 13, color: 'rgba(255, 255, 255, 0.7)', lineHeight: 20, marginBottom: 12 },
  exampleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.2)',
    padding: 10,
    borderRadius: 8,
    gap: 8,
  },
  typeExample: { fontSize: 12, color: 'rgba(255, 255, 255, 0.5)', fontStyle: 'italic', flex: 1 },
  inputGroup: { marginBottom: 20 },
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
  datePickerWrap: {
    marginVertical: 12,
    alignItems: 'center',
  },
  datePickerDone: {
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
    backgroundColor: '#BB86FC',
    borderRadius: 12,
    alignSelf: 'center',
  },
  datePickerDoneText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#121212',
  },
  etapaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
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
  etapaRemove: {
    padding: 8,
  },
  addEtapaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 8,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#BB86FC',
    borderStyle: 'dashed',
  },
  addEtapaButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#BB86FC',
  },
  rowOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionChip: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#121212',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  optionChipActive: { backgroundColor: 'rgba(187, 134, 252, 0.2)', borderColor: '#BB86FC' },
  optionChipText: { fontSize: 14, color: 'rgba(255, 255, 255, 0.7)' },
  optionChipTextActive: { color: '#BB86FC', fontWeight: '600' },
  buttonGroup: { marginTop: 12 },
  contextMenuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  contextMenu: {
    backgroundColor: '#1E1E1E',
    borderRadius: 16,
    padding: 8,
    minWidth: 200,
  },
  contextMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  contextMenuItemDanger: { borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.12)' },
  contextMenuText: { fontSize: 16, color: '#FFFFFF' },
  contextMenuTextDanger: { color: '#CF6679' },
});
