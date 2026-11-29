/**
 * Escaneia QR do convite de casal e redireciona para join com o código.
 */

import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Button from '../../components/Button';
import { colors, spacing, typography } from '../../constants/theme';
import { parseCoupleInviteFromQr } from '../../services/couples';

export default function ScanCoupleScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const handled = useRef(false);

  const onBarcodeScanned = ({ data }: { data: string }) => {
    if (handled.current || scanned) return;
    const code = parseCoupleInviteFromQr(data);
    if (!code) return;

    handled.current = true;
    setScanned(true);
    router.replace({ pathname: '/couple/join', params: { code } });
  };

  if (!permission) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]} edges={['top', 'bottom']}>
        <Text style={styles.body}>Carregando câmera…</Text>
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={12} accessibilityLabel="Fechar">
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
        <View style={styles.permissionBox}>
          <Text style={styles.title}>Permissão da câmera</Text>
          <Text style={styles.body}>
            Precisamos da câmera só para ler o QR do convite. Você também pode digitar o código.
          </Text>
          <Button title="Permitir câmera" onPress={() => void requestPermission()} />
          <Button title="Digitar código" variant="ghost" onPress={() => router.replace('/couple/join')} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12} accessibilityLabel="Fechar">
          <Ionicons name="close" size={24} color={colors.textOnPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Escanear QR</Text>
        <View style={{ width: 24 }} />
      </View>

      <CameraView
        style={styles.camera}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={scanned ? undefined : onBarcodeScanned}
      />

      <View style={styles.footer}>
        <Text style={styles.hint}>Aponte para o QR do parceiro</Text>
        <Button title="Digitar código" variant="secondary" onPress={() => router.replace('/couple/join')} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#000',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    backgroundColor: '#000',
  },
  headerTitle: {
    ...typography.bodyStrong,
    color: colors.textOnPrimary,
  },
  camera: {
    flex: 1,
  },
  footer: {
    padding: spacing.xl,
    gap: spacing.md,
    backgroundColor: '#000',
  },
  hint: {
    ...typography.caption,
    color: colors.textOnPrimary,
    textAlign: 'center',
  },
  permissionBox: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    justifyContent: 'center',
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  title: {
    ...typography.titleSm,
    color: colors.text,
  },
  body: {
    ...typography.body,
    color: colors.textSecondary,
    lineHeight: 22,
  },
});
