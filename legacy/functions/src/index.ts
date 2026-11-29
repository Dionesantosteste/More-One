import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getStorage } from 'firebase-admin/storage';
import { onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs';
import { spawn } from 'child_process';

initializeApp();

const bucket = getStorage().bucket();

const MAX_VIDEO_BYTES = 200 * 1024 * 1024; // 200 MB
const EXPORTS_TMP_PREFIX = 'exports/tmp/';
const CLEANUP_MAX_AGE_MS = 4 * 60 * 60 * 1000; // 4 horas
/** Alinhado ao client (15s + buffer do picker). */
const MAX_TRIM_DURATION_MS = 15_400;
const MIN_TRIM_DURATION_MS = 1_000;

/**
 * Params opcionais de corte. `null` = sem trim (comportamento legado).
 * `'invalid'` = body parcial ou fora dos limites → 400.
 */
function parseTrimOptions(body: {
  trimStartMs?: unknown;
  trimDurationMs?: unknown;
}): { startSec: number; durationSec: number } | null | 'invalid' {
  const { trimStartMs, trimDurationMs } = body;
  const hasStart = trimStartMs != null;
  const hasDur = trimDurationMs != null;
  if (!hasStart && !hasDur) return null;
  if (!hasStart || !hasDur) return 'invalid';
  if (typeof trimStartMs !== 'number' || typeof trimDurationMs !== 'number') return 'invalid';
  if (!Number.isFinite(trimStartMs) || !Number.isFinite(trimDurationMs)) return 'invalid';
  if (
    trimStartMs < 0 ||
    trimDurationMs < MIN_TRIM_DURATION_MS ||
    trimDurationMs > MAX_TRIM_DURATION_MS
  ) {
    return 'invalid';
  }
  return {
    startSec: trimStartMs / 1000,
    durationSec: trimDurationMs / 1000,
  };
}

/** Lazy-load: evita puxar o binário FFmpeg no cold start de OPTIONS/auth. */
function getFfmpegPath(): string {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('ffmpeg-static') as string;
}

function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(getFfmpegPath(), args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    proc.stderr?.on('data', (d: Buffer) => { stderr += d.toString(); });
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited ${code}: ${stderr.slice(-400)}`));
    });
    proc.on('error', reject);
  });
}

/**
 * Parseia dimensões brutas e rotação CW do vídeo via `ffmpeg -i`.
 *
 * iOS grava MOV em landscape (ex: 1920x1080) com metadado de rotação.
 * Há dois formatos possíveis no stderr do FFmpeg:
 *   - legado:  "    rotate          : 90"
 *   - moderno: "    displaymatrix: rotation of -90.00 degrees"
 * cwRotation é normalizado para 0/90/180/270 (graus no sentido horário necessários
 * para exibir o vídeo na orientação correta).
 */
function getVideoInfo(
  localVideo: string,
): Promise<{ rawWidth: number; rawHeight: number; cwRotation: number }> {
  return new Promise((resolve, reject) => {
    const proc = spawn(getFfmpegPath(), ['-i', localVideo], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    proc.stderr?.on('data', (d: Buffer) => { stderr += d.toString(); });
    proc.on('close', () => {
      const dimMatch = stderr.match(/Video:.*?\s(\d{2,5})x(\d{2,5})[,\s]/);
      if (!dimMatch) {
        reject(new Error(`could_not_parse_video_dimensions: ${stderr.slice(-300)}`));
        return;
      }

      const rawWidth = parseInt(dimMatch[1], 10);
      const rawHeight = parseInt(dimMatch[2], 10);
      let cwRotation = 0;

      // Formato legado: "rotate : 90" ou "rotate : -90"
      const rotateTag = stderr.match(/rotate\s*:\s*(-?\d+)/);
      if (rotateTag) {
        cwRotation = ((parseInt(rotateTag[1], 10) % 360) + 360) % 360;
      }

      // Formato moderno: "displaymatrix: rotation of -90.00 degrees"
      // Display matrix negativo = rotação CW necessária (ex: -90 → girar 90° CW)
      if (!rotateTag) {
        const dmMatch = stderr.match(/displaymatrix:\s*rotation of\s*(-?\d+\.?\d*)\s*degrees/i);
        if (dmMatch) {
          const dmDeg = parseFloat(dmMatch[1]);
          cwRotation = ((-Math.round(dmDeg) % 360) + 360) % 360;
        }
      }

      console.log(
        `[getVideoInfo] raw=${rawWidth}x${rawHeight} cwRotation=${cwRotation}` +
        ` → display=${cwRotation === 90 || cwRotation === 270 ? rawHeight : rawWidth}` +
        `x${cwRotation === 90 || cwRotation === 270 ? rawWidth : rawHeight}`,
      );
      resolve({ rawWidth, rawHeight, cwRotation });
    });
    proc.on('error', reject);
  });
}

/**
 * Converte as coordenadas do banner (medidas na tela com measureInWindow)
 * para coordenadas absolutas em pixels no vídeo, corrigindo o efeito de
 * contentFit="cover": o vídeo é escalonado para cobrir a tela e pode ter
 * lados ou topo/fundo cortados, o que desloca o espaço de coordenadas.
 *
 * videoWidth/Height  — dimensões do vídeo em pixels
 * screenWidth/Height — dimensões da tela em pontos lógicos
 * bannerScreenX/Y/W  — posição e largura do banner em pontos lógicos
 */
function screenToVideoCoords(
  videoWidth: number,
  videoHeight: number,
  screenWidth: number,
  screenHeight: number,
  bannerScreenX: number,
  bannerScreenY: number,
  bannerScreenW: number,
): { posX: number; posY: number; bannerW: number } {
  const videoAspect = videoWidth / videoHeight;
  const screenAspect = screenWidth / screenHeight;

  let displayW: number;
  let displayH: number;
  let offsetX: number;
  let offsetY: number;

  if (videoAspect > screenAspect) {
    // vídeo mais largo que a tela → escala pela altura, corta os lados
    displayH = screenHeight;
    displayW = screenHeight * videoAspect;
    offsetX = (displayW - screenWidth) / 2;
    offsetY = 0;
  } else {
    // vídeo mais alto que a tela → escala pela largura, corta topo/fundo
    displayW = screenWidth;
    displayH = screenWidth / videoAspect;
    offsetX = 0;
    offsetY = (displayH - screenHeight) / 2;
  }

  // X e largura: mapeamento direto tela → vídeo (sem offset de cover).
  // Garante que o banner aparece na posição e tamanho corretos em players que
  // exibem o vídeo sem corte (Instagram Stories, Photos app, etc.).
  // Y: usa o offset de cover quando existe (ex: vídeo mais largo que a tela),
  // mas para vídeos portrait em iPhone offsetY é sempre 0 — resultado idêntico.
  const relX = bannerScreenX / screenWidth;
  const relY = (bannerScreenY + offsetY) / displayH;
  const relW = bannerScreenW / screenWidth;

  // Calcular pixels absolutos no vídeo (largura par obrigatória para H.264)
  const bannerW = Math.round(videoWidth * relW / 2) * 2;
  const posX = Math.max(0, Math.round(videoWidth * relX));
  const posY = Math.max(0, Math.round(videoHeight * relY));

  console.log(
    `[screenToVideoCoords] display=${displayW.toFixed(1)}x${displayH.toFixed(1)}pts` +
    ` offset=${offsetX.toFixed(1)},${offsetY.toFixed(1)}` +
    ` → posX=${posX} posY=${posY} bannerW=${bannerW}`,
  );

  return { posX, posY, bannerW };
}

/**
 * Constrói o filtro FFmpeg de overlay com posições em pixels absolutos.
 *
 * Quando o vídeo tem rotação (ex: iOS MOV gravado landscape com rotate=90),
 * aplica `transpose` ANTES do overlay para que `[0:v]` e as coordenadas
 * calculadas estejam sempre no mesmo espaço de coordenadas (portrait).
 *
 * transpose=1 → 90° CW  (1920×1080 → 1080×1920)
 * transpose=2 → 90° CCW (1920×1080 → 1080×1920 para cwRotation=270)
 *
 * O input é lido com -noautorotate no comando FFmpeg para evitar dupla rotação.
 */
/** Lado menor máximo do vídeo de saída (720p). 4K/1080 são reduzidos. */
const MAX_SHORT_SIDE = 720;

function buildFilterComplex(
  rawWidth: number,
  rawHeight: number,
  cwRotation: number,
  screenWidth?: number,
  screenHeight?: number,
  bannerScreenX?: number,
  bannerScreenY?: number,
  bannerScreenW?: number,
): string {
  // Dimensões do vídeo APÓS rotação (espaço de exibição)
  const needsRotate = cwRotation === 90 || cwRotation === 270;
  let displayW = needsRotate ? rawHeight : rawWidth;
  let displayH = needsRotate ? rawWidth : rawHeight;

  // Prefixo de rotação para o filter_complex
  let rotatePrefix = '';
  let baseStream = '[0:v]';
  if (cwRotation === 90) {
    rotatePrefix = '[0:v]transpose=1[rotated];';
    baseStream = '[rotated]';
  } else if (cwRotation === 270) {
    rotatePrefix = '[0:v]transpose=2[rotated];';
    baseStream = '[rotated]';
  } else if (cwRotation === 180) {
    rotatePrefix = '[0:v]hflip,vflip[rotated];';
    baseStream = '[rotated]';
  }

  // Downscale para 720p quando o vídeo é maior (ex: galeria 4K/1080).
  // Reduz drasticamente o tempo de encode e o tamanho do download.
  const shortSide = Math.min(displayW, displayH);
  if (shortSide > MAX_SHORT_SIDE) {
    const scale = MAX_SHORT_SIDE / shortSide;
    displayW = Math.round(displayW * scale / 2) * 2;
    displayH = Math.round(displayH * scale / 2) * 2;
    rotatePrefix += `${baseStream}scale=${displayW}:${displayH}[scaled];`;
    baseStream = '[scaled]';
    console.log(`[buildFilterComplex] downscale → ${displayW}x${displayH}`);
  }

  const hasParams =
    screenWidth !== undefined &&
    screenHeight !== undefined &&
    bannerScreenX !== undefined &&
    bannerScreenY !== undefined &&
    bannerScreenW !== undefined;

  if (hasParams) {
    // Calcular posição em pixels no espaço de exibição (displayW × displayH)
    const { posX, posY, bannerW } = screenToVideoCoords(
      displayW, displayH,
      screenWidth!, screenHeight!,
      bannerScreenX!, bannerScreenY!, bannerScreenW!,
    );
    return (
      `${rotatePrefix}` +
      `[1:v]format=rgba,scale=${bannerW}:-2[banner];` +
      `${baseStream}[banner]overlay=${posX}:${posY}[out]`
    );
  }

  // fallback — canto inferior esquerdo, 85% da largura de exibição
  const fallbackW = Math.round(displayW * 0.85 / 2) * 2;
  console.log(`[buildFilterComplex] fallback: displayW=${displayW} bannerW=${fallbackW}`);
  return (
    `${rotatePrefix}` +
    `[1:v]format=rgba,scale=${fallbackW}:-2[banner];` +
    `${baseStream}[banner]overlay=24:H-h-170[out]`
  );
}

/**
 * HTTP trigger (Gen2, publicly invocable) — auth via Firebase ID token no
 * header Authorization: Bearer <token>.
 *
 * Body JSON:
 *   { videoPath, bannerPath, overlayRelX?, overlayRelY?, overlayRelW? }
 *
 * Response JSON:
 *   { outputUrl: string }
 */
export const composeBannerVideo = onRequest(
  {
    region: 'us-central1',
    timeoutSeconds: 300,
    // 4 vCPUs: encode x264 escala quase linearmente com os cores.
    // 4 GiB é o mínimo compatível com 4 CPU no Cloud Run / Functions Gen2.
    memory: '4GiB',
    cpu: 4,
    concurrency: 1,
    invoker: 'public',
  },
  async (req, res): Promise<void> => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).send('');
      return;
    }

    // Verificar Firebase Auth token — qualquer falha retorna 401, sem continuar
    const authHeader = (req.headers['authorization'] ?? '') as string;
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'missing_token' });
      return;
    }
    try {
      await getAuth().verifyIdToken(authHeader.replace('Bearer ', ''));
    } catch {
      res.status(401).json({ error: 'invalid_token' });
      return;
    }

    const {
      videoPath,
      bannerPath,
      bannerScreenX,
      bannerScreenY,
      bannerScreenW,
      screenWidth,
      screenHeight,
      trimStartMs,
      trimDurationMs,
    } = req.body as {
      videoPath?: string;
      bannerPath?: string;
      bannerScreenX?: number;
      bannerScreenY?: number;
      bannerScreenW?: number;
      screenWidth?: number;
      screenHeight?: number;
      trimStartMs?: number;
      trimDurationMs?: number;
    };

    if (!videoPath || !bannerPath) {
      res.status(400).json({ error: 'videoPath e bannerPath são obrigatórios.' });
      return;
    }

    const trim = parseTrimOptions({ trimStartMs, trimDurationMs });
    if (trim === 'invalid') {
      res.status(400).json({ error: 'trim_invalid' });
      return;
    }

    // Validar tamanho do vídeo antes de qualquer download ou processamento
    try {
      const [metadata] = await bucket.file(videoPath).getMetadata();
      const fileSizeBytes = parseInt(String(metadata.size ?? '0'), 10);
      if (fileSizeBytes > MAX_VIDEO_BYTES) {
        const sizeMB = (fileSizeBytes / 1024 / 1024).toFixed(1);
        console.warn(`[composeBannerVideo] vídeo muito grande: ${sizeMB} MB`);
        res.status(400).json({ error: `video_too_large:${sizeMB}MB` });
        return;
      }
    } catch (err) {
      console.error('[composeBannerVideo] erro ao verificar metadados:', err);
      res.status(500).json({ error: 'metadata_check_failed' });
      return;
    }

    const tmpDir = os.tmpdir();
    const videoExt = path.extname(videoPath) || '.mp4';
    const localVideo = path.join(tmpDir, `input${videoExt}`);
    const localBanner = path.join(tmpDir, 'banner.png');
    const localOutput = path.join(tmpDir, 'output.mp4');
    const outputStoragePath =
      videoPath.replace(/\/[^/]+$/, '/') + `output_${Date.now()}.mp4`;

    try {
      const t0 = Date.now();
      const ffmpegPath = getFfmpegPath();
      try { fs.chmodSync(ffmpegPath, '755'); } catch { /* ignorado */ }

      console.log('[composeBannerVideo] ffmpegPath:', ffmpegPath);
      console.log('[composeBannerVideo] downloading files from storage…');

      await Promise.all([
        bucket.file(videoPath).download({ destination: localVideo }),
        bucket.file(bannerPath).download({ destination: localBanner }),
      ]);
      console.log(`[composeBannerVideo] video + banner downloaded (+${Date.now() - t0}ms)`);

      const { rawWidth, rawHeight, cwRotation } = await getVideoInfo(localVideo);

      const filterComplex = buildFilterComplex(
        rawWidth, rawHeight, cwRotation,
        screenWidth, screenHeight,
        bannerScreenX, bannerScreenY, bannerScreenW,
      );
      console.log('[composeBannerVideo] filter_complex:', filterComplex);

      const tEncode = Date.now();
      // -noautorotate evita que o decodificador aplique a rotação automaticamente
      // (o filter_complex já aplica transpose manualmente quando necessário)
      // Trim opcional: -ss/-t como input options do vídeo (clients antigos omitem).
      const videoInputArgs =
        trim != null
          ? [
              '-ss', trim.startSec.toFixed(3),
              '-t', trim.durationSec.toFixed(3),
              '-i', localVideo,
            ]
          : ['-i', localVideo];
      if (trim != null) {
        console.log(
          `[composeBannerVideo] trim applied: start=${trim.startSec.toFixed(3)}s` +
          ` duration=${trim.durationSec.toFixed(3)}s`,
        );
      } else {
        console.log('[composeBannerVideo] trim skipped');
      }

      const commonArgs = [
        '-y',
        '-noautorotate',
        ...videoInputArgs,
        '-i', localBanner,
        '-filter_complex', filterComplex,
        '-map', '[out]',
        // Galeria (ex.: iPhone) pode ter várias faixas "áudio"; a #2+ costuma ser
        // metadados/spatial com codec "none" — 0:a:0? mapeia só a primeira.
        '-map', '0:a:0?',
        '-c:v', 'libx264',
        // ultrafast ≈ 2× veryfast em wall-clock; com CRF a qualidade visual
        // fica equivalente — só o ficheiro fica um pouco maior (ok p/ stories).
        '-preset', 'ultrafast',
        '-crf', '26',
        '-pix_fmt', 'yuv420p',
        '-threads', '0',
        '-movflags', '+faststart',
      ];

      try {
        // Cópia do áudio evita reencode AAC (ganho típico de 1–3 s).
        await runFfmpeg([...commonArgs, '-c:a', 'copy', localOutput]);
      } catch (copyErr) {
        console.warn(
          '[composeBannerVideo] audio copy falhou, a reencodar AAC:',
          copyErr instanceof Error ? copyErr.message : copyErr,
        );
        await runFfmpeg([...commonArgs, '-c:a', 'aac', '-b:a', '96k', localOutput]);
      }
      console.log(`[composeBannerVideo] ffmpeg ok (+${Date.now() - tEncode}ms encode, +${Date.now() - t0}ms total)`);

      // Gerar token de download que dispensa getSignedUrl (evita permissão signBlob)
      const downloadToken = crypto.randomUUID();
      await bucket.upload(localOutput, {
        destination: outputStoragePath,
        metadata: {
          contentType: 'video/mp4',
          metadata: { firebaseStorageDownloadTokens: downloadToken },
        },
      });
      console.log('[composeBannerVideo] output uploaded:', outputStoragePath);

      const bucketName = bucket.name;
      const encodedPath = encodeURIComponent(outputStoragePath);
      const downloadUrl =
        `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/` +
        `${encodedPath}?alt=media&token=${downloadToken}`;

      res.json({ outputUrl: downloadUrl });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('[composeBannerVideo] ERRO:', message);
      res.status(500).json({ error: message });
    } finally {
      for (const f of [localVideo, localBanner, localOutput]) {
        try { fs.unlinkSync(f); } catch { /* ignorado */ }
      }
    }
  },
);

/**
 * Cloud Function agendada: apaga ficheiros em exports/tmp/ com mais de 4 horas.
 * Evita acumulação indefinida de temporários no Storage.
 */
export const cleanupExportsTmp = onSchedule(
  { schedule: 'every 4 hours', region: 'us-central1' },
  async () => {
    const cutoff = new Date(Date.now() - CLEANUP_MAX_AGE_MS);
    console.log(`[cleanupExportsTmp] apagando ficheiros anteriores a ${cutoff.toISOString()}`);

    const [files] = await bucket.getFiles({ prefix: EXPORTS_TMP_PREFIX });

    let deleted = 0;
    await Promise.all(
      files.map(async (file) => {
        const created = file.metadata.timeCreated;
        if (created && new Date(created) < cutoff) {
          await file.delete().catch((err) => {
            console.warn(`[cleanupExportsTmp] falha ao apagar ${file.name}:`, err);
          });
          deleted++;
        }
      }),
    );

    console.log(`[cleanupExportsTmp] ${deleted} ficheiro(s) apagado(s)`);
  },
);
