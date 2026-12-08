import { router } from 'expo-router';
import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { tap } from '@/components/ui';
import { useVoice } from '@/lib/voice';
import { colors, fonts } from '@/theme';

/**
 * Botão de criar da tela Hoje.
 * Toque: abre o assistente. Segurar: grava a fala e, ao soltar, manda o texto para o assistente.
 */
export function VoiceFab() {
  const held = useRef(false);
  const voice = useVoice((text) => router.push({ pathname: '/assistente', params: { say: text } }), { continuous: true });

  const onLongPress = async () => {
    held.current = true;
    tap('medium');
    let r = await voice.start();
    // Primeira vez: o pedido de permissão interrompe o toque. Se o dedo ainda está no botão, já começa.
    if (r === 'asked' && held.current) r = await voice.start();
    if (r === 'started' && !held.current) voice.stop();
  };

  const onPressOut = () => {
    if (!held.current) return;
    held.current = false;
    voice.stop();
  };

  const showPanel = voice.listening || !!voice.error;

  return (
    <>
      {showPanel ? (
        <View style={styles.panel} pointerEvents="none" accessibilityLiveRegion="polite">
          {voice.listening ? (
            <>
              <View style={styles.panelTop}>
                <View style={styles.dot} />
                <Text style={styles.kicker}>Ouvindo…</Text>
              </View>
              <Text style={[styles.transcript, !voice.transcript && styles.placeholder]}>
                {voice.transcript || 'Ex.: médico amanhã às 14h, ou correr 15 minutos todo dia por 30 dias'}
              </Text>
              <Text style={styles.hint}>Solte para enviar ao assistente</Text>
            </>
          ) : (
            <Text style={styles.transcript}>{voice.error}</Text>
          )}
        </View>
      ) : null}

      <Pressable
        onPress={() => router.push('/assistente')}
        onLongPress={voice.supported ? () => void onLongPress() : undefined}
        onPressOut={onPressOut}
        delayLongPress={250}
        style={[styles.fab, voice.listening && styles.fabOn]}
        accessibilityRole="button"
        accessibilityLabel="Criar com o assistente"
        accessibilityHint={voice.supported ? 'Toque para conversar. Segure para falar o que quer criar.' : undefined}
      >
        <Icon name={voice.listening ? 'mic' : 'plus'} size={26} color={voice.listening ? colors.ink : colors.lime} strokeWidth={2.6} />
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute', right: 20, bottom: 20, width: 60, height: 60, borderRadius: 20, backgroundColor: colors.ink,
    alignItems: 'center', justifyContent: 'center', shadowColor: colors.ink, shadowOpacity: 0.28, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 6,
  },
  fabOn: { backgroundColor: colors.lime, transform: [{ scale: 1.08 }] },
  panel: {
    position: 'absolute', left: 20, right: 20, bottom: 96, backgroundColor: colors.ink, borderRadius: 22, padding: 16, gap: 8,
    shadowColor: colors.ink, shadowOpacity: 0.24, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8,
  },
  panelTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.coral },
  kicker: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: colors.lime },
  transcript: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 23, color: colors.onDark },
  placeholder: { color: colors.mutedOnDark, fontFamily: fonts.body, fontSize: 15, lineHeight: 21 },
  hint: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedOnDark },
});
