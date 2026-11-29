import { useState, useCallback, useRef } from 'react';
import type { RefObject } from 'react';
import type { View } from 'react-native';
import { Alert, Dimensions } from 'react-native';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { initializeApp, getApps, getApp, FirebaseError } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { firebaseConfig } from '../firebaseConfig';
import { captureBannerPng, measureBannerInWindow } from './videoBannerCapture';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export type VideoExportState =
  | { status: 'idle' }
  | { status: 'capturing' }
  | { status: 'uploading'; progress: number }
  | { status: 'processing' }
  | { status: 'downloading' }
  | { status: 'done' }
  | { status: 'error'; message: string };

interface UseVideoExportOptions {
  bannerRef: RefObject<View | null>;
  videoUri: string;
  fallbackRaw?: boolean;
  /** Início do corte em ms; só enviado à CF se ambos trim* estiverem definidos. */
  trimStartMs?: number | null;
  /** Duração do corte em ms (tipicamente 15000). */
  trimDurationMs?: number | null;
}

interface ComposeBannerVideoBody {
  videoPath: string;
  bannerPath: string;
  // Coordenadas do banner em pontos lógicos da tela (de measureInWindow)
  bannerScreenX?: number;
  bannerScreenY?: number;
  bannerScreenW?: number;
  // Dimensões da tela em pontos lógicos
  screenWidth?: number;
  screenHeight?: number;
  trimStartMs?: number;
  trimDurationMs?: number;
}

interface ComposeBannerVideoResult {
  outputUrl: string;
}

const COMPOSE_FUNCTION_URL =
  'https://us-central1-one-more-b750e.cloudfunctions.net/composeBannerVideo';

const RETRY_ATTEMPTS = 3;

/**
 * Dispara um OPTIONS na Cloud Function para aquecer a instância enquanto o
 * utilizador ainda está na pré-visualização — evita pagar o cold start no share.
 */
export function warmComposeFunction(): void {
  fetch(COMPOSE_FUNCTION_URL, { method: 'OPTIONS' }).catch(() => {});
}

/**
 * Executa `fn` até `maxAttempts` vezes com back-off exponencial (1s, 2s, 4s).
 * Rethrows o último erro se todas as tentativas falharem.
 */
async function withRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = RETRY_ATTEMPTS,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts - 1) {
        const delayMs = Math.pow(2, attempt) * 1000;
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  }
  throw lastError;
}

/**
 * Chama a Cloud Function (onRequest Gen2, invoker public) via fetch simples.
 * Autentica com Firebase ID token no header Authorization.
 */
async function callComposeBannerVideo(
  body: ComposeBannerVideoBody,
  idToken: string,
): Promise<ComposeBannerVideoResult> {
  const response = await withRetry(() =>
    fetch(COMPOSE_FUNCTION_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }),
  );

  const text = await response.text();
  let json: { outputUrl?: string; error?: string };
  try {
    json = JSON.parse(text) as { outputUrl?: string; error?: string };
  } catch {
    throw new Error(`function_invalid_json:${response.status}:${text.slice(0, 200)}`);
  }

  if (!response.ok || json.error) {
    throw new Error(`function_error:${response.status}:${String(json.error ?? '').slice(0, 300)}`);
  }
  if (!json.outputUrl) {
    throw new Error('function_missing_outputUrl');
  }
  return { outputUrl: json.outputUrl };
}

function getFirebaseApp() {
  return getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
}

/**
 * Faz upload de um ficheiro local para o Firebase Storage via REST API nativa
 * (FileSystem.uploadAsync), sem passar por Blob/ArrayBuffer — compatível com Hermes.
 * Inclui retry com back-off exponencial.
 */
async function uploadFileToStorage(
  localUri: string,
  storagePath: string,
  contentType: string,
  idToken: string,
  bucket: string,
): Promise<void> {
  const encodedPath = encodeURIComponent(storagePath);
  const url =
    `https://firebasestorage.googleapis.com/v0/b/${bucket}/o` +
    `?uploadType=media&name=${encodedPath}`;

  const result = await withRetry(() =>
    FileSystem.uploadAsync(url, localUri, {
      httpMethod: 'POST',
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: {
        'Authorization': `Bearer ${idToken}`,
        'Content-Type': contentType,
      },
    }),
  );

  if (result.status < 200 || result.status >= 300) {
    throw new Error(`upload_failed:${result.status}:${result.body.slice(0, 200)}`);
  }
}

