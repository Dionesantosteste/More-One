import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import type { AppStateStatus } from 'react-native';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Alert,
  Dimensions,
  ScrollView,
  PixelRatio,
  Platform,
  Pressable,
  AppState,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  CameraView,
  useCameraPermissions,
  useMicrophonePermissions,
  CameraType,
  type CameraMode,
} from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { captureRef } from 'react-native-view-shot';
import { useVideoPlayer, VideoView } from 'expo-video';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useAuth } from '../contexts/AuthContext';
import FullDayStoryOverlay from '../components/FullDayStoryOverlay';
import FullDayStoryOverlayDark from '../components/FullDayStoryOverlayDark';
import FullDayStoryTextOnlyOverlay from '../components/FullDayStoryTextOnlyOverlay';
import FullDayStoryTextOnlyOverlayDark from '../components/FullDayStoryTextOnlyOverlayDark';
import { canOfferFullDayStory, getFullDayStoryLines } from '../utils/dashboardDayCompletion';
import { useVideoExport, warmComposeFunction } from '../utils/useVideoExport';
import { ENABLE_VIDEO_TRIM } from '../constants/featureFlags';
import {
  MAX_VIDEO_MS,
  MAX_TRIM_SOURCE_MS,
  VIDEO_DURATION_BUFFER_MS,
} from '../constants/video';
import VideoTrimSheet from '../components/VideoTrimSheet';

/**
 * Bitrate alvo da gravação (4 Mbps) em 720p.
 * Para stories ~15 s fica ~7–8 MB — upload bem mais leve que 1080p/6 Mbps.
 */
const VIDEO_BITRATE_BPS = 4_000_000;
/** Tempo com o botão pressionado para entrar em modo vídeo (ms). */
const HOLD_FOR_VIDEO_MS = 400;
/** Espera após `onCameraReady` (modo vídeo) antes de `recordAsync`. */
const CAMERA_VIDEO_RECORD_DELAY_MS = 160;

function shareDebug(tag: string, payload?: Record<string, unknown>) {
  if (__DEV__) {
    console.log(`[Share] ${tag}`, payload ?? '');
  }
}

function paramStr(v: string | string[] | undefined): string | undefined {
  if (v == null) return undefined;
  const s = Array.isArray(v) ? v[0] : v;
  return s === '' ? undefined : s;
}

/** `YYYY-MM-DD` como data local (evita deslocamento de parse ISO em UTC). */
function parseLocalDateParam(dateStr: string | undefined): Date {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return new Date();
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

type MediaKind = 'photo' | 'video';

/** Pré-visualização local: `useVideoPlayer` liberta o recurso ao desmontar. */
function ShareVideoPreview({
  uri,
  trimStartMs = null,
  trimDurationMs = MAX_VIDEO_MS,
}: {
  uri: string;
  trimStartMs?: number | null;
  trimDurationMs?: number;
}) {
  const player = useVideoPlayer(uri, (p) => {
    shareDebug('videoPreview player setup', { uriPrefix: uri.slice(0, 48) });
    p.loop = trimStartMs == null;
    p.muted = false;
    p.timeUpdateEventInterval = 0.25;
    if (trimStartMs != null) {
      p.currentTime = trimStartMs / 1000;
    }
    p.play();
  });

  useEffect(() => {
    if (trimStartMs == null) return;
    const startSec = trimStartMs / 1000;
    const endSec = (trimStartMs + trimDurationMs) / 1000;
    try {
      player.currentTime = startSec;
    } catch {
      /* ignorado */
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
  }, [player, trimStartMs, trimDurationMs]);

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFillObject}
      contentFit="cover"
      nativeControls={false}
    />
  );
}

