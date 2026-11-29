import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Icon } from '@/components/icon';
import { Button, Card, Chip, IconButton, Screen, SectionLabel, tap } from '@/components/ui';
import { peekInvite, useApp } from '@/state/app';
import { colors, fonts, type } from '@/theme';

type Mode = 'invite' | 'code' | 'scan';

export default function Parear() {
  const params = useLocalSearchParams<{ code?: string }>();
  const { createInvite, joinCouple, couple, partnerName } = useApp();
  const [mode, setMode] = useState<Mode>(params.code ? 'code' : 'invite');
  const [code, setCode] = useState<string | null>(null);
  const [input, setInput] = useState((params.code ?? '').toUpperCase().slice(0, 6));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [perm, requestPerm] = useCameraPermissions();
  const scanned = useRef(false);

  useEffect(() => {
    if (mode !== 'invite' || code) return;
    createInvite()
      .then(setCode)
      .catch((e: Error) => setError(e.message));
  }, [mode, code, createInvite]);

  // Quando o outro lado entra, o casal fica completo: fecha a tela.
  useEffect(() => {
    if (couple && couple.members.length >= 2 && partnerName) {
      tap('success');
      router.back();
    }
  }, [couple, partnerName]);

  const join = async (value: string) => {
    setBusy(true);
    setError(null);
    try {
      const inv = await peekInvite(value);
      if (!inv) throw new Error('Código não encontrado. Confira e tente de novo.');
      await joinCouple(value);
    } catch (e) {
      setError((e as Error).message);
      scanned.current = false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={styles.top}>
        <Text style={type.h2}>Juntar contas</Text>
        <IconButton label="Fechar" onPress={() => router.back()}>
          <Icon name="close" size={20} />
        </IconButton>
      </View>
      <Text style={type.body}>Com o casal pareado vocês veem o progresso um do outro, dividem metas, tarefas da casa e fazem desafios a dois.</Text>

      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Chip label="Meu código" selected={mode === 'invite'} onPress={() => setMode('invite')} />
        <Chip label="Digitar código" selected={mode === 'code'} onPress={() => setMode('code')} />
        <Chip label="Ler QR" selected={mode === 'scan'} onPress={() => setMode('scan')} />
      </View>

      {mode === 'invite' ? (
        <Card style={{ alignItems: 'center', gap: 16, paddingVertical: 24 }}>
          {code ? (
            <>
              <QRCode value={`onemore://parear?code=${code}`} size={180} color={colors.ink} backgroundColor={colors.surface} />
              <Text style={styles.code} accessibilityLabel={`Código ${code.split('').join(' ')}`}>
                {code}
              </Text>
              <Text style={[type.small, { textAlign: 'center' }]}>Peça para a outra pessoa abrir Juntos → Juntar contas e ler o QR ou digitar o código.</Text>
              <Button
                label="Enviar convite"
                variant="dark"
                icon={<Icon name="share" size={18} color={colors.lime} />}
                onPress={() => void Share.share({ message: `Vamos fazer o One More juntos? Meu código é ${code}.` })}
                style={{ alignSelf: 'stretch' }}
              />
            </>
          ) : (
            <ActivityIndicator color={colors.ink} />
          )}
        </Card>
      ) : null}

      {mode === 'code' ? (
        <Card>
          <SectionLabel>Código de 6 letras</SectionLabel>
          <TextInput
            value={input}
            onChangeText={(t) => setInput(t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="EX.: K7Q2MD"
            placeholderTextColor={colors.muted}
            style={styles.input}
            accessibilityLabel="Código de convite"
          />
          <Button label="Entrar no casal" loading={busy} disabled={input.length !== 6} onPress={() => void join(input)} />
        </Card>
      ) : null}

      {mode === 'scan' ? (
        perm?.granted ? (
          <View style={styles.camera}>
            <CameraView
              style={StyleSheet.absoluteFill}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => {
                const m = /code=([A-Z0-9]{6})/.exec(data);
                if (!m || scanned.current) return;
                scanned.current = true;
                void join(m[1]);
              }}
            />
          </View>
        ) : (
          <Card>
            <Text style={type.body}>Para ler o QR, o One More precisa da câmera.</Text>
            <Button label="Permitir câmera" onPress={() => void requestPerm()} />
          </Card>
        )
      ) : null}

      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontFamily: fonts.display, fontSize: 34, letterSpacing: 6, color: colors.ink },
  input: { minHeight: 56, borderRadius: 14, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.bg, paddingHorizontal: 16, fontFamily: fonts.display, fontSize: 24, letterSpacing: 4, color: colors.ink },
  camera: { height: 320, borderRadius: 22, overflow: 'hidden', backgroundColor: colors.ink },
  error: { fontFamily: fonts.semibold, fontSize: 14, color: colors.danger },
});
