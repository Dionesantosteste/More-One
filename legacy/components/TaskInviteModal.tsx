/**
 * Modal: "Fulana te enviou uma tarefa" — aceitar cria a task no uid do receptor.
 */

import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import Button from './Button';
import { borderRadius, colors, spacing, typography } from '../constants/theme';
import type { TaskInvite } from '../types/couple';
import { formatFullDate } from '../utils/todayUtils';

type Props = {
  invite: TaskInvite | null;
  busy?: boolean;
  onAccept: () => void;
  onDecline: () => void;
};

export default function TaskInviteModal({ invite, busy = false, onAccept, onDecline }: Props) {
  const name = invite?.fromDisplayName?.trim() || 'Alguém';

  return (
    <Modal visible={invite !== null} transparent animationType="fade" onRequestClose={onDecline}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.kicker}>CONVITE</Text>
          <Text style={styles.title}>{name} te enviou uma tarefa</Text>
          {invite ? (
            <>
              <Text style={styles.taskTitle}>{invite.title}</Text>
              <Text style={styles.meta}>
                {formatFullDate(invite.date)}
                {invite.time ? ` · ${invite.time}` : ''}
              </Text>
            </>
          ) : null}
          <Button title="Aceitar" onPress={onAccept} loading={busy} disabled={busy} />
          <Button title="Recusar" variant="ghost" onPress={onDecline} disabled={busy} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  sheet: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  kicker: {
    ...typography.label,
    color: colors.accent,
  },
  title: {
    ...typography.titleSm,
    marginBottom: spacing.xs,
  },
  taskTitle: {
    ...typography.bodyStrong,
    marginTop: spacing.sm,
  },
  meta: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
});