/**
 * Apaga um caminho do Storage via REST API (sem SDK) — best-effort.
 */
async function deleteFromStorage(
  storagePath: string,
  idToken: string,
  bucket: string,
): Promise<void> {
  const encodedPath = encodeURIComponent(storagePath);
  const url = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodedPath}`;
  await fetch(url, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${idToken}` },
  }).catch(() => {});
}

/**
 * Pergunta ao utilizador se deseja compartilhar o vídeo sem o banner.
 * Resolve com `true` se aceitar, `false` se cancelar.
 */
function askFallbackShare(): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      'Não foi possível processar o vídeo',
      'Ocorreu um erro ao adicionar o banner. Deseja compartilhar o vídeo original sem o banner?',
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Compartilhar assim', onPress: () => resolve(true) },
      ],
    );
  });
}

export function useVideoExport({
  bannerRef,
  videoUri,
  fallbackRaw = false,
  trimStartMs = null,
  trimDurationMs = null,
}: UseVideoExportOptions) {
  const [exportState, setExportState] = useState<VideoExportState>({ status: 'idle' });
  const abortRef = useRef(false);

  const startExport = useCallback(async () => {
    if (exportState.status !== 'idle' && exportState.status !== 'error') return;
    abortRef.current = false;

    if (fallbackRaw) {
      await shareRawVideo(videoUri);
      return;
    }

    let bannerStoragePath: string | null = null;
    let videoStoragePath: string | null = null;
    let idToken: string | null = null;
    const t0 = Date.now();

    try {
      const app = getFirebaseApp();
      const auth = getAuth(app);
      if (!auth.currentUser) throw new Error('storage_auth_required');

      // 1–2. Captura banner, mede layout e obtém token em paralelo
      setExportState({ status: 'capturing' });
      const [bannerPng, token, layout] = await Promise.all([
        captureBannerPng(bannerRef),
        auth.currentUser.getIdToken(),
        measureBannerInWindow(bannerRef).catch((measureErr) => {
          console.warn('[useVideoExport] measureBannerInWindow falhou:', measureErr);
          return null;
        }),
      ]);
      if (abortRef.current) return;

      idToken = token;
      const uid = auth.currentUser.uid;
      const bucket = firebaseConfig.storageBucket as string;
      const timestamp = Date.now();

      const bannerScreenX = layout?.x;
      const bannerScreenY = layout?.y;
      const bannerScreenW = layout?.width;
      if (layout) {
        console.log(
          `[useVideoExport] banner layout: x=${layout.x} y=${layout.y} w=${layout.width} h=${layout.height}`,
        );
      }
      console.log(`[useVideoExport] capture+auth ok (+${Date.now() - t0}ms)`);

      // Paths incluem uid para que as regras do Storage possam restringir por utilizador
      bannerStoragePath = `exports/tmp/${uid}/${timestamp}_banner.png`;

      const videoExt = videoUri.toLowerCase().endsWith('.mov') ? 'mov' : 'mp4';
      videoStoragePath = `exports/tmp/${uid}/${timestamp}_video.${videoExt}`;
      const videoMime = videoExt === 'mov' ? 'video/quicktime' : 'video/mp4';

      const videoInfo = await FileSystem.getInfoAsync(videoUri);
      const videoSizeMB = videoInfo.exists && 'size' in videoInfo
        ? (videoInfo.size / 1024 / 1024).toFixed(1)
        : '?';

      // 3+4. Upload banner e vídeo em paralelo via REST nativa (sem Blob)
      setExportState({ status: 'uploading', progress: 0 });
      console.log('[useVideoExport] uploading banner + video…', videoSizeMB, 'MB');
      const tUpload = Date.now();
      await Promise.all([
        uploadFileToStorage(bannerPng, bannerStoragePath, 'image/png', idToken, bucket),
        uploadFileToStorage(videoUri, videoStoragePath, videoMime, idToken, bucket),
      ]);
      console.log(`[useVideoExport] uploads ok (+${Date.now() - tUpload}ms upload, +${Date.now() - t0}ms total)`);
      if (abortRef.current) return;
      setExportState({ status: 'uploading', progress: 100 });

      // 5. Cloud Function compõe vídeo + banner (trim opcional)
      const composeBody: ComposeBannerVideoBody = {
        videoPath: videoStoragePath,
        bannerPath: bannerStoragePath,
        bannerScreenX,
        bannerScreenY,
        bannerScreenW,
        screenWidth: SCREEN_WIDTH,
        screenHeight: SCREEN_HEIGHT,
      };
      if (
        trimStartMs != null &&
        trimDurationMs != null &&
        Number.isFinite(trimStartMs) &&
        Number.isFinite(trimDurationMs)
      ) {
        composeBody.trimStartMs = trimStartMs;
        composeBody.trimDurationMs = trimDurationMs;
        console.log(
          `[useVideoExport] trim: start=${trimStartMs}ms duration=${trimDurationMs}ms`,
        );
      }

      console.log('[useVideoExport] calling composeBannerVideo…');
      setExportState({ status: 'processing' });
      const tProcess = Date.now();
      const result = await callComposeBannerVideo(composeBody, idToken);
      console.log(
        `[useVideoExport] compose ok (+${Date.now() - tProcess}ms process, +${Date.now() - t0}ms total)`,
        result.outputUrl.slice(0, 60),
      );
      if (abortRef.current) return;

      // 6. Download do vídeo composto
      setExportState({ status: 'downloading' });
      const localDest = `${FileSystem.cacheDirectory}composed_${timestamp}.mp4`;
      const tDl = Date.now();
      const dl = await FileSystem.downloadAsync(result.outputUrl, localDest);
      if (dl.status !== 200) throw new Error(`download_failed:${dl.status}`);
      console.log(`[useVideoExport] download ok (+${Date.now() - tDl}ms dl, +${Date.now() - t0}ms total)`);
      if (abortRef.current) return;

      // 7. Partilha
      setExportState({ status: 'done' });
      await shareRawVideo(localDest);

      // 8. Limpeza Storage (best-effort)
      if (idToken) {
        deleteFromStorage(bannerStoragePath, idToken, bucket);
        deleteFromStorage(videoStoragePath, idToken, bucket);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (err instanceof FirebaseError) {
        console.warn('[useVideoExport] Firebase:', err.code, err.message);
      } else {
        console.warn('[useVideoExport] erro:', message);
      }

      if (!abortRef.current) {
        const wantsRaw = await askFallbackShare();
        if (wantsRaw) {
          try {
            await shareRawVideo(videoUri);
          } catch {
            Alert.alert('Erro', 'Não foi possível compartilhar o vídeo.');
          }
        }
        setExportState({ status: 'idle' });
      }

      // Limpeza mesmo em erro
      const storageBucket = firebaseConfig.storageBucket as string;
      if (idToken && bannerStoragePath) deleteFromStorage(bannerStoragePath, idToken, storageBucket);
      if (idToken && videoStoragePath) deleteFromStorage(videoStoragePath, idToken, storageBucket);
    }
  }, [
    bannerRef,
    videoUri,
    fallbackRaw,
    trimStartMs,
    trimDurationMs,
    exportState.status,
  ]);

  const cancelExport = useCallback(() => {
    abortRef.current = true;
    setExportState({ status: 'idle' });
  }, []);

  const resetState = useCallback(() => {
    setExportState({ status: 'idle' });
  }, []);

  return { exportState, startExport, cancelExport, resetState };
}

// ── helpers ──────────────────────────────────────────────────────────────────

async function shareRawVideo(uri: string) {
  const isAvailable = await Sharing.isAvailableAsync();
  if (!isAvailable) {
    Alert.alert('Aviso', 'Compartilhamento não disponível neste dispositivo.');
    return;
  }
  const lower = uri.toLowerCase();
  const mimeType =
    lower.endsWith('.mov') || lower.endsWith('.qt') ? 'video/quicktime' : 'video/mp4';
  await Sharing.shareAsync(uri, { dialogTitle: 'Compartilhe sua vitória!', mimeType });
}
