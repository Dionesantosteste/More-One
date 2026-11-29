import React, { useState, useEffect, useMemo } from 'react';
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import HabitCard from '../../components/HabitCard';
import Button from '../../components/Button';
import { Habit, FrequencyType, Meta, MetaQuantitativa } from '../../types';
import { formatDate, generateHabitId } from '../../utils/habitUtils';
import {
  addQuantitativeProgress,
  formatDateMeta,
  getMetasLinkableToHabit,
  getQuantitativeProgressForDate,
  toggleMetaCompletionDate,
} from '../../utils/metaUtils';
import theme from '../../constants/theme';

export default function HabitsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const { userProfile, updateUserProfile } = useAuth();
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [showContextMenu, setShowContextMenu] = useState(false);
  const [selectedHabit, setSelectedHabit] = useState<Habit | null>(null);

  // Form states
  const [habitName, setHabitName] = useState('');
  const [habitFrequency, setHabitFrequency] = useState<FrequencyType>('diario');
  const [habitGoal, setHabitGoal] = useState('');
  const [linkedMetaId, setLinkedMetaId] = useState<string | undefined>(undefined);

  const habits = userProfile?.habits || [];
  const metas = userProfile?.metas || [];
  const metasVinculaveis = useMemo(() => getMetasLinkableToHabit(metas), [metas]);

  const getMetaProgressLabel = (m: Meta): string => {
    if (m.tipo === 'habito-diario') return `${m.diasCompletos}/${m.duracao} dias`;
    if (m.tipo === 'quantitativa') {
      const q = m as MetaQuantitativa;
      if (q.alvoDiario != null && q.alvoDiario > 0) {
        const p = getQuantitativeProgressForDate(q, formatDateMeta(new Date()));
        return `${p}/${q.alvoDiario} ${q.unidade} hoje`;
      }
      return `${q.progresso}/${q.alvo} ${q.unidade}`;
    }
    return '';
  };

  useEffect(() => {
    if (params.action === 'add') {
      setShowAddModal(true);
    } else if (params.action === 'edit' && params.id) {
      const habitToEdit = habits.find(h => h.id === params.id);
      if (habitToEdit) {
        setSelectedHabit(habitToEdit);
        setEditingHabit(habitToEdit);
        setHabitName(habitToEdit.name);
        setHabitFrequency(habitToEdit.frequency);
        setHabitGoal(habitToEdit.goal?.toString() || '');
        setLinkedMetaId(habitToEdit.linkedMetaId);
        setShowEditModal(true);
      }
    }
  }, [params.action, params.id]);

  useEffect(() => {
    if (
      linkedMetaId &&
      !metasVinculaveis.some((m) => m.id === linkedMetaId)
    ) {
      setLinkedMetaId(undefined);
    }
  }, [linkedMetaId, metasVinculaveis]);

  const resetForm = () => {
    setHabitName('');
    setHabitFrequency('diario');
    setHabitGoal('');
    setLinkedMetaId(undefined);
  };

  const handleAddHabit = async () => {
    if (!habitName) {
      Alert.alert('Erro', 'Preencha todos os campos obrigatórios');
      return;
    }

    const newHabit: Habit = {
      id: generateHabitId(),
      name: habitName,
      identity: '',
      frequency: habitFrequency,
      goal: habitFrequency === 'dias-totais' ? parseInt(habitGoal, 10) : undefined,
      linkedMetaId: linkedMetaId || undefined,
      completedDates: [],
      skippedDates: [],
      createdAt: new Date().toISOString(),
    };

    await updateUserProfile({
      habits: [...habits, newHabit],
    });

    resetForm();
    setShowAddModal(false);
  };

  const handleToggleHabit = async (habit: Habit) => {
    const today = formatDate(new Date());
    const isCompleted = habit.completedDates.includes(today);

    let updatedMetas = metas;
    let habitShouldBeCompleted = !isCompleted;
    if (habit.linkedMetaId) {
      const linkedMeta = metas.find(
        (m) => m.id === habit.linkedMetaId && (m.tipo === 'habito-diario' || m.tipo === 'quantitativa')
      );
      if (linkedMeta) {
        if (linkedMeta.tipo === 'quantitativa') {
          const updatedQuantMeta = addQuantitativeProgress(linkedMeta, today);
          updatedMetas = metas.map((m) => (m.id === linkedMeta.id ? updatedQuantMeta : m));
          const dailyTarget = updatedQuantMeta.alvoDiario ?? updatedQuantMeta.alvo;
          const progressToday = getQuantitativeProgressForDate(updatedQuantMeta, today);
          habitShouldBeCompleted = progressToday >= dailyTarget || updatedQuantMeta.concluida;
        } else {
          const updatedDailyMeta = toggleMetaCompletionDate(linkedMeta, today);
          updatedMetas = metas.map((m) => (m.id === linkedMeta.id ? updatedDailyMeta : m));
        }
      }
    }

    const updatedHabits = habits.map((h) => {
      if (h.id !== habit.id) return h;

      if (habit.linkedMetaId) {
        if (habitShouldBeCompleted) {
          return {
            ...h,
            completedDates: h.completedDates.includes(today) ? h.completedDates : [...h.completedDates, today],
            skippedDates: h.skippedDates.filter((d) => d !== today),
          };
        }
        return {
          ...h,
          completedDates: h.completedDates.filter((d) => d !== today),
          skippedDates: h.skippedDates.filter((d) => d !== today),
        };
      }

      if (isCompleted) {
        return {
          ...h,
          completedDates: h.completedDates.filter((d) => d !== today),
        };
      }
      return {
        ...h,
        completedDates: [...h.completedDates, today],
        skippedDates: h.skippedDates.filter((d) => d !== today),
      };
    });

    await updateUserProfile({ habits: updatedHabits, metas: updatedMetas });
  };

  const handleLongPress = (habit: Habit) => {
    setSelectedHabit(habit);
    setShowContextMenu(true);
  };

  const handleEditHabit = () => {
    if (!selectedHabit) return;

    setEditingHabit(selectedHabit);
    setHabitName(selectedHabit.name);
    setHabitFrequency(selectedHabit.frequency);
    setHabitGoal(selectedHabit.goal?.toString() || '');
    setLinkedMetaId(selectedHabit.linkedMetaId);
    setShowContextMenu(false);
    setShowEditModal(true);
  };

  const handleSaveEdit = async () => {
    if (!editingHabit || !habitName) {
      Alert.alert('Erro', 'Preencha todos os campos obrigatórios');
      return;
    }

    const updatedHabits = habits.map((h) => {
      if (h.id === editingHabit.id) {
        return {
          ...h,
          name: habitName,
          identity: editingHabit.identity,
          frequency: habitFrequency,
          goal: habitFrequency === 'dias-totais' ? parseInt(habitGoal, 10) : undefined,
          linkedMetaId: linkedMetaId || undefined,
        };
      }
      return h;
    });

    await updateUserProfile({ habits: updatedHabits });
    resetForm();
    setShowEditModal(false);
    setEditingHabit(null);
    if (params.action === 'edit') router.setParams({ action: undefined, id: undefined });
  };

  const handleSkipToday = async () => {
    if (!selectedHabit) return;

    const today = formatDate(new Date());
    const updatedHabits = habits.map((h) => {
      if (h.id === selectedHabit.id) {
        return {
          ...h,
          skippedDates: [...h.skippedDates, today],
          completedDates: h.completedDates.filter((d) => d !== today),
        };
      }
      return h;
    });

    await updateUserProfile({ habits: updatedHabits });
    setShowContextMenu(false);
  };

  const handleDeleteHabit = () => {
    if (!selectedHabit) return;

    Alert.alert(
      'Excluir Hábito',
      `Tem certeza que deseja excluir "${selectedHabit.name}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            const updatedHabits = habits.filter((h) => h.id !== selectedHabit.id);
            await updateUserProfile({ habits: updatedHabits });
            setShowContextMenu(false);
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Hábitos</Text>
          <Text style={styles.subtitle}>Gerencie todos os seus costumes</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.section}>
          {habits.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="checkmark-circle-outline" size={64} color="rgba(255, 255, 255, 0.3)" />
              <Text style={styles.emptyText}>Nenhum hábito rastreado</Text>
              <Text style={styles.emptySubtext}>
                Tudo começa com o primeiro passo. Crie seu primeiro hábito agora!
              </Text>
            </View>
          ) : (
            habits.map((habit) => (
              <HabitCard
                key={habit.id}
                habit={habit}
                onToggle={handleToggleHabit}
                onLongPress={handleLongPress}
              />
            ))
          )}
        </View>
      </ScrollView>

      <TouchableOpacity
        style={styles.addButton}
        onPress={() => setShowAddModal(true)}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={28} color="#121212" />
      </TouchableOpacity>

      {/* Add Habit Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setShowAddModal(false);
          if (params.action === 'add') router.setParams({ action: undefined });
        }}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 4 : 0}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Novo hábito</Text>
              <TouchableOpacity
                onPress={() => {
                  setShowAddModal(false);
                  if (params.action === 'add') router.setParams({ action: undefined });
                }}
              >
                <Ionicons name="close" size={28} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
              contentContainerStyle={{ paddingBottom: 120 }}
            >
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Nome do hábito</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: Meditar 10 minutos"
                  placeholderTextColor="rgba(255, 255, 255, 0.5)"
                  value={habitName}
                  onChangeText={setHabitName}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Frequência</Text>
                <View style={styles.frequencyOptions}>
                  {[
                    { value: 'diario', label: 'Diário' },
                    { value: 'seg-sex', label: 'Seg-Sex' },
                    { value: 'fins-semana', label: 'Fins de Semana' },
                    { value: 'dias-totais', label: 'Meta de dias' },
                  ].map((option) => (
                    <TouchableOpacity
                      key={option.value}
                      style={[
                        styles.frequencyOption,
                        habitFrequency === option.value && styles.frequencyOptionSelected,
                      ]}
                      onPress={() => setHabitFrequency(option.value as FrequencyType)}
                    >
                      <Text
                        style={[
                          styles.frequencyOptionText,
                          habitFrequency === option.value && styles.frequencyOptionTextSelected,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {habitFrequency === 'dias-totais' && (
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Meta de dias</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: 240"
                    placeholderTextColor="rgba(255, 255, 255, 0.5)"
                    value={habitGoal}
                    onChangeText={setHabitGoal}
                    keyboardType="number-pad"
                  />
                </View>
              )}

              {/* Seletor de Meta Vinculada */}
              {metasVinculaveis.length > 0 && (
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>🎯 Vincular a uma Meta (opcional)</Text>
                  <TouchableOpacity
                    style={[styles.input, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
                    onPress={() => setLinkedMetaId(undefined)}
                  >
                    <Text style={{ color: linkedMetaId ? '#03DAC6' : 'rgba(255,255,255,0.4)', fontSize: 15 }}>
                      {linkedMetaId ? metasVinculaveis.find(m => m.id === linkedMetaId)?.nome ?? 'Meta selecionada' : 'Nenhuma'}
                    </Text>
                    {linkedMetaId && <Ionicons name="close-circle" size={18} color="rgba(255,255,255,0.4)" />}
                  </TouchableOpacity>
                  <View style={{ gap: 8, marginTop: 8 }}>
                    {metasVinculaveis.map(m => (
                      <TouchableOpacity
                        key={m.id}
                        style={[styles.frequencyOption, linkedMetaId === m.id && styles.frequencyOptionSelected, { borderRadius: 10 }]}
                        onPress={() => setLinkedMetaId(m.id === linkedMetaId ? undefined : m.id)}
                      >
                        <Text style={[styles.frequencyOptionText, linkedMetaId === m.id && styles.frequencyOptionTextSelected]}>
                          {m.nome} — {getMetaProgressLabel(m)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              <View style={styles.buttonGroup}>
                <Button title="Adicionar Hábito" onPress={handleAddHabit} />
              </View>
            </ScrollView>
          </View>
        </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Edit Habit Modal */}
      <Modal
        visible={showEditModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setShowEditModal(false);
          if (params.action === 'edit') router.setParams({ action: undefined, id: undefined });
        }}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 4 : 0}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Editar Hábito</Text>
              <TouchableOpacity onPress={() => {
                setShowEditModal(false);
                if (params.action === 'edit') router.setParams({ action: undefined, id: undefined });
              }}>
                <Ionicons name="close" size={28} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
              contentContainerStyle={{ paddingBottom: 120 }}
            >
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Nome do hábito</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: Meditar 10 minutos"
                  placeholderTextColor="rgba(255, 255, 255, 0.5)"
                  value={habitName}
                  onChangeText={setHabitName}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Frequência</Text>
                <View style={styles.frequencyOptions}>
                  {[
                    { value: 'diario', label: 'Diário' },
                    { value: 'seg-sex', label: 'Seg-Sex' },
                    { value: 'fins-semana', label: 'Fins de Semana' },
                    { value: 'dias-totais', label: 'Meta de dias' },
                  ].map((option) => (
                    <TouchableOpacity
                      key={option.value}
                      style={[
                        styles.frequencyOption,
                        habitFrequency === option.value && styles.frequencyOptionSelected,
                      ]}
                      onPress={() => setHabitFrequency(option.value as FrequencyType)}
                    >
                      <Text
                        style={[
                          styles.frequencyOptionText,
                          habitFrequency === option.value && styles.frequencyOptionTextSelected,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {habitFrequency === 'dias-totais' && (
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Meta de dias</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: 240"
                    placeholderTextColor="rgba(255, 255, 255, 0.5)"
                    value={habitGoal}
                    onChangeText={setHabitGoal}
                    keyboardType="number-pad"
                  />
                </View>
              )}

              {/* Seletor de Meta Vinculada */}
              {metasVinculaveis.length > 0 && (
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>🎯 Vincular a uma Meta (opcional)</Text>
                  <View style={{ gap: 8, marginTop: 4 }}>
                    <TouchableOpacity
                      style={[styles.frequencyOption, !linkedMetaId && styles.frequencyOptionSelected, { borderRadius: 10 }]}
                      onPress={() => setLinkedMetaId(undefined)}
                    >
                      <Text style={[styles.frequencyOptionText, !linkedMetaId && styles.frequencyOptionTextSelected]}>Nenhuma</Text>
                    </TouchableOpacity>
                    {metasVinculaveis.map(m => (
                      <TouchableOpacity
                        key={m.id}
                        style={[styles.frequencyOption, linkedMetaId === m.id && styles.frequencyOptionSelected, { borderRadius: 10 }]}
                        onPress={() => setLinkedMetaId(m.id === linkedMetaId ? undefined : m.id)}
                      >
                        <Text style={[styles.frequencyOptionText, linkedMetaId === m.id && styles.frequencyOptionTextSelected]}>
                          {m.nome} — {getMetaProgressLabel(m)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              <View style={styles.buttonGroup}>
                <Button title="Salvar Alterações" onPress={handleSaveEdit} />
              </View>
            </ScrollView>
          </View>
        </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Context Menu Modal */}
      <Modal
        visible={showContextMenu}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowContextMenu(false)}
      >
        <TouchableOpacity
          style={styles.contextMenuOverlay}
          activeOpacity={1}
          onPress={() => setShowContextMenu(false)}
        >
          <View style={styles.contextMenu}>
            <TouchableOpacity style={styles.contextMenuItem} onPress={handleEditHabit}>
              <Ionicons name="create-outline" size={24} color="#FFFFFF" />
              <Text style={styles.contextMenuText}>Editar</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.contextMenuItem} onPress={handleSkipToday}>
              <Ionicons name="play-skip-forward-outline" size={24} color="#FFFFFF" />
              <Text style={styles.contextMenuText}>Pular hoje</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.contextMenuItem, styles.contextMenuItemDanger]}
              onPress={handleDeleteHabit}
            >
              <Ionicons name="trash-outline" size={24} color="#CF6679" />
              <Text style={[styles.contextMenuText, styles.contextMenuTextDanger]}>
                Excluir
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    paddingTop: 60,
  },
  title: {
    fontSize: 32,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 4,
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
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 24,
    paddingTop: 0,
  },
  section: {
    marginBottom: 24,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.5)',
    marginTop: 8,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1E1E1E',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#121212',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#FFFFFF',
  },
  frequencyOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  frequencyOption: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#121212',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  frequencyOptionSelected: {
    backgroundColor: 'rgba(187, 134, 252, 0.2)',
    borderColor: '#BB86FC',
  },
  frequencyOptionText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  frequencyOptionTextSelected: {
    color: '#BB86FC',
    fontWeight: '600',
  },
  buttonGroup: {
    marginTop: 12,
  },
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
  contextMenuItemDanger: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
  },
  contextMenuText: {
    fontSize: 16,
    color: '#FFFFFF',
  },
  contextMenuTextDanger: {
    color: '#CF6679',
  },
});
