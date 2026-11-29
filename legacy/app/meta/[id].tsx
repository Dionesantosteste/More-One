import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import Button from '../../components/Button';
import EditMetaModal from '../../components/EditMetaModal';
import { Meta } from '../../types';
import { clearLinkedMetaFromHabits } from '../../utils/habitUtils';
import {
  getMetaStats,
  toggleMetaCompletionDate,
  toggleSubtask,
  formatDateMeta,
  META_TYPE_LABELS,
  isMetaCompletedForToday,
} from '../../utils/metaUtils';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export default function MetaDetailScreen() {
  const params = useLocalSearchParams<{ id: string; edit?: string | string[] }>();
  const id = typeof params.id === 'string' ? params.id : params.id?.[0] ?? '';
  const editRaw = params.edit;
  const editParam = Array.isArray(editRaw) ? editRaw[0] : editRaw;
  const router = useRouter();
  const { userProfile, updateUserProfile } = useAuth();
  const [editVisible, setEditVisible] = useState(false);

  const metas = userProfile?.metas ?? [];
  const meta = metas.find((m) => m.id === id);

  useEffect(() => {
    if (editParam === '1' || editParam === 'true') {
      setEditVisible(true);
    }
  }, [editParam, id]);

  if (!meta) {
    return (
      <View style={styles.container}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.errorText}>Meta não encontrada.</Text>
      </View>
    );
  }

  const now = new Date();
  const todayStr = formatDateMeta(now);
  const stats = getMetaStats(meta, now);
  const completedToday = isMetaCompletedForToday(meta, now);

  const handleToggleToday = async () => {
    const updated = toggleMetaCompletionDate(meta, todayStr);
    if (updated === meta) return;
    const newMetas = metas.map((m) => (m.id === meta.id ? updated : m));
    await updateUserProfile({ metas: newMetas });
  };

  const handleToggleSubtask = async (index: number) => {
    if (meta.tipo !== 'projeto') return;
    const updated = toggleSubtask(meta, index);
    const newMetas = metas.map((m) => (m.id === meta.id ? updated : m));
    await updateUserProfile({ metas: newMetas });
  };

  const handleSaveEdit = async (updated: Meta) => {
    const newMetas = metas.map((m) => (m.id === updated.id ? updated : m));
    const habits = userProfile?.habits ?? [];
    const newHabits = habits.map((h) =>
      h.linkedMetaId === updated.id ? { ...h, name: updated.nome } : h
    );
    await updateUserProfile({ metas: newMetas, habits: newHabits });
  };

  const handleDelete = () => {
    Alert.alert(
      'Excluir meta',
      `Tem certeza que deseja excluir "${meta.nome}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            const newMetas = metas.filter((m) => m.id !== meta.id);
            const habits = userProfile?.habits ?? [];
            const newHabits = clearLinkedMetaFromHabits(habits, meta.id);
            await updateUserProfile({ metas: newMetas, habits: newHabits });
            router.back();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Detalhe da meta</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => setEditVisible(true)} accessibilityLabel="Editar meta">
          <Ionicons name="pencil" size={22} color="#BB86FC" />
        </TouchableOpacity>
      </View>

      <EditMetaModal
        visible={editVisible}
        meta={meta}
        onClose={() => setEditVisible(false)}
        onSave={handleSaveEdit}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.metaName}>{meta.nome}</Text>
        <Text style={styles.metaType}>{META_TYPE_LABELS[meta.tipo]}</Text>
        
        {meta.objetivo && (
          <Text style={styles.metaObjetivo}>Objetivo: {meta.objetivo}</Text>
        )}
        {meta.motivo && (
          <Text style={styles.metaMotivo}>Por que? {meta.motivo}</Text>
        )}

        <Text style={styles.prazo}>
          Prazo: {format(parseISO(meta.prazo), "d 'de' MMMM 'de' yyyy", { locale: ptBR })}
        </Text>

        {/* Progresso */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Progresso</Text>
          <View style={styles.progressBarBg}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${Math.min(100, stats.percent)}%` },
              ]}
            />
          </View>
          <Text style={styles.progressLabel}>{stats.label}</Text>
        </View>

        {/* Marcar para hoje (para tipos que têm conclusão por dia) */}
        {(meta.tipo === 'habito-diario' ||
          meta.tipo === 'persistente' ||
          meta.tipo === 'dias-especificos') && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Hoje</Text>
            <TouchableOpacity
              style={[styles.toggleToday, completedToday && styles.toggleTodayDone]}
              onPress={handleToggleToday}
            >
              {completedToday ? (
                <Ionicons name="checkmark-circle" size={24} color="#03DAC6" />
              ) : (
                <Ionicons name="ellipse-outline" size={24} color="rgba(255,255,255,0.5)" />
              )}
              <Text style={styles.toggleTodayText}>
                {completedToday ? 'Concluído hoje' : 'Marcar como concluído hoje'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Subtarefas (projeto) */}
        {meta.tipo === 'projeto' && meta.subtarefas.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Etapas</Text>
            {meta.subtarefas.map((s, i) => (
              <TouchableOpacity
                key={i}
                style={styles.subtaskRow}
                onPress={() => handleToggleSubtask(i)}
              >
                {s.concluida ? (
                  <Ionicons name="checkmark-circle" size={24} color="#03DAC6" />
                ) : (
                  <Ionicons name="ellipse-outline" size={24} color="rgba(255,255,255,0.5)" />
                )}
                <Text
                  style={[
                    styles.subtaskNome,
                    s.concluida && styles.subtaskNomeDone,
                  ]}
                >
                  {s.nome}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <View style={styles.section}>
          <Button title="Excluir meta" onPress={handleDelete} variant="secondary" />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.12)',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  scrollView: { flex: 1 },
  content: { padding: 24 },
  errorText: {
    color: '#FFFFFF',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 48,
  },
  metaName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  metaType: {
    fontSize: 14,
    color: '#BB86FC',
    marginBottom: 4,
  },
  metaObjetivo: {
    fontSize: 16,
    color: '#FFFFFF',
    marginTop: 12,
  },
  metaMotivo: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.7)',
    fontStyle: 'italic',
    marginTop: 4,
    marginBottom: 8,
  },
  prazo: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    marginBottom: 24,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#BB86FC',
    borderRadius: 4,
  },
  progressLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 8,
  },
  toggleToday: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  toggleTodayDone: {
    borderColor: 'rgba(3, 218, 198, 0.5)',
  },
  toggleTodayText: {
    fontSize: 16,
    color: '#FFFFFF',
  },
  subtaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  subtaskNome: {
    fontSize: 16,
    color: '#FFFFFF',
    flex: 1,
  },
  subtaskNomeDone: {
    textDecorationLine: 'line-through',
    color: 'rgba(255, 255, 255, 0.5)',
  },
});
