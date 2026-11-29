import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  PanResponder,
  LayoutChangeEvent,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Ionicons } from '@expo/vector-icons';
import { MAX_VIDEO_MS } from '../constants/video';
import { colors, spacing, borderRadius, fontSize } from '../constants/theme';

type Props = {
  uri: string;
  durationMs: number;
  windowMs?: number;
  onCancel: () => void;
  onConfirm: (trimStartMs: number) => void;
};

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * Sheet para escolher uma janela fixa (~15s) dentro de um vídeo mais longo.
 * O corte real acontece no backend; aqui só escolhemos trimStartMs.
 */
export default function VideoTrimSheet({
  uri,
  durationMs,
  windowMs = MAX_VIDEO_MS,
  onCancel,
  onConfirm,
}: Props) {
  const clampWindow = Math.min(windowMs, durationMs);
  const maxStart = Math.max(0, durationMs - clampWindow);
  const [trimStartMs, setTrimStartMs] = useState(0);
  const [trackWidth, setTrackWidth] = useState(0);

  const trimStartRef = useRef(0);
  const trackWidthRef = useRef(0);
  const dragOriginStartRef = useRef(0);

  useEffect(() => {
    trimStartRef.current = trimStartMs;
  }, [trimStartMs]);

  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.muted = false;
    p.timeUpdateEventInterval = 0.25;
    p.currentTime = 0;
    p.play();
  });

  // Mantém o preview a repetir só a janela selecionada
  useEffect(() => {
    const startSec = trimStartMs / 1000;
    const endSec = (trimStartMs + clampWindow) / 1000;
    try {
      player.currentTime = startSec;
      if (!player.playing) player.play();
    } catch {
      /* player pode ainda não estar pronto */
    }

    const sub = player.addListener('timeUpdate', ({ currentTime }) => {
      if (currentTime >= endSec - 0.05 || currentTime < startSec - 0.1) {
        try {
          player.currentTime = startSec;
        } catch {
          /* ignorado */
        }
      }
    });
    return () => sub.remove();
  }, [player, trimStartMs, clampWindow]);

  const windowRatio = durationMs > 0 ? clampWindow / durationMs : 1;
  const windowWidth = Math.max(48, trackWidth * windowRatio);
  const startRatio = durationMs > 0 ? trimStartMs / durationMs : 0;
  const windowLeft = startRatio * trackWidth;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          dragOriginStartRef.current = trimStartRef.current;
        },
        onPanResponderMove: (_evt, gesture) => {
          const w = trackWidthRef.current;
          if (w <= 0 || durationMs <= 0) return;
          const deltaMs = (gesture.dx / w) * durationMs;
          const next = Math.min(
            maxStart,
            Math.max(0, dragOriginStartRef.current + deltaMs),
          );
          setTrimStartMs(next);
        },
      }),
    [durationMs, maxStart],
  );

  const onTrackLayout = useCallback((e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    setTrackWidth(w);
    trackWidthRef.current = w;
  }, []);

  const trimEndMs = trimStartMs + clampWindow;

  return (
    <View style={styles.root}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFillObject}
        contentFit="cover"
        nativeControls={false}
      />
      <View style={styles.dim} pointerEvents="none" />

      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onCancel} style={styles.iconBtn} accessibilityLabel="Cancelar">
            <Ionicons name="close" size={28} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.title}>Escolha 15 segundos</Text>
          <View style={styles.iconBtn} />
        </View>

        <View style={styles.bottom}>
          <Text style={styles.timeLabel}>
            {formatClock(trimStartMs)} – {formatClock(trimEndMs)}
            <Text style={styles.timeMuted}>
              {' '}
              · {formatClock(durationMs)} no total
            </Text>
          </Text>

          <View style={styles.track} onLayout={onTrackLayout}>
            <View style={styles.trackFill} />
            <View
              style={[
                styles.window,
                { width: windowWidth, left: windowLeft },
              ]}
              {...panResponder.panHandlers}
            >
              <View style={styles.handleLeft} />
              <View style={styles.handleRight} />
            </View>
          </View>

          <Text style={styles.hint}>Arraste a seleção para o melhor trecho</Text>

          <TouchableOpacity
            style={styles.confirmBtn}
            onPress={() => onConfirm(Math.round(trimStartMs))}
            activeOpacity={0.85}
          >
            <Text style={styles.confirmText}>Usar este trecho</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

const { width: SCREEN_W } = Dimensions.get('window');

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
  },
  dim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  safe: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  bottom: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  timeLabel: {
    color: colors.text,
    fontSize: fontSize.base,
    fontWeight: '600',
    textAlign: 'center',
  },
  timeMuted: {
    color: colors.textSecondary,
    fontWeight: '400',
    fontSize: fontSize.sm,
  },
  track: {
    height: 56,
    borderRadius: borderRadius.md,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  trackFill: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  window: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    borderRadius: borderRadius.sm,
    borderWidth: 3,
    borderColor: '#fff',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  handleLeft: {
    position: 'absolute',
    left: -2,
    top: 8,
    bottom: 8,
    width: 6,
    borderRadius: 3,
    backgroundColor: '#fff',
  },
  handleRight: {
    position: 'absolute',
    right: -2,
    top: 8,
    bottom: 8,
    width: 6,
    borderRadius: 3,
    backgroundColor: '#fff',
  },
  hint: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  confirmBtn: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md + 2,
    alignItems: 'center',
    width: SCREEN_W - spacing.lg * 2,
    alignSelf: 'center',
  },
  confirmText: {
    color: '#000',
    fontSize: fontSize.md,
    fontWeight: '700',
  },
});
