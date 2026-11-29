import { captureRef } from 'react-native-view-shot';
import type { RefObject } from 'react';
import type { View } from 'react-native';

export interface BannerLayout {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Captura a View do cartão de banner como PNG temporário.
 * Retorna caminho `file://` para upload ou composição FFmpeg.
 */
export async function captureBannerPng(
  ref: RefObject<View | null>,
): Promise<string> {
  const node = ref.current;
  if (!node) throw new Error('banner_ref_not_mounted');
  return captureRef(node as any, {
    format: 'png',
    quality: 1,
    result: 'tmpfile',
  });
}

/**
 * Mede a posição e dimensões absolutas do banner na janela (em pontos lógicos).
 * Usado para calcular as proporções relativas de overlay no vídeo final.
 */
export function measureBannerInWindow(
  ref: RefObject<View | null>,
): Promise<BannerLayout> {
  return new Promise((resolve, reject) => {
    const node = ref.current;
    if (!node) {
      reject(new Error('banner_ref_not_mounted'));
      return;
    }
    (node as any).measureInWindow(
      (x: number, y: number, width: number, height: number) => {
        if (width === 0 && height === 0) {
          reject(new Error('banner_measure_zero'));
          return;
        }
        resolve({ x, y, width, height });
      },
    );
  });
}