export default function ShareScreen() {
  const raw = useLocalSearchParams<{
    title?: string;
    streak?: string;
    rate?: string;
    label?: string;
    metaDias?: string;
    metaTotal?: string;
    mode?: string | string[];
    date?: string | string[];
  }>();
  const router = useRouter();
  const { userProfile } = useAuth();

  const title = paramStr(raw.title) ?? '';
  const streak = paramStr(raw.streak);
  const rate = paramStr(raw.rate);
  const label = paramStr(raw.label);
  const metaDias = paramStr(raw.metaDias);
  const metaTotal = paramStr(raw.metaTotal);
  const shareMode = paramStr(raw.mode);
  const fullDayDateParam = paramStr(raw.date);
  const isFullDayShare = shareMode === 'fullDay';

  const parsedFullDayDate = useMemo(
    () => parseLocalDateParam(fullDayDateParam),
    [fullDayDateParam],
  );

  const fullDayDateLabel = useMemo(
    () => format(parsedFullDayDate, "EEEE, d 'de' MMMM", { locale: ptBR }),
    [parsedFullDayDate],
  );

  const fullDayLines = useMemo(() => {
    if (!isFullDayShare || !userProfile) return [];
    return getFullDayStoryLines(
      userProfile.habits,
      userProfile.metas ?? [],
      userProfile.todos,
      parsedFullDayDate,
      new Date(),
    );
  }, [isFullDayShare, userProfile, parsedFullDayDate]);

  const parsedStreak = streak ? parseInt(streak, 10) : 0;
  const parsedRate = rate ? parseInt(rate, 10) : 0;
  const parsedMetaDias = metaDias ? parseInt(metaDias, 10) : null;
  const parsedMetaTotal = metaTotal ? parseInt(metaTotal, 10) : null;
  const parsedMetaPercent = parsedMetaDias !== null && parsedMetaTotal
    ? Math.min(100, Math.round((parsedMetaDias / parsedMetaTotal) * 100))
    : null;

  const SCREEN_WIDTH = Dimensions.get('window').width;
  const SCREEN_HEIGHT = Dimensions.get('window').height;
  const PREVIEW_WIDTH = SCREEN_WIDTH;

  const [facing, setFacing] = useState<CameraType>('back');
  const [permission, requestPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();

  const [mediaUri, setMediaUri] = useState<string | null>(null);
  const [mediaKind, setMediaKind] = useState<MediaKind | null>(null);
  /** Corte escolhido no trim sheet; null = vídeo inteiro (≤15s ou gravação). */
  const [trimStartMs, setTrimStartMs] = useState<number | null>(null);
  /** URI + duração enquanto o sheet de trim está aberto. */
  const [pendingTrim, setPendingTrim] = useState<{ uri: string; durationMs: number } | null>(
    null,
  );
  /** `video` enquanto grava; fora disso `picture` para o pipeline de foto. */
  const [cameraOutputMode, setCameraOutputMode] = useState<CameraMode>('picture');

  const [activeIndex, setActiveIndex] = useState(0);
  /** Carrossel “dia completo”: 0 glass claro, 1 texto claro, 2 glass preto, 3 texto preto. */
  const [fullDayPageIndex, setFullDayPageIndex] = useState(0);
  const [zoom, setZoom] = useState(0);
  const [cameraReady, setCameraReady] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingElapsedSec, setRecordingElapsedSec] = useState(0);

  const cameraRef = useRef<CameraView>(null);
  const previewRef = useRef<View>(null);
  const bannerCaptureRef = useRef<View>(null);
  const fullDayCarouselRef = useRef<ScrollView>(null);
  const recordingPromiseRef = useRef<Promise<{ uri: string } | undefined> | null>(null);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordStartMsRef = useRef<number | null>(null);
  const appStateRef = useRef(AppState.currentState);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressBeganVideoRef = useRef(false);
  /** Após mudar para modo vídeo, aguardar `onCameraReady` antes de `recordAsync`. */
  const shouldStartRecordingRef = useRef(false);
  const cameraOutputModeRef = useRef<CameraMode>(cameraOutputMode);
  cameraOutputModeRef.current = cameraOutputMode;

  const fullDayInvalidAlertShown = useRef(false);

  const nativeVideoSupported = Platform.OS === 'ios' || Platform.OS === 'android';

  const { exportState, startExport, resetState: resetExportState } = useVideoExport({
    bannerRef: bannerCaptureRef,
    videoUri: mediaUri ?? '',
    trimStartMs,
    trimDurationMs: trimStartMs != null ? MAX_VIDEO_MS : null,
  });

  // Aquece a Cloud Function enquanto o utilizador vê o preview — cold start
  // (vários segundos) deixa de coincidir com o toque em "Compartilhar".
  useEffect(() => {
    if (mediaKind === 'video' && mediaUri) {
      warmComposeFunction();
    }
  }, [mediaKind, mediaUri]);

  const clearRecordingTimer = useCallback(() => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    recordStartMsRef.current = null;
    setRecordingElapsedSec(0);
  }, []);

  const isFirstCameraOutputModeEffect = useRef(true);

  useEffect(() => {
    if (!permission?.granted && permission?.canAskAgain) {
      requestPermission();
    }
  }, [permission, requestPermission]);

  useEffect(() => {
    if (
      nativeVideoSupported &&
      micPermission &&
      !micPermission.granted &&
      micPermission.canAskAgain
    ) {
      requestMicPermission();
    }
  }, [micPermission, nativeVideoSupported, requestMicPermission]);

  useEffect(() => {
    if (isFirstCameraOutputModeEffect.current) {
      isFirstCameraOutputModeEffect.current = false;
      return;
    }
    setCameraReady(false);
    shareDebug('cameraOutputMode changed -> reset ready', { cameraOutputMode });
  }, [cameraOutputMode]);

  useEffect(() => {
    if (!isFullDayShare || !userProfile || fullDayInvalidAlertShown.current) return;
    if (
      !canOfferFullDayStory(
        userProfile.habits,
        userProfile.metas ?? [],
        userProfile.todos,
        parsedFullDayDate,
        new Date(),
      )
    ) {
      fullDayInvalidAlertShown.current = true;
      Alert.alert(
        'Dia incompleto',
        'Conclua todas as metas, hábitos e tarefas de hoje para criar este story.',
        [{ text: 'OK', onPress: () => router.back() }],
      );
    }
  }, [isFullDayShare, userProfile, parsedFullDayDate, router]);

  useEffect(() => {
    if (mediaUri && isFullDayShare) {
      setFullDayPageIndex(0);
      fullDayCarouselRef.current?.scrollTo({ x: 0, y: 0, animated: false });
    }
  }, [mediaUri, isFullDayShare]);

  useEffect(() => {
    if (
      !nativeVideoSupported ||
      cameraOutputMode !== 'video' ||
      !cameraReady ||
      !shouldStartRecordingRef.current
    ) {
      return;
    }

    let cancelled = false;
    const startId = setTimeout(() => {
      if (cancelled) return;
      if (!shouldStartRecordingRef.current) return;
      if (cameraOutputModeRef.current !== 'video') return;

      shouldStartRecordingRef.current = false;

      const cam = cameraRef.current;
      if (!cam) {
        shareDebug('recordAsync skipped: sem ref');
        return;
      }

      let recordingPromise: Promise<{ uri: string } | undefined>;
      try {
        // codec avc1 (H.264) é obrigatório no iOS para o videoBitrate do
        // CameraView ter efeito, e evita reencode de HEVC no backend
        recordingPromise = cam.recordAsync({
          maxDuration: MAX_VIDEO_MS / 1000,
          ...(Platform.OS === 'ios' ? { codec: 'avc1' as const } : {}),
        });
        shareDebug('recordAsync started', { maxDurationSec: MAX_VIDEO_MS / 1000, afterDelayMs: CAMERA_VIDEO_RECORD_DELAY_MS });
      } catch (e) {
        shareDebug('recordAsync sync throw', { error: String(e) });
        Alert.alert('Erro', 'Não foi possível iniciar a gravação.');
        clearRecordingTimer();
        setIsRecording(false);
        recordingPromiseRef.current = null;
        setCameraOutputMode('picture');
        longPressBeganVideoRef.current = false;
        return;
      }

      recordingPromiseRef.current = recordingPromise;
      void recordingPromise.catch((e) => {
        shareDebug('recordAsync promise rejected', { error: String(e) });
        Alert.alert('Erro', 'Não foi possível iniciar a gravação.');
        clearRecordingTimer();
        setIsRecording(false);
        recordingPromiseRef.current = null;
        setCameraOutputMode('picture');
        longPressBeganVideoRef.current = false;
      });

      setIsRecording(true);
      recordStartMsRef.current = Date.now();
      recordingTimerRef.current = setInterval(() => {
        const start = recordStartMsRef.current;
        if (start != null) {
          setRecordingElapsedSec(Math.min(MAX_VIDEO_MS / 1000, (Date.now() - start) / 1000));
        }
      }, 100);
    }, CAMERA_VIDEO_RECORD_DELAY_MS);

    return () => {
      cancelled = true;
      clearTimeout(startId);
    };
  }, [cameraOutputMode, cameraReady, nativeVideoSupported, clearRecordingTimer]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (appStateRef.current === 'active' && next.match(/inactive|background/)) {
        if (isRecording && cameraRef.current) {
          shareDebug('appState background -> stopRecording');
          cameraRef.current.stopRecording();
        }
      }
      appStateRef.current = next;
    });
    return () => sub.remove();
  }, [isRecording]);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      // Na desmontagem queremos a instância atual da câmera (a ref no cleanup).
      // eslint-disable-next-line react-hooks/exhaustive-deps -- stopRecording deve usar ref no unmount
      cameraRef.current?.stopRecording();
    };
  }, []);

  if (!permission) {
    return <View style={styles.container} />;
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={{ color: '#fff', textAlign: 'center', marginBottom: 20 }}>
          Precisamos da sua permissão para usar a câmera.
        </Text>
        <TouchableOpacity style={styles.btnPrimary} onPress={requestPermission}>
          <Text style={styles.btnText}>Conceder Permissão</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btnPrimary, { backgroundColor: '#333', marginTop: 12 }]} onPress={() => router.back()}>
          <Text style={styles.btnText}>Voltar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const toggleCameraFacing = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressBeganVideoRef.current = false;
    shouldStartRecordingRef.current = false;
    setCameraOutputMode('picture');
    setFacing(current => (current === 'back' ? 'front' : 'back'));
    setCameraReady(false);
  };

  const takePicture = async () => {
    if (!cameraRef.current || !cameraReady || cameraOutputMode !== 'picture') {
      shareDebug('takePicture skipped', { cameraReady, cameraOutputMode });
      return;
    }
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 1 });
      if (photo?.uri) {
        shareDebug('takePicture ok', { uriPrefix: photo.uri.slice(0, 64) });
        setMediaKind('photo');
        setMediaUri(photo.uri);
        setTrimStartMs(null);
      }
    } catch (e) {
      shareDebug('takePicture error', { error: String(e) });
      Alert.alert('Erro', 'Não foi possível capturar a foto.');
    }
  };

  const pickFromGallery = async () => {
    try {
      const lib = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!lib.granted && !lib.canAskAgain) {
        Alert.alert('Galeria', 'Sem permissão para acessar a galeria.');
        return;
      }
      if (!lib.granted) {
        Alert.alert('Galeria', 'Conceda acesso à galeria para escolher fotos ou vídeos.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        allowsEditing: false,
        quality: 0.9,
        // Usa a representação atual do asset (evita transcodificação do iOS
        // ao selecionar vídeos, que podia demorar vários segundos)
        preferredAssetRepresentationMode:
          ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
      });

      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];
      const isVideo =
        asset.type === 'video' ||
        ((asset.duration ?? 0) > 0 && asset.mimeType?.startsWith('video/'));

      if (isVideo) {
        const durationMs = asset.duration ?? 0;
        if (durationMs > MAX_VIDEO_MS + VIDEO_DURATION_BUFFER_MS) {
          if (ENABLE_VIDEO_TRIM) {
            if (durationMs > MAX_TRIM_SOURCE_MS) {
              Alert.alert(
                'Vídeo longo',
                `Escolha um vídeo de até ${MAX_TRIM_SOURCE_MS / 1000 / 60} minutos.`,
              );
              return;
            }
            setPendingTrim({ uri: asset.uri, durationMs });
            shareDebug('galeria vídeo -> trim', { durationMs });
            return;
          }
          Alert.alert(
            'Vídeo longo',
            `Escolha um vídeo de até ${MAX_VIDEO_MS / 1000} segundos.`,
          );
          return;
        }
        setTrimStartMs(null);
        setMediaKind('video');
        setMediaUri(asset.uri);
        shareDebug('galeria vídeo', { durationMs: asset.duration ?? null });
      } else {
        setTrimStartMs(null);
        setMediaKind('photo');
        setMediaUri(asset.uri);
        shareDebug('galeria foto', { type: asset.type ?? null });
      }
    } catch (e) {
      shareDebug('galeria erro', { error: String(e) });
      Alert.alert('Erro', 'Não foi possível abrir a galeria.');
    }
  };

  const finishVideoRecording = async () => {
    if (!nativeVideoSupported) return;

    shouldStartRecordingRef.current = false;

    cameraRef.current?.stopRecording();
    clearRecordingTimer();
    setIsRecording(false);

    const pending = recordingPromiseRef.current;
    recordingPromiseRef.current = null;

    try {
      const video = pending ? await pending : null;
      if (video?.uri) {
        shareDebug('gravacao concluida', { uriPrefix: video.uri.slice(0, 64) });
        setTrimStartMs(null);
        setMediaKind('video');
        setMediaUri(video.uri);
      } else {
        shareDebug('gravacao sem uri', { hadPending: Boolean(pending) });
      }
    } catch (e) {
      shareDebug('gravacao await erro', { error: String(e) });
      Alert.alert('Erro', 'Não foi possível gravar o vídeo.');
    } finally {
      setCameraOutputMode('picture');
    }
  };

  const onCapturePressIn = () => {
    if (!cameraReady || !nativeVideoSupported) return;
    longPressBeganVideoRef.current = false;
    longPressTimerRef.current = setTimeout(() => {
      longPressTimerRef.current = null;
      longPressBeganVideoRef.current = true;
      shouldStartRecordingRef.current = true;
      shareDebug('long press -> modo video + flag gravar');
      setCameraReady(false);
      setCameraOutputMode('video');
    }, HOLD_FOR_VIDEO_MS);
  };

  const onCapturePressOut = async () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
      await takePicture();
      return;
    }
    if (longPressBeganVideoRef.current) {
      longPressBeganVideoRef.current = false;
      await finishVideoRecording();
    }
  };

  const handleShare = async () => {
    if (!mediaUri || !mediaKind) return;

    if (mediaKind === 'video') {
      shareDebug('handleShare video -> startExport');
      startExport();
      return;
    }

    try {
      const pixelRatio = PixelRatio.get();
      const uri = await captureRef(previewRef, {
        format: 'jpg',
        quality: 1,
        width: Math.round(SCREEN_WIDTH * pixelRatio),
        height: Math.round(SCREEN_HEIGHT * pixelRatio),
        result: 'tmpfile',
      });

      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(uri, {
          dialogTitle: 'Compartilhe sua vitória!',
          mimeType: 'image/jpeg',
        });
        shareDebug('shareAsync imagem ok', { captureUriPrefix: uri.slice(0, 48) });
      } else {
        Alert.alert('Aviso', 'Compartilhamento não disponível neste dispositivo.');
      }
    } catch (e) {
      shareDebug('handleShare error', { error: String(e), mediaKind });
      Alert.alert('Erro', 'Ocorreu um erro ao gerar a imagem.');
    }
  };

  const resetMedia = () => {
    shareDebug('resetMedia');
    setMediaUri(null);
    setMediaKind(null);
    setTrimStartMs(null);
    setPendingTrim(null);
    setFullDayPageIndex(0);
    resetExportState();
  };

  const onTrimConfirm = (startMs: number) => {
    if (!pendingTrim) return;
    shareDebug('trim confirm', { startMs, durationMs: pendingTrim.durationMs });
    setTrimStartMs(startMs);
    setMediaKind('video');
    setMediaUri(pendingTrim.uri);
    setPendingTrim(null);
  };

  const onTrimCancel = () => {
    shareDebug('trim cancel');
    setPendingTrim(null);
  };

  const shareDebugOverlay = __DEV__ ? (
    <View style={styles.debugOverlay} pointerEvents="none">
      <Text style={styles.debugText} selectable>
        {`${Platform.OS} | cam=${cameraOutputMode} ready=${String(cameraReady)} rec=${isRecording} | media=${mediaKind ?? '—'} | face=${facing}`}
      </Text>
    </View>
  ) : null;

  if (pendingTrim) {
    return (
      <VideoTrimSheet
        uri={pendingTrim.uri}
        durationMs={pendingTrim.durationMs}
        windowMs={MAX_VIDEO_MS}
        onCancel={onTrimCancel}
        onConfirm={onTrimConfirm}
      />
    );
  }

  if (mediaUri) {
    return (
      <View style={styles.container}>
        {shareDebugOverlay}
        <View style={StyleSheet.absoluteFillObject} ref={previewRef} collapsable={false}>
          {mediaKind === 'video' ? (
            <ShareVideoPreview
              key={`${mediaUri}-${trimStartMs ?? 'full'}`}
              uri={mediaUri}
              trimStartMs={trimStartMs}
              trimDurationMs={MAX_VIDEO_MS}
            />
          ) : (
            <Image source={{ uri: mediaUri }} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
          )}

          {isFullDayShare ? (
            <>
              <View style={StyleSheet.absoluteFillObject} pointerEvents="box-none">
                <View
                  style={{
                    flex: 1,
                    minHeight: 0,
                    justifyContent: 'flex-start',
                    alignItems: 'flex-start',
                    paddingTop: Math.round(SCREEN_HEIGHT * 0.18),
                    paddingBottom: 112,
                    paddingLeft: 14,
                    paddingRight: 8,
                  }}
                >
                  {fullDayPageIndex === 0 && (
                    <FullDayStoryOverlay
                      ref={bannerCaptureRef}
                      dateLabel={fullDayDateLabel}
                      lines={fullDayLines}
                    />
                  )}
                  {fullDayPageIndex === 1 && (
                    <FullDayStoryTextOnlyOverlay
                      ref={bannerCaptureRef}
                      dateLabel={fullDayDateLabel}
                      lines={fullDayLines}
                    />
                  )}
                  {fullDayPageIndex === 2 && (
                    <FullDayStoryOverlayDark
                      ref={bannerCaptureRef}
                      dateLabel={fullDayDateLabel}
                      lines={fullDayLines}
                    />
                  )}
                  {fullDayPageIndex === 3 && (
                    <FullDayStoryTextOnlyOverlayDark
                      ref={bannerCaptureRef}
                      dateLabel={fullDayDateLabel}
                      lines={fullDayLines}
                    />
                  )}
                </View>
              </View>
              <ScrollView
                ref={fullDayCarouselRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                style={StyleSheet.absoluteFillObject}
                scrollEventThrottle={16}
                onScroll={(e) => {
                  const scrollPosition = e.nativeEvent.contentOffset.x;
                  const index = Math.round(scrollPosition / PREVIEW_WIDTH);
                  if (index !== fullDayPageIndex && index >= 0 && index <= 3) {
                    setFullDayPageIndex(index);
                  }
                }}
              >
                <View style={{ width: PREVIEW_WIDTH, height: '100%' }} />
                <View style={{ width: PREVIEW_WIDTH, height: '100%' }} />
                <View style={{ width: PREVIEW_WIDTH, height: '100%' }} />
                <View style={{ width: PREVIEW_WIDTH, height: '100%' }} />
              </ScrollView>
            </>
          ) : (
            <>
              <View style={StyleSheet.absoluteFillObject}>
                {activeIndex === 0 && (
                  <View style={{ width: '100%', height: '100%', justifyContent: 'flex-end', padding: 24, paddingBottom: 170 }}>
                    <View style={styles.stickerContainer} ref={bannerCaptureRef} collapsable={false}>
                      <Text style={styles.stickerTitle}>{title}</Text>

                      {(parsedMetaDias !== null && parsedMetaTotal !== null) ? (
                        <View style={{ marginTop: 2, marginBottom: 4 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                            <Ionicons name="flag" size={13} color="#BB86FC" />
                            <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '700' }}>
                              {parsedMetaDias}/{parsedMetaTotal} dias • {parsedMetaPercent ?? 0}%
                            </Text>
                          </View>
                          <View style={{ height: 2, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 1 }}>
                            <View
                              style={{
                                height: 2,
                                width: `${parsedMetaPercent ?? 0}%` as `${number}%`,
                                backgroundColor: '#03DAC6',
                                borderRadius: 1,
                              }}
                            />
                          </View>
                        </View>
                      ) : (parsedStreak > 0) ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2, marginBottom: 4, gap: 6 }}>
                          <Ionicons name="flame" size={14} color="#BB86FC" />
                          <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' }}>
                            {parsedStreak} dias seguidos
                          </Text>
                        </View>
                      ) : label ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2, marginBottom: 4, gap: 6 }}>
                          <Ionicons name="flag" size={14} color="#BB86FC" />
                          <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' }}>
                            {label} • {parsedRate}%
                          </Text>
                        </View>
                      ) : null}

                      <Text style={[styles.stickerSubtitle, { marginTop: 6 }]}>One More Habit Tracker</Text>
                    </View>
                  </View>
                )}

                {activeIndex === 1 && (
                  <View style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
                    <View style={[styles.stickerContainer, styles.stickerCenterCard]}>
                      {parsedStreak > 0 && <Text style={{ fontSize: 56, marginBottom: 12 }}>🔥</Text>}
                      <Text style={{ color: '#FFF', fontSize: 26, fontWeight: '900', textAlign: 'center', marginBottom: 6, textTransform: 'uppercase' }}>
                        {parsedStreak > 0 ? `${parsedStreak} Dias Seguidos!` : 'Conquista Desbloqueada!'}
                      </Text>
                      <Text style={{ color: '#03DAC6', fontSize: 18, fontWeight: '700', textAlign: 'center', marginBottom: 20 }}>
                        {title}
                      </Text>
                      <View style={{ backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 }}>
                        <Text style={{ color: '#FFF', fontSize: 11, fontWeight: 'bold', letterSpacing: 1 }}>ONE MORE HABIT TRACKER</Text>
                      </View>
                    </View>
                  </View>
                )}

                {activeIndex === 2 && (
                  <View style={{ width: '100%', height: '100%', justifyContent: 'flex-start', padding: 24, paddingTop: 100 }}>
                    <View>
                      <Text style={{ color: '#FFF', fontSize: 40, fontWeight: '900', fontStyle: 'italic', textShadowColor: 'rgba(0,0,0,0.8)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 6 }}>
                        {title}
                      </Text>
                      {parsedRate > 0 && (
                        <Text style={{ color: '#03DAC6', fontSize: 18, fontWeight: '800', marginTop: 8, textShadowColor: 'rgba(0,0,0,0.8)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 4 }}>
                          📊 {parsedRate}% DE CONSTÂNCIA
                        </Text>
                      )}
                    </View>
                  </View>
                )}
              </View>

              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                style={StyleSheet.absoluteFillObject}
                scrollEventThrottle={16}
                onScroll={(e) => {
                  const scrollPosition = e.nativeEvent.contentOffset.x;
                  const index = Math.round(scrollPosition / PREVIEW_WIDTH);
                  if (index !== activeIndex && index >= 0 && index <= 2) {
                    setActiveIndex(index);
                  }
                }}
              >
                <View style={{ width: PREVIEW_WIDTH, height: '100%' }} />
                <View style={{ width: PREVIEW_WIDTH, height: '100%' }} />
                <View style={{ width: PREVIEW_WIDTH, height: '100%' }} />
              </ScrollView>
            </>
          )}
        </View>

        <SafeAreaView style={StyleSheet.absoluteFillObject} pointerEvents="box-none">
          <View style={styles.topBar}>
            <TouchableOpacity onPress={resetMedia} style={styles.iconBtn}>
              <Ionicons name="arrow-back" size={28} color="#FFF" />
            </TouchableOpacity>
            <View style={{ width: 44 }} />
          </View>

          <View style={{ flex: 1 }} pointerEvents="none" />

          {isFullDayShare ? (
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 5, marginBottom: 24 }}>
              {[0, 1, 2, 3].map((i) => (
                <View
                  key={i}
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: fullDayPageIndex === i ? '#03DAC6' : 'rgba(255,255,255,0.5)',
                  }}
                />
              ))}
            </View>
          ) : (
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 24 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: activeIndex === 0 ? '#03DAC6' : 'rgba(255,255,255,0.5)' }} />
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: activeIndex === 1 ? '#03DAC6' : 'rgba(255,255,255,0.5)' }} />
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: activeIndex === 2 ? '#03DAC6' : 'rgba(255,255,255,0.5)' }} />
            </View>
          )}

          <View style={styles.bottomBarPreview}>
            {(() => {
              const isExporting = mediaKind === 'video' &&
                exportState.status !== 'idle' &&
                exportState.status !== 'done' &&
                exportState.status !== 'error';

              const exportLabel: Record<string, string> = {
                capturing: 'Capturando banner…',
                uploading: 'Enviando…',
                processing: 'Processando vídeo…',
                downloading: 'Preparando…',
              };

              return (
                <TouchableOpacity
                  style={[styles.btnShare, isExporting && { opacity: 0.6 }]}
                  onPress={handleShare}
                  disabled={isExporting}
                >
                  {isExporting ? (
                    <ActivityIndicator size="small" color="#000" />
                  ) : (
                    <Ionicons name="share-social" size={24} color="#000" />
                  )}
                  <Text style={styles.btnShareText}>
                    {isExporting
                      ? (exportLabel[exportState.status] ?? 'Processando…')
                      : mediaKind === 'video'
                        ? 'Compartilhar vídeo'
                        : isFullDayShare
                          ? 'Compartilhar dia completo'
                          : 'Compartilhar Vitória'}
                  </Text>
                </TouchableOpacity>
              );
            })()}
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const cameraMute = !micPermission?.granted;

  return (
    <View style={styles.container}>
      {shareDebugOverlay}
      <CameraView
        key={`share-cam-${facing}-${cameraOutputMode}`}
        style={StyleSheet.absoluteFillObject}
        facing={facing}
        ref={cameraRef}
        zoom={zoom}
        mode={cameraOutputMode}
        mute={cameraMute}
        videoQuality="720p"
        videoBitrate={VIDEO_BITRATE_BPS}
        onCameraReady={() => {
          shareDebug('onCameraReady', { mode: cameraOutputModeRef.current });
          setCameraReady(true);
        }}
        onMountError={({ message }) => {
          shareDebug('onMountError', { message });
          setCameraReady(false);
        }}
      />

      <SafeAreaView style={styles.cameraOverlay}>
        <View style={styles.topBarCamera}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="close" size={32} color="#FFF" />
          </TouchableOpacity>
        </View>

        {nativeVideoSupported && (
          <Text style={styles.videoHint}>
            {isRecording
              ? `Gravando… ${recordingElapsedSec.toFixed(1)}s / ${MAX_VIDEO_MS / 1000}s`
              : `Toque para foto • Segure para vídeo (até ${MAX_VIDEO_MS / 1000} s)`}
          </Text>
        )}

        <View>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16, marginBottom: 24 }}>
            <TouchableOpacity
              onPress={() => setZoom(0)}
              style={[styles.zoomBtn, zoom === 0 && styles.zoomBtnActive]}
              disabled={isRecording}
            >
              <Text style={[styles.zoomText, zoom === 0 && styles.zoomTextActive]}>0,5x</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setZoom(0.05)}
              style={[styles.zoomBtn, zoom === 0.05 && styles.zoomBtnActive]}
              disabled={isRecording}
            >
              <Text style={[styles.zoomText, zoom === 0.05 && styles.zoomTextActive]}>1x</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setZoom(0.1)}
              style={[styles.zoomBtn, zoom === 0.1 && styles.zoomBtnActive]}
              disabled={isRecording}
            >
              <Text style={[styles.zoomText, zoom === 0.1 && styles.zoomTextActive]}>2x</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.controlsContainer}>
            <TouchableOpacity style={styles.sideBtn} onPress={pickFromGallery} disabled={isRecording}>
              <Ionicons name="images" size={32} color="#FFF" />
            </TouchableOpacity>

            {nativeVideoSupported ? (
              <Pressable
                onPressIn={onCapturePressIn}
                onPressOut={() => {
                  void onCapturePressOut();
                }}
                disabled={!cameraReady}
                style={styles.capturePressable}
              >
                <View style={[styles.captureBtnOuter, isRecording && styles.captureBtnOuterRecording, !cameraReady && styles.captureBtnDisabled]}>
                  <View style={[styles.captureBtnInner, isRecording && styles.captureBtnInnerRecording]} />
                </View>
              </Pressable>
            ) : (
              <TouchableOpacity
                style={[styles.captureBtnOuter, !cameraReady && styles.captureBtnDisabled]}
                onPress={takePicture}
                disabled={!cameraReady || isRecording}
              >
                <View style={[styles.captureBtnInner, isRecording && styles.captureBtnInnerRecording]} />
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.sideBtn} onPress={toggleCameraFacing} disabled={isRecording}>
              <Ionicons name="camera-reverse" size={32} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
  },
  btnPrimary: {
    backgroundColor: '#BB86FC',
    padding: 16,
    borderRadius: 12,
    alignSelf: 'center',
    paddingHorizontal: 24,
  },
  btnText: {
    color: '#000',
    fontWeight: 'bold',
    fontSize: 16,
  },
  debugOverlay: {
    position: 'absolute',
    top: 52,
    left: 8,
    right: 8,
    zIndex: 9999,
    padding: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  debugText: {
    color: '#A5FFEC',
    fontSize: 10,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  cameraOverlay: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topBarCamera: {
    padding: 24,
    flexDirection: 'row',
    justifyContent: 'flex-start',
    paddingTop: 60,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  iconBtn: {
    padding: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 24,
  },
  videoHint: {
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    paddingHorizontal: 16,
  },
  controlsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingBottom: 40,
    paddingHorizontal: 20,
  },
  capturePressable: {},
  zoomBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  zoomBtnActive: {
    backgroundColor: 'rgba(0,0,0,0.8)',
    borderColor: '#03DAC6',
  },
  zoomText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 14,
  },
  zoomTextActive: {
    color: '#03DAC6',
  },
  captureBtnOuter: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureBtnOuterRecording: {
    borderColor: '#FF5252',
  },
  captureBtnInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFF',
  },
  captureBtnInnerRecording: {
    backgroundColor: '#FF5252',
    borderRadius: 12,
    width: 40,
    height: 40,
  },
  captureBtnDisabled: {
    opacity: 0.45,
  },
  sideBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stickerContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  stickerCenterCard: {
    width: '100%',
    alignItems: 'center',
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  stickerTitle: {
    color: '#FFF',
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 4,
  },
  stickerSubtitle: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    fontWeight: '500',
  },
  bottomBarPreview: {
    padding: 24,
    paddingBottom: 48,
  },
  btnShare: {
    backgroundColor: '#03DAC6',
    paddingVertical: 18,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  btnShareText: {
    color: '#000',
    fontSize: 18,
    fontWeight: '700',
  },
});
