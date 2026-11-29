/**
 * Modal simples para editar título/horário de uma tarefa.
 * Aceita o mesmo formato da criação (`titulo 15:30`).
 */

import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import Button from './Button';
import { borderRadius, colors, spacing, typography } from '../constants/theme';
import type { Task } from '../types/domain';

type Props = {
  task: Task | null;
  saving?: boolean;
  onCancel: () => void;
  onSave: (draft: string) => void;
};

export default function TaskEditModal({ task, saving = false, onCancel, onSave }: Props) {
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (!task) {
      setDraft('');
      return;
    }
    setDraft(task.time ? `${task.title} ${task.time}` : task.title);
  }, [task]);

  return (
    <Modal
      visible={task !== null}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheet}>
          <Text style={styles.title}>Editar tarefa</Text>
          <Text style={styles.hint}>Pode incluir horário, ex.: médico 15:30</Text>
          <TextInput
            style={styles.input}
            value={draft}
            onChangeText={setDraft}
            placeholder="Título da tarefa"
            placeholderTextColor={colors.textTertiary}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={() => {
              if (draft.trim()) onSave(draft);
            }}
            editable={!saving}
            maxLength={120}
          />
          <Button
            title="Salvar"
            onPress={() => onSave(draft)}
            loading={saving}
            disabled={!draft.trim() || saving}
          />
          <Button title="Cancelar" variant="ghost" onPress={onCancel} disabled={saving} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: borderRadius.xxl,
    borderTopRightRadius: borderRadius.xxl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.huge,
    gap: spacing.md,
  },
  title: {
    ...typography.title,
  },
  hint: {
    ...typography.caption,
    marginTop: -spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.surface,
  },
});
