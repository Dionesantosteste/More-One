import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Button, Card, IconButton, Screen, SectionLabel } from '@/components/ui';
import { authErrorMessage, deleteAccount, signOut } from '@/lib/auth';
import { useApp } from '@/state/app';
import { colors, fonts, type } from '@/theme';

export default function Perfil() {
  const { profile, user, isPro, couple, partnerName, saveProfile, leaveCouple, deleteAllData } = useApp();
  const [name, setName] = useState(profile?.name ?? '');
  const [busy, setBusy] = useState(false);

  const confirmLeave = () =>
    Alert.alert(`Desfazer Juntos com ${partnerName}?`, 'Metas e tarefas do casal deixam de aparecer para você.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Desfazer', style: 'destructive', onPress: () => void leaveCouple() },
    ]);

  const confirmDelete = () =>
    Alert.alert(
      'Excluir sua conta?',
      'Isso apaga para sempre seus hábitos, metas, tarefas, desafios e histórico. A assinatura Pro, se houver, precisa ser cancelada nos Ajustes do iPhone.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir para sempre',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await deleteAllData();
              await deleteAccount();
            } catch (e) {
              Alert.alert('Não foi possível excluir', authErrorMessage(e));
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );

  return (
    <Screen>
      <View style={styles.top}>
        <IconButton label="Voltar" onPress={() => router.back()}>
          <Icon name="chevron-left" />
        </IconButton>
        <Text style={type.h2}>Perfil</Text>
        <View style={{ width: 44 }} />
      </View>

      <Card>
        <SectionLabel>Seu nome</SectionLabel>
        <TextInput
          value={name}
          onChangeText={setName}
          onEndEditing={() => name.trim() && name !== profile?.name && void saveProfile({ name: name.trim() })}
          style={styles.input}
          accessibilityLabel="Seu nome"
        />
        <Text style={type.small}>{user?.email ?? 'Conta Apple'}</Text>
      </Card>

      <Pressable onPress={() => router.push('/pro')} style={styles.row} accessibilityRole="button">
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={type.bodyStrong}>{isPro ? 'One More Pro ativo' : 'Plano grátis'}</Text>
          <Text style={type.small}>{isPro ? 'Gerenciar assinatura' : 'Conheça o Pro'}</Text>
        </View>
        <Icon name="chevron-right" size={18} />
      </Pressable>

      <Pressable onPress={() => (couple && partnerName ? confirmLeave() : router.push('/parear'))} style={styles.row} accessibilityRole="button">
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={type.bodyStrong}>Juntos</Text>
          <Text style={type.small}>{couple && partnerName ? `Pareado com ${partnerName} · toque para desfazer` : 'Juntar contas com alguém'}</Text>
        </View>
        <Icon name="chevron-right" size={18} />
      </Pressable>

      <Button label="Sair" variant="outline" onPress={() => void signOut()} />
      <Button label="Excluir conta" variant="ghost" loading={busy} onPress={confirmDelete} />
      <Text style={[type.small, { textAlign: 'center' }]}>One More {Constants.expoConfig?.version ?? ''}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  input: { minHeight: 50, borderRadius: 14, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.bg, paddingHorizontal: 14, fontFamily: fonts.medium, fontSize: 16, color: colors.ink },
  row: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64 },
});
